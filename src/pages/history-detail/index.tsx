import { useState, useEffect } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Calendar, Phone, User, GraduationCap } from 'lucide-react-taro'
import DigitalDisk from '@/components/DigitalDisk'
import { getRecordById } from '@/utils/history'
import { initCloud, getHistory as getHistoryFromCloud } from '@/utils/cloud'
import type { HistoryRecord } from '@/utils/history'

const FEATURE_ICONS: Record<string, any> = {
  birthday: Calendar,
  phone: Phone,
  name: User,
  education: GraduationCap,
}

const FEATURE_NAMES: Record<string, string> = {
  birthday: '生日解读',
  phone: '手机号后四位解读',
  name: '姓名解读',
  education: '文影生辰专属成长方案',
}

export default function HistoryDetailPage() {
  const router = useRouter()
  const [record, setRecord] = useState<HistoryRecord | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadRecord = async () => {
      setLoading(true)
      const recordId = router.params.id
      const dataStr = router.params.data
      
      // 优先通过 data 参数加载（完整记录数据）
      if (dataStr) {
        try {
          const parsed = JSON.parse(decodeURIComponent(dataStr))
          setRecord(parsed)
          setLoading(false)
          return
        } catch (_e) {
          console.warn('[HistoryDetail] data 参数解析失败')
        }
      }
      
      // 通过 id 加载（先查本地，再查云端）
      if (recordId) {
        // 1. 先查本地
        const localRecord = getRecordById(recordId)
        if (localRecord) {
          setRecord(localRecord)
          setLoading(false)
          return
        }
        
        // 2. 查云端
        try {
          await initCloud()
          const result = await getHistoryFromCloud()
          if (result?.records) {
            const cloudRecord = result.records.find((r: any) => r._id === recordId)
            if (cloudRecord) {
              // 转换云端记录格式
              const converted: HistoryRecord = {
                id: cloudRecord._id,
                timestamp: cloudRecord.created_at ? new Date(cloudRecord.created_at).getTime() : Date.now(),
                timeStr: '',
                feature_type: (cloudRecord as any).feature_type || 'birthday',
                input_data: typeof (cloudRecord as any).input_data === 'object' ? JSON.stringify((cloudRecord as any).input_data) : ((cloudRecord as any).input_data || ''),
                result_summary: (cloudRecord as any).result_summary || '',
                result: (cloudRecord as any).result || null,
              }
              setRecord(converted)
              setLoading(false)
              return
            }
          }
        } catch (e) {
          console.error('[HistoryDetail] 云端查询失败', e)
        }
      }
      
      // 都没找到
      Taro.showToast({ title: '记录不存在', icon: 'none' })
      setLoading(false)
    }
    
    loadRecord()
  }, [router.params.id, router.params.data])

  if (loading) {
    return (
      <View className='flex items-center justify-center min-h-screen'>
        <Text className='text-gray-500'>加载中...</Text>
      </View>
    )
  }

  if (!record) {
    return (
      <View className='flex items-center justify-center min-h-screen'>
        <Text className='text-gray-500'>记录不存在或已删除</Text>
      </View>
    )
  }

  const Icon = FEATURE_ICONS[record.feature_type] || Calendar
  const featureName = FEATURE_NAMES[record.feature_type] || '未知'

  // Parse input_data (stored as JSON string)
  let inputData: any = {}
  try {
    inputData = typeof record.input_data === 'string' ? JSON.parse(record.input_data) : record.input_data
  } catch (_e) {
    inputData = { raw: record.input_data }
  }

  const renderBirthdayDetail = () => {
    const r: any = record.result
    return (
      <View className='space-y-4'>
        {/* 主性格 */}
        <Card>
          <CardContent className='p-4'>
            <Text className='block text-lg font-bold text-[#8B7355] mb-2'>主性格（日干 A）</Text>
            <View className='flex items-center gap-3 mb-2'>
              <View className='w-12 h-12 rounded-full bg-[#8B7355] flex items-center justify-center'>
                <Text className='text-white text-xl font-bold'>{r.masterNum}</Text>
              </View>
              <Text className='text-sm text-gray-600'>{r.masterTag || ''}</Text>
            </View>
            {r.masterInterpretation && (
              <Text className='block text-sm text-gray-700 leading-relaxed mt-2'>
                {r.masterInterpretation}
              </Text>
            )}
          </CardContent>
        </Card>

        {/* 数理盘 */}
        {r.A != null && r.B != null && r.C != null && r.D != null && (
          <DigitalDisk a={r.A} b={r.B} c={r.C} d={r.D} readOnly />
        )}

        {/* 12组联合码 */}
        {r.unionCodes?.length > 0 && (
          <Card>
            <CardContent className='p-4'>
              <Text className='block text-lg font-bold text-[#8B7355] mb-3'>12组联合码</Text>
              <View className='space-y-3'>
                {r.unionCodes.map((code: string, idx: number) => (
                  <View key={idx} className='bg-gray-50 rounded-lg p-3'>
                    <Text className='block text-sm font-medium text-gray-800 mb-1'>
                      第{idx + 1}组：{code}
                    </Text>
                    {r.unionCodeInterpretations?.[idx] && (
                      <Text className='block text-xs text-gray-600 leading-relaxed'>
                        {r.unionCodeInterpretations[idx]}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            </CardContent>
          </Card>
        )}

        {/* 血亲关系 */}
        {r.bloodRelations?.length > 0 && (
          <Card>
            <CardContent className='p-4'>
              <Text className='block text-lg font-bold text-[#8B7355] mb-3'>血亲关系</Text>
              <View className='space-y-2'>
                {r.bloodRelations.map((rel: any, idx: number) => (
                  <View key={idx} className='flex items-center gap-2 bg-gray-50 rounded-lg p-2'>
                    <Text className='text-sm font-medium text-gray-700 min-w-16'>{rel.title}</Text>
                    <Text className='text-sm text-gray-600'>{rel.numbers?.join(', ')}</Text>
                    {rel.shiShen && (
                      <Text className='text-xs text-[#8B7355] ml-auto'>{rel.shiShen}</Text>
                    )}
                  </View>
                ))}
              </View>
            </CardContent>
          </Card>
        )}

        {/* 十神分析 */}
        {r.tenGodsAnalysis?.length > 0 && (
          <Card>
            <CardContent className='p-4'>
              <Text className='block text-lg font-bold text-[#8B7355] mb-3'>十神六亲关系</Text>
              <View className='space-y-2'>
                {r.tenGodsAnalysis.map((item: any, idx: number) => (
                  <View key={idx} className='bg-gray-50 rounded-lg p-3'>
                    <View className='flex items-center gap-2 mb-1'>
                      <Text className='text-sm font-medium text-gray-800'>{item.position}</Text>
                      <Text className='text-xs text-[#8B7355]'>{item.shiShen}</Text>
                      {item.bloodName && (
                        <Text className='text-xs text-gray-500'>（{item.bloodName}）</Text>
                      )}
                    </View>
                    <Text className='block text-xs text-gray-600'>
                      数字：{item.numbers?.join(', ')} | 五行：{item.wuXing} {item.yinYang}
                    </Text>
                  </View>
                ))}
              </View>
            </CardContent>
          </Card>
        )}

        {/* 缺数补益 */}
        {r.missingRemedy && (
          <Card>
            <CardContent className='p-4'>
              <Text className='block text-lg font-bold text-[#8B7355] mb-2'>缺数补益方案</Text>
              <Text className='block text-sm text-gray-700 leading-relaxed'>
                {r.missingRemedy}
              </Text>
            </CardContent>
          </Card>
        )}
      </View>
    )
  }

  const renderPhoneDetail = () => {
    const r = record.result
    return (
      <View className='space-y-4'>
        <Card>
          <CardContent className='p-4'>
            <Text className='block text-lg font-bold text-[#8B7355] mb-2'>手机号后四位</Text>
            <Text className='block text-2xl font-bold text-gray-800 mb-4'>
              {inputData.phoneLast4}
            </Text>
            <View className='space-y-3'>
              <View className='bg-gray-50 rounded-lg p-3'>
                <Text className='block text-sm font-medium text-gray-700 mb-1'>对应数字位</Text>
                <Text className='block text-sm text-gray-600'>
                  D={r.D} C={r.C} B={r.B} A={r.A}
                </Text>
              </View>
              {r.combinedCodes?.length > 0 && (
                <View className='bg-gray-50 rounded-lg p-3'>
                  <Text className='block text-sm font-medium text-gray-700 mb-2'>联合码解读</Text>
                  {r.combinedCodes.map((code: string, idx: number) => (
                    <View key={idx} className='mb-2'>
                      <Text className='block text-sm font-medium text-[#8B7355]'>{code}</Text>
                      {r.combinedCodeInterpretations?.[idx] && (
                        <Text className='block text-xs text-gray-600 mt-1'>
                          {r.combinedCodeInterpretations[idx]}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </View>
          </CardContent>
        </Card>
      </View>
    )
  }

  const renderNameDetail = () => {
    const r = record.result
    return (
      <View className='space-y-4'>
        <Card>
          <CardContent className='p-4'>
            <Text className='block text-lg font-bold text-[#8B7355] mb-2'>姓名</Text>
            <Text className='block text-2xl font-bold text-gray-800 mb-4'>
              {inputData.name}
            </Text>
            <View className='space-y-3'>
              <View className='bg-gray-50 rounded-lg p-3'>
                <Text className='block text-sm font-medium text-gray-700 mb-1'>拆字结果</Text>
                <Text className='block text-sm text-gray-600'>
                  D={r.D}（部首1）C={r.C}（非部首1）B={r.B}（部首2）A={r.A}（非部首2）
                </Text>
              </View>
              {r.combinedCodes?.length > 0 && (
                <View className='bg-gray-50 rounded-lg p-3'>
                  <Text className='block text-sm font-medium text-gray-700 mb-2'>联合码解读</Text>
                  {r.combinedCodes.map((code: string, idx: number) => (
                    <View key={idx} className='mb-2'>
                      <Text className='block text-sm font-medium text-[#8B7355]'>{code}</Text>
                      {r.combinedCodeInterpretations?.[idx] && (
                        <Text className='block text-xs text-gray-600 mt-1'>
                          {r.combinedCodeInterpretations[idx]}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </View>
          </CardContent>
        </Card>
      </View>
    )
  }

  const renderEducationDetail = () => {
    const r = record.result
    return (
      <View className='space-y-4'>
        <Card>
          <CardContent className='p-4'>
            <Text className='block text-lg font-bold text-[#8B7355] mb-2'>EFG联合码</Text>
            <View className='flex items-center gap-3 mb-4'>
              <View className='w-16 h-16 rounded-full bg-[#8B7355] flex items-center justify-center'>
                <Text className='text-white text-xl font-bold'>{r.efgCode}</Text>
              </View>
              <View>
                <Text className='block text-sm text-gray-600'>E={r.E} F={r.F} G={r.G}</Text>
              </View>
            </View>
          </CardContent>
        </Card>

        {r.basicInterpretation && (
          <Card>
            <CardContent className='p-4'>
              <Text className='block text-lg font-bold text-[#8B7355] mb-2'>基本特征</Text>
              <Text className='block text-sm text-gray-700 leading-relaxed'>
                {r.basicInterpretation}
              </Text>
            </CardContent>
          </Card>
        )}

        {r.educationPlan && (
          <Card>
            <CardContent className='p-4'>
              <Text className='block text-lg font-bold text-[#8B7355] mb-2'>成长方案解读</Text>
              <Text className='block text-sm text-gray-700 leading-relaxed'>
                {r.educationPlan}
              </Text>
            </CardContent>
          </Card>
        )}
      </View>
    )
  }

  const renderDetail = () => {
    switch (record.feature_type) {
      case 'birthday':
        return renderBirthdayDetail()
      case 'phone':
        return renderPhoneDetail()
      case 'name':
        return renderNameDetail()
      case 'education':
        return renderEducationDetail()
      default:
        return <Text className='text-gray-500'>未知功能类型</Text>
    }
  }

  return (
    <View className='min-h-screen' style={{ backgroundColor: '#F8F6F0' }}>
      {/* 顶部信息栏 */}
      <View className='bg-white px-4 py-4 shadow-sm'>
        <View className='flex items-center gap-3'>
          <View className='w-10 h-10 rounded-full bg-[#8B7355]/10 flex items-center justify-center'>
            <Icon size={20} color='#8B7355' />
          </View>
          <View>
            <Text className='block text-lg font-bold text-gray-800'>{featureName}</Text>
            <Text className='block text-xs text-gray-500'>{record.timestamp}</Text>
          </View>
        </View>
      </View>

      {/* 详情内容 */}
      <ScrollView scrollY className='flex-1' style={{ height: 'calc(100vh - 80px)' }}>
        <View className='p-4'>
          {renderDetail()}
        </View>
      </ScrollView>
    </View>
  )
}
