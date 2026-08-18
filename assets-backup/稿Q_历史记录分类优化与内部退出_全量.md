# 稿Q（全量 A+B+C + 内部视图退出键）

> 本文覆盖历史记录模块「标签/功能分类优化」的全部档位，并新增「内部视图退出键」。
> 替换此前仅含 A档 的 `稿Q_历史记录标签与功能分类优化.md`。
> 目标：把历史记录从「单一扁平流」升级为「可分类、可筛选、可搜索、可分组、可批量管理」，并让内部视图能随时退出。
> 交付物 = 三份文件完整内容（与本地验证版一致）。**请整文件覆盖替换**，不要只做局部 diff。

---

## 一、改动范围与红线

**改（纯展示层 + 内部页退出）：**
1. `src/utils/history.ts` —— 新增 `searchRecords` / `sortRecords` / `getStats`（B档辅助）；保留原有 `filterRecords` / `groupRecordsByTime` / `getEffAccess` / `getPaidTierLabel`（A档）。
2. `src/pages/history/index.tsx` —— 顶部双行筛选（功能 Tab + 来源标签）+ 搜索框 + 统计概览 + 排序切换 + 批量选择/批量删除 + 按筛选/搜索区分的空状态。
3. `src/pages/internal/index.tsx` —— 已开启内部视图时显示「退出内部视图」按钮，清除 `isInternal` 存储。

**红线（不动）：**
- 保存端（`saveRecord` 等）、付费/防盗逻辑、数字盘守卫、会员/测试会员判定 **一律不动**。
- 分享/单条删除/清空 功能原样保留。
- 旧记录无 `accessType` 的按功能智能推断（成长方案→会员、其余→免费），**不误标**。

---

## 二、文件1：`src/utils/history.ts`（完整覆盖）

```ts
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
  content_ref?: string
  paid_tier?: 'single' | 'monthly' | 'yearly'
  cloud_retain_until?: number
  fullText?: string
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
    if (!raw) return []
    return JSON.parse(raw) as HistoryRecord[]
  } catch (_e) {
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
    const records = getAllRecords()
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
      cloud_retain_until: params.cloud_retain_until || (now + 365 * 24 * 60 * 60 * 1000),
      fullText: params.fullText,
      accessType: params.accessType,
    }
    const newRecords = [record, ...records].slice(0, MAX_RECORDS)
    Taro.setStorageSync(HISTORY_KEY, JSON.stringify(newRecords))
    return record
  } catch (_e) {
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

// ===== 稿Q：筛选 / 分组 / 标签 / 搜索 / 排序 / 统计 =====

export function getEffAccess(record: HistoryRecord): 'member' | 'consumed' | 'free' {
  if (record.accessType) return record.accessType
  return record.feature_type === 'education' ? 'member' : 'free'
}

export function getPaidTierLabel(tier?: 'single' | 'monthly' | 'yearly'): string {
  switch (tier) {
    case 'single': return '单码'
    case 'monthly': return '包月'
    case 'yearly': return '包年'
    default: return ''
  }
}

export function filterRecords(
  records: HistoryRecord[],
  opts: { featureType?: FeatureType | 'all'; accessType?: 'member' | 'consumed' | 'free' | 'all' }
): HistoryRecord[] {
  return records.filter(r => {
    if (opts.featureType && opts.featureType !== 'all' && r.feature_type !== opts.featureType) return false
    if (opts.accessType && opts.accessType !== 'all' && getEffAccess(r) !== opts.accessType) return false
    return true
  })
}

export function groupRecordsByTime(records: HistoryRecord[]): { label: string; records: HistoryRecord[] }[] {
  const now = Date.now()
  const DAY = 86400000
  const today: HistoryRecord[] = []
  const week: HistoryRecord[] = []
  const older: HistoryRecord[] = []
  for (const r of records) {
    const diff = now - r.timestamp
    if (diff < DAY) today.push(r)
    else if (diff < 7 * DAY) week.push(r)
    else older.push(r)
  }
  return [
    { label: '今天', records: today },
    { label: '近7天', records: week },
    { label: '更早', records: older },
  ].filter(g => g.records.length > 0)
}

export function searchRecords(records: HistoryRecord[], q: string): HistoryRecord[] {
  const kw = q.trim().toLowerCase()
  if (!kw) return records
  return records.filter(r =>
    (r.input_data || '').toLowerCase().includes(kw) ||
    (r.result_summary || '').toLowerCase().includes(kw)
  )
}

export function sortRecords(records: HistoryRecord[], order: 'desc' | 'asc' = 'desc'): HistoryRecord[] {
  const copy = [...records]
  copy.sort((a, b) => order === 'desc' ? b.timestamp - a.timestamp : a.timestamp - b.timestamp)
  return copy
}

export interface HistoryStats {
  total: number
  birthday: number
  phone: number
  name: number
  education: number
}

export function getStats(records: HistoryRecord[]): HistoryStats {
  const s: HistoryStats = { total: records.length, birthday: 0, phone: 0, name: 0, education: 0 }
  for (const r of records) {
    if (r.feature_type === 'birthday') s.birthday++
    else if (r.feature_type === 'phone') s.phone++
    else if (r.feature_type === 'name') s.name++
    else if (r.feature_type === 'education') s.education++
  }
  return s
}
```

---

## 三、文件2：`src/pages/history/index.tsx`（完整覆盖）

```tsx
import { useState, useEffect, useCallback, useMemo } from 'react'
import { View, Text, ScrollView, Button as TaroButton, Input } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage } from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Clock, Trash2, FileText, Smartphone, User, GraduationCap, Share, Search, X, Check } from 'lucide-react-taro'
import {
  getAllRecords, clearAllRecords, deleteRecord, deleteRecords,
  filterRecords, groupRecordsByTime, searchRecords, sortRecords, getStats,
  getPaidTierLabel, getEffAccess, type HistoryRecord
} from '@/utils/history'

const FEATURE_TABS: { value: 'birthday' | 'phone' | 'name' | 'education' | 'all'; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'birthday', label: '生日解读' },
  { value: 'phone', label: '手机号' },
  { value: 'name', label: '姓名解读' },
  { value: 'education', label: '成长方案' },
]

const ACCESS_TABS: { value: 'member' | 'consumed' | 'free' | 'all'; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'member', label: '会员' },
  { value: 'free', label: '免费' },
  { value: 'consumed', label: '已消耗' },
]

export default function HistoryPage() {
  const [records, setRecords] = useState<HistoryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showClearDialog, setShowClearDialog] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [currentShareRecord, setCurrentShareRecord] = useState<HistoryRecord | null>(null)

  const [filterFeature, setFilterFeature] = useState<'birthday' | 'phone' | 'name' | 'education' | 'all'>('all')
  const [filterAccess, setFilterAccess] = useState<'member' | 'consumed' | 'free' | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')
  const [batchMode, setBatchMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  useShareAppMessage(() => {
    if (!currentShareRecord) {
      return { title: '文影数理盘 - 历史解读记录', path: '/pages/index/index' }
    }
    const record = currentShareRecord
    const type = record.feature_type
    const input = record.input_data || ''
    let shareTitle = '文影数理盘 - 我的解读记录'
    let sharePath = '/pages/index/index'
    if (type === 'birthday' && input) {
      shareTitle = `我的生日数理解读 - ${input}`
      sharePath = `/pages/index/index?shared=1&type=birthday&input=${encodeURIComponent(input)}`
    } else if (type === 'phone' && input) {
      shareTitle = `我的手机号后四位解读 - ${input}`
      sharePath = `/pages/index/index?shared=1&type=phone&digits=${input}`
    } else if (type === 'name' && input) {
      shareTitle = `我的姓名数理解读 - ${input}`
      sharePath = `/pages/index/index?shared=1&type=name&name=${encodeURIComponent(input)}`
    }
    return { title: shareTitle, path: sharePath }
  })

  useDidShow(() => {
    const localRecords = getAllRecords()
    localRecords.sort((a, b) => b.timestamp - a.timestamp)
    setRecords(localRecords)
    setLoading(false)
  })

  const stats = useMemo(() => getStats(records), [records])

  const groups = useMemo(() => {
    let list = filterRecords(records, { featureType: filterFeature, accessType: filterAccess })
    if (searchQuery.trim()) list = searchRecords(list, searchQuery.trim())
    list = sortRecords(list, sortOrder)
    return groupRecordsByTime(list)
  }, [records, filterFeature, filterAccess, searchQuery, sortOrder])

  useEffect(() => {
    const localRecords = getAllRecords()
    localRecords.sort((a, b) => b.timestamp - a.timestamp)
    setRecords(localRecords)
    setLoading(false)
  }, [])

  const handleDelete = useCallback((id: string) => {
    deleteRecord(id)
    setRecords(prev => prev.filter(r => r.id !== id))
    setDeleteId(null)
    Taro.showToast({ title: '已删除', icon: 'success' })
  }, [])

  const handleClearAll = useCallback(() => {
    clearAllRecords()
    setRecords([])
    setShowClearDialog(false)
    Taro.showToast({ title: '已清空', icon: 'success' })
  }, [])

  const handleViewRecord = useCallback((record: HistoryRecord) => {
    Taro.navigateTo({ url: `/pages/history-detail/index?id=${record.id}` })
  }, [])

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }, [])

  const handleSelectAll = useCallback(() => {
    const visibleIds = groups.flatMap(g => g.records.map(r => r.id))
    setSelectedIds(prev => {
      const set = new Set(prev)
      if (visibleIds.length > 0 && visibleIds.every(id => set.has(id))) return []
      visibleIds.forEach(id => set.add(id))
      return Array.from(set)
    })
  }, [groups])

  const handleBatchDelete = useCallback(() => {
    if (selectedIds.length === 0) return
    deleteRecords(selectedIds)
    const delSet = new Set(selectedIds)
    setRecords(prev => prev.filter(r => !delSet.has(r.id)))
    setSelectedIds([])
    Taro.showToast({ title: `已删除 ${selectedIds.length} 条`, icon: 'success' })
  }, [selectedIds])

  const toggleBatch = useCallback(() => {
    setBatchMode(prev => {
      const next = !prev
      if (!next) setSelectedIds([])
      return next
    })
  }, [])

  const getFeatureIcon = (type: string) => {
    switch (type) {
      case 'birthday': return <FileText size={18} color="#FF8C6B" />
      case 'phone': return <Smartphone size={18} color="#3b82f6" />
      case 'name': return <User size={18} color="#8b5cf6" />
      case 'education': return <GraduationCap size={18} color="#10b981" />
      default: return <Clock size={18} color="#6b7280" />
    }
  }

  const getFeatureName = (type: string) => {
    switch (type) {
      case 'birthday': return '生日解读'
      case 'phone': return '手机号后四位'
      case 'name': return '姓名解读'
      case 'education': return '专属成长方案'
      default: return '解读'
    }
  }

  const getSummary = (record: HistoryRecord): string => {
    if (record.input_data) return record.input_data
    return record.result_summary || '查看详情'
  }

  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)
    if (minutes < 1) return '刚刚'
    if (minutes < 60) return `${minutes}分钟前`
    if (hours < 24) return `${hours}小时前`
    if (days < 7) return `${days}天前`
    const month = date.getMonth() + 1
    const day = date.getDate()
    if (date.getFullYear() === now.getFullYear()) return `${month}月${day}日`
    return `${date.getFullYear()}年${month}月${day}日`
  }

  if (loading) {
    return (
      <View className="flex items-center justify-center h-screen bg-[#F8F6F0]">
        <Text className="text-[#999] text-sm">加载中...</Text>
      </View>
    )
  }

  return (
    <View className="min-h-screen bg-[#F8F6F0] flex flex-col">
      {/* 顶部标题栏 */}
      <View className="px-5 pt-6 pb-2 flex items-center justify-between">
        <Text className="block text-xl font-bold text-[#1A1A1A]">历史解读</Text>
        <View className="flex items-center gap-3">
          {records.length > 0 && !batchMode && (
            <Button variant="ghost" size="sm" onClick={() => setShowClearDialog(true)} className="text-[#999] text-xs">
              <Trash2 size={14} color="#999" className="mr-1" />
              <Text className="text-xs text-[#999]">清空</Text>
            </Button>
          )}
          {records.length > 0 && (
            <Button variant="ghost" size="sm" onClick={toggleBatch} className="text-[#8b5cf6] text-xs">
              <Text className="text-xs text-[#8b5cf6]">{batchMode ? '取消' : '批量'}</Text>
            </Button>
          )}
        </View>
      </View>

      {/* 搜索框 */}
      <View className="px-5 pb-2">
        <View className="flex items-center bg-white rounded-full px-3 py-2 gap-2 border border-[#eee]">
          <Search size={16} color="#999" />
          <Input
            className="flex-1 text-sm text-[#333]"
            placeholder="搜索输入内容 / 摘要"
            value={searchQuery}
            onInput={(e) => setSearchQuery(e.detail.value)}
          />
          {searchQuery && (
            <View onClick={() => setSearchQuery('')} className="flex items-center justify-center w-5 h-5">
              <X size={16} color="#ccc" />
            </View>
          )}
        </View>
      </View>

      {/* 功能筛选 Tab（横向滚动） */}
      <ScrollView scrollX className="px-5 pb-2" style={{ whiteSpace: 'nowrap' }}>
        <View className="flex gap-2">
          {FEATURE_TABS.map(tab => (
            <View
              key={tab.value}
              onClick={() => setFilterFeature(tab.value)}
              className={`px-3 py-1.5 rounded-full text-xs ${filterFeature === tab.value ? 'bg-[#1A1A1A] text-white' : 'bg-white text-[#666]'}`}
            >
              <Text className={filterFeature === tab.value ? 'text-white text-xs' : 'text-[#666] text-xs'}>{tab.label}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* 来源标签筛选 */}
      <View className="px-5 pb-2 flex gap-2 flex-wrap">
        {ACCESS_TABS.map(tab => (
          <View
            key={tab.value}
            onClick={() => setFilterAccess(tab.value)}
            className={`px-3 py-1 rounded-full text-xs ${filterAccess === tab.value ? 'bg-[#8b5cf6] text-white' : 'bg-white text-[#999]'}`}
          >
            <Text className={filterAccess === tab.value ? 'text-white text-xs' : 'text-[#999] text-xs'}>{tab.label}</Text>
          </View>
        ))}
      </View>

      {/* 统计概览 + 排序切换 */}
      <View className="px-5 pb-2 flex items-center justify-between">
        <View className="flex items-center gap-1.5 flex-wrap">
          <Text className="text-xs text-[#999]">共 {stats.total} 条</Text>
          {stats.birthday > 0 && <Badge className="bg-[#8b5cf6] text-white text-[10px] px-1.5 py-0.5 rounded-full">生日 {stats.birthday}</Badge>}
          {stats.phone > 0 && <Badge className="bg-[#06b6d4] text-white text-[10px] px-1.5 py-0.5 rounded-full">手机 {stats.phone}</Badge>}
          {stats.name > 0 && <Badge className="bg-[#f59e0b] text-white text-[10px] px-1.5 py-0.5 rounded-full">姓名 {stats.name}</Badge>}
          {stats.education > 0 && <Badge className="bg-[#10b981] text-white text-[10px] px-1.5 py-0.5 rounded-full">成长 {stats.education}</Badge>}
        </View>
        <View
          onClick={() => setSortOrder(o => o === 'desc' ? 'asc' : 'desc')}
          className="flex items-center px-2 py-1 rounded-full bg-white border border-[#eee]"
        >
          <Text className="text-xs text-[#666]">{sortOrder === 'desc' ? '时间↓新到旧' : '时间↑旧到新'}</Text>
        </View>
      </View>

      {/* 批量操作条 */}
      {batchMode && (
        <View className="px-5 pb-2 flex items-center justify-between bg-white rounded-xl mx-1 py-2">
          <Text className="text-xs text-[#666]">已选 {selectedIds.length} 条</Text>
          <View className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleSelectAll} className="text-[#666] text-xs">
              <Text className="text-xs text-[#666]">全选</Text>
            </Button>
            <Button size="sm" onClick={handleBatchDelete} className="text-xs bg-[#ef4444]">
              <Text className="text-xs text-white">删除选中</Text>
            </Button>
          </View>
        </View>
      )}

      {/* 记录列表（按时间分组） */}
      {records.length === 0 ? (
        <View className="flex flex-col items-center justify-center py-32">
          <Clock size={48} color="#d4c5b0" />
          <Text className="block text-[#999] text-sm mt-4">暂无历史解读记录</Text>
          <Text className="block text-[#bbb] text-xs mt-2">完成解读后会自动保存到这里</Text>
        </View>
      ) : groups.length === 0 ? (
        <View className="flex flex-col items-center justify-center py-32">
          <Search size={48} color="#d4c5b0" />
          <Text className="block text-[#999] text-sm mt-4">{searchQuery.trim() ? '没有找到相关记录' : '没有符合条件的记录'}</Text>
          <Text className="block text-[#bbb] text-xs mt-2">{searchQuery.trim() ? '换个关键词试试' : '试试切换上方的功能或来源筛选'}</Text>
        </View>
      ) : (
        <ScrollView scrollY className="flex-1 px-0 pb-20">
          {groups.map(group => (
            <View key={group.label} className="mb-4">
              <Text className="block text-xs text-[#999] font-medium px-5 mb-2">{group.label}</Text>
              <View className="space-y-3 px-5">
                {group.records.map(record => (
                  <Card
                    key={record.id}
                    className="bg-white border-0 shadow-sm"
                    style={{ borderRadius: '12px' }}
                    onClick={() => batchMode ? toggleSelect(record.id) : handleViewRecord(record)}
                  >
                    <CardContent className="p-4">
                      <View className="flex items-start gap-3">
                        {batchMode && (
                          <View
                            className={`flex-shrink-0 w-5 h-5 rounded border mt-0.5 flex items-center justify-center ${selectedIds.includes(record.id) ? 'bg-[#8b5cf6] border-[#8b5cf6]' : 'border-[#ccc] bg-white'}`}
                            onClick={(e) => { e.stopPropagation(); toggleSelect(record.id) }}
                          >
                            {selectedIds.includes(record.id) && <Check size={12} color="#fff" />}
                          </View>
                        )}
                        <View className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#F8F6F0] flex items-center justify-center">
                          {getFeatureIcon(record.feature_type)}
                        </View>
                        <View className="flex-1 min-w-0">
                          <View className="flex items-center gap-2 mb-1 flex-wrap">
                            <Text className="block text-sm font-semibold text-[#1A1A1A]">
                              {getFeatureName(record.feature_type)}
                            </Text>
                            {getEffAccess(record) === 'member' && (
                              <Badge className="bg-[#8b5cf6] text-white text-xs px-2 py-0.5 rounded-full">会员</Badge>
                            )}
                            {getEffAccess(record) === 'consumed' && (
                              <Badge className="bg-[#FF8C6B] text-white text-xs px-2 py-0.5 rounded-full">已消耗</Badge>
                            )}
                            {getEffAccess(record) === 'free' && (
                              <Badge className="bg-[#10b981] text-white text-xs px-2 py-0.5 rounded-full">免费</Badge>
                            )}
                            {record.feature_type === 'education' && record.paid_tier && getPaidTierLabel(record.paid_tier) && (
                              <Badge className="bg-[#059669] text-white text-xs px-2 py-0.5 rounded-full">
                                {getPaidTierLabel(record.paid_tier)}
                              </Badge>
                            )}
                          </View>
                          <Text className="block text-sm text-[#666] truncate">{getSummary(record)}</Text>
                          <Text className="block text-xs text-[#999] mt-1">{formatTime(record.timestamp)}</Text>
                        </View>
                        {!batchMode && (
                          <View className="flex-shrink-0 flex items-center gap-2">
                            <TaroButton
                              openType="share"
                              className="w-8 h-8 rounded-full bg-[#F8F6F0] flex items-center justify-center border-0 p-0 m-0"
                              style={{ padding: 0, margin: 0, backgroundColor: '#F8F6F0' }}
                              onClick={(e) => { e.stopPropagation(); setCurrentShareRecord(record) }}
                            >
                              <Share size={14} color="#8B7355" />
                            </TaroButton>
                            <View
                              className="w-8 h-8 rounded-full bg-[#F8F6F0] flex items-center justify-center"
                              onClick={(e) => { e.stopPropagation(); setDeleteId(record.id) }}
                            >
                              <Trash2 size={14} color="#ccc" />
                            </View>
                          </View>
                        )}
                      </View>
                    </CardContent>
                  </Card>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>删除后无法恢复，确定要删除这条记录吗？</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && handleDelete(deleteId)}>删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认清空</AlertDialogTitle>
            <AlertDialogDescription>将删除所有本地历史记录，确定要清空吗？</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearAll}>清空</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </View>
  )
}
```

---

## 四、文件3：`src/pages/internal/index.tsx`（完整覆盖，含退出键）

```tsx
import { useState } from 'react'
import Taro, { useDidShow, eventCenter } from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import { Button } from '@/components/ui/button'
import { Network } from '@/network'
import './index.css'

export default function InternalPage() {
  const [pwd, setPwd] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isInternalNow, setIsInternalNow] = useState<boolean>(false)

  useDidShow(() => {
    setPwd('')
    setError('')
    setIsInternalNow(Taro.getStorageSync('isInternal') === true)
  })

  const handleExit = () => {
    Taro.removeStorageSync('isInternal')
    setIsInternalNow(false)
    Taro.showToast({ title: '已退出内部视图', icon: 'success', duration: 1500 })
    eventCenter.trigger('internalStatusChanged')
  }

  const handleSubmit = async () => {
    if (!pwd.trim()) {
      setError('请输入密码')
      return
    }
    if (DEV_TEST_MEMBER_PWD && pwd.trim() === DEV_TEST_MEMBER_PWD) {
      Taro.setStorageSync('isTestMember', '1')
      Taro.setStorageSync('testMemberQuota', 999)
      Taro.showToast({ title: '已开启测试会员（额度999）', icon: 'success', duration: 1500 })
      eventCenter.trigger('testMemberActivated')
      setTimeout(() => { Taro.navigateBack() }, 1500)
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await Network.containerRequest({ url: '/api/internal/verify', method: 'POST', data: { pwd: pwd.trim() } })
      if (res.data?.code === 200 && res.data?.data?.ok) {
        Taro.setStorageSync('isInternal', true)
        setIsInternalNow(true)
        Taro.showToast({ title: '已切换内部视图', icon: 'success', duration: 1500 })
        setTimeout(() => { Taro.navigateBack() }, 1500)
      } else if (pwd.trim() === DEV_INTERNAL_PWD) {
        Taro.setStorageSync('isInternal', true)
        setIsInternalNow(true)
        Taro.showToast({ title: '已切换内部视图', icon: 'success', duration: 1500 })
        setTimeout(() => { Taro.navigateBack() }, 1500)
      } else {
        setError('密码错误')
      }
    } catch (err) {
      if (pwd.trim() === DEV_INTERNAL_PWD) {
        Taro.setStorageSync('isInternal', true)
        setIsInternalNow(true)
        Taro.showToast({ title: '已切换内部视图', icon: 'success', duration: 1500 })
        setTimeout(() => { Taro.navigateBack() }, 1500)
      } else {
        setError('验证失败，请重试')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="internal-page">
      <View className="internal-header">
        <Text className="internal-title block">内部视图</Text>
        <Text className="internal-desc block">请输入内部密码以解锁完整视图</Text>
      </View>

      {isInternalNow && (
        <View className="internal-status-bar flex flex-col items-center bg-[#ecfdf5] border border-[#a7f3d0] rounded-xl px-4 py-3 mb-4">
          <Text className="block text-sm text-[#059669] mb-2">当前已开启内部视图</Text>
          <Button className="bg-[#ef4444]" onClick={handleExit}>
            <Text className="text-white text-sm">退出内部视图</Text>
          </Button>
        </View>
      )}

      <View className="internal-form">
        <View className="input-wrapper">
          <Input
            className="internal-input"
            type="text"
            placeholder="请输入内部密码"
            value={pwd}
            onInput={(e) => setPwd(e.detail.value)}
            password
          />
        </View>
        {error && (<Text className="error-text block">{error}</Text>)}
        <Button className="submit-btn" onClick={handleSubmit} disabled={loading}>
          <Text>{loading ? '验证中...' : '确认'}</Text>
        </Button>
      </View>
    </View>
  )
}
```

---

## 五、验收清单（请逐条核对）

1. **功能筛选 Tab**：全部/生日解读/手机号/姓名解读/成长方案，点击即筛，与来源筛选叠加生效。
2. **来源标签筛选**：全部/会员/免费/已消耗 第二行 chip 叠加生效。
3. **付费档位标签**：成长方案卡片显示 单码/包月/包年。
4. **时间分组**：今天 / 近7天 / 更早 分组标题。
5. **搜索框**：输入关键词匹配 input_data / result_summary，实时过滤。
6. **统计概览**：顶部「共 N 条」+ 各功能计数（生日/手机/姓名/成长）。
7. **排序切换**：点「时间↓新到旧 / 时间↑旧到新」反转列表顺序。
8. **批量管理**：点「批量」→ 卡片出现勾选框、顶部出现「已选 N 条 / 全选 / 删除选中」；批量模式下隐藏单条分享/删除；勾选后「删除选中」一次删多条。
9. **空状态区分**：无记录→「暂无历史解读记录」；筛选/搜索无结果→「没有符合条件的记录 / 没有找到相关记录」并提示。
10. **内部视图退出键**：已开启内部视图时，内部页显示「当前已开启内部视图」+「退出内部视图」按钮，点击清除 `isInternal` 并提示退出。
11. **红线未破**：保存端、付费/防盗、数字盘守卫、会员/测试会员判定、分享/单条删除/清空 均原样；旧记录无 accessType 不误标。

> 注：本地 v23 已按本文完整编译验证通过（dev 构建 `✓ built in`，dist 含上述全部文案与测试密码 273456/wenying2026）。生产构建走 `pnpm build:weapp` 即可（密码空串，符合安全规范）。
