import { Controller, Post, Body, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { Identity } from './identity.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * 注册：系统分配专属ID
   * POST /api/auth/register
   * body: { password: string, displayName?: string }
   */
  @Post('register')
  async register(@Body() body: { password?: string; displayName?: string }) {
    const { loginId, token } = await this.authService.register(
      body.password || '',
      body.displayName || null
    );
    return { code: 200, msg: 'success', data: { loginId, token } };
  }

  /**
   * 登录：专属ID + 密码
   * POST /api/auth/login
   * body: { loginId: string, password: string }
   */
  @Post('login')
  async login(@Body() body: { loginId?: string; password?: string }) {
    const { loginId, token } = await this.authService.login(
      body.loginId || '',
      body.password || ''
    );
    return { code: 200, msg: 'success', data: { loginId, token } };
  }

  /**
   * 获取当前登录信息
   * POST /api/auth/me  (需 Authorization: Bearer <token>)
   */
  @Post('me')
  async me(@Identity() userId: string) {
    if (!userId) throw new UnauthorizedException('未登录');
    return { code: 200, msg: 'success', data: { userId } };
  }
}
