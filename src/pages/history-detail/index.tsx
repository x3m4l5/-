import { useState, useRef, useCallback, useEffect } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react-taro'
import {
  getShiShen,
  getBloodNameByShiShen,
  getUnionCodeInterpretation,
  isSpecialUnionCode,
  root,
} from '@/utils/numerology'
import { eduKnowledge } from '@/utils/edu-knowledge'
import { getChildInterpretation } from '@/utils/numerology-data-children'
import DigitalDisk from '@/components/DigitalDisk'
import { getRecordById, updateRecordById, type HistoryRecord } from '@/utils/history'
import { Network } from '@/network'

export default function HistoryDetailPage() {
  const router = useRouter()
  const [isInternal] = useState(() => Taro.getStorageSync('isInternal') || false)
  const [record] = useState<HistoryRecord | null>(() => {
    // 优先通过 id 查询本地存储
    const id = router.params.id
    if (id) {
      const r = getRecordById(id)
      if (r) return r
    }
    // 兼容旧方式：通过 data 参数传递完整数据
    const dataStr = router.params.data
    if (dataStr) {
      try {
        return JSON.parse(decodeURIComponent(dataStr)) as HistoryRecord
      } catch {
        return null
      }
    }
    return null
  })

  const scrollRef = useRef<any>(null)
  const codeRefs = useRef<(any)[]>([])
  const statusBarHeight = Taro.getSystemInfoSync().statusBarHeight || 0
  const navBarHeight = 44

  // 消耗解锁状态
  const [unlocked, setUnlocked] = useState(() => {
    // 如果记录已有完整解读且已付费，则直接解锁
    return record?.isPaid && record?.result?.fullText ? true : false
  })
  const [quota, setQuota] = useState(0)
  const [isMember, setIsMember] = useState(false)
  const [consuming, setConsuming] = useState(false)
  const [fullText, setFullText] = useState(() => record?.result?.fullText || '')

  // 查询权益状态
  useEffect(() => {
    // ========== 测试会员检查 ==========
    // 临时测试密码273456设置的测试会员身份（正式部署时删除）
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    if (isTestMember) {
      setQuota(999)
      setIsMember(true)
      setUnlocked(true)
      // 测试会员：如果历史记录没有 fullText，重新获取
      if (!record?.result?.fullText && record?.input_data) {
        const match = record.input_data.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/)
        if (match) {
          const birthday = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
          Network.containerRequest({
            url: '/api/interpretation/consume',
            method: 'POST',
            data: { birthday },
          }).then((res: any) => {
            const data = res?.data
            if (data?.code === 200 && data?.data?.fullText) {
              setFullText(data.data.fullText)
            }
          }).catch(() => {})
        }
      }
      return
    }
    // ========== 测试会员检查结束 ==========
    
    Network.containerRequest({
      url: '/api/payment/benefits/status',
      method: 'GET',
    }).then((res: any) => {
      const resData = res?.data
      if (resData?.code === 200) {
        setQuota(resData.data?.singleQuota || 0)
        setIsMember(resData.data?.isActive || false)
        // 如果是会员且历史记录没有完整内容，重新获取
        if (resData.data?.isActive) {
          setUnlocked(true)
          setIsMember(true)
          // 如果历史记录没有 fullText，重新获取
          if (!record?.result?.fullText && record?.input_data) {
            const match = record.input_data.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/)
            if (match) {
              const birthday = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
              Network.containerRequest({
                url: '/api/interpretation/consume',
                method: 'POST',
                data: { birthday },
              }).then((res2: any) => {
                const data = res2?.data
                if (data?.code === 200 && data?.data?.fullText) {
                  setFullText(data.data.fullText)
                }
              }).catch(() => {})
            }
          }
        }
      }
    }).catch(() => {})
  }, [])

  // 刷新完整内容
  const refreshFullText = useCallback(() => {
    if (!record?.input_data) return
    
    const match = record.input_data.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/)
    if (!match) return
    
    const birthday = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
    setFullText('') // 清空显示加载中
    Network.containerRequest({
      url: '/api/interpretation/consume',
      method: 'POST',
      data: { birthday },
    }).then((res: any) => {
      const data = res?.data
      if (data?.code === 200 && data?.data?.fullText) {
        setFullText(data.data.fullText)
      }
    }).catch(() => {
      setFullText('加载失败，请重试')
    })
  }, [record])

  // 消耗解锁
  const handleConsume = useCallback(async () => {
    if (!record) return

    // 会员态直接解锁
    if (record.isPaid) {
      setUnlocked(true)
      return
    }

    // 从 input_data 中解析生日（格式：2024年1月15日）
    let birthday: string | null = null
    if (record.input_data) {
      const match = record.input_data.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/)
      if (match) {
        const [, y, m, d] = match
        birthday = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
      }
    }

    if (!birthday) {
      Taro.showToast({ title: '无法获取生日信息', icon: 'none' })
      return
    }

    setConsuming(true)
    Taro.showLoading({ title: '解锁中...' })

    try {
      const res = await Network.containerRequest({
        url: '/api/interpretation/consume',
        method: 'POST',
        data: { birthday },
      })
      const resData = res.data
      console.log('[history-detail] consume response:', resData)

      if (resData?.code === 200 && resData.data?.success) {
        setUnlocked(true)
        setQuota(resData.data.quota || 0)
        if (resData.data.fullText) {
          setFullText(resData.data.fullText)
          // 合并进既有记录（UPDATE，不新增第二条）
          updateRecordById(record.id, {
            isPaid: true,
            result: { ...record.result, fullText: resData.data.fullText },
          })
        }
        Taro.showToast({ title: '解锁成功', icon: 'success' })
      } else {
        Taro.showToast({ title: resData?.data?.msg || '消耗失败', icon: 'none' })
      }
    } catch (error) {
      console.error('[history-detail] consume error:', error)
      Taro.showToast({ title: '解锁失败，请重试', icon: 'none' })
    } finally {
      setConsuming(false)
      Taro.hideLoading()
    }
  }, [record])

  const goBack = useCallback(() => { Taro.navigateBack() }, [])

  if (!record || !record.result) {
    return (
      <View className="flex items-center justify-center min-h-screen bg-[#F8F6F0]">
        <Text className="text-[#999] text-sm">记录数据不存在</Text>
      </View>
    )
  }

  const result = record.result
  const featureType = record.feature_type

  // 血亲称谓
  const getBloodLabel = (shiShen: string, g: string): string => {
    const names = getBloodNameByShiShen(shiShen, g)
    return names.length > 0 ? names.join('/') : shiShen
  }

  // 计算A/B/C/D基础联合码
  const getBaseCodes = (r: any): string[] => {
    const { A, B, C, D, G } = r
    const makeCode = (digit: number) => {
      const third = root(digit + G)
      return `${digit}${G}${third}`
    }
    return [makeCode(A), makeCode(B), makeCode(C), makeCode(D)]
  }

  // 结果卡片
  const renderResultCard = (title: string, children: React.ReactNode) => (
    <Card className="shadow-sm mb-4" style={{ borderRadius: '16px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
      <CardContent className="p-5">
        <Text className="block text-lg font-bold text-[#8B7355] mb-3">{title}</Text>
        {children}
      </CardContent>
    </Card>
  )

  // 导航栏
  const titleMap: Record<string, string> = {
    birthday: '历史解读详情',
    phone: '历史解读详情',
    name: '历史解读详情',
    education: '历史解读详情',
  }

  // 教育方案结果
  const renderEducationResult = () => {
    const { E, F, G } = result
    const efgCode = `${E}${F}${G}`
    const eduInterp = eduKnowledge[efgCode] || null
    const gender = result.gender || 'male'

    return (
      <View style={{ backgroundColor: '#F8F6F0' }}>
        {/* 导航栏 */}
        <View className="flex items-center justify-center relative" style={{ height: `${navBarHeight}px`, paddingTop: `${statusBarHeight}px`, backgroundColor: '#F8F6F0' }}>
          <View className="absolute left-0 flex items-center justify-center active:opacity-60" style={{ top: `${statusBarHeight}px`, height: `${navBarHeight}px`, width: '44px' }} onClick={goBack}>
            <ArrowLeft size={20} color="#1A1A1A" />
          </View>
          <Text className="block text-lg font-bold text-[#1A1A1A]">{titleMap[featureType] || '历史解读详情'}</Text>
        </View>

        <ScrollView scrollY ref={scrollRef} style={{ height: 'calc(100vh - 44px)' }}>
          <View className="px-5 py-5">
            {/* 基础信息区域 */}
            <Card className="shadow-sm mb-4" style={{ borderRadius: '16px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
              <CardContent className="p-5">
                <Text className="block text-lg font-bold text-[#8B7355] mb-3">基础信息</Text>
                {/* 生日 */}
                <View className="flex items-start mb-2">
                  <Text className="block text-sm text-[#999] w-20 shrink-0">生日</Text>
                  <Text className="block text-sm text-[#1A1A1A]">{result.birthday || record?.input_data || '-'}</Text>
                </View>
                {/* 性别 */}
                <View className="flex items-start">
                  <Text className="block text-sm text-[#999] w-20 shrink-0">性别</Text>
                  <Text className="block text-sm text-[#1A1A1A]">
                    {(record?.input_data?.includes('女') ? 'female' : (result.gender || 'male')) === 'female' ? '女' : '男'}
                  </Text>
                </View>
              </CardContent>
            </Card>

            {/* 数字盘 - 仅会员或已解锁显示 */}
            {(isMember || unlocked) && (
              <Card className="shadow-sm mb-4" style={{ borderRadius: '16px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                <CardContent className="p-5">
                  <Text className="block text-lg font-bold text-[#8B7355] mb-3">数字能量盘</Text>
                  <DigitalDisk
                    a={result.A} b={result.B} c={result.C} d={result.D}
                  />
                </CardContent>
              </Card>
            )}

            {/* 81组联合码解读 - 儿童成长版 */}
            <Card className="shadow-sm mb-4" style={{ borderRadius: '16px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
              <CardContent className="p-5">
                <Text className="block text-lg font-bold text-[#8B7355] mb-3">主性格联合码解读</Text>
                <View className="space-y-3">
                  {isMember || unlocked ? (
                    <>
                      <Text className="block text-sm text-[#1A1A1A] mb-2">主性格联合码：{efgCode}</Text>
                      {(() => {
                        const childInterp = getChildInterpretation(efgCode)
                        return childInterp ? (
                          <>
                            <Text className="block text-sm font-bold text-[#1A1A1A]">{childInterp.title}</Text>
                            <Text className="block text-sm text-[#666] leading-relaxed">{childInterp.content}</Text>
                          </>
                        ) : (
                          <Text className="block text-sm text-[#999]">暂无解读</Text>
                        )
                      })()}
                    </>
                  ) : (
                    <Text className="block text-sm text-[#999]">解锁后查看完整解读</Text>
                  )}
                </View>
              </CardContent>
            </Card>

            {/* education 只显示成长方案解读，不显示数字盘/联合码 */}

            {eduInterp && renderResultCard('成长方案解读', (
              <View>
                {eduInterp.personality && (
                  <View className="mb-3">
                    <Text className="block text-sm font-bold text-[#1A1A1A] mb-1">性格特质</Text>
                    <Text className="block text-sm text-[#666] leading-relaxed">{eduInterp.personality}</Text>
                  </View>
                )}
                {eduInterp.talents && (
                  <View className="mb-3">
                    <Text className="block text-sm font-bold text-[#1A1A1A] mb-1">天赋优势</Text>
                    <Text className="block text-sm text-[#666] leading-relaxed">{eduInterp.talents}</Text>
                  </View>
                )}
                {eduInterp.growth && (
                  <View className="mb-3">
                    <Text className="block text-sm font-bold text-[#1A1A1A] mb-1">成长短板</Text>
                    <Text className="block text-sm text-[#666] leading-relaxed">{eduInterp.growth}</Text>
                  </View>
                )}
                {eduInterp.education && (
                  <View className="mb-3">
                    <Text className="block text-sm font-bold text-[#1A1A1A] mb-1">科学教育建议</Text>
                    <Text className="block text-sm text-[#666] leading-relaxed">{eduInterp.education}</Text>
                  </View>
                )}
                {eduInterp.career && (
                  <View className="mb-3">
                    <Text className="block text-sm font-bold text-[#1A1A1A] mb-1">优势培养方向</Text>
                    <Text className="block text-sm text-[#666] leading-relaxed">{eduInterp.career}</Text>
                  </View>
                )}
              </View>
            ))}

            {/* 教育方案不显示命理板块（血亲定位/十神/血亲链） */}
            {featureType !== 'education' && renderBloodRelation(result, gender, featureType === 'birthday')}
            {featureType !== 'education' && renderShiShenAnalysis(result, gender)}
            {featureType !== 'education' && renderBloodChain(result, gender)}

            {/* 用1次解读解锁完整方案按钮 - 仅 education 且未解锁且非会员且非内部模式 */}
            {featureType === 'education' && !unlocked && !isMember && !isInternal && quota <= 0 && (
              <Card className="shadow-sm mb-4" style={{ borderRadius: '16px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                <CardContent className="p-5">
                  <Text className="block text-base font-bold text-[#1A1A1A] mb-2">完整方案解读</Text>
                  <Text className="block text-sm text-[#666] mb-4">
                    解锁完整的专属成长方案，包含五大核心维度的深度解读与落地建议。
                  </Text>
                  <Button
                    className="w-full"
                    style={{ backgroundColor: '#8B7355', color: '#fff' }}
                    disabled={consuming}
                    onClick={handleConsume}
                  >
                    <Text className="text-sm font-medium">
                      {consuming ? '解锁中...' : `用1次解读解锁完整方案（剩余${quota}次）`}
                    </Text>
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* 解锁后展示完整方案 */}
            {unlocked && (
              <Card className="shadow-sm mb-4" style={{ borderRadius: '16px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                <CardContent className="p-5">
                  <View className="flex justify-between items-center mb-3">
                    <Text className="block text-lg font-bold text-[#8B7355]">完整方案解读</Text>
                    <Button
                      size="sm"
                      className="px-3 py-1"
                      style={{ backgroundColor: '#f0f0f0', color: '#666', borderRadius: '8px', minHeight: '28px' }}
                      onClick={() => refreshFullText()}
                    >
                      <Text className="text-xs">刷新</Text>
                    </Button>
                  </View>
                  {fullText ? (
                    <Text className="block text-sm text-[#333] leading-relaxed whitespace-pre-wrap">{fullText}</Text>
                  ) : (
                    <Text className="block text-sm text-[#999]">加载中...</Text>
                  )}
                </CardContent>
              </Card>
            )}

            {/* 免责声明 */}
            {renderDisclaimer()}
          </View>
        </ScrollView>
      </View>
    )
  }

  // 血亲定位板块
  const renderBloodRelation = (r: any, gender: string, isBirthday: boolean) => {
    const { A, B, C, D, G } = r
    const dayMaster = G
    const baseCodeList = r.baseCodes || getBaseCodes(r)
    const posLabels = ['A', 'B', 'C', 'D']
    const digits = [A, B, C, D]

    return renderResultCard('基础数字位血亲定位', (
      <View>
        {posLabels.map((pos, idx) => {
          const digit = digits[idx]
          const code = baseCodeList[idx]
          const isSpecial = isBirthday && isSpecialUnionCode(code)
          const kbLabel = isBirthday ? (isSpecial ? '19组' : '81组') : '81组'
          const interpretation = getUnionCodeInterpretation(code, pos)
          const shiShen = getShiShen(dayMaster, digit)
          const bloodLabel = getBloodLabel(shiShen, gender)
          return (
            <View key={pos} className="mb-4 pb-4 border-b last:border-b-0 last:mb-0 last:pb-0" style={{ borderColor: '#F5F5F5' }}>
              <View className="flex items-center gap-2 mb-2 flex-wrap">
                <Text className="block text-base font-bold text-[#8B7355]">{pos}位: {code}</Text>
                <Badge className="text-xs" style={{ backgroundColor: '#F5F5F5', color: '#999' }}>
                  <Text className="text-xs" style={{ color: '#999' }}>{kbLabel}</Text>
                </Badge>
                <Badge className="text-xs" style={{ backgroundColor: '#F0EBF5', color: '#9B7ED8' }}>
                  <Text className="text-xs" style={{ color: '#9B7ED8' }}>{shiShen}</Text>
                </Badge>
                {bloodLabel && (
                  <Badge className="text-xs" style={{ backgroundColor: '#E8F5EE', color: '#6BC78F' }}>
                    <Text className="text-xs" style={{ color: '#6BC78F' }}>→ {bloodLabel}</Text>
                  </Badge>
                )}
              </View>
              <Text className="block text-sm text-[#666] leading-relaxed">{interpretation}</Text>
            </View>
          )
        })}
      </View>
    ))
  }

  // 十神关系分析板块
  const renderShiShenAnalysis = (r: any, gender: string) => {
    const { A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P } = r
    const dayMaster = G

    const positions: [string, number][] = [
      ['A', A], ['B', B], ['C', C], ['D', D],
      ['E', E], ['F', F], ['H', H], ['I', I], ['J', J],
      ['K', K], ['L', L], ['M', M], ['N', N], ['O', O], ['P', P],
    ]

    return renderResultCard('十神关系分析', (
      <View>
        {positions.map(([pos, num]) => {
          const shiShen = getShiShen(dayMaster, num)
          const bloodLabel = getBloodLabel(shiShen, gender)
          return (
            <View key={pos} className="mb-3 pb-3 border-b last:border-b-0 last:mb-0 last:pb-0" style={{ borderColor: '#F5F5F5' }}>
              <View className="flex items-center gap-2 flex-wrap">
                <Text className="block text-sm font-bold text-[#8B7355]">位置{pos}={num}</Text>
                <Text className="block text-sm text-[#9B7ED8]">→ {shiShen}</Text>
                {bloodLabel && <Text className="block text-sm text-[#6BC78F]">→ {bloodLabel}</Text>}
              </View>
            </View>
          )
        })}
      </View>
    ))
  }

  // 血亲链推演板块
  const renderBloodChain = (r: any, _gender?: string) => {
    const dayMaster = r.G

    const fatherNum = (() => {
      for (let i = 0; i <= 9; i++) { if (getShiShen(dayMaster, i) === '偏财') return i }
      return null
    })()
    const motherNum = (() => {
      for (let i = 0; i <= 9; i++) { if (getShiShen(dayMaster, i) === '正印') return i }
      return null
    })()

    const fatherChain: { relative: string; number: number; shiShen: string }[] = []
    if (fatherNum !== null) {
      fatherChain.push({ relative: '爸爸', number: fatherNum, shiShen: getShiShen(dayMaster, fatherNum) })
      for (let i = 0; i <= 9; i++) { if (getShiShen(fatherNum, i) === '偏财') { fatherChain.push({ relative: '爷爷', number: i, shiShen: getShiShen(dayMaster, i) }); break } }
      for (let i = 0; i <= 9; i++) { if (getShiShen(fatherNum, i) === '正印') { fatherChain.push({ relative: '奶奶', number: i, shiShen: getShiShen(dayMaster, i) }); break } }
      for (let i = 0; i <= 9; i++) { if (i !== fatherNum && getShiShen(fatherNum, i) === '比肩') { fatherChain.push({ relative: '叔叔/伯伯', number: i, shiShen: getShiShen(dayMaster, i) }); break } }
      for (let i = 0; i <= 9; i++) { if (i !== fatherNum && getShiShen(fatherNum, i) === '劫财') { fatherChain.push({ relative: '姑姑', number: i, shiShen: getShiShen(dayMaster, i) }); break } }
    }

    const motherChain: { relative: string; number: number; shiShen: string }[] = []
    if (motherNum !== null) {
      motherChain.push({ relative: '妈妈', number: motherNum, shiShen: getShiShen(dayMaster, motherNum) })
      for (let i = 0; i <= 9; i++) { if (getShiShen(motherNum, i) === '正印') { motherChain.push({ relative: '外婆', number: i, shiShen: getShiShen(dayMaster, i) }); break } }
      for (let i = 0; i <= 9; i++) { if (getShiShen(motherNum, i) === '偏财') { motherChain.push({ relative: '外公', number: i, shiShen: getShiShen(dayMaster, i) }); break } }
      for (let i = 0; i <= 9; i++) { if (i !== motherNum && getShiShen(motherNum, i) === '劫财') { motherChain.push({ relative: '舅舅', number: i, shiShen: getShiShen(dayMaster, i) }); break } }
      for (let i = 0; i <= 9; i++) { if (i !== motherNum && getShiShen(motherNum, i) === '比肩') { motherChain.push({ relative: '姨妈', number: i, shiShen: getShiShen(dayMaster, i) }); break } }
    }

    return renderResultCard('血亲链推演', (
      <View>
        <View className="mb-4">
          <Text className="block text-sm font-semibold text-[#9B7ED8] mb-2">父系链</Text>
          <View className="flex flex-wrap gap-2">
            {fatherChain.map((item, idx) => (
              <Badge key={idx} className="text-xs py-1 px-2" style={{ backgroundColor: '#F5F5F5', color: '#666' }}>
                <Text className="text-xs" style={{ color: '#666' }}>{item.relative}: {item.number}({item.shiShen})</Text>
              </Badge>
            ))}
            {fatherChain.length === 0 && <Text className="block text-xs text-[#999]">无法推算</Text>}
          </View>
        </View>
        <View>
          <Text className="block text-sm font-semibold text-[#9B7ED8] mb-2">母系链</Text>
          <View className="flex flex-wrap gap-2">
            {motherChain.map((item, idx) => (
              <Badge key={idx} className="text-xs py-1 px-2" style={{ backgroundColor: '#F5F5F5', color: '#666' }}>
                <Text className="text-xs" style={{ color: '#666' }}>{item.relative}: {item.number}({item.shiShen})</Text>
              </Badge>
            ))}
            {motherChain.length === 0 && <Text className="block text-xs text-[#999]">无法推算</Text>}
          </View>
        </View>
      </View>
    ))
  }

  // 免责声明
  const renderDisclaimer = () => (
    <View className="mt-4 mb-8 px-4 py-3 rounded-xl" style={{ backgroundColor: '#F5F5F5' }}>
      <Text className="block text-xs text-[#999] leading-relaxed">
        免责声明：本解读基于传统数理文化，仅供参考娱乐，不构成任何人生建议。
        孩子的独特个性与成长轨迹，需要家长在日常相处中用心观察与引导。
      </Text>
    </View>
  )

  // 生日/手机号/姓名 完整结果页（6板块）
  const renderFullResult = () => {
    const { A, B, C, D, G, codes } = result
    const dayMaster = G
    const isBirthday = featureType === 'birthday'
    const gender = result.gender || 'male'

    const positionLabels = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']

    return (
      <View style={{ backgroundColor: '#F8F6F0' }}>
        {/* 导航栏 */}
        <View className="flex items-center justify-center relative" style={{ height: `${navBarHeight}px`, paddingTop: `${statusBarHeight}px`, backgroundColor: '#F8F6F0' }}>
          <View className="absolute left-0 flex items-center justify-center active:opacity-60" style={{ top: `${statusBarHeight}px`, height: `${navBarHeight}px`, width: '44px' }} onClick={goBack}>
            <ArrowLeft size={20} color="#1A1A1A" />
          </View>
          <Text className="block text-lg font-bold text-[#1A1A1A]">历史解读详情</Text>
        </View>

        <ScrollView scrollY ref={scrollRef} style={{ height: 'calc(100vh - 44px)' }}>
          <View className="px-5 py-5">
            {/* 板块1：数理盘 - 仅内部模式 */}
            {isInternal && <DigitalDisk
              a={A} b={B} c={C} d={D}
              inputLabels={isBirthday ? { a: '日期', b: '月份', c: '世纪', d: '年代' } : undefined}
              onCodeClick={(code: string) => {
                const idx = codes.indexOf(code)
                if (idx >= 0 && codeRefs.current[idx]) {
                  codeRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }
              }}
            />}

            {/* 板块2：12组联合码 - 仅内部模式 */}
            {isInternal && renderResultCard('12组联合码', (
              <View>
                {codes.map((code: string, idx: number) => {
                  const isSpecial = isBirthday && isSpecialUnionCode(code)
                  const kbLabel = isBirthday ? (isSpecial ? '19组' : '81组') : '81组'
                  const interpretation = getUnionCodeInterpretation(code, positionLabels[idx])
                  const digit3 = parseInt(code[2])
                  const shiShen = getShiShen(dayMaster, digit3)
                  const bloodLabel = getBloodLabel(shiShen, gender)
                  return (
                    <View key={idx} ref={(el) => { codeRefs.current[idx] = el }} className="mb-4 pb-4 border-b last:border-b-0 last:mb-0 last:pb-0" style={{ borderColor: '#F5F5F5' }}>
                      <View className="flex items-center gap-2 mb-2 flex-wrap">
                        <Text className="block text-base font-bold text-[#8B7355]">{code}</Text>
                        <Badge className="text-xs" style={{ backgroundColor: '#F5F5F5', color: '#999' }}>
                          <Text className="text-xs" style={{ color: '#999' }}>{kbLabel}</Text>
                        </Badge>
                        <Badge className="text-xs" style={{ backgroundColor: '#F0EBF5', color: '#9B7ED8' }}>
                          <Text className="text-xs" style={{ color: '#9B7ED8' }}>{shiShen}</Text>
                        </Badge>
                        {bloodLabel && (
                          <Badge className="text-xs" style={{ backgroundColor: '#E8F5EE', color: '#6BC78F' }}>
                            <Text className="text-xs" style={{ color: '#6BC78F' }}>→ {bloodLabel}</Text>
                          </Badge>
                        )}
                      </View>
                      <Text className="block text-sm text-[#666] leading-relaxed">{interpretation}</Text>
                    </View>
                  )
                })}
              </View>
            ))}

            {/* 板块3：基础数字位血亲定位 - 仅内部模式 */}
            {isInternal && renderBloodRelation(result, gender, isBirthday)}

            {/* 板块4：十神关系分析 - 仅内部模式 */}
            {isInternal && renderShiShenAnalysis(result, gender)}

            {/* 板块5：血亲链推演 - 仅内部模式 */}
            {isInternal && renderBloodChain(result, gender)}

            {/* 板块6：免责声明 */}
            {renderDisclaimer()}
          </View>
        </ScrollView>
      </View>
    )
  }

  // 根据类型渲染
  if (featureType === 'education') {
    return renderEducationResult()
  }
  return renderFullResult()
}
