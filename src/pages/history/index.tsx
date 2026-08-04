import { useState, useEffect, useCallback } from 'react'
import { View, Text, ScrollView, Button as TaroButton } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage } from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Clock, Trash2, FileText, Smartphone, User, GraduationCap, Share } from 'lucide-react-taro'
import { getAllRecords, clearAllRecords, deleteRecord, type HistoryRecord } from '@/utils/history'

export default function HistoryPage() {
  const [records, setRecords] = useState<HistoryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showClearDialog, setShowClearDialog] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [currentShareRecord, setCurrentShareRecord] = useState<HistoryRecord | null>(null)

  // 分享功能 - 必须在页面顶层调用
  useShareAppMessage(() => {
    if (!currentShareRecord) {
      return {
        title: '文影数理盘 - 历史解读记录',
        path: '/pages/index/index'
      }
    }
    
    const record = currentShareRecord
    const type = record.feature_type
    const input = record.input_data || ''
    
    let shareTitle = '文影数理盘 - 我的解读记录'
    let sharePath = '/pages/index/index'
    
    // 根据记录类型生成分享内容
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
    
    return {
      title: shareTitle,
      path: sharePath
    }
  })

  // 每次页面显示时重新加载（从详情页返回后刷新）
  useDidShow(() => {
    const localRecords = getAllRecords()
    console.log('[History Page] useDidShow, records count:', localRecords.length)
    // 按时间倒序排列
    localRecords.sort((a, b) => b.timestamp - a.timestamp)
    setRecords(localRecords)
    setLoading(false)
  })

  useEffect(() => {
    const localRecords = getAllRecords()
    console.log('[History Page] useEffect, records count:', localRecords.length)
    console.log('[History Page] raw storage key:', 'numerology_history_v3')
    // 尝试直接读取存储
    try {
      const raw = Taro.getStorageSync('numerology_history_v3')
      console.log('[History Page] direct storage read:', raw ? JSON.parse(raw) : null)
    } catch (e) {
      console.log('[History Page] storage read error:', e)
    }
    localRecords.sort((a, b) => b.timestamp - a.timestamp)
    setRecords(localRecords)
    setLoading(false)
  }, [])

  // 删除单条记录
  const handleDelete = useCallback((id: string) => {
    deleteRecord(id)
    setRecords(prev => prev.filter(r => r.id !== id))
    setDeleteId(null)
    Taro.showToast({ title: '已删除', icon: 'success' })
  }, [])

  // 清空所有记录
  const handleClearAll = useCallback(() => {
    clearAllRecords()
    setRecords([])
    setShowClearDialog(false)
    Taro.showToast({ title: '已清空', icon: 'success' })
  }, [])

  // 查看详情 - 传递记录 id
  const handleViewRecord = useCallback((record: HistoryRecord) => {
    Taro.navigateTo({
      url: `/pages/history-detail/index?id=${record.id}`
    })
  }, [])

  // 获取功能类型图标
  const getFeatureIcon = (type: string) => {
    switch (type) {
      case 'birthday': return <FileText size={18} color="#FF8C6B" />
      case 'phone': return <Smartphone size={18} color="#3b82f6" />
      case 'name': return <User size={18} color="#8b5cf6" />
      case 'education': return <GraduationCap size={18} color="#10b981" />
      default: return <Clock size={18} color="#6b7280" />
    }
  }

  // 获取功能类型名称
  const getFeatureName = (type: string) => {
    switch (type) {
      case 'birthday': return '生日解读'
      case 'phone': return '手机号后四位'
      case 'name': return '姓名解读'
      case 'education': return '专属成长方案'
      default: return '解读'
    }
  }

  // 获取简要信息 - 显示用户原始输入
  const getSummary = (record: HistoryRecord): string => {
    // 直接显示用户输入的原始数据
    if (record.input_data) {
      return record.input_data
    }
    return record.result_summary || '查看详情'
  }

  // 格式化时间显示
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
    // 同一年不显示年份
    if (date.getFullYear() === now.getFullYear()) {
      return `${month}月${day}日`
    }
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
    <View className="min-h-screen bg-[#F8F6F0]">
      {/* 顶部标题栏 */}
      <View className="px-5 pt-6 pb-4 flex items-center justify-between">
        <Text className="block text-xl font-bold text-[#1A1A1A]">历史解读</Text>
        {records.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowClearDialog(true)}
            className="text-[#999] text-xs"
          >
            <Trash2 size={14} color="#999" className="mr-1" />
            <Text className="text-xs text-[#999]">清空</Text>
          </Button>
        )}
      </View>

      {/* 记录列表 */}
      {records.length === 0 ? (
        <View className="flex flex-col items-center justify-center py-32">
          <Clock size={48} color="#d4c5b0" />
          <Text className="block text-[#999] text-sm mt-4">暂无历史解读记录</Text>
          <Text className="block text-[#bbb] text-xs mt-2">完成解读后会自动保存到这里</Text>
        </View>
      ) : (
        <ScrollView scrollY className="px-5 pb-20" style={{ height: 'calc(100vh - 80px)' }}>
          <View className="space-y-3">
            {records.map(record => (
              <Card
                key={record.id}
                className="bg-white border-0 shadow-sm"
                style={{ borderRadius: '12px' }}
                onClick={() => handleViewRecord(record)}
              >
                <CardContent className="p-4">
                  <View className="flex items-start gap-3">
                    {/* 左侧图标 */}
                    <View className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#F8F6F0] flex items-center justify-center">
                      {getFeatureIcon(record.feature_type)}
                    </View>
                    
                    {/* 中间内容 */}
                    <View className="flex-1 min-w-0">
                      <View className="flex items-center gap-2 mb-1">
                        <Text className="block text-sm font-semibold text-[#1A1A1A]">
                          {getFeatureName(record.feature_type)}
                        </Text>
                        {/* 访问来源标签：member-会员 | consumed-已消耗 | free-免费（无标签或显示免费） */}
                        {record.accessType === 'member' && (
                          <Badge className="bg-[#8b5cf6] text-white text-xs px-2 py-0.5 rounded-full">
                            会员
                          </Badge>
                        )}
                        {record.accessType === 'consumed' && (
                          <Badge className="bg-[#FF8C6B] text-white text-xs px-2 py-0.5 rounded-full">
                            已消耗
                          </Badge>
                        )}
                        {record.accessType === 'free' && (
                          <Badge className="bg-[#10b981] text-white text-xs px-2 py-0.5 rounded-full">
                            免费
                          </Badge>
                        )}
                      </View>
                      <Text className="block text-sm text-[#666] truncate">
                        {getSummary(record)}
                      </Text>
                      <Text className="block text-xs text-[#999] mt-1">
                        {formatTime(record.timestamp)}
                      </Text>
                    </View>
                    
                    {/* 右侧操作按钮 */}
                    <View className="flex-shrink-0 flex items-center gap-2">
                      {/* 分享按钮 */}
                      <TaroButton
                        openType="share"
                        className="w-8 h-8 rounded-full bg-[#F8F6F0] flex items-center justify-center border-0 p-0 m-0"
                        style={{ padding: 0, margin: 0, backgroundColor: '#F8F6F0' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          setCurrentShareRecord(record)
                        }}
                      >
                        <Share size={14} color="#8B7355" />
                      </TaroButton>
                      {/* 删除按钮 */}
                      <View
                        className="w-8 h-8 rounded-full bg-[#F8F6F0] flex items-center justify-center"
                        onClick={(e) => {
                          e.stopPropagation()
                          setDeleteId(record.id)
                        }}
                      >
                        <Trash2 size={14} color="#ccc" />
                      </View>
                    </View>
                  </View>
                </CardContent>
              </Card>
            ))}
          </View>
        </ScrollView>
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
              将删除所有本地历史记录，确定要清空吗？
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
