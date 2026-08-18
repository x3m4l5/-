import { Controller, Post, Get, Body, Headers, HttpCode, HttpStatus, Logger, Query } from '@nestjs/common';
import { PaymentService, ProductType, PRODUCT_PRICES } from './payment.service';
import { getOrder, isContentRefRefunded, hasPurchased } from './orders.repository';
import * as benefitsRepo from './benefits.repository';
import { Identity } from '../auth/identity.decorator';
import { Admin } from '../auth/admin.decorator';

@Controller('payment')
export class PaymentController {
  private readonly logger = new Logger(PaymentController.name);

  constructor(private readonly paymentService: PaymentService) {}

  /**
   * 创建支付订单（H5 外部站 · 微信 H5 支付 MWEB）
   * POST /api/payment/create-order
   * 身份：Authorization: Bearer <JWT>（@Identity 注入 user_id）
   * 返回 h5_url，前端用 location.href 跳转微信完成支付
   */
  @Post('create-order')
  async createOrder(
    @Identity() userId: string,
    @Body() body: { productType: ProductType; contentRef?: string }
  ) {
    const { productType, contentRef } = body;

    if (!userId) {
      return { code: 401, msg: '未登录', data: null };
    }

    // 额度钱包模式：single 类型不再强制要求 contentRef
    if (!PRODUCT_PRICES[productType]) {
      return { code: 400, msg: 'Invalid product type', data: null };
    }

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
        userId: userId,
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
          h5_url: payParams.h5_url,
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
    this.logger.log('Received payment notify');
    try {
      const isValid = this.paymentService.verifyNotifySign(headers, body);
      if (!isValid) {
        this.logger.warn('Invalid notify signature');
        return { code: 'FAIL', message: 'Invalid signature' };
      }

      const decryptedData = this.paymentService.decryptNotifyData(body.resource);
      const { out_trade_no, trade_state } = decryptedData;

      if (trade_state === 'SUCCESS') {
        const order = await this.paymentService.updateOrderStatus(out_trade_no, decryptedData.transaction_id);
        if (order) {
          const benefits = await this.paymentService.grantUserBenefits(order.userId, order.productType);
          this.logger.log(`Payment success for order: ${out_trade_no}, benefits granted for user ${order.userId}`);
        } else {
          this.logger.warn(`Order not found or already processed: ${out_trade_no}`);
        }
      }

      return { code: 'SUCCESS', message: 'OK' };
    } catch (error) {
      this.logger.error('Handle notify failed:', error);
      return { code: 'FAIL', message: error.message };
    }
  }

  /**
   * 查询商品价格
   * POST /api/payment/products
   */
  @Post('products')
  async getProducts() {
    const products = Object.entries(PRODUCT_PRICES).map(([key, value]) => ({
      type: key,
      name: value.name,
      price: value.price / 100,
      description: value.description,
    }));
    return { code: 200, msg: 'success', data: products };
  }

  /**
   * 查询用户权益（会员状态、解读次数）
   * POST /api/payment/user-benefits
   */
  @Post('user-benefits')
  async getUserBenefits(@Identity() userId: string) {
    if (!userId) return { code: 401, msg: '未登录', data: null };
    const benefits = await this.paymentService.getUserBenefits(userId);
    return { code: 200, msg: 'success', data: benefits };
  }

  /**
   * 查询会员状态（用于回看判定）
   * GET /api/payment/benefits/status
   */
  @Get('benefits/status')
  async getBenefitsStatus(@Identity() userId: string) {
    if (!userId) return { code: 401, msg: '未登录', data: null };
    const status = await benefitsRepo.getMembershipStatus(userId);
    return { code: 200, msg: 'success', data: status };
  }

  /**
   * 退款撤销权益（管理员调用）
   * POST /api/payment/refund
   * 管理员 Bearer 令牌（ADMIN_API_TOKENS 之一）鉴权；body 指定目标用户
   */
  @Post('refund')
  async refundOrder(
    @Admin() adminUserId: string,
    @Body() body: { userId: string; orderId: string; reason?: string }
  ) {
    const { userId, orderId, reason } = body;
    if (!adminUserId) return { code: 401, msg: '管理员未授权', data: null };
    if (!userId || !orderId) return { code: 400, msg: 'userId and orderId required', data: null };

    const result = await this.paymentService.refundOrder(userId, orderId, reason);
    return {
      code: result.success ? 200 : 400,
      msg: result.message,
      data: result,
    };
  }

  /**
   * 查询指定联合码是否已退款（用于前端回看判定）
   * GET /api/payment/order/refund-status?contentRef=xxx
   */
  @Get('order/refund-status')
  async getRefundStatus(
    @Identity() userId: string,
    @Query('contentRef') contentRef: string
  ) {
    if (!userId) return { code: 401, msg: '未登录', data: null };
    if (!contentRef) return { code: 400, msg: 'contentRef is required', data: null };

    const isRefunded = await isContentRefRefunded(userId, contentRef);
    return { code: 0, msg: 'success', data: { isRefunded } };
  }

  /**
   * 查询指定联合码当前用户是否已购买（单码订单且已支付）
   * GET /api/payment/order/purchased?contentRef=xxx
   * 用于 H5 外部站付费内容解锁判定（替代小程序云开发 history_records）
   */
  @Get('order/purchased')
  async getPurchased(
    @Identity() userId: string,
    @Query('contentRef') contentRef: string
  ) {
    if (!userId) return { code: 401, msg: '未登录', data: null };
    if (!contentRef) return { code: 400, msg: 'contentRef is required', data: null };
    const purchased = await hasPurchased(userId, contentRef);
    return { code: 0, msg: 'success', data: { purchased } };
  }

  /**
   * 查询订单支付状态（前端轮询确认支付结果）
   * GET /api/payment/order/status?outTradeNo=xxx
   */
  @Get('order/status')
  async getOrderStatus(
    @Identity() userId: string,
    @Query('outTradeNo') outTradeNo: string
  ) {
    if (!userId) return { code: 401, msg: '未登录', data: null };
    if (!outTradeNo) return { code: 400, msg: 'outTradeNo is required', data: null };

    const order = await getOrder(outTradeNo);

    // 防越权：只能查询自己的订单
    if (!order || order.userId !== userId) {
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
