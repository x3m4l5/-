/**
 * 付费知识库服务
 * 从 paid-knowledge.json 读取付费内容
 */

import * as fs from 'fs';
import * as path from 'path';

interface KnowledgeItem {
  code: string;
  fullText: string;
}

let knowledgeCache: Map<string, KnowledgeItem> | null = null;

/**
 * 加载知识库（带缓存）
 */
function loadKnowledge(): Map<string, KnowledgeItem> {
  if (knowledgeCache) {
    return knowledgeCache;
  }

  try {
    // 知识库文件路径（前端 src/utils/paid-knowledge.json 的副本或软链接）
    const knowledgePath = path.join(__dirname, '../../data/paid-knowledge.json');
    
    if (!fs.existsSync(knowledgePath)) {
      // 尝试从前端目录读取
      const frontendPath = path.join(__dirname, '../../../src/utils/paid-knowledge.json');
      if (fs.existsSync(frontendPath)) {
        const content = fs.readFileSync(frontendPath, 'utf-8');
        const data: KnowledgeItem[] = JSON.parse(content);
        knowledgeCache = new Map(data.map(item => [item.code, item]));
        return knowledgeCache;
      }
      console.warn('[Knowledge] 知识库文件不存在');
      knowledgeCache = new Map();
      return knowledgeCache;
    }

    const content = fs.readFileSync(knowledgePath, 'utf-8');
    const data: KnowledgeItem[] = JSON.parse(content);
    knowledgeCache = new Map(data.map(item => [item.code, item]));
    return knowledgeCache;
  } catch (error) {
    console.error('[Knowledge] 加载知识库失败:', error);
    knowledgeCache = new Map();
    return knowledgeCache;
  }
}

/**
 * 根据联合码获取付费内容
 */
export function getPaidKnowledgeByCode(code: string): KnowledgeItem | null {
  const knowledge = loadKnowledge();
  return knowledge.get(code) || null;
}

/**
 * 数字根计算（用于后端计算联合码）
 */
function digitalRoot(n: number): number {
  if (n === 0) return 0;
  const r = n % 9;
  return r === 0 ? 9 : r;
}

/**
 * 根据生日计算 EFG 联合码（主性格联合码）
 * 与前端 calculateLifeCode 保持一致
 */
export function calculateLifeCode(year: number, month: number, day: number): {
  A: number; B: number; C: number; D: number;
  E: number; F: number; G: number;
} {
  // A = 日期两位数字之和的数字根
  const dayStr = day.toString().padStart(2, '0');
  const A = digitalRoot(parseInt(dayStr[0]) + parseInt(dayStr[1]));

  // B = 月份两位数字之和的数字根
  const monthStr = month.toString().padStart(2, '0');
  const B = digitalRoot(parseInt(monthStr[0]) + parseInt(monthStr[1]));

  // C = 年份前两位数字之和的数字根（0转5）
  const yearStr = year.toString().padStart(4, '0');
  let C = digitalRoot(parseInt(yearStr[0]) + parseInt(yearStr[1]));
  if (C === 0) C = 5;

  // D = 年份后两位数字之和的数字根（0转5）
  let D = digitalRoot(parseInt(yearStr[2]) + parseInt(yearStr[3]));
  if (D === 0) D = 5;

  // E = 数字根(A + B)
  const E = digitalRoot(A + B);

  // F = 数字根(C + D)
  const F = digitalRoot(C + D);

  // G = 数字根(E + F) - 主性格
  const G = digitalRoot(E + F);

  return { A, B, C, D, E, F, G };
}
