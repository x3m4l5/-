/**
 * 文影生辰专属成长方案 - 付费知识库
 * key = 3位联合码（如 "112"）
 * 每组包含：code, trait, modules[5], taboo, monthlyPlan(可选), strengths(可选), weaknesses(可选)
 */

import paidKnowledgeData from './paid-knowledge.json';

export interface KnowledgeModule {
  name: string;
  points: string[];
}

export interface PaidKnowledgeEntry {
  code: string;
  trait: string;
  modules: KnowledgeModule[];
  taboo: string;
  monthlyPlan?: string;
  strengths?: string;
  weaknesses?: string;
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
  const codes = getAllCodes();
  const withMonthlyPlan = codes.filter(c => knowledgeMap[c].monthlyPlan).length;
  const withStrengths = codes.filter(c => knowledgeMap[c].strengths).length;
  const withWeaknesses = codes.filter(c => knowledgeMap[c].weaknesses).length;
  
  return {
    total: codes.length,
    withMonthlyPlan,
    withStrengths,
    withWeaknesses,
  };
}
