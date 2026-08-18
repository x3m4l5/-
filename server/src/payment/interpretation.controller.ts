import * as crypto from 'crypto'
import { Controller, Post, Body, Logger } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { getConfig } from './config.repository';
import * as benefitsRepo from './benefits.repository';
import { getPaidKnowledgeByCode } from './knowledge.service';
import { calculateLifeCode } from './numerology.service';
import { Identity } from '../auth/identity.decorator';

// ============ 内部视图令牌（防抓包伪造 isInternal 绕过付费墙）============
function getInternalSecret(): string {
  return process.env.JWT_SECRET || 'dev-internal-secret'
}

function signInternalToken(userId: string): string {
  const secret = getInternalSecret()
  const payload = Buffer.from(JSON.stringify({ sub: userId || 'internal', exp: Date.now() + 2 * 3600 * 1000 })).toString('base64url')
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

function verifyInternalToken(token?: string): boolean {
  if (!token || typeof token !== 'string') return false
  const secret = getInternalSecret()
  const parts = token.split('.')
  if (parts.length !== 2) return false
  const [payload, sig] = parts
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  if (expected !== sig) return false
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof data.exp === 'number' && Date.now() > data.exp) return false
  } catch {
    return false
  }
  return true
}

// 非生产环境兼容旧的布尔内部视图标记（dev/测试无需签名 token）
function isDevInternalFallback(isInternal?: boolean): boolean {
  return process.env.NODE_ENV !== 'production' && isInternal === true
}

@Controller()
export class InterpretationController {
  private readonly logger = new Logger(InterpretationController.name);

  constructor(private readonly paymentService: PaymentService) {}

  /**
   * 消耗解读次数，获取付费全文
   * POST /api/interpretation/consume
   * body: { birthday?: string; code?: string; isInternal?: boolean; internalToken?: string }
   * 身份：H5 外部站由 Authorization: Bearer <token> 注入（@Identity）→ user_id
   */
  @Post('interpretation/consume')
  async consumeInterpretation(
    @Identity() userId: string,
    @Body() body: { birthday?: string; code?: string; isInternal?: boolean; internalToken?: string }
  ) {
    if (!userId) {
      return { code: 401, msg: '未登录', data: null };
    }

    const { birthday, code: bodyCode, isInternal, internalToken } = body;
    const isInternalView = verifyInternalToken(internalToken) || isDevInternalFallback(isInternal);

    let code: string;
    if (bodyCode) {
      code = bodyCode;
    } else {
      if (!birthday || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(birthday)) {
        return { code: 400, msg: 'birthday format invalid or code required, expected YYYY-M-D or code', data: null };
      }
      const [yearStr, monthStr, dayStr] = birthday.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const day = parseInt(dayStr, 10);

      const calcResult = calculateLifeCode(year, month, day);
      const { E, F, G } = calcResult;
      code = `${E}${F}${G}`;
    }

    try {
      // 1. 后端根据 birthday/code 计算联合码（防前端造假）

      this.logger.log(`[Consume] user_id=${userId}, birthday=${birthday}, code=${code}`);

      // 2. 查询用户权益状态
      const benefits = await benefitsRepo.getMembershipStatus(userId);
      const isMember = benefits.isActive;
      const singleRemain = benefits.singleRemain;

      // 3. 判断是否有权限（内部视图免额度，需有效 internalToken；生产强制验签）
      if (!isInternalView && !isMember && singleRemain <= 0) {
        return { code: 402, msg: '无解读额度，请先购买', data: null };
      }

      // 4. 获取付费知识库全文
      const knowledge = getPaidKnowledgeByCode(code);
      if (!knowledge) {
        return { code: 404, msg: '知识库未找到该联合码内容', data: null };
      }

      // 5. 如果非会员且非内部视图，扣减额度
      if (!isInternalView && !isMember) {
        const consumed = await benefitsRepo.consumeSingle(userId);
        if (!consumed) {
          return { code: 402, msg: '额度扣减失败，请重试', data: null };
        }
        this.logger.log(`[Consume] 扣减成功，user_id=${userId}, code=${code}`);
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
   * 密码存储在 MySQL config 表，用户可在控制台修改，无需重新部署
   * 成功后签发 internalToken（生产环境 consume 凭此免额度，防伪造）
   */
  @Post('verify')
  async verifyInternal(@Identity() userId: string, @Body() body: { pwd: string }) {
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
        return { code: 200, msg: 'success', data: { ok: true, type: 'internal', internalToken: signInternalToken(userId) } };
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
        return { code: 200, msg: 'success', data: { ok: true, type: 'internal', internalToken: signInternalToken(userId) } };
      }
      return { code: 200, msg: 'success', data: { ok: false, type: null } };
    }
  }
}
