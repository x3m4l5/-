import { useState, useCallback } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { ArrowLeft, Trash2, Clock, Calendar, Phone, User, GraduationCap, ChevronRight, Inbox, SquareCheck, Square, CircleAlert } from 'lucide-react-taro'
import { getAllRecords, deleteRecord, clearAllRecords, type HistoryRecord } from '@/utils/history'

const FEATURE_LABELS: Record<string, { label: string; color: string }> = {
  birthday: { label: '生日解读', color: 'bg-amber-100 text-amber-800' },
  phone: { label: '手机号', color: 'bg-blue-100 text-blue-800' },
  name: { label: '姓名解读', color: 'bg-purple-100 text-purple-800' },
  education: { label: '教育方案', color: 'bg-green-100 text-green-800' },
}

const FILTER_TABS = [
  { key: 'all', label: '全部' },
  { key: 'birthday', label: '生日' },
  { key: 'phone', label: '手机号' },
  { key: 'name', label: '姓名' },
  { key: 'education', label: '教育' },
]

export default function HistoryPage() {
  const [records, setRecords] = useState<HistoryRecord[]>([])
  const [filter, setFilter] = useState('all')
  const [batchMode, setBatchMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showClearDialog, setShowClearDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  const loadRecords = useCallback(() => {
    const all = getAllRecords()
    const filtered = filter === 'all' ? all : all.filter(r => r.feature_type === filter)
    setRecords(filtered)
  }, [filter])

  useDidShow(() => {
    loadRecords()
  })

  const handleBatchDelete = () => {
    selectedIds.forEach(id => deleteRecord(id))
    setSelectedIds(new Set())
    setBatchMode(false)
    loadRecords()
  }

  const handleClearAll = () => {
    clearAllRecords()
    setShowClearDialog(false)
    loadRecords()
  }

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const goDetail = (record: HistoryRecord) => {
    Taro.navigateTo({
      url: `/pages/history-detail/index?id=${record.id}`
    })
  }

  const getFeatureIcon = (type: string) => {
    const iconProps = { size: 16 }
    switch (type) {
      case 'birthday': return <Calendar {...iconProps} color="#d97706" />
      case 'phone': return <Phone {...iconProps} color="#2563eb" />
      case 'name': return <User {...iconProps} color="#7c3aed" />
      case 'education': return <GraduationCap {...iconProps} color="#059669" />
      default: return null
    }
  }

  const getInputSummary = (record: HistoryRecord): string => {
    return record.input_data || ''
  }

  const getResultSummary = (record: HistoryRecord): string => {
    const r = record.result
    if (!r) return ''
    switch (record.feature_type) {
      case 'birthday':
        return `主性格 ${r.masterNum || ''} | 缺数 ${r.missingNums?.join(',') || '无'}`
      case 'phone':
        return `联合码 ${r.combinedCodes?.join(' ') || ''}`
      case 'name':
        return `D=${r.D || ''} C=${r.C || ''} B=${r.B || ''} A=${r.A || ''}`
      case 'education':
        return `EFG联合码 ${r.efgCode || ''}`
      default:
        return ''
    }
  }

  return (
    <View className='min-h-screen bg-gray-50'>
      {/* Header */}
      <View className='bg-white px-4 pt-4 pb-2'>
        <View className='flex items-center justify-between mb-3'>
          <View className='flex items-center' onClick={() => Taro.navigateBack()}>
            <ArrowLeft size={20} color='#333' />
            <Text className='ml-2 text-base text-gray-800'>历史记录</Text>
          </View>
          <View className='flex items-center gap-3'>
            {records.length > 0 && (
              <>
                <Button
                  variant='ghost'
                  size='sm'
                  onClick={() => {
                    setBatchMode(!batchMode)
                    setSelectedIds(new Set())
                  }}
                >
                  <Text className='text-xs'>{batchMode ? '取消' : '批量管理'}</Text>
                </Button>
                <Button
                  variant='ghost'
                  size='sm'
                  onClick={() => setShowClearDialog(true)}
                >
                  <Trash2 size={14} color='#ef4444' />
                  <Text className='ml-1 text-xs text-red-500'>清空</Text>
                </Button>
              </>
            )}
          </View>
        </View>

        {/* Filter tabs */}
        <View className='flex gap-2 overflow-x-auto pb-2'>
          {FILTER_TABS.map(tab => (
            <View
              key={tab.key}
              className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-[#6366f1] text-white'
                  : 'bg-gray-100 text-gray-600'
              }`}
              onClick={() => setFilter(tab.key)}
            >
              {tab.label}
            </View>
          ))}
        </View>
      </View>

      {/* Batch delete bar */}
      {batchMode && selectedIds.size > 0 && (
        <View className='bg-red-50 px-4 py-2 flex items-center justify-between'>
          <Text className='text-xs text-red-600'>已选 {selectedIds.size} 条</Text>
          <Button size='sm' variant='destructive' onClick={() => setShowDeleteDialog(true)}>
            <Text className='text-xs text-white'>删除选中</Text>
          </Button>
        </View>
      )}

      {/* Records list */}
      <ScrollView scrollY className='px-4 py-3' style={{ height: 'calc(100vh - 160px)' }}>
        {records.length === 0 ? (
          <View className='flex flex-col items-center justify-center py-20'>
            <Inbox size={48} color='#d1d5db' />
            <Text className='mt-4 text-sm text-gray-400 block'>暂无查询记录</Text>
            <Text className='mt-1 text-xs text-gray-300 block'>快去解锁你的数理盘吧！</Text>
            <Button
              className='mt-6 bg-[#6366f1] text-white rounded-full px-6'
              size='sm'
              onClick={() => Taro.switchTab({ url: '/pages/index/index' })}
            >
              <Text className='text-sm text-white'>去查询</Text>
            </Button>
          </View>
        ) : (
          <View className='flex flex-col gap-3'>
            {records.map(record => {
              const feature = FEATURE_LABELS[record.feature_type] || { label: '未知', color: 'bg-gray-100 text-gray-600' }
              return (
                <Card
                  key={record.id}
                  className='bg-white rounded-xl shadow-sm overflow-hidden'
                  onClick={() => !batchMode && goDetail(record)}
                >
                  <CardContent className='p-3'>
                    <View className='flex items-start justify-between'>
                      <View className='flex-1'>
                        {/* Top row: time + feature tag */}
                        <View className='flex items-center gap-2 mb-2'>
                          <Clock size={12} color='#9ca3af' />
                          <Text className='text-xs text-gray-400'>{record.timestamp}</Text>
                          <View className={`px-2 py-0.5 rounded-full text-xs ${feature.color}`}>
                            {feature.label}
                          </View>
                        </View>

                        {/* Input summary */}
                        <View className='flex items-center gap-2 mb-1'>
                          {getFeatureIcon(record.feature_type)}
                          <Text className='text-sm text-gray-800 font-medium block'>
                            {getInputSummary(record)}
                          </Text>
                        </View>

                        {/* Result summary */}
                        <Text className='text-xs text-gray-500 block mt-1'>
                          {getResultSummary(record)}
                        </Text>
                      </View>

                      {/* Right side: batch checkbox or arrow */}
                      {batchMode ? (
                        <View onClick={(e) => { e.stopPropagation(); toggleSelect(record.id) }}>
                          {selectedIds.has(record.id)
                            ? <SquareCheck size={20} color='#6366f1' />
                            : <Square size={20} color='#d1d5db' />
                          }
                        </View>
                      ) : (
                        <ChevronRight size={16} color='#d1d5db' />
                      )}
                    </View>
                  </CardContent>
                </Card>
              )
            })}
          </View>
        )}
      </ScrollView>

      {/* Clear all confirmation */}
      <Dialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              <View className='flex items-center gap-2'>
                <CircleAlert size={20} color='#ef4444' />
                <Text>确认清空</Text>
              </View>
            </DialogTitle>
          </DialogHeader>
          <Text className='text-sm text-gray-600 py-2 block'>
            确定要清空所有历史记录吗？此操作不可恢复。
          </Text>
          <DialogFooter>
            <Button variant='outline' onClick={() => setShowClearDialog(false)}>
              <Text>取消</Text>
            </Button>
            <Button variant='destructive' onClick={handleClearAll}>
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
          <Text className='text-sm text-gray-600 py-2 block'>
            确定要删除选中的 {selectedIds.size} 条记录吗？
          </Text>
          <DialogFooter>
            <Button variant='outline' onClick={() => setShowDeleteDialog(false)}>
              <Text>取消</Text>
            </Button>
            <Button variant='destructive' onClick={handleBatchDelete}>
              <Text className='text-white'>确认删除</Text>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </View>
  )
}
