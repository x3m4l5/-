import {
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';

/**
 * @Admin() —— 校验管理员令牌（Bearer <ADMIN_API_TOKENS 之一>）。
 * ADMIN_API_TOKENS 为云托管环境变量，逗号分隔多个令牌（已配置）。
 * 仅用于退款等后台操作。
 */
export const Admin = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): boolean => {
    const req = ctx.switchToHttp().getRequest();
    const auth = (req.headers['authorization'] as string) || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) throw new UnauthorizedException('未登录');
    const allowed = (process.env.ADMIN_API_TOKENS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!allowed.includes(token)) {
      throw new ForbiddenException('无管理员权限');
    }
    return true;
  }
);
