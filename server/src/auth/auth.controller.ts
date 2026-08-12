import { Controller, Post, Body, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { signJwt } from './jwt.util';

/**
 * H5 外部站登录：用 deviceId 换取 JWT。
 * 说明：MVP 用设备匿名令牌（零新平台注册、任意浏览器可用）。
 * 后续可改成微信开放平台 OAuth / 手机号，只改这里，控制器不动（已用 @Identity 抽象）。
 */
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  @Post('h5-login')
  @HttpCode(HttpStatus.OK)
  async h5Login(@Body() body: { deviceId?: string }) {
    const deviceId = body?.deviceId;
    if (!deviceId || deviceId.length < 8) {
      return { code: 400, msg: 'deviceId required (>=8 chars)', data: null };
    }

    // 7 天有效期
    const token = signJwt({ sub: deviceId, typ: 'h5' }, 60 * 60 * 24 * 7);
    this.logger.log(`[Auth] h5-login issued token for device=${deviceId.slice(0, 6)}***`);

    return {
      code: 200,
      msg: 'success',
      data: { token },
    };
  }
}
