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

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private privateKey: string;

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
