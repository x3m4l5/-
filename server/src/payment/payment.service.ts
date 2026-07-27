import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

// 微信支付配置（从环境变量读取，部署时在云托管控制台配置）
const WECHAT_PAY_CONFIG = {
  mchid: process.env.WECHAT_MCHID || '1748196955',
  appid: process.env.WECHAT_APPID || 'wx59ff44101d3bfb0e',
  serialNo: process.env.WECHAT_SERIAL_NO || '7AC85D5DDD1813F8B66411792E61C711753AE48B',
  apiV3Key: process.env.WECHAT_API_V3_KEY || 'dongguan9325729wenyinggongzuoshi',
  notifyUrl: process.env.WECHAT_NOTIFY_URL || 'https://express-0t0n-287362-8-1456585693.sh.run.tcloudbase.com/api/payment/notify',
};

// 商品价格配置
export const PRODUCT_PRICES = {
  single: { name: '单次解读', price: 3800, description: '单次详细解读报告' }, // 38元 = 3800分
  monthly: { name: '包月会员', price: 9800, description: '30天无限次解读' }, // 98元
  yearly: { name: '包年会员', price: 39800, description: '365天无限次解读' }, // 398元
};

export type ProductType = keyof typeof PRODUCT_PRICES;

interface CreateOrderParams {
  openid: string;
  productType: ProductType;
  outTradeNo: string;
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
  openid: string;
  productType: ProductType;
  amount: number;
  status: OrderStatus;
  createdAt: Date;
  paidAt?: Date;
}

// 用户权益
export interface UserBenefits {
  openid: string;
  membershipExpiry?: Date; // 会员到期时间
  interpretationCount?: number; // 剩余解读次数
  updatedAt: Date;
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private privateKey: string;
  
  // 内存存储（不依赖 MySQL/COS）
  private orders: Map<string, Order> = new Map();
  private userBenefits: Map<string, UserBenefits> = new Map();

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
   * 创建订单（保存到内存）
   */
  createOrderRecord(params: CreateOrderParams): Order {
    const { openid, productType, outTradeNo } = params;
    const product = PRODUCT_PRICES[productType];

    const order: Order = {
      outTradeNo,
      openid,
      productType,
      amount: product.price,
      status: OrderStatus.PENDING,
      createdAt: new Date(),
    };

    this.orders.set(outTradeNo, order);
    this.logger.log(`订单已创建：${outTradeNo}, 用户：${openid}, 商品：${product.name}`);
    
    return order;
  }

  /**
   * 更新订单状态为已支付
   */
  updateOrderStatus(outTradeNo: string): Order | null {
    const order = this.orders.get(outTradeNo);
    if (!order) {
      this.logger.warn(`订单不存在：${outTradeNo}`);
      return null;
    }

    order.status = OrderStatus.PAID;
    order.paidAt = new Date();
    this.orders.set(outTradeNo, order);
    this.logger.log(`订单已更新为已支付：${outTradeNo}`);
    
    return order;
  }

  /**
   * 发放用户权益（会员有效期/解读次数）
   */
  grantUserBenefits(openid: string, productType: ProductType): UserBenefits {
    const now = new Date();
    const benefits = this.userBenefits.get(openid) || {
      openid,
      updatedAt: now,
    };

    switch (productType) {
      case 'single':
        // 单次解读：增加 1 次解读次数
        benefits.interpretationCount = (benefits.interpretationCount || 0) + 1;
        this.logger.log(`用户 ${openid} 获得 1 次解读次数，当前剩余：${benefits.interpretationCount}`);
        break;

      case 'monthly':
        // 包月会员：30 天有效期
        benefits.membershipExpiry = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        benefits.interpretationCount = 999999; // 无限次
        this.logger.log(`用户 ${openid} 获得包月会员，有效期至：${benefits.membershipExpiry}`);
        break;

      case 'yearly':
        // 包年会员：365 天有效期
        benefits.membershipExpiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
        benefits.interpretationCount = 999999; // 无限次
        this.logger.log(`用户 ${openid} 获得包年会员，有效期至：${benefits.membershipExpiry}`);
        break;
    }

    benefits.updatedAt = now;
    this.userBenefits.set(openid, benefits);
    
    return benefits;
  }

  /**
   * 查询用户权益
   */
  getUserBenefits(openid: string): UserBenefits | null {
    return this.userBenefits.get(openid) || null;
  }

  /**
   * 检查用户是否有有效会员
   */
  hasActiveMembership(openid: string): boolean {
    const benefits = this.userBenefits.get(openid);
    if (!benefits || !benefits.membershipExpiry) {
      return false;
    }
    return benefits.membershipExpiry > new Date();
  }

  /**
   * 消耗一次解读次数
   */
  consumeInterpretation(openid: string): boolean {
    const benefits = this.userBenefits.get(openid);
    if (!benefits) {
      return false;
    }

    // 会员用户无限次
    if (this.hasActiveMembership(openid)) {
      return true;
    }

    // 按次计费用户
    if (benefits.interpretationCount && benefits.interpretationCount > 0) {
      benefits.interpretationCount--;
      benefits.updatedAt = new Date();
      this.userBenefits.set(openid, benefits);
      return true;
    }

    return false;
  }

  /**
   * 创建微信支付订单
   */
  async createOrder(params: CreateOrderParams) {
    const { openid, productType, outTradeNo } = params;
    const product = PRODUCT_PRICES[productType];

    if (!product) {
      throw new Error('Invalid product type');
    }

    // 保存订单到内存
    this.createOrderRecord(params);

    // 构建请求参数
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
      payer: {
        openid: openid,
      },
    };

    this.logger.log(`Creating order: ${outTradeNo}, product: ${product.name}, price: ${product.price}`);

    // 调用微信支付下单 API
    const prepayId = await this.callWechatPayAPI(requestBody);
    
    // 生成前端支付所需签名
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonceStr = this.generateNonceStr();
    const packageStr = `prepay_id=${prepayId}`;
    
    const paySign = this.generatePaySign(timestamp, nonceStr, packageStr);

    return {
      timeStamp: timestamp,
      nonceStr: nonceStr,
      package: packageStr,
      signType: 'RSA',
      paySign: paySign,
    };
  }

  /**
   * 调用微信支付下单 API
   */
  private async callWechatPayAPI(requestBody: any): Promise<string> {
    const url = 'https://api.mch.weixin.qq.com/v3/pay/transactions/jsapi';
    const bodyStr = JSON.stringify(requestBody);
    
    // 生成签名
    const method = 'POST';
    const urlPath = '/v3/pay/transactions/jsapi';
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
    this.logger.log(`微信支付下单成功: prepay_id=${result.prepay_id}`);
    
    return result.prepay_id;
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
   */
  verifyNotifySign(headers: any, body: string): boolean {
    const timestamp = headers['wechatpay-timestamp'];
    const nonce = headers['wechatpay-nonce'];
    const signature = headers['wechatpay-signature'];
    
    const signMessage = `${timestamp}\n${nonce}\n${body}\n`;
    
    // 使用微信支付平台公钥验证（需要下载平台证书）
    // 这里简化处理，实际需要获取平台证书公钥
    // TODO: 实现完整的签名验证
    
    this.logger.log(`验证回调签名: timestamp=${timestamp}, nonce=${nonce}`);
    return true; // 暂时返回 true，需要实现完整验证
  }

  /**
   * 解密回调数据
   */
  decryptNotifyData(resource: any): any {
    const { algorithm, ciphertext, nonce, associated_data } = resource;
    
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      WECHAT_PAY_CONFIG.apiV3Key,
      nonce
    );
    
    decipher.setAAD(Buffer.from(associated_data));
    decipher.setAuthTag(Buffer.from(ciphertext.slice(-24), 'base64'));
    
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(ciphertext.slice(0, -24), 'base64')),
      decipher.final(),
    ]);
    
    return JSON.parse(decrypted.toString('utf8'));
  }
}
