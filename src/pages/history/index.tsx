import { useState, useCallback } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { getAllRecords, deleteRecord, deleteRecords, clearAllRecords, type HistoryRecord } from '@/utils/history'
import { Trash2, Clock, ChevronRight } from 'lucide-react-taro'

type FilterType = 'all' | 'birthday' | 'phone' | 'name' | 'education'

const FILTER_OPTIONS: { key: FilterType; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'birthday', label: '生日' },
  { key: 'phone', label: '手机号' },
  { key: 'name', label: '姓名' },
  { key: 'education', label: '教育' },
]

const FEATURE_LABELS: Record<string, { text: string; color: string }> = {
  birthday: { text: '生日', color: '#FF8C6B' },
  phone: { text: '手机', color: '#5B9BD5' },
  name: { text: '姓名', color: '#9B7ED8' },
  education: { text: '教育', color: '#6BC78F' },
}

function formatTime(timestamp: number): string {
  const d = new Date(timestamp)
  const now = new Date()
  const isToday = d.toDateString() === now.toDateString()
  if (isToday) {
    return `今天 ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
  }
  return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
}

export default function HistoryPage() {
  const [records, setRecords] = useState<HistoryRecord[]>([])
  const [filter, setFilter] = useState<FilterType>('all')
  const [batchMode, setBatchMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showClearDialog, setShowClearDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  const loadRecords = useCallback(() => {
    setRecords(getAllRecords())
  }, [])

  useDidShow(() => {
    loadRecords()
  })

  const filteredRecords = filter === 'all' ? records : records.filter(r => r.feature_type === filter)

  const handleDelete = (id: string) => {
    deleteRecord(id)
    loadRecords()
  }

  const handleBatchDelete = () => {
    if (selectedIds.size === 0) return
    deleteRecords(Array.from(selectedIds))
    setSelectedIds(new Set())
    setBatchMode(false)
    loadRecords()
  }

  const handleClearAll = () => {
    clearAllRecords()
    loadRecords()
    setShowClearDialog(false)
  }

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const selectAll = () => {
    if (selectedIds.size === filteredRecords.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredRecords.map(r => r.id)))
    }
  }

  return (
    <View className='min-h-screen' style={{ backgroundColor: '#F8F6F0' }}>
      {/* 顶部操作栏 */}
      <View className='px-5 pt-4 pb-2 flex items-center justify-between' style={{ backgroundColor: '#FFFFFF' }}>
        <Text className='block text-lg font-bold text-[#1A1A1A]'>历史记录</Text>
        {records.length > 0 && (
          <View className='flex items-center gap-2'>
            {batchMode ? (
              <>
                <Text
                  className='block text-xs text-[#8B7355]'
                  onClick={selectAll}
                >
                  {selectedIds.size === filteredRecords.length ? '取消全选' : '全选'}
                </Text>
                <Text
                  className='block text-xs text-[#999999]'
                  onClick={() => { setBatchMode(false); setSelectedIds(new Set()) }}
                >
                  完成
                </Text>
              </>
            ) : (
              <Text
                className='block text-xs text-[#999999]'
                onClick={() => setBatchMode(true)}
              >
                管理
              </Text>
            )}
          </View>
        )}
      </View>

      {/* 筛选标签 */}
      <View className='px-5 py-3 flex gap-2' style={{ backgroundColor: '#FFFFFF' }}>
        {FILTER_OPTIONS.map(opt => (
          <View
            key={opt.key}
            className='px-4 py-1.5 rounded-full text-xs transition-colors'
            style={{
              backgroundColor: filter === opt.key ? '#8B7355' : '#F5F5F5',
              color: filter === opt.key ? '#FFFFFF' : '#666666',
            }}
            onClick={() => setFilter(opt.key)}
          >
            <Text
              className='block text-xs'
              style={{ color: filter === opt.key ? '#FFFFFF' : '#666666' }}
            >
              {opt.label}
            </Text>
          </View>
        ))}
      </View>

      {/* 批量操作栏 */}
      {batchMode && filteredRecords.length > 0 && (
        <View className='px-5 py-2 flex items-center justify-between' style={{ backgroundColor: '#FFFFFF', borderTopWidth: '1px', borderTopColor: '#F5F5F5' }}>
          <Text className='block text-xs text-[#999999]'>
            已选 {selectedIds.size} / {filteredRecords.length} 条
          </Text>
          <View className='flex items-center gap-3'>
            <Text
              className='block text-xs text-[#ef4444]'
              onClick={() => setShowClearDialog(true)}
            >
              清空全部
            </Text>
            <Button
              variant='destructive'
              className='rounded-3xl'
              disabled={selectedIds.size === 0}
              onClick={() => setShowDeleteDialog(true)}
            >
              <Text className='text-white text-xs'>删除选中</Text>
            </Button>
          </View>
        </View>
      )}

      {/* 记录列表 */}
      <ScrollView scrollY style={{ height: 'calc(100vh - 180px)' }}>
        <View className='px-5 py-3'>
          {filteredRecords.length === 0 ? (
            <View className='flex flex-col items-center justify-center pt-20'>
              <Clock size={48} color='#C4A882' />
              <Text className='block text-sm text-[#999999] mt-4'>暂无历史记录</Text>
              <Text className='block text-xs text-[#BBBBBB] mt-1'>完成一次解读后，记录会保存在这里</Text>
            </View>
          ) : (
            <View className='flex flex-col gap-3'>
              {filteredRecords.map(record => {
                const feature = FEATURE_LABELS[record.feature_type] || { text: '未知', color: '#999999' }
                const isSelected = selectedIds.has(record.id)
                return (
                  <Card
                    key={record.id}
                    className='shadow-sm'
                    style={{
                      borderRadius: '16px',
                      boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
                      opacity: batchMode && !isSelected ? 0.5 : 1,
                    }}
                    onClick={() => {
                      if (batchMode) {
                        toggleSelect(record.id)
                      } else {
                        Taro.navigateTo({ url: `/pages/history-detail/index?id=${record.id}` })
                      }
                    }}
                  >
                    <CardContent className='p-4'>
                      <View className='flex items-start justify-between'>
                        <View className='flex-1'>
                          <View className='flex items-center gap-2 mb-2'>
                            <Badge
                              className='text-xs py-0.5 px-2'
                              style={{ backgroundColor: feature.color + '20', color: feature.color }}
                            >
                              <Text className='text-xs' style={{ color: feature.color }}>{feature.text}</Text>
                            </Badge>
                            <Text className='block text-xs text-[#999999]'>
                              {formatTime(record.timestamp)}
                            </Text>
                          </View>
                          <Text className='block text-sm text-[#1A1A1A] leading-relaxed'>
                            {record.result_summary}
                          </Text>
                        </View>
                        <View className='flex items-center gap-1 ml-2'>
                          {batchMode ? (
                            <View
                              className='w-5 h-5 rounded-full border-2 flex items-center justify-center'
                              style={{
                                borderColor: isSelected ? '#8B7355' : '#C4A882',
                                backgroundColor: isSelected ? '#8B7355' : 'transparent',
                              }}
                            >
                              {isSelected && <Text className='block text-white text-xs'>✓</Text>}
                            </View>
                          ) : (
                            <ChevronRight size={16} color='#C4A882' />
                          )}
                        </View>
                      </View>
                      {!batchMode && (
                        <View className='mt-2 pt-2 flex justify-end' style={{ borderTopWidth: '1px', borderTopColor: '#F5F5F5' }}>
                          <View
                            className='flex items-center gap-1 px-2 py-1 rounded-full active:opacity-60'
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDelete(record.id)
                            }}
                          >
                            <Trash2 size={12} color='#ef4444' />
                            <Text className='block text-xs text-[#ef4444]'>删除</Text>
                          </View>
                        </View>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Clear all confirmation */}
      <Dialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              <Text>确认清空</Text>
            </DialogTitle>
          </DialogHeader>
          <Text className='block text-sm text-[#666666] py-2'>
            确定要清空所有历史记录吗？此操作不可恢复。
          </Text>
          <DialogFooter>
            <Button variant='outline' className='border-[#C4A882] text-[#8B7355] rounded-3xl' onClick={() => setShowClearDialog(false)}>
              <Text>取消</Text>
            </Button>
            <Button variant='destructive' className='rounded-3xl' onClick={handleClearAll}>
              <Text className='text-white'>确认清空</Text>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Batch delete confirmation */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              <Text>确认删除</Text>
            </DialogTitle>
          </DialogHeader>
          <Text className='block text-sm text-[#666666] py-2'>
            确定要删除选中的 {selectedIds.size} 条记录吗？
          </Text>
          <DialogFooter>
            <Button variant='outline' className='border-[#C4A882] text-[#8B7355] rounded-3xl' onClick={() => setShowDeleteDialog(false)}>
              <Text>取消</Text>
            </Button>
            <Button variant='destructive' className='rounded-3xl' onClick={handleBatchDelete}>
              <Text className='text-white'>确认删除</Text>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </View>
  )
}
