import Taro from '@tarojs/taro'

export type FeatureType = 'birthday' | 'phone' | 'name' | 'education'

export interface HistoryRecord {
  id: string
  timestamp: number
  timeStr: string
  feature_type: FeatureType
  input_data: string
  result_summary: string
  result: any
  isPaid?: boolean
  // 付费知识库集成新增字段
  content_ref?: string        // 联合码key（如 "112"），用于查表消费知识库
  paid_tier?: 'single' | 'monthly' | 'yearly'  // 付费档位
  cloud_retain_until?: number // 云留存截止时间戳（created_at + 365天）
  // 付费全文
  fullText?: string
  // 访问来源标签
  accessType?: 'member' | 'consumed' | 'free'
}

const HISTORY_KEY = 'numerology_history_v3'
const MAX_RECORDS = 100

function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function getFeatureLabel(type: FeatureType): string {
  const map: Record<FeatureType, string> = {
    birthday: '生日解读',
    phone: '手机号后四位',
    name: '姓名解读',
    education: '文影专属成长方案',
  }
  return map[type] || type
}

export function getFeatureColor(type: FeatureType): string {
  const map: Record<FeatureType, string> = {
    birthday: '#8b5cf6',
    phone: '#06b6d4',
    name: '#f59e0b',
    education: '#10b981',
  }
  return map[type] || '#6b7280'
}

export function getAllRecords(): HistoryRecord[] {
  try {
    const raw = Taro.getStorageSync(HISTORY_KEY)
    console.log('[History] getAllRecords, raw:', raw, 'type:', typeof raw)
    if (!raw) return []
    const parsed = JSON.parse(raw) as HistoryRecord[]
    console.log('[History] getAllRecords, count:', parsed.length)
    return parsed
  } catch (_e) {
    console.log('[History] getAllRecords error:', _e)
    return []
  }
}

export function saveRecord(params: {
  feature_type: FeatureType
  input_data: string
  result_summary: string
  result: any
  isPaid?: boolean
  content_ref?: string
  paid_tier?: 'single' | 'monthly' | 'yearly'
  cloud_retain_until?: number
  fullText?: string
  accessType?: 'member' | 'consumed' | 'free'
}): HistoryRecord | null {
  try {
    console.log('[History] saveRecord called, params:', params)
    const records = getAllRecords()
    console.log('[History] saveRecord, existing records count:', records.length)
    const now = Date.now()
    const record: HistoryRecord = {
      id: generateId(),
      timestamp: now,
      timeStr: formatTime(now),
      feature_type: params.feature_type,
      input_data: params.input_data,
      result_summary: params.result_summary,
      result: params.result,
      isPaid: params.isPaid,
      content_ref: params.content_ref,
      paid_tier: params.paid_tier,
      cloud_retain_until: params.cloud_retain_until || (now + 365 * 24 * 60 * 60 * 1000), // 默认365天
      fullText: params.fullText,
      accessType: params.accessType,
    }
    const newRecords = [record, ...records].slice(0, MAX_RECORDS)
    console.log('[History] saveRecord, new records count:', newRecords.length)
    Taro.setStorageSync(HISTORY_KEY, JSON.stringify(newRecords))
    console.log('[History] saveRecord success, id:', record.id)
    return record
  } catch (_e) {
    console.log('[History] saveRecord error:', _e)
    Taro.showToast({ title: '保存历史失败', icon: 'none' })
    return null
  }
}

export function deleteRecord(id: string): boolean {
  try {
    const records = getAllRecords()
    const newRecords = records.filter((r) => r.id !== id)
    Taro.setStorageSync(HISTORY_KEY, JSON.stringify(newRecords))
    return true
  } catch (_e) {
    return false
  }
}

export function deleteRecords(ids: string[]): boolean {
  try {
    const records = getAllRecords()
    const idSet = new Set(ids)
    const newRecords = records.filter((r) => !idSet.has(r.id))
    Taro.setStorageSync(HISTORY_KEY, JSON.stringify(newRecords))
    return true
  } catch (_e) {
    return false
  }
}

export function clearAllRecords(): boolean {
  try {
    Taro.setStorageSync(HISTORY_KEY, JSON.stringify([]))
    return true
  } catch (_e) {
    return false
  }
}

export function getRecordById(id: string): HistoryRecord | null {
  const records = getAllRecords()
  return records.find((r) => r.id === id) || null
}

export function updateRecordById(id: string, updates: Partial<HistoryRecord>): boolean {
  try {
    const records = getAllRecords()
    const index = records.findIndex((r) => r.id === id)
    if (index === -1) return false
    records[index] = { ...records[index], ...updates }
    Taro.setStorageSync(HISTORY_KEY, JSON.stringify(records))
    return true
  } catch (_e) {
    return false
  }
}
