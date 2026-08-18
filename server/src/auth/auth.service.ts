import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as usersRepo from './users.repository';
import { signJwt } from './jwt.util';

export interface AuthResult {
  loginId: string;
  token: string;
}

@Injectable()
export class AuthService {
  /**
   * 注册：系统生成专属ID，密码加盐哈希存储。
   * 返回专属ID + JWT，前端展示专属ID并保存 JWT。
   */
  async register(password: string, displayName: string | null): Promise<AuthResult> {
    if (!password || password.length < 6) {
      throw new UnauthorizedException('密码至少 6 位');
    }
    const { id, loginId } = await usersRepo.createUser(password, displayName);
    const token = signJwt({ sub: String(id), loginId });
    return { loginId, token };
  }

  /**
   * 登录：专属ID + 密码。
   */
  async login(loginId: string, password: string): Promise<AuthResult> {
    if (!loginId || !password) {
      throw new UnauthorizedException('请输入专属ID和密码');
    }
    const user = await usersRepo.findByLoginId(loginId.trim());
    if (!user || !usersRepo.verifyPassword(password, user.password_hash)) {
      throw new UnauthorizedException('专属ID或密码错误');
    }
    const token = signJwt({ sub: String(user.id), loginId: user.login_id });
    return { loginId: user.login_id, token };
  }
}
