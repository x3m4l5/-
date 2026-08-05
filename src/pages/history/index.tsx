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
