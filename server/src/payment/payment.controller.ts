import { Controller, Post, Get, Body, Headers, HttpCode, HttpStatus, Logger, Query } from '@nestjs/common';
import { PaymentService, ProductType, PRODUCT_PRICES } from './payment.service';
import { getMembershipStatus, isContentRefRefunded } from './orders.repository';

@Controller('payment')
export class PaymentController {
  private readonly logger = new Logger(PaymentController.name);

  constructor(private readonly paymentService: PaymentService) {}

  /**
   * 创建支付订单
   * POST /api/payment/create-order
   */
  @Post('create-order')
  async createOrder(
    @Headers('x-wx-openid') openid: string,
    @Body() body: { productType: ProductType; contentRef?: string }
  ) {
    const { productType, contentRef } = body;

    // 单码订单必须传 contentRef
    if (productType === 'single' && !contentRef) {
      return {
        code: 400,
        msg: 'contentRef is required for single product',
        data: null,
      };
    }

    // 验证商品类型
    if (!PRODUCT_PRICES[productType]) {
      return {
        code: 400,
        msg: 'Invalid product type',
        data: null,
      };
    }

    // 生成订单号：年月日时分秒 + 6位随机数
    const now = new Date();
    const dateStr = now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0') +
      String(now.getHours()).padStart(2, '0') +
      String(now.getMinutes()).padStart(2, '0') +
      String(now.getSeconds()).padStart(2, '0');
    const randomStr = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
    const outTradeNo = `WY${dateStr}${randomStr}`;

    try {
      const payParams = await this.paymentService.createOrder({
        openid,
        productType,
        outTradeNo,
        contentRef,
      });

      return {
        code: 200,
        msg: 'success',
        data: {
          outTradeNo,
          productName: PRODUCT_PRICES[productType].name,
          price: PRODUCT_PRICES[productType].price / 100, // 转换为元
          ...payParams,
        },
      };
    } catch (error) {
      this.logger.error('Create order failed:', error);
      return {
        code: 500,
        msg: error.message || 'Create order failed',
        data: null,
      };
    }
  }

  /**
   * 微信支付回调通知
   * POST /api/payment/notify
   */
  @Post('notify')
  @HttpCode(HttpStatus.OK)
  async handleNotify(@Headers() headers: any, @Body() body: any) {
    this.logger.log('Received payment notify:', JSON.stringify(body));

    try {
      // 验证签名
      const isValid = this.paymentService.verifyNotifySign(headers, body);
      if (!isValid) {
        this.logger.warn('Invalid notify signature');
        return { code: 'FAIL', message: 'Invalid signature' };
      }

      // 解密数据
      const decryptedData = this.paymentService.decryptNotifyData(body.resource);
      this.logger.log('Decrypted notify data:', JSON.stringify(decryptedData));

      // 处理支付成功逻辑
      const { out_trade_no, trade_state } = decryptedData;
      
      if (trade_state === 'SUCCESS') {
        // 更新订单状态为已支付（幂等）
        const order = await this.paymentService.updateOrderStatus(out_trade_no, decryptedData.transaction_id);
        
        if (order) {
          // 解锁用户权益（会员有效期、解读次数等）
          const benefits = await this.paymentService.grantUserBenefits(order.openid, order.productType);
          this.logger.log(`Payment success for order: ${out_trade_no}, benefits granted:`, JSON.stringify(benefits));
        } else {
          this.logger.warn(`Order not found or already processed: ${out_trade_no}`);
        }
      }

      // 返回成功响应
      return { code: 'SUCCESS', message: 'OK' };
    } catch (error) {
      this.logger.error('Handle notify failed:', error);
      return { code: 'FAIL', message: error.message };
    }
  }

  /**
   * 查询商品价格（供前端展示）
   * POST /api/payment/products
   */
  @Post('products')
  async getProducts() {
    const products = Object.entries(PRODUCT_PRICES).map(([key, value]) => ({
      type: key,
      name: value.name,
      price: value.price / 100, // 转换为元
      description: value.description,
    }));

    return {
      code: 200,
      msg: 'success',
      data: products,
    };
  }

  /**
   * 查询用户权益（会员状态、解读次数）
   * POST /api/payment/user-benefits
   */
  @Post('user-benefits')
  async getUserBenefits(@Body() body: { openid: string }) {
    const { openid } = body;
    
    if (!openid) {
      return {
        code: 400,
        msg: 'openid is required',
        data: null,
      };
    }

    const benefits = await this.paymentService.getUserBenefits(openid);
    
    return {
      code: 200,
      msg: 'success',
      data: benefits,
    };
  }

  /**
   * 查询会员状态（用于回看判定）
   * GET /api/payment/benefits/status
   * openid 从云托管注入的 X-WX-OPENID header 获取，前端不传
   */
  @Get('benefits/status')
  async getBenefitsStatus(@Headers('x-wx-openid') openid: string) {
    if (!openid) {
      return {
        code: 400,
        msg: 'openid is required (from X-WX-OPENID header)',
        data: null,
      };
    }

    const status = await getMembershipStatus(openid);
    
    return {
      code: 200,
      msg: 'success',
      data: status,
    };
  }

  /**
   * 退款撤销权益
   * POST /api/payment/refund
   * 管理员调用，标记订单为 refunded 并撤销用户权益
   * openid 从 X-WX-OPENID header 获取（云托管网关注入），不信任客户端传入
   */
  @Post('refund')
  async refundOrder(
    @Headers('x-wx-openid') openid: string,
    @Body() body: { orderId: string; reason?: string }
  ) {
    const { orderId, reason } = body;

    if (!openid) {
      return {
        code: 400,
        msg: 'openid is required (from cloud gateway)',
        data: null,
      };
    }

    if (!orderId) {
      return {
        code: 400,
        msg: 'orderId is required',
        data: null,
      };
    }

    const result = await this.paymentService.refundOrder(openid, orderId, reason);

    return {
      code: result.success ? 200 : 400,
      msg: result.message,
      data: result,
    };
  }

  /**
   * 查询指定联合码是否已退款（用于前端回看判定）
   */
  @Get('order/refund-status')
  async getRefundStatus(
    @Headers('x-wx-openid') openid: string,
    @Query('contentRef') contentRef: string
  ) {
    if (!openid) {
      return { code: 400, msg: 'openid is required (from cloud gateway)', data: null };
    }
    if (!contentRef) {
      return { code: 400, msg: 'contentRef is required', data: null };
    }
    
    const isRefunded = await isContentRefRefunded(openid, contentRef);
    return { code: 0, msg: 'success', data: { isRefunded } };
  }

  /**
   * 查询订单支付状态（用于前端轮询确认支付结果）
   * GET /api/payment/order/status?outTradeNo=xxx
   * 返回订单状态：pending/paid/refunded/closed
   */
  @Get('order/status')
  async getOrderStatus(
    @Headers('x-wx-openid') openid: string,
    @Query('outTradeNo') outTradeNo: string
  ) {
    if (!openid) {
      return { code: 400, msg: 'openid is required (from cloud gateway)', data: null };
    }
    if (!outTradeNo) {
      return { code: 400, msg: 'outTradeNo is required', data: null };
    }

    const order = await getOrder(outTradeNo);
    
    // 防越权：只能查询自己的订单
    if (!order || order.openid !== openid) {
      return { code: 404, msg: 'order not found', data: null };
    }

    return {
      code: 200,
      msg: 'success',
      data: {
        outTradeNo: order.orderId,
        status: order.status, // pending / paid / refunded / closed
        paidAt: order.paidAt,
        productType: order.productType,
        contentRef: order.contentRef,
      },
    };
  }
}
