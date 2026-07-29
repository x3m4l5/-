/**
 * 文影生辰专属成长方案 - 付费知识库
 * key = 3位联合码（如 "112"）
 * 每组包含：code, fullText（完整育儿方案文本）
 */

import paidKnowledgeData from './paid-knowledge.json';

export interface PaidKnowledgeEntry {
  code: string;
  fullText: string;
}

// 类型转换
const knowledgeMap: Record<string, PaidKnowledgeEntry> = paidKnowledgeData as Record<string, PaidKnowledgeEntry>;

/**
 * 根据3位联合码查询知识库
 * @param code 3位联合码，如 "112"
 */
export function getPaidKnowledge(code: string): PaidKnowledgeEntry | null {
  return knowledgeMap[code] || null;
}

/**
 * 检查联合码是否在知识库中存在
 */
export function hasPaidKnowledge(code: string): boolean {
  return code in knowledgeMap;
}

/**
 * 获取所有联合码列表
 */
export function getAllCodes(): string[] {
  return Object.keys(knowledgeMap);
}

/**
 * 获取知识库统计信息
 */
export function getKnowledgeStats() {
  const codes = Object.keys(knowledgeMap);
  return {
    total: codes.length,
    codes: codes.sort(),
  };
}

/**
 * 格式化知识库内容为展示文本
 * @param code 3位联合码
 */
export function formatKnowledgeForDisplay(code: string): string {
  const entry = getPaidKnowledge(code);
  if (!entry) {
    return `暂无联合码 ${code} 的成长方案`;
  }
  return entry.fullText;
}
