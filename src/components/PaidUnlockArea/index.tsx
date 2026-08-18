import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState, useEffect } from 'react'
import { Network } from '@/network'
import { getOpenid, getCloudDB } from '@/utils/cloud'
import { getPaidKnowledge, formatKnowledgeForDisplay } from '@/utils/paid-knowledge'
import { isLoggedIn } from '@/utils/h5-auth'

// 商品配置（文案严格按规格第4章）
const PRODUCTS = [
  { type: 'single', price: 38, text: '支付 ¥38 解锁本次详细解读' },
  { type: 'monthly', price: 98, text: '开通包月 ¥98（30天不限次解读）' },
  { type: 'yearly', price: 398, text: '开通包年 ¥398（365天不限次解读+会员云存储）' },
]

// 微信支付回跳后待确认支付记录
const PENDING_KEY = 'pending_payment'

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

  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP

  // 组件挂载时检查是否已付费（回看判定）+ H5 回跳待确认
  useEffect(() => {
    checkPaidStatus()

    // H5 外部站：微信支付回跳后，轮询待确认订单并解锁
    if (!isWeapp) {
      const pending = Taro.getStorageSync(PENDING_KEY)
      if (pending) {
        try {
          const { outTradeNo, contentRef: pendingRef } = JSON.parse(pending)
          if (pendingRef === contentRef) {
            pollOrderStatus(outTradeNo, 10, 2000).then((ok) => {
              if (ok) {
                Taro.removeStorageSync(PENDING_KEY)
                Taro.showToast({ title: '支付成功', icon: 'success' })
                setIsPaid(true)
                loadPaidContent()
                onPaid?.()
              }
            })
          }
        } catch {
          /* noop */
        }
      }
    }
  }, [contentRef])

  // 检查用户是否已付费（回看判定）
  const checkPaidStatus = async () => {
    try {
      if (isWeapp) {
        // ===== 小程序端：云开发 history_records + 后端 benefits/status =====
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
              const refundRes = await Network.containerRequest({
                url: `/api/payment/order/refund-status?contentRef=${contentRef}`,
                method: 'GET',
              })

              if (refundRes.data?.code === 200 && refundRes.data?.data) {
                const { isRefunded } = refundRes.data.data
                if (!isRefunded) {
                  setIsPaid(true)
                  loadPaidContent()
                  return
                }
              } else {
                setIsPaid(true)
                loadPaidContent()
                return
              }
            }
          }
        }

        const statusRes = await Network.containerRequest({
          url: '/api/payment/benefits/status',
          method: 'GET',
        })
        if (statusRes.data?.code === 200 && statusRes.data?.data?.isActive) {
          setIsPaid(true)
          loadPaidContent()
        }
      } else {
        // ===== H5 外部站：未登录无法判定权益，按未付费展示（点付费时引导登录）=====
        if (!isLoggedIn()) return

        // 1. 会员状态（后端 benefits/status）
        const statusRes = await Network.containerRequest({
          url: '/api/payment/benefits/status',
          method: 'GET',
        })
        if (statusRes.data?.code === 200 && statusRes.data?.data?.isActive) {
          setIsPaid(true)
          loadPaidContent()
          return
        }

        // 2. 单码是否已购（后端 orders 表，替代小程序云开发 history_records）
        const purRes = await Network.containerRequest({
          url: `/api/payment/order/purchased?contentRef=${contentRef}`,
          method: 'GET',
        })
        if (purRes.data?.code === 200 && purRes.data?.data?.purchased) {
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

  // 发起支付（双环境分支）
  const handlePay = async (productType: string) => {
    setLoading(true)
    setSelectedProduct(productType)

    try {
      if (isWeapp) {
        // ===== 小程序 JSAPI 支付（原逻辑）=====
        const openid = getOpenid()
        if (!openid) {
          Taro.showToast({ title: '请先登录', icon: 'none' })
          setLoading(false)
          return
        }

        const benefitsRes = await Network.containerRequest({
          url: '/api/payment/benefits/status',
          method: 'GET',
        })
        const benefitsData = benefitsRes.data as any
        if (benefitsData.code === 200) {
          const { singleRemain, membership } = benefitsData.data || {}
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

        Taro.showLoading({ title: '创建订单中...', mask: true })
        const res = await Network.containerRequest({
          url: '/api/payment/create-order',
          method: 'POST',
          data: { productType, contentRef },
        })
        safeHideToast()

        const resData = res.data as any
        if (resData.code !== 200 || !resData.data) {
          Taro.showToast({ title: resData.msg || '创建订单失败', icon: 'none' })
          setLoading(false)
          return
        }

        const { timeStamp, nonceStr, package: packageStr, signType, paySign } = resData.data

        await Taro.requestPayment({
          timeStamp,
          nonceStr,
          package: packageStr,
          signType,
          paySign,
        })

        Taro.showLoading({ title: '确认支付结果...', mask: true })
        const confirmed = await pollOrderStatus(resData.data.outTradeNo, 10, 2000)
        safeHideToast()

        if (confirmed) {
          Taro.showToast({ title: '支付成功', icon: 'success' })
          setIsPaid(true)
          loadPaidContent()
          await saveHistoryRecord(productType)
          onPaid?.()
        } else {
          Taro.showToast({ title: '支付确认中，请稍后查看', icon: 'none', duration: 3000 })
        }
      } else {
        // ===== H5 外部站 微信H5支付 MWEB =====
        if (!isLoggedIn()) {
          Taro.navigateTo({ url: '/pages/auth/login' })
          setLoading(false)
          return
        }

        // 单码重复购买确认
        const benefitsRes = await Network.containerRequest({
          url: '/api/payment/benefits/status',
          method: 'GET',
        })
        const singleRemain = benefitsRes.data?.data?.singleRemain || 0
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

        Taro.showLoading({ title: '创建订单中...', mask: true })
        const res = await Network.containerRequest({
          url: '/api/payment/create-order',
          method: 'POST',
          data: { productType, contentRef },
        })
        safeHideToast()

        const resData = res.data as any
        if (resData.code !== 200 || !resData.data?.h5_url) {
          Taro.showToast({ title: resData.msg || '创建订单失败', icon: 'none' })
          setLoading(false)
          return
        }

        const outTradeNo = resData.data.outTradeNo
        // 存待确认记录，微信回跳后轮询解锁
        Taro.setStorageSync(PENDING_KEY, JSON.stringify({ outTradeNo, contentRef }))
        // 跳转微信完成支付（MWEB：外部浏览器打开 h5_url 拉起微信）
        const w: any = (globalThis as any).window
        if (w && w.location) {
          w.location.href = resData.data.h5_url
        } else {
          Taro.showToast({ title: '请在手机浏览器中打开以完成支付', icon: 'none' })
          setLoading(false)
        }
      }
    } catch (error: any) {
      safeHideToast()
      console.error('[PaidUnlockArea] Payment error:', error)
      if (error?.errMsg?.includes('cancel')) {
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
      await new Promise(resolve => setTimeout(resolve, interval))
    }
    return false
  }

  // 保存历史记录（小程序端补云开发记录；H5 外部站不依赖云开发）
  const saveHistoryRecord = async (paidTier: string) => {
    try {
      const openid = getOpenid()
      if (!openid) return
      const db = getCloudDB()
      if (!db) return

      const now = new Date()
      const retainUntil = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)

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

  // 小程序构建：彻底隐藏支付功能（BUILD_MINI_PAY 编译期常量，weapp=false → 不渲染任何支付 UI）
  if (!BUILD_MINI_PAY) return null

  // 已付费状态：显示完整方案（可见性分层）
  if (isPaid) {
    const sections = parsePaidContent(paidContent)

    return (
      <View className="mt-6">
        <View className="bg-white rounded-xl p-5 shadow-sm">
          <Text className="block text-lg font-bold text-[#1A1A1A] mb-4">完整成长方案</Text>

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
