import { useState, useEffect, useCallback } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Clock, Trash2, Eye, FileText, Smartphone, User, GraduationCap } from 'lucide-react-taro'
import { getAllRecords, clearAllRecords, deleteRecord, type HistoryRecord } from '@/utils/history'
import { initCloud, getHistory as getHistoryFromCloud } from '@/utils/cloud'

export default function HistoryPage() {
  const [records, setRecords] = useState<HistoryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showClearDialog, setShowClearDialog] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  // 加载历史记录
  const loadRecords = useCallback(async () => {
    setLoading(true)
    try {
      // 初始化云开发
      await initCloud()
      
      // 加载本地记录
      const localRecords = getAllRecords()
      
      // 尝试加载云端记录
      let cloudRecords: HistoryRecord[] = []
      try {
        const result = await getHistoryFromCloud()
        if (result?.records) {
          // 转换云端记录格式，补充缺失字段
          cloudRecords = result.records.map((r: any) => ({
            id: r._id || r.id || `cloud_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            timestamp: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
            timeStr: r.created_at ? formatCloudTime(r.created_at) : '刚刚',
            feature_type: r.feature_type || r.featureType || 'birthday',
            input_data: typeof r.input_data === 'object' ? JSON.stringify(r.input_data) : (r.input_data || ''),
            result_summary: r.result_summary || '',
            result: r.result || null,
          }))
        }
      } catch (e) {
        console.log('[History] 云端记录加载失败，使用本地记录', e)
      }
      
      // 合并记录（云端优先）
      const mergedRecords = cloudRecords.length > 0 ? cloudRecords : localRecords
      setRecords(mergedRecords)
    } catch (e) {
      console.error('[History] 加载失败', e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRecords()
  }, [loadRecords])

  // 删除单条记录
  const handleDelete = async (id: string) => {
    try {
      deleteRecord(id)
      setRecords(prev => prev.filter(r => r.id !== id))
      Taro.showToast({ title: '已删除', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: '删除失败', icon: 'error' })
    }
    setDeleteId(null)
  }

  // 清空所有记录
  const handleClearAll = () => {
    clearAllRecords()
    setRecords([])
    setShowClearDialog(false)
    Taro.showToast({ title: '已清空', icon: 'success' })
  }

  // 查看记录详情
  const handleViewRecord = (record: HistoryRecord) => {
    if (!record.id) {
      Taro.showToast({ title: '记录数据异常', icon: 'none' })
      return
    }
    Taro.navigateTo({
      url: `/pages/history-detail/index?id=${record.id}`
    })
  }

  // 获取功能类型图标
  const getFeatureIcon = (type: string) => {
    switch (type) {
      case 'birthday': return <FileText size={16} color="#f59e0b" strokeWidth={2} />
      case 'phone': return <Smartphone size={16} color="#3b82f6" strokeWidth={2} />
      case 'name': return <User size={16} color="#8b5cf6" strokeWidth={2} />
      case 'education': return <GraduationCap size={16} color="#10b981" strokeWidth={2} />
      default: return <Clock size={16} color="#6b7280" strokeWidth={2} />
    }
  }

  // 获取功能类型名称
  const getFeatureName = (type: string) => {
    switch (type) {
      case 'birthday': return '生日解读'
      case 'phone': return '手机号解读'
      case 'name': return '姓名解读'
      case 'education': return '教育方案'
      default: return '未知类型'
    }
  }

  // 获取输入内容显示
  const getInputDisplay = (record: HistoryRecord) => {
    const data = record.input_data
    if (typeof data === 'string') {
      try {
        const parsed = JSON.parse(data)
        if (parsed.year && parsed.month && parsed.day) {
          return `${parsed.year}-${String(parsed.month).padStart(2, '0')}-${String(parsed.day).padStart(2, '0')} ${parsed.gender === 'male' ? '男' : '女'}`
        }
        if (parsed.phoneLast4) {
          return `****${parsed.phoneLast4}`
        }
        if (parsed.name) {
          return `${parsed.name} ${parsed.gender === 'male' ? '男' : '女'}`
        }
      } catch (e) {
        return data
      }
    }
    return '查看详情'
  }

  // 格式化云端时间
  const formatCloudTime = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    
    if (days === 0) return '今天'
    if (days === 1) return '昨天'
    if (days < 7) return `${days}天前`
    if (days < 30) return `${Math.floor(days / 7)}周前`
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }

  if (loading) {
    return (
      <View className="flex items-center justify-center h-screen">
        <Text className="text-gray-500">加载中...</Text>
      </View>
    )
  }

  return (
    <View className="min-h-screen bg-gray-50 p-4 pb-20">
      {/* 标题栏 */}
      <View className="flex items-center justify-between mb-6">
        <Text className="text-xl font-bold text-gray-900">历史记录</Text>
        {records.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowClearDialog(true)}
          >
            <Trash2 size={16} color="#ef4444" className="mr-1" />
            <Text>清空</Text>
          </Button>
        )}
      </View>

      {/* 记录列表 */}
      {records.length === 0 ? (
        <View className="flex flex-col items-center justify-center py-20">
          <Clock size={48} color="#9ca3af" />
          <Text className="block text-gray-500 mt-4">暂无历史记录</Text>
          <Text className="block text-gray-400 text-sm mt-2">完成解读后会自动保存记录</Text>
        </View>
      ) : (
        <View className="space-y-3">
          {records.map(record => (
            <Card
              key={record.id}
              className="bg-white rounded-xl shadow-sm overflow-hidden"
              onClick={() => handleViewRecord(record)}
            >
              <CardContent className="p-4">
                <View className="flex items-start gap-3">
                  {/* 图标 */}
                  <View className="flex-shrink-0 w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center">
                    {getFeatureIcon(record.feature_type)}
                  </View>
                  
                  {/* 内容 */}
                  <View className="flex-1 min-w-0">
                    <View className="flex items-center gap-2 mb-1">
                      <Text className="text-sm font-semibold text-gray-900">
                        {getFeatureName(record.feature_type)}
                      </Text>
                    </View>
                    <Text className="block text-sm text-gray-600 truncate">
                      {getInputDisplay(record)}
                    </Text>
                    <Text className="block text-xs text-gray-400 mt-1">
                      {record.timeStr}
                    </Text>
                  </View>
                  
                  {/* 操作按钮 */}
                  <View className="flex-shrink-0 flex items-center gap-2">
                    <View className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center">
                      <Eye size={14} color="#6b7280" />
                    </View>
                    <View
                      className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center"
                      onClick={(e) => {
                        e.stopPropagation()
                        setDeleteId(record.id)
                      }}
                    >
                      <Trash2 size={14} color="#ef4444" />
                    </View>
                  </View>
                </View>
              </CardContent>
            </Card>
          ))}
        </View>
      )}

      {/* 删除确认对话框 */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              删除后无法恢复，确定要删除这条记录吗？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && handleDelete(deleteId)}>
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 清空确认对话框 */}
      <AlertDialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认清空</AlertDialogTitle>
            <AlertDialogDescription>
              将删除所有本地历史记录（云端记录不受影响），确定要清空吗？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearAll}>
              清空
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </View>
  )
}
