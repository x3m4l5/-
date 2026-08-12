import { Controller, Post, Get, Body, Headers, HttpCode, HttpStatus, Logger, Query } from '@nestjs/common';
import { PaymentService, ProductType, PRODUCT_PRICES } from './payment.service';
import { getOrder, isContentRefRefunded } from './orders.repository';
import * as benefitsRepo from './benefits.repository';
import { Identity, resolveUserKey } from '@/auth/identity.decorator';

@Controller('payment')
export class PaymentController {
  private readonly logger = new Logger(PaymentController.name);

  constructor(private readonly paymentService: PaymentService) {}

  /**
   * 创建支付订单
   * POST /api/payment/create-order
   * 身份统一走 @Identity()（小程序取 openid，H5 取 JWT）
   */
  @Post('create-order')
  async createOrder(
    @Identity() identity: Identity | null,
    @Body() body: { productType: ProductType; contentRef?: string }
  ) {
    const openid = resolveUserKey(identity);
    if (!openid) {
      return { code: 401, msg: 'unauthorized', data: null };
    }
    const { productType, contentRef } = body;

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
          price: PRODUCT_PRICES[productType].price / 100,
          ...payParams,
        },
      };
    } catch (error) {
      this.logger.error('Create order failed:', error);
      return { code: 500, msg: error.message || 'Create order failed', data: null };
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
      const isValid = this.paymentService.verifyNotifySign(headers, body);
      if (!isValid) {
        this.logger.warn('Invalid notify signature');
        return { code: 'FAIL', message: 'Invalid signature' };
      }

      const decryptedData = this.paymentService.decryptNotifyData(body.resource);
      this.logger.log('Decrypted notify data:', JSON.stringify(decryptedData));

      const { out_trade_no, trade_state } = decryptedData;
      if (trade_state === 'SUCCESS') {
        const order = await this.paymentService.updateOrderStatus(out_trade_no, decryptedData.transaction_id);
        if (order) {
          const benefits = await this.paymentService.grantUserBenefits(order.openid, order.productType);
          this.logger.log(`Payment success for order: ${out_trade_no}, benefits granted:`, JSON.stringify(benefits));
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
   * 查询商品价格（供前端展示）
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
  async getUserBenefits(@Identity() identity: Identity | null) {
    const openid = resolveUserKey(identity);
    if (!openid) {
      return { code: 401, msg: 'unauthorized', data: null };
    }
    const benefits = await this.paymentService.getUserBenefits(openid);
    return { code: 200, msg: 'success', data: benefits };
  }

  /**
   * 查询会员状态（用于回看判定）
   * GET /api/payment/benefits/status
   */
  @Get('benefits/status')
  async getBenefitsStatus(@Identity() identity: Identity | null) {
    const openid = resolveUserKey(identity);
    if (!openid) {
      return { code: 401, msg: 'unauthorized', data: null };
    }
    const status = await benefitsRepo.getMembershipStatus(openid);
    return { code: 200, msg: 'success', data: status };
  }

  /**
   * 退款撤销权益（管理员接口，必须带管理员令牌）
   * POST /api/payment/refund
   * 鉴权：① @Identity() 操作者身份；② x-admin-token 命中 ADMIN_API_TOKENS 其一
   * （去掉了原"仅靠网关 openid 即放行"的硬编码鉴权漏洞）
   */
  @Post('refund')
  async refundOrder(
    @Identity() identity: Identity | null,
    @Headers('x-admin-token') adminToken: string,
    @Body() body: { orderId: string; reason?: string }
  ) {
    const { orderId, reason } = body;

    // RBAC：管理员令牌校验（令牌来自环境变量 ADMIN_API_TOKENS，逗号分隔）
    const adminTokens = (process.env.ADMIN_API_TOKENS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!adminToken || !adminTokens.includes(adminToken)) {
      this.logger.warn('[Refund] rejected: missing/invalid admin token');
      return { code: 403, msg: 'forbidden: admin token required', data: null };
    }

    const openid = resolveUserKey(identity); // 记录操作者，便于审计
    if (!openid) {
      return { code: 401, msg: 'unauthorized', data: null };
    }
    if (!orderId) {
      return { code: 400, msg: 'orderId is required', data: null };
    }

    const result = await this.paymentService.refundOrder(openid, orderId, reason);
    return { code: result.success ? 200 : 400, msg: result.message, data: result };
  }

  /**
   * 查询指定联合码是否已退款（用于前端回看判定）
   */
  @Get('order/refund-status')
  async getRefundStatus(
    @Identity() identity: Identity | null,
    @Query('contentRef') contentRef: string
  ) {
    const openid = resolveUserKey(identity);
    if (!openid) return { code: 401, msg: 'unauthorized', data: null };
    if (!contentRef) return { code: 400, msg: 'contentRef is required', data: null };

    const isRefunded = await isContentRefRefunded(openid, contentRef);
    return { code: 0, msg: 'success', data: { isRefunded } };
  }

  /**
   * 查询订单支付状态（用于前端轮询确认支付结果）
   * GET /api/payment/order/status?outTradeNo=xxx
   */
  @Get('order/status')
  async getOrderStatus(
    @Identity() identity: Identity | null,
    @Query('outTradeNo') outTradeNo: string
  ) {
    const openid = resolveUserKey(identity);
    if (!openid) return { code: 401, msg: 'unauthorized', data: null };
    if (!outTradeNo) return { code: 400, msg: 'outTradeNo is required', data: null };

    const order = await getOrder(outTradeNo);
    if (!order || order.openid !== openid) {
      return { code: 404, msg: 'order not found', data: null };
    }
    return {
      code: 200,
      msg: 'success',
      data: {
        outTradeNo: order.orderId,
        status: order.status,
        paidAt: order.paidAt,
        productType: order.productType,
        contentRef: order.contentRef,
      },
    };
  }
}
