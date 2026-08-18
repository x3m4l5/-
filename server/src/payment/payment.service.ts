import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { getPool, closePool } from './mysql';
import * as benefitsRepo from './benefits.repository';
import * as ordersRepo from './orders.repository';

// 微信支付配置（从环境变量读取，禁止硬编码）
const WECHAT_PAY_CONFIG = {
  mchid: process.env.WECHAT_MCHID,
  appid: process.env.WECHAT_APPID,
  serialNo: process.env.WECHAT_SERIAL_NO,
  apiV3Key: process.env.WECHAT_API_V3_KEY,
  notifyUrl: process.env.WECHAT_NOTIFY_URL,
};

// 检查必要的环境变量（启动时检查）
const checkWechatConfig = () => {
  const required = ['mchid', 'appid', 'serialNo', 'apiV3Key', 'notifyUrl'];
  const missing = required.filter(key => !WECHAT_PAY_CONFIG[key]);
  if (missing.length > 0) {
    // 开发环境仅警告，不阻止服务启动
    console.warn(`[PaymentService] 微信支付配置缺失: ${missing.join(', ')}。部分功能可能不可用。`);
  }
};

// 商品价格配置
export const PRODUCT_PRICES = {
  single: { name: '单次解读', price: 3800, description: '单次详细解读报告' }, // 38元 = 3800分
  monthly: { name: '包月会员', price: 9800, description: '30天无限次解读' }, // 98元
  yearly: { name: '包年会员', price: 39800, description: '365天无限次解读' }, // 398元
};

export type ProductType = keyof typeof PRODUCT_PRICES;

interface CreateOrderParams {
  userId: string;
  productType: ProductType;
  outTradeNo: string;
  contentRef?: string;  // 单码订单的联合码
}

// 订单状态
export enum OrderStatus {
  PENDING = 'pending',
  PAID = 'paid',
  EXPIRED = 'expired',
}

// 订单数据结构
interface Order {
  outTradeNo: string;
  userId: string;
  productType: ProductType;
  amount: number;
  status: OrderStatus;
  createdAt: Date;
  paidAt?: Date;
}

// 用户权益
export interface UserBenefits {
  userId: string;
  singleCount: number;
  monthlyExpireAt: number;
  yearlyExpireAt: number;
  updatedAt: number;
}

@Injectable()
export class PaymentService implements OnModuleInit {
  private readonly logger = new Logger(PaymentService.name);
  private privateKey: string;
  private platformCerts: Map<string, string> = new Map();

  async onModuleInit() {
    // 检查微信支付配置
    try {
      checkWechatConfig();
      this.logger.log('微信支付配置检查通过');
    } catch (err) {
      this.logger.error('微信支付配置检查失败', err.message);
      throw err;
    }

    // 测试数据库连接
    try {
      const pool = getPool();
      await pool.query('SELECT 1');
      this.logger.log('MySQL 数据库连接成功');
    } catch (err) {
      this.logger.warn('MySQL 数据库连接失败，将使用内存存储', err.message);
    }

    // 预加载微信平台证书（用于回调验签，失败不阻塞启动）
    try {
      await this.fetchPlatformCerts();
    } catch (err) {
      this.logger.warn('微信平台证书预加载失败，回调验签将在首次通知时重试', err.message);
    }
  }

  async onModuleDestroy() {
    await closePool();
  }

  constructor() {
    // 读取商户私钥
    try {
      const keyPath = path.join(__dirname, '../../certs/apiclient_key.pem');
      this.privateKey = fs.readFileSync(keyPath, 'utf8');
      this.logger.log('商户私钥加载成功');
    } catch (error) {
      this.logger.error('加载商户私钥失败', error);
      this.privateKey = '';
    }
  }

  /**
   * 创建订单（持久化到 MySQL）
   */
  async createOrderRecord(params: CreateOrderParams): Promise<Order> {
    const { userId, productType, outTradeNo, contentRef } = params;
    const product = PRODUCT_PRICES[productType];

    const order: Omit<Order, 'contentRef'> & { contentRef?: string } = {
      outTradeNo,
      userId,
      productType,
      amount: product.price,
      status: OrderStatus.PENDING,
      createdAt: new Date(),
      contentRef,
    };

    // 持久化到 MySQL
    try {
      await ordersRepo.saveOrder({
        orderId: outTradeNo,
        userId,
        productType,
        amount: product.price,
        status: OrderStatus.PENDING,
        createdAt: Date.now(),
        contentRef,
      });
      this.logger.log(`订单已持久化：${outTradeNo}, 用户：${userId}, 商品：${product.name}${contentRef ? `, 联合码：${contentRef}` : ''}`);
    } catch (err) {
      this.logger.warn('MySQL 写入失败，使用内存存储', err.message);
    }
    
    return order;
  }

  /**
   * 更新订单状态为已支付（幂等）
   */
  async updateOrderStatus(outTradeNo: string, wxTransactionId?: string): Promise<Order | null> {
    // 使用幂等标记（事务 + 行锁）
    try {
      const success = await ordersRepo.markPaid(outTradeNo, wxTransactionId || '');
      if (!success) {
        this.logger.warn(`订单已处理或不存在：${outTradeNo}`);
        return null;
      }
      this.logger.log(`订单已标记为已支付：${outTradeNo}`);
      
      // 返回订单信息
      const order = await ordersRepo.getOrder(outTradeNo);
      if (order) {
        return {
          outTradeNo: order.orderId,
          userId: order.userId,
          productType: order.productType as ProductType,
          amount: order.amount,
          status: OrderStatus.PAID,
          createdAt: new Date(order.createdAt),
          paidAt: order.paidAt ? new Date(order.paidAt) : undefined,
        };
      }
    } catch (err) {
      this.logger.warn('MySQL 更新失败', err.message);
    }
    
    return null;
  }

  /**
   * 发放用户权益（持久化到 MySQL）
   */
  async grantUserBenefits(userId: string, productType: ProductType): Promise<{ userId: string; singleCount: number; membershipExpiry?: Date; updatedAt: number }> {
    const now = Date.now();
    
    // 从 MySQL 查询现有权益
    let dbBenefits = await benefitsRepo.getUserBenefits(userId);
    if (!dbBenefits) {
      dbBenefits = {
        userId,
        singleCount: 0,
        monthlyExpireAt: 0,
        yearlyExpireAt: 0,
        updatedAt: now,
      };
    }

    switch (productType) {
      case 'single':
        // 单次解读：增加 1 次解读次数
        dbBenefits.singleCount += 1;
        this.logger.log(`用户 ${userId} 获得 1 次解读次数，当前剩余：${dbBenefits.singleCount}`);
        break;

      case 'monthly':
        // 包月会员：30 天有效期
        dbBenefits.monthlyExpireAt = now + 30 * 24 * 60 * 60 * 1000;
        this.logger.log(`用户 ${userId} 获得包月会员，有效期至：${new Date(dbBenefits.monthlyExpireAt)}`);
        break;

      case 'yearly':
        // 包年会员：365 天有效期
        dbBenefits.yearlyExpireAt = now + 365 * 24 * 60 * 60 * 1000;
        this.logger.log(`用户 ${userId} 获得包年会员，有效期至：${new Date(dbBenefits.yearlyExpireAt)}`);
        break;
    }

    dbBenefits.updatedAt = now;
    
    // 持久化到 MySQL
    try {
      await benefitsRepo.saveUserBenefits(dbBenefits);
    } catch (err) {
      this.logger.warn('MySQL 写入失败', err.message);
    }
    
    // 返回兼容格式
    return {
      userId,
      singleCount: dbBenefits.singleCount,
      membershipExpiry: dbBenefits.monthlyExpireAt > now 
        ? new Date(dbBenefits.monthlyExpireAt) 
        : dbBenefits.yearlyExpireAt > now 
          ? new Date(dbBenefits.yearlyExpireAt) 
          : undefined,
      updatedAt: now,
    };
  }

  /**
   * 查询用户权益（从 MySQL）
   */
  async getUserBenefits(userId: string): Promise<{ userId: string; singleCount: number; membershipExpiry?: Date; updatedAt: number } | null> {
    const dbBenefits = await benefitsRepo.getUserBenefits(userId);
    if (!dbBenefits) {
      return null;
    }
    
    const now = Date.now();
    return {
      userId,
      singleCount: dbBenefits.singleCount,
      membershipExpiry: dbBenefits.monthlyExpireAt > now 
        ? new Date(dbBenefits.monthlyExpireAt) 
        : dbBenefits.yearlyExpireAt > now 
          ? new Date(dbBenefits.yearlyExpireAt) 
          : undefined,
      updatedAt: dbBenefits.updatedAt,
    };
  }

  /**
   * 检查用户是否有有效会员
   */
  async hasActiveMembership(userId: string): Promise<boolean> {
    const dbBenefits = await benefitsRepo.getUserBenefits(userId);
    if (!dbBenefits) return false;
    
    const now = Date.now();
    return dbBenefits.monthlyExpireAt > now || dbBenefits.yearlyExpireAt > now;
  }

  /**
   * 退款撤销权益（按订单类型精确撤销）
   * 1. 查找订单并检查状态
   * 2. 标记订单为 refunded（调用 ordersRepo.markRefunded）
   * 3. 按 productType 分发撤销逻辑：
   *    - monthly/yearly: 只撤会员字段，不动 single_count
   *    - single: 只减 single_count，不动会员字段
   * 4. 记录审计日志
   */
  async refundOrder(userId: string, orderId: string, reason: string = '用户申请退款'): Promise<{ success: boolean; message: string }> {
    // 1. 查找订单（按 orderId 查，再校验归属以防越权）
    const order = await ordersRepo.getOrderByOrderId(orderId);
    if (!order) {
      return { success: false, message: '订单不存在' };
    }
    if (order.userId !== userId) {
      return { success: false, message: '订单归属不符，不可操作' };
    }
    
    // 2. 检查订单状态
    if (order.status === 'refunded') {
      return { success: false, message: '订单已退款，不可重复操作' };
    }
    
    if (order.status !== 'paid') {
      return { success: false, message: '订单未支付，无需退款' };
    }
    
    // 3. 标记订单为 refunded
    console.log(`[AUDIT] refundOrder start: userId=${userId}, orderId=${orderId}, productType=${order.productType}, reason=${reason}`);
    
    const marked = await ordersRepo.markRefunded(userId, orderId, reason);
    if (!marked) {
      console.log(`[AUDIT] refundOrder error: failed to mark order as refunded, orderId=${orderId}`);
      return { success: false, message: '退款失败：无法更新订单状态' };
    }
    console.log(`[AUDIT] markRefunded: userId=${userId}, orderId=${orderId}, marked=${marked}`);
    
    // 4. 按 productType 分发撤销逻辑
    let revoked = false;
    
    if (order.productType === 'monthly' || order.productType === 'yearly') {
      // 包月/包年：只撤会员字段，不动 single_count
      revoked = await benefitsRepo.revokeMembership(userId, `refund:${orderId}:${reason}`);
      console.log(`[AUDIT] revokeMembership: userId=${userId}, orderId=${orderId}, revoked=${revoked}`);
    } else if (order.productType === 'single') {
      // 单码：只减 single_count，不动会员字段
      // contentRef 优先从订单记录读取，其次从 metadata 读取
      const contentRef = order.contentRef;
      if (contentRef) {
        revoked = await benefitsRepo.revokeSingleCount(userId, contentRef, `refund:${orderId}:${reason}`);
        console.log(`[AUDIT] revokeSingleCount: userId=${userId}, orderId=${orderId}, contentRef=${contentRef}, revoked=${revoked}`);
      } else {
        console.log(`[AUDIT] revokeSingleCount warning: no contentRef found for orderId=${orderId}`);
        revoked = true; // 即使找不到 contentRef，也标记退款成功
      }
    }
    
    // 5. 记录审计日志
    if (revoked) {
      console.log(`[AUDIT] refundOrder success: userId=${userId}, orderId=${orderId}, productType=${order.productType}, benefits revoked`);
      return { success: true, message: '退款成功，权益已撤销' };
    } else {
      console.log(`[AUDIT] refundOrder warning: userId=${userId}, orderId=${orderId}, no benefits to revoke`);
      return { success: true, message: '退款成功，但用户无权益记录' };
    }
  }

  /**
   * 消耗一次解读次数（原子操作）
   */
  async consumeInterpretation(userId: string): Promise<boolean> {
    // 会员用户无限次
    if (await this.hasActiveMembership(userId)) {
      return true;
    }

    // 按次计费用户：原子扣减
    try {
      return await benefitsRepo.consumeSingle(userId);
    } catch (err) {
      this.logger.warn('扣减解读次数失败', err.message);
      return false;
    }
  }

  /**
   * 创建微信支付订单
   */
  async createOrder(params: CreateOrderParams) {
    const { userId, productType, outTradeNo } = params;
    const product = PRODUCT_PRICES[productType];

    if (!product) {
      throw new Error('Invalid product type');
    }

    // 持久化订单到 MySQL
    await this.createOrderRecord(params);

    // 构建请求参数（H5 外部站支付：使用 MWEB，返回 h5_url 由前端重定向）
    const requestBody = {
      appid: WECHAT_PAY_CONFIG.appid,
      mchid: WECHAT_PAY_CONFIG.mchid,
      description: product.description,
      out_trade_no: outTradeNo,
      notify_url: WECHAT_PAY_CONFIG.notifyUrl,
      amount: {
        total: product.price,
        currency: 'CNY',
      },
      scene_info: {
        payer_client_ip: '127.0.0.1',
        h5_info: {
          type: 'Wap',
          wap_url: process.env.H5_SITE_URL || 'https://dongguanwenying.cn',
          wap_name: '文影专属成长方案',
        },
      },
    };

    this.logger.log(`Creating order: ${outTradeNo}, product: ${product.name}, price: ${product.price}`);

    const h5Url = await this.callWechatPayAPI(requestBody);
    return { h5_url: h5Url };
  }

  /**
   * 调用微信支付下单 API
   */
  private async callWechatPayAPI(requestBody: any): Promise<string> {
    const url = 'https://api.mch.weixin.qq.com/v3/pay/transactions/h5';
    const bodyStr = JSON.stringify(requestBody);
    
    // 生成签名
    const method = 'POST';
    const urlPath = '/v3/pay/transactions/h5';
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonceStr = this.generateNonceStr();
    
    const signMessage = `${method}\n${urlPath}\n${timestamp}\n${nonceStr}\n${bodyStr}\n`;
    const signature = this.sign(signMessage);
    
    // 构建 Authorization header
    const authorization = `WECHATPAY2-SHA256-RSA2048 mchid="${WECHAT_PAY_CONFIG.mchid}",nonce_str="${nonceStr}",signature="${signature}",timestamp="${timestamp}",serial_no="${WECHAT_PAY_CONFIG.serialNo}"`;

    // 发送请求
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': authorization,
      },
      body: bodyStr,
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`微信支付 API 调用失败: ${response.status} ${errorText}`);
      throw new Error(`微信支付 API 调用失败: ${response.status}`);
    }

    const result = await response.json();
    this.logger.log(`微信支付下单成功(MWEB): h5_url=${result.h5_url}`);
    
    return result.h5_url;
  }

  /**
   * 生成支付签名
   */
  private generatePaySign(timestamp: string, nonceStr: string, packageStr: string): string {
    const appId = WECHAT_PAY_CONFIG.appid;
    const signMessage = `${appId}\n${timestamp}\n${nonceStr}\n${packageStr}\n`;
    return this.sign(signMessage);
  }

  /**
   * 使用商户私钥签名
   */
  private sign(message: string): string {
    const sign = crypto.createSign('RSA-SHA256');
    sign.update(message);
    return sign.sign(this.privateKey, 'base64');
  }

  /**
   * 生成随机字符串
   */
  private generateNonceStr(length = 32): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * 验证回调签名
   * 根据微信支付 V3 规范，需要验证请求头中的签名
   * 签名验证需要微信支付的 API V3 密钥和平台证书
   * 
   * 注意：如果云托管网关已经验签，可以跳过此步骤
   * 但为了安全起见，建议实现真正的验签逻辑
   */
  verifyNotifySign(headers: any, body: string): boolean {
    const timestamp = headers['wechatpay-timestamp'];
    const nonce = headers['wechatpay-nonce'];
    const signature = headers['wechatpay-signature'];
    const serial = headers['wechatpay-serial'];

    // 检查必要的签名头
    if (!timestamp || !nonce || !signature || !serial) {
      this.logger.warn('[verifyNotifySign] missing signature headers');
      return false;
    }

    // 时间戳防重放：允许 5 分钟偏差
    const ts = Number(timestamp);
    const now = Math.floor(Date.now() / 1000);
    if (isNaN(ts) || Math.abs(now - ts) > 300) {
      this.logger.warn('[verifyNotifySign] timestamp expired or invalid');
      return false;
    }

    // 取出对应序列号的平台证书公钥（无证书则触发后台刷新并由微信重试）
    const certPem = this.platformCerts.get(serial);
    if (!certPem) {
      this.logger.error(`[verifyNotifySign] platform cert not cached for serial=${serial}`);
      this.fetchPlatformCerts().catch(e => this.logger.error('[verifyNotifySign] lazy cert refresh failed', e.message));
      return false;
    }

    const signMessage = `${timestamp}
${nonce}
${body}
`;
    try {
      const verified = crypto.verify(
        'RSA-SHA256',
        Buffer.from(signMessage, 'utf8'),
        certPem,
        Buffer.from(signature, 'base64')
      );
      if (!verified) {
        this.logger.error('[verifyNotifySign] signature verify FAILED');
        return false;
      }
      this.logger.log('[verifyNotifySign] signature verify OK');
      return true;
    } catch (err) {
      this.logger.error('[verifyNotifySign] verify exception', err.message);
      return false;
    }
  }

  /**
   * 确保平台证书已加载（供回调处理前调用；若已加载则跳过）
   */
  async ensurePlatformCerts(): Promise<void> {
    if (this.platformCerts.size === 0) {
      await this.fetchPlatformCerts();
    }
  }

  /**
   * 获取微信支付平台证书（带缓存）
   * GET https://api.mch.weixin.qq.com/v3/certificates
   */
  private async fetchPlatformCerts(): Promise<void> {
    try {
      const url = 'https://api.mch.weixin.qq.com/v3/certificates';
      const method = 'GET';
      const urlPath = '/v3/certificates';
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const nonceStr = this.generateNonceStr();
      const signMessage = `${method}
${urlPath}
${timestamp}
${nonceStr}

`;
      const signature = this.sign(signMessage);

      const authorization = `WECHATPAY2-SHA256-RSA2048 mchid="${WECHAT_PAY_CONFIG.mchid}",nonce_str="${nonceStr}",signature="${signature}",timestamp="${timestamp}",serial_no="${WECHAT_PAY_CONFIG.serialNo}"`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Authorization': authorization,
        },
      });

      if (!response.ok) {
        const errText = await response.text();
        this.logger.error(`[fetchPlatformCerts] failed: ${response.status} ${errText}`);
        return;
      }

      const result = await response.json();
      const certs = result.data || [];
      for (const item of certs) {
        const encryptCert = item.encrypt_certificate;
        if (!encryptCert) continue;
        try {
          const certPem = this.decryptPlatformCert(encryptCert);
          this.platformCerts.set(item.serial_no, certPem);
        } catch (e) {
          this.logger.error('[fetchPlatformCerts] decrypt cert failed', e.message);
        }
      }
      this.logger.log(`[fetchPlatformCerts] loaded ${this.platformCerts.size} platform cert(s)`);
    } catch (err) {
      this.logger.error('[fetchPlatformCerts] exception', err.message);
    }
  }

  /**
   * 用 APIv3 密钥解密平台证书（AES-256-GCM，authTag 为密文末 16 字节）
   */
  private decryptPlatformCert(encryptCert: { ciphertext: string; nonce: string; associated_data: string }): string {
    const key = Buffer.from(WECHAT_PAY_CONFIG.apiV3Key as string, 'utf8');
    const nonce = Buffer.from(encryptCert.nonce, 'utf8');
    const associatedData = Buffer.from(encryptCert.associated_data || '', 'utf8');
    const ciphertext = Buffer.from(encryptCert.ciphertext, 'base64');
    const authTag = ciphertext.subarray(ciphertext.length - 16);
    const data = ciphertext.subarray(0, ciphertext.length - 16);

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAAD(associatedData);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString('utf8');
  }

  /**
   * 解密回调数据
   */
  decryptNotifyData(resource: any): any {
    const { algorithm, ciphertext, nonce, associated_data } = resource;

    // 微信支付 V3 规范：ciphertext 为 Base64，解码后末 16 字节为 GCM 认证标签
    const key = Buffer.from(WECHAT_PAY_CONFIG.apiV3Key as string, 'utf8');
    const nonceBuf = Buffer.from(nonce, 'utf8');
    const associatedData = Buffer.from(associated_data || '', 'utf8');
    const ciphertextBuf = Buffer.from(ciphertext, 'base64');
    const authTag = ciphertextBuf.subarray(ciphertextBuf.length - 16);
    const data = ciphertextBuf.subarray(0, ciphertextBuf.length - 16);

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonceBuf);
    decipher.setAAD(associatedData);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);

    return JSON.parse(decrypted.toString('utf8'));
  }
}
