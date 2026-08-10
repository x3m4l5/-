/**
 * 文影生辰专属成长方案 - 付费知识库
 * key = 3位联合码（如 "112"）
 * 每组包含：code, fullText（完整育儿方案文本）
 * 
 * 安全说明：
 * - 生产 H5 模式：fullText 不打包到代码中，由后端返回
 * - 开发/微信小程序：fullText 打包在代码中用于本地解锁
 */

// 使用 Taro 定义的 EXCLUDE_FULLTEXT 常量
declare const EXCLUDE_FULLTEXT: string | undefined;

// 基础数据结构
export interface PaidKnowledgeEntry {
  code: string;
  fullText?: string;
}

// 安全模式：构建时会使用 paid-knowledge.safe.json
// 非安全模式：构建时会使用 paid-knowledge.json
const knowledgeData = paidKnowledgeData as Record<string, PaidKnowledgeEntry>;

/**
 * 根据3位联合码查询知识库
 * @param code 3位联合码，如 "112"
 * @param forceLocal 强制本地查询（dev模式/微信小程序）
 */
export function getPaidKnowledge(code: string, forceLocal = false): PaidKnowledgeEntry | null {
  // 如果强制本地查询或非排除模式，返回完整条目
  if (forceLocal || typeof EXCLUDE_FULLTEXT === 'undefined') {
    return knowledgeData[code] || null;
  }
  
  // 生产H5模式：返回无fullText的条目
  const entry = knowledgeData[code];
  if (entry) {
    return { code: entry.code };
  }
  return null;
}

/**
 * 获取完整知识库条目（仅dev/weapp模式使用）
 * @param code 3位联合码
 */
export function getFullPaidKnowledge(code: string): PaidKnowledgeEntry | null {
  return knowledgeData[code] || null;
}

/**
 * 检查联合码是否在知识库中存在
 */
export function hasPaidKnowledge(code: string): boolean {
  return code in knowledgeData;
}

/**
 * 获取所有联合码列表
 */
export function getAllCodes(): string[] {
  return Object.keys(knowledgeData);
}

/**
 * 获取知识库统计信息
 */
export function getKnowledgeStats() {
  const codes = Object.keys(knowledgeData);
  return {
    total: codes.length,
    codes: codes.sort(),
  };
}

/**
 * 判断是否为生产H5安全模式（fullText不出包）
 */
export function isSecureMode(): boolean {
  return typeof EXCLUDE_FULLTEXT !== 'undefined';
}
