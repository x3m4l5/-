import { Controller, Post, Body, Logger } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { getConfig } from './config.repository';
import * as benefitsRepo from './benefits.repository';
import { getPaidKnowledgeByCode } from './knowledge.service';
import { calculateLifeCode } from './numerology.service';
import { Identity, resolveUserKey } from '@/auth/identity.decorator';

@Controller()
export class InterpretationController {
  private readonly logger = new Logger(InterpretationController.name);

  constructor(private readonly paymentService: PaymentService) {}

  /**
   * 消耗解读次数，获取付费全文
   * POST /api/interpretation/consume
   * 身份统一走 @Identity()：小程序取 openid，H5 取 JWT。
   * 无身份（H5 未登录/伪造 token）一律 401，不再向匿名泄露付费全文。
   */
  @Post('interpretation/consume')
  async consumeInterpretation(
    @Identity() identity: Identity | null,
    @Body() body: { birthday: string }
  ) {
    const userKey = resolveUserKey(identity);
    if (!userKey) {
      return { code: 401, msg: 'unauthorized', data: null };
    }

    const { birthday } = body;
    if (!birthday || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(birthday)) {
      return { code: 400, msg: 'birthday format invalid, expected YYYY-M-D', data: null };
    }

    try {
      const [yearStr, monthStr, dayStr] = birthday.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const day = parseInt(dayStr, 10);

      const calcResult = calculateLifeCode(year, month, day);
      const { E, F, G } = calcResult;
      const code = `${E}${F}${G}`;

      this.logger.log(`[Consume] user=${userKey.slice(0, 8)}***, birthday=${birthday}, code=${code}`);

      const benefits = await benefitsRepo.getMembershipStatus(userKey);
      const isMember = benefits.isActive;
      const singleRemain = benefits.singleRemain;

      if (!isMember && singleRemain <= 0) {
        return { code: 402, msg: '无解读额度，请先购买', data: null };
      }

      const knowledge = getPaidKnowledgeByCode(code);
      if (!knowledge) {
        return { code: 404, msg: '知识库未找到该联合码内容', data: null };
      }

      if (!isMember) {
        const consumed = await benefitsRepo.consumeSingle(userKey);
        if (!consumed) {
          return { code: 402, msg: '额度扣减失败，请重试', data: null };
        }
        this.logger.log(`[Consume] 扣减成功，user=${userKey.slice(0, 8)}***, code=${code}`);
      }

      return {
        code: 200,
        msg: 'success',
        data: {
          fullText: knowledge.fullText,
          code: code,
          birthday: birthday,
        },
      };
    } catch (error) {
      this.logger.error('[Consume] Error:', error);
      return { code: 500, msg: '服务器错误', data: null };
    }
  }
}

@Controller('internal')
export class InternalController {
  private readonly logger = new Logger(InternalController.name);

  /**
   * 内部密码校验
   * POST /api/internal/verify
   * body: { pwd: string }
   */
  @Post('verify')
  async verifyInternal(@Body() body: { pwd: string }) {
    const { pwd } = body;
    if (!pwd) {
      return { code: 400, msg: 'pwd is required', data: { ok: false, type: null } };
    }

    try {
      const internalPwd = await getConfig('internal_pwd') || 'wenying2026';
      const testMemberPwd = await getConfig('test_member_pwd') || '273456';

      if (pwd === testMemberPwd) {
        return { code: 200, msg: 'success', data: { ok: true, type: 'test_member' } };
      }
      if (pwd === internalPwd) {
        return { code: 200, msg: 'success', data: { ok: true, type: 'internal' } };
      }
      return { code: 200, msg: 'success', data: { ok: false, type: null } };
    } catch (error) {
      this.logger.warn('[Internal] MySQL unavailable, using hardcoded fallback');
      const hardcodedInternalPwd = 'wenying2026';
      const hardcodedTestMemberPwd = '273456';

      if (pwd === hardcodedTestMemberPwd) {
        return { code: 200, msg: 'success', data: { ok: true, type: 'test_member' } };
      }
      if (pwd === hardcodedInternalPwd) {
        return { code: 200, msg: 'success', data: { ok: true, type: 'internal' } };
      }
      return { code: 200, msg: 'success', data: { ok: false, type: null } };
    }
  }
}
