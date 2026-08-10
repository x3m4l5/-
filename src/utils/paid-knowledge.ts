/**
 * 文影生辰专属成长方案 - 付费知识库
 * key = 3位联合码（如 "112"）
 *
 * 注意：本文件通过 `@/utils/paid-knowledge-data` 引入数据。
 * 该别名在 config/index.ts 中按构建环境切换：
 *  - 生产 H5（prod-h5）：指向 paid-knowledge.safe.json（仅 code + 短预览，绝不含 fullText）
 *  - 开发 / 小程序（dev / weapp）：指向 paid-knowledge.json（含完整 fullText，便于本地自测）
 * 这样公开 H5 构建产物不会泄露完整解读文本，真实全文改由后端 token 鉴权返回。
 */

import paidKnowledgeData from '@/utils/paid-knowledge-data';

export interface PaidKnowledgeEntry {
  code: string;
  fullText?: string;
  preview?: string;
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
 * 生产 H5 环境数据仅含 preview（短预览），开发 / 小程序环境含 fullText（完整）。
 * @param code 3位联合码
 */
export function formatKnowledgeForDisplay(code: string): string {
  const entry = getPaidKnowledge(code);
  if (!entry) {
    return `暂无联合码 ${code} 的成长方案`;
  }
  return entry.fullText || entry.preview || '';
}
