import { Controller, Post, Get, Body, Headers, Logger } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { getConfig } from './config.repository';
import * as benefitsRepo from './benefits.repository';
import { getPaidKnowledgeByCode } from './knowledge.service';
import { calculateLifeCode } from './numerology.service';

@Controller()
export class InterpretationController {
  private readonly logger = new Logger(InterpretationController.name);

  constructor(private readonly paymentService: PaymentService) {}

  /**
   * 消耗解读次数，获取付费全文
   * POST /api/interpretation/consume
   * body: { birthday: string } - 格式: "1981-05-18"
   * 
   * 逻辑：
   * 1. 后端根据 birthday 计算联合码（防前端造假）
   * 2. 若会员有效 → 直接返回全文（不扣额度）
   * 3. 若 single_count > 0 → 扣减 + 返回全文
   * 4. 否则 → 返回 402（无额度）
   */
  @Post('interpretation/consume')
  async consumeInterpretation(
    @Headers('x-wx-openid') openid: string,
    @Body() body: { birthday: string }
  ) {
    if (!openid) {
      return { code: 400, msg: 'openid is required (from cloud gateway)', data: null };
    }

    const { birthday } = body;
    if (!birthday || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(birthday)) {
      return { code: 400, msg: 'birthday format invalid, expected YYYY-M-D', data: null };
    }

    try {
      // 1. 后端根据 birthday 计算联合码（防前端造假）
      const [yearStr, monthStr, dayStr] = birthday.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const day = parseInt(dayStr, 10);
      
      const calcResult = calculateLifeCode(year, month, day);
      const { E, F, G } = calcResult;
      const code = `${E}${F}${G}`;
      
      this.logger.log(`[Consume] openid=${openid}, birthday=${birthday}, code=${code}`);

      // 2. 查询用户权益状态
      const benefits = await benefitsRepo.getMembershipStatus(openid);
      const isMember = benefits.isActive;
      const singleRemain = benefits.singleRemain;

      // 3. 判断是否有权限
      if (!isMember && singleRemain <= 0) {
        return { code: 402, msg: '无解读额度，请先购买', data: null };
      }

      // 4. 获取付费知识库全文
      const knowledge = getPaidKnowledgeByCode(code);
      if (!knowledge) {
        return { code: 404, msg: '知识库未找到该联合码内容', data: null };
      }

      // 5. 如果非会员，扣减额度
      if (!isMember) {
        const consumed = await benefitsRepo.consumeSingle(openid);
        if (!consumed) {
          return { code: 402, msg: '额度扣减失败，请重试', data: null };
        }
        this.logger.log(`[Consume] 扣减成功，openid=${openid}, code=${code}`);
      }

      // 6. 返回结果（code 仅供前端存记录，严禁展示给用户）
      return {
        code: 200,
        msg: 'success',
        data: {
          fullText: knowledge.fullText,
          code: code, // 仅供前端存记录用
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
   * 
   * 密码存储在 MySQL config 表，用户可在控制台修改，无需重新部署
   */
  @Post('verify')
  async verifyInternal(
    @Body() body: { pwd: string }
  ) {
    const { pwd } = body;
    if (!pwd) {
      return { code: 400, msg: 'pwd is required', data: { ok: false, type: null } };
    }

    try {
      // 从 config 表读取内部密码和测试会员密码
      const internalPwd = await getConfig('internal_pwd') || 'wenying2026';
      const testMemberPwd = await getConfig('test_member_pwd') || '273456';
      
      // 检查是否是测试会员密码
      if (pwd === testMemberPwd) {
        return { code: 200, msg: 'success', data: { ok: true, type: 'test_member' } };
      }
      
      // 检查是否是内部视图密码
      if (pwd === internalPwd) {
        return { code: 200, msg: 'success', data: { ok: true, type: 'internal' } };
      }
      
      return { code: 200, msg: 'success', data: { ok: false, type: null } };
    } catch (error) {
      // MySQL 不工作时，使用硬编码密码 fallback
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
