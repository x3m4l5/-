/**
 * @Identity() 参数装饰器：统一抽取请求身份。
 * - 微信小程序：云托管网关注入 X-WX-OPENID → key = "wx:<openid>"
 * - H5 外部站：Authorization: Bearer <JWT> → key = "h5:<deviceId>"
 * 控制器拿到统一的 identity.key 作为用户标识，不再区分来源。
 */
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { verifyJwt } from './jwt.util';

export interface Identity {
  key: string;
  source: 'weapp' | 'h5';
}

/**
 * 还原存储用的用户键：
 * - 小程序：去掉 "wx:" 前缀，还原成原始 openid（兼容已存在的 MySQL 权益数据）
 * - H5：保留 "h5:<deviceId>" 作为独立键
 * 控制器/服务统一拿这个键当"用户标识"存取权益。
 */
export function resolveUserKey(identity: Identity | null): string | null {
  if (!identity) return null;
  if (identity.source === 'weapp') {
    return identity.key.startsWith('wx:') ? identity.key.slice(3) : identity.key;
  }
  return identity.key;
}

export const Identity = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): Identity | null => {
    const req = ctx.switchToHttp().getRequest();

    // 1. 小程序：网关注入 openid（最可信）
    const openid = req.headers['x-wx-openid'];
    if (openid) {
      return { key: `wx:${openid}`, source: 'weapp' };
    }

    // 2. H5：Bearer JWT
    const auth = req.headers['authorization'];
    if (auth && typeof auth === 'string' && auth.startsWith('Bearer ')) {
      try {
        const payload = verifyJwt(auth.slice(7));
        return { key: `h5:${payload.sub}`, source: 'h5' };
      } catch {
        return null;
      }
    }

    return null;
  }
);
