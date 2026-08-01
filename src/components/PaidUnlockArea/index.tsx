import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState, useEffect } from 'react'
import { Network } from '@/network'
import { getOpenid, getCloudDB } from '@/utils/cloud'
import { getPaidKnowledge, formatKnowledgeForDisplay } from '@/utils/paid-knowledge'

// 商品配置（文案严格按规格第4章）
const PRODUCTS = [
  { type: 'single', price: 38, text: '支付 ¥38 解锁本次详细解读' },
  { type: 'monthly', price: 98, text: '开通包月 ¥98（30天不限次解读）' },
  { type: 'yearly', price: 398, text: '开通包年 ¥398（365天不限次解读+会员云存储）' },
]

interface PaidUnlockAreaProps {
  // 当前解读的联合码（3位数字，如 "112"）
  contentRef: string
  // 支付成功回调
  onPaid?: () => void
  // 是否为内部模式（内部模式可看性格特点/天赋优势/学习培养）
  isInternal?: boolean
}

// 解析付费知识库内容，按模块拆分
const parsePaidContent = (content: string): {
  personality?: string
  talents?: string
  learning?: string
  career?: string
  growth?: string
  monthlyPlan?: string
} => {
  const sections: any = {}
  
  // 按模块标题拆分
  const moduleRegex = /【([^】]+)】\s*([\s\S]*?)(?=【|$)/g
  let match
  while ((match = moduleRegex.exec(content)) !== null) {
    const title = match[1].trim()
    const body = match[2].trim()
    
    if (title.includes('性格') || title.includes('特质')) {
      sections.personality = body
    } else if (title.includes('天赋') || title.includes('优势')) {
      sections.talents = body
    } else if (title.includes('学习') || title.includes('培养')) {
      sections.learning = body
    } else if (title.includes('事业') || title.includes('发展')) {
      sections.career = body
    } else if (title.includes('成长') || title.includes('课题')) {
      sections.growth = body
    } else if (title.includes('月度') || title.includes('计划')) {
      sections.monthlyPlan = body
    }
  }
  
  return sections
}

export default function PaidUnlockArea({ contentRef, onPaid, isInternal = false }: PaidUnlockAreaProps) {
  const [isPaid, setIsPaid] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null)
  const [paidContent, setPaidContent] = useState<string>('')

  // 组件挂载时检查是否已付费（回看判定）
  useEffect(() => {
    checkPaidStatus()
  }, [contentRef])

  // 检查用户是否已付费（回看判定：单码 + 会员 + 退款校验）
  const checkPaidStatus = async () => {
    try {
      // 1. 先查单码购买记录（history_records）
      const db = getCloudDB()
      if (db) {
        const openid = getOpenid()
        if (openid) {
          const historyRes = await db.collection('history_records').where({
            openid,
            content_ref: contentRef,
            paid_tier: 'single',
          }).get()

          if (historyRes.data && historyRes.data.length > 0) {
            // 2. 单码有购买记录，再查后端是否已退款
            const refundRes = await Network.containerRequest({
              url: `/api/payment/order/refund-status?contentRef=${contentRef}`,
              method: 'GET',
            })

            if (refundRes.data?.code === 200 && refundRes.data?.data) {
              const { isRefunded } = refundRes.data.data
              if (!isRefunded) {
                // 有购买记录且未退款，解锁
                setIsPaid(true)
                loadPaidContent()
                return
              }
              // 已退款，不解锁，继续查会员
            } else {
              // 查询失败，默认未退款（保守策略）
              setIsPaid(true)
              loadPaidContent()
              return
            }
          }
        }
      }

      // 3. 再查会员状态（后端接口 /api/payment/benefits/status）
      // 云托管自动注入 X-WX-OPENID header，前端不传 openid
      const statusRes = await Network.containerRequest({
        url: '/api/payment/benefits/status',
        method: 'GET',
      })

      if (statusRes.data?.code === 200 && statusRes.data?.data) {
        const { isActive } = statusRes.data.data
        if (isActive) {
          // 会员有效期内，任意码可解锁
          setIsPaid(true)
          loadPaidContent()
        }
      }
    } catch (err) {
      console.error('[PaidUnlockArea] checkPaidStatus error:', err)
    }
  }

  // 加载付费内容
  const loadPaidContent = () => {
    const knowledge = getPaidKnowledge(contentRef)
    if (knowledge) {
      setPaidContent(formatKnowledgeForDisplay(contentRef))
    }
  }

  // 安全隐藏 Toast（防止空调用崩溃）
  const safeHideToast = () => {
    try {
      Taro.hideToast()
    } catch (e) {
      // ignore
    }
  }

  // 发起支付
  const handlePay = async (productType: string) => {
    setLoading(true)
    setSelectedProduct(productType)
    let outTradeNo = ''

    try {
      const openid = getOpenid()
      if (!openid) {
        Taro.showToast({ title: '请先登录', icon: 'none' })
        return
      }

      // 查询当前权益状态（用于重复购买确认）
      const benefitsRes = await Network.containerRequest({
        url: '/api/payment/benefits/status',
        method: 'GET',
      })
      const benefitsData = benefitsRes.data as any
      if (benefitsData.code === 200) {
        const { singleRemain, membership } = benefitsData.data
        // 单次资格累加：如果已有单次资格，提示用户
        if (productType === 'single' && singleRemain > 0) {
          const confirmResult = await Taro.showModal({
            title: '重复购买确认',
            content: `您还有 ${singleRemain} 次解读资格未使用，确定要再购买一次吗？`,
            confirmText: '继续购买',
            cancelText: '取消',
          })
          if (!confirmResult.confirm) {
            setLoading(false)
            setSelectedProduct(null)
            return
          }
        }
        // 会员重复购买确认
        if ((productType === 'monthly' || productType === 'yearly') && membership?.isActive) {
          const confirmResult = await Taro.showModal({
            title: '重复购买确认',
            content: '您已是会员，确定要再次购买吗？新会员时长将在当前会员到期后累加。',
            confirmText: '继续购买',
            cancelText: '取消',
          })
          if (!confirmResult.confirm) {
            setLoading(false)
            setSelectedProduct(null)
            return
          }
        }
      }

      // 显示加载中
      Taro.showLoading({ title: '创建订单中...', mask: true })

      // 调用后端创建订单
      const res = await Network.containerRequest({
        url: '/api/payment/create-order',
        method: 'POST',
        data: { productType, contentRef },
      })

      safeHideToast()

      console.log('[PaidUnlockArea] Create order response:', res)

      const resData = res.data as any
      if (resData.code !== 200 || !resData.data) {
        Taro.showToast({ title: resData.msg || '创建订单失败', icon: 'none' })
        return
      }

      const { timeStamp, nonceStr, package: packageStr, signType, paySign } = resData.data
      outTradeNo = resData.data.outTradeNo

      // 调起微信支付
      await Taro.requestPayment({
        timeStamp,
        nonceStr,
        package: packageStr,
        signType,
        paySign,
      })

      // 支付成功，轮询后端确认订单状态
      Taro.showLoading({ title: '确认支付结果...', mask: true })
      
      const confirmed = await pollOrderStatus(outTradeNo, 10, 2000)
      
      safeHideToast()
      
      if (confirmed) {
        Taro.showToast({ title: '支付成功', icon: 'success' })
        setIsPaid(true)
        loadPaidContent()

        // 写入 history_records 补3字段
        await saveHistoryRecord(productType)

        // 触发回调
        onPaid?.()
      } else {
        // 轮询超时，不解锁，提示用户
        Taro.showToast({ title: '支付确认中，请稍后查看', icon: 'none', duration: 3000 })
      }
    } catch (error: any) {
      safeHideToast()
      console.error('[PaidUnlockArea] Payment error:', error)
      
      if (error.errMsg?.includes('cancel')) {
        Taro.showToast({ title: '已取消支付', icon: 'none' })
      } else {
        Taro.showToast({ title: '支付失败，请重试', icon: 'none' })
      }
    } finally {
      setLoading(false)
      setSelectedProduct(null)
    }
  }

  // 轮询订单状态
  const pollOrderStatus = async (outTradeNo: string, maxRetries: number, interval: number): Promise<boolean> => {
    for (let i = 0; i < maxRetries; i++) {
      try {
        const res = await Network.containerRequest({
          url: `/api/payment/order/status?outTradeNo=${outTradeNo}`,
          method: 'GET',
        })

        if (res.data?.code === 200 && res.data?.data) {
          const { status } = res.data.data
          if (status === 'paid') {
            return true
          }
        }
      } catch (err) {
        console.error(`[PaidUnlockArea] Poll order status error (attempt ${i + 1}):`, err)
      }
      
      // 等待后重试
      await new Promise(resolve => setTimeout(resolve, interval))
    }
    
    return false
  }

  // 保存历史记录（补3字段）
  const saveHistoryRecord = async (paidTier: string) => {
    try {
      const openid = getOpenid()
      if (!openid) return

      const db = getCloudDB()
      if (!db) return

      const now = new Date()
      const retainUntil = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000) // 365天后

      // 生成 result 字段（包含付费知识库完整内容）
      const resultData = {
        education: {
          code: contentRef,
          fullText: paidContent,
          paidTier,
        },
      }

      await db.collection('history_records').add({
        data: {
          openid,
          content_ref: contentRef,
          paid_tier: paidTier,
          cloud_retain_until: retainUntil,
          created_at: db.serverDate(),
          feature_type: 'education',
          input: contentRef,
          is_paid: true,
          result: JSON.stringify(resultData),
        },
      })
    } catch (err) {
      console.error('[PaidUnlockArea] saveHistoryRecord error:', err)
    }
  }

  // 已付费状态：显示完整方案（可见性分层）
  if (isPaid) {
    // 解析付费知识库内容，实现可见性分层
    const sections = parsePaidContent(paidContent)
    
    return (
      <View className="mt-6">
        <View className="bg-white rounded-xl p-5 shadow-sm">
          <Text className="block text-lg font-bold text-[#1A1A1A] mb-4">完整成长方案</Text>
          
          {/* 始终渲染的三块：事业发展/成长课题/月度计划 */}
          {sections.career && (
            <View className="mb-4">
              <Text className="block text-sm font-bold text-[#1A1A1A] mb-2">事业发展方向</Text>
              <Text className="block text-sm text-[#666666] leading-relaxed whitespace-pre-wrap">{sections.career}</Text>
            </View>
          )}
          {sections.growth && (
            <View className="mb-4">
              <Text className="block text-sm font-bold text-[#1A1A1A] mb-2">成长课题</Text>
              <Text className="block text-sm text-[#666666] leading-relaxed whitespace-pre-wrap">{sections.growth}</Text>
            </View>
          )}
          {sections.monthlyPlan && (
            <View className="mb-4">
              <Text className="block text-sm font-bold text-[#1A1A1A] mb-2">月度落地计划</Text>
              <Text className="block text-sm text-[#666666] leading-relaxed whitespace-pre-wrap">{sections.monthlyPlan}</Text>
            </View>
          )}
          
          {/* 需要 isInternal 守卫的三块：性格特点/天赋优势/学习培养 */}
          {isInternal && (
            <>
              {sections.personality && (
                <View className="mb-4">
                  <Text className="block text-sm font-bold text-[#1A1A1A] mb-2">性格特点</Text>
                  <Text className="block text-sm text-[#666666] leading-relaxed whitespace-pre-wrap">{sections.personality}</Text>
                </View>
              )}
              {sections.talents && (
                <View className="mb-4">
                  <Text className="block text-sm font-bold text-[#1A1A1A] mb-2">天赋优势</Text>
                  <Text className="block text-sm text-[#666666] leading-relaxed whitespace-pre-wrap">{sections.talents}</Text>
                </View>
              )}
              {sections.learning && (
                <View className="mb-4">
                  <Text className="block text-sm font-bold text-[#1A1A1A] mb-2">学习培养方式</Text>
                  <Text className="block text-sm text-[#666666] leading-relaxed whitespace-pre-wrap">{sections.learning}</Text>
                </View>
              )}
            </>
          )}
        </View>
      </View>
    )
  }

  // 未付费状态：显示付费按钮
  return (
    <View className="mt-6">
      <View className="bg-white rounded-xl p-5 shadow-sm">
        <Text className="block text-lg font-bold text-[#1A1A1A] mb-2">解锁完整方案</Text>
        <Text className="block text-sm text-[#666666] mb-5">
          付费后可查看完整成长方案，包含天赋培养、养育禁忌、月度落地计划等
        </Text>

        <View className="flex flex-col gap-3">
          {PRODUCTS.map((product) => (
            <Button
              key={product.type}
              className="w-full h-12 rounded-xl text-base font-medium text-white"
              style={{ backgroundColor: '#8B7355' }}
              loading={loading && selectedProduct === product.type}
              disabled={loading}
              onClick={() => handlePay(product.type)}
            >
              {product.text}
            </Button>
          ))}
        </View>

        <Text className="block text-xs text-[#999999] mt-4 text-center">
          支付即表示同意《用户服务协议》和《隐私政策》
        </Text>
      </View>
    </View>
  )
}
