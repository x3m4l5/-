/**
 * 按构建环境导出不同的数据文件
 * - production模式: paid-knowledge.safe.json（仅预览，保护付费内容）
 * - 其他模式: paid-knowledge.json（含完整全文）
 */
import paidKnowledgeData from './paid-knowledge.json'
import paidKnowledgeSafeData from './paid-knowledge.safe.json'

const isProduction = process.env.NODE_ENV === 'production'

export default isProduction ? paidKnowledgeSafeData : paidKnowledgeData
