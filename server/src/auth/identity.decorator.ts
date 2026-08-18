import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { verifyJwt } from './jwt.util';

/**
 * @Identity() —— 从 Authorization: Bearer <token> 解析出用户内部 id（user_id）。
 * 适用于 H5 外部站等无微信网关 X-WX-OPENID 注入的场景。
 */
export const Identity = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string => {
    const req = ctx.switchToHttp().getRequest();
    const auth = (req.headers['authorization'] as string) || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) throw new UnauthorizedException('未登录');
    const payload = verifyJwt(token);
    if (!payload) throw new UnauthorizedException('登录已过期，请重新登录');
    return payload.sub;
  }
);
