import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

// 微信支付配置
const WECHAT_PAY_CONFIG = {
  mchid: '1748196955', // 商户号
  appid: 'wx_appid', // 小程序 AppID（需要替换为实际值）
  serialNo: '7AC85D5DDD1813F8B66411792E61C711753AE48B', // 证书序列号
  apiV3Key: 'dongguan9325729wenyinggongzuoshi', // APIv3 密钥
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

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  /**
   * 创建微信支付订单
   */
  async createOrder(params: CreateOrderParams) {
    const { openid, productType, outTradeNo } = params;
    const product = PRODUCT_PRICES[productType];

    if (!product) {
      throw new Error('Invalid product type');
    }

    // 构建请求参数
    const requestBody = {
      appid: WECHAT_PAY_CONFIG.appid,
      mchid: WECHAT_PAY_CONFIG.mchid,
      description: product.description,
      out_trade_no: outTradeNo,
      notify_url: 'https://your-domain.com/api/payment/notify', // 需要替换为实际域名
      amount: {
        total: product.price,
        currency: 'CNY',
      },
      payer: {
        openid: openid,
      },
    };

    this.logger.log(`Creating order: ${outTradeNo}, product: ${product.name}, price: ${product.price}`);

    // TODO: 实际调用微信支付 API
    // 这里需要：
    // 1. 使用商户私钥签名请求
    // 2. 调用微信支付下单 API
    // 3. 返回预支付交易会话标识 prepay_id
    // 4. 生成前端调起支付所需的签名

    // 模拟返回（实际需要调用微信 API）
    const prepayId = `wx_prepay_${Date.now()}`;
    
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
   * 验证微信支付回调签名
   */
  verifyNotifySign(headers: any, body: any): boolean {
    // TODO: 实现签名验证逻辑
    // 1. 从 headers 获取 Wechatpay-Signature、Wechatpay-Timestamp、Wechatpay-Nonce、Wechatpay-Serial
    // 2. 使用微信平台证书验证签名
    // 3. 解密 body 中的 resource 字段获取实际数据
    
    this.logger.log('Verifying notify signature...');
    return true; // 暂时返回 true，实际需要验证
  }

  /**
   * 解密回调通知数据
   */
  decryptNotifyData(resource: any) {
    const { algorithm, ciphertext, nonce, associated_data } = resource;
    
    // 使用 APIv3 密钥解密
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      WECHAT_PAY_CONFIG.apiV3Key,
      Buffer.from(nonce)
    );
    decipher.setAAD(Buffer.from(associated_data));
    
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(ciphertext, 'base64')),
      decipher.final(),
    ]);

    return JSON.parse(decrypted.toString());
  }

  /**
   * 生成随机字符串
   */
  private generateNonceStr(length = 32): string {
    return crypto.randomBytes(length).toString('hex').slice(0, length);
  }

  /**
   * 生成支付签名
   */
  private generatePaySign(timestamp: string, nonceStr: string, packageStr: string): string {
    // 签名内容：appid + 时间戳 + 随机字符串 + prepay_id
    const signStr = `${WECHAT_PAY_CONFIG.appid}\n${timestamp}\n${nonceStr}\n${packageStr}\n`;
    
    // TODO: 使用商户私钥签名
    // 这里需要加载商户私钥文件进行签名
    // const sign = crypto.createSign('RSA-SHA256');
    // sign.update(signStr);
    // return sign.sign(privateKey, 'base64');
    
    // 模拟返回
    return crypto.createHash('sha256').update(signStr).digest('base64');
  }
}
