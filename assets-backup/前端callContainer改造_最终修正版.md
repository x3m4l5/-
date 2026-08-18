# 前端支付调用改造 · 最终修正版覆盖指令（取代上一版，network.ts 有 bug 已修）

## ⚠️ 为什么有这一版（重要）
上一版指令稿 `前端callContainer改造_覆盖指令.md` 里的 `network.ts` 有 **bug**：把 `containerRequest` 写在了 `export namespace Network { }` **外面**（顶层导出），但所有调用方写的是 `Network.containerRequest(...)`。编译后 `Network` 是命名空间对象，`containerRequest` 不在其内部 → 运行时 `Network.containerRequest` 为 `undefined`，一调支付就崩。

**本版把 `containerRequest`、`createUrl`、`uploadFile`、`downloadFile` 全部放回 `Network` 命名空间内部，结构干净、确定正确。** 请用本版整体覆盖，不要再用上一版。

## 执行要求
**整体覆盖以下 3 个文件，不要局部修补、不要理解着改写。**

---

### 文件 1：`projects/src/network.ts`（完整覆盖 · 重点修正文件）
```typescript
import Taro from '@tarojs/taro'

/**
 * 网络请求模块
 * 封装 Taro.request、Taro.uploadFile、Taro.downloadFile，自动添加项目域名前缀
 * 如果请求的 url 以 http:// 或 https:// 开头，则不会添加域名前缀
 *
 * IMPORTANT: 项目已经全局注入 PROJECT_DOMAIN
 * IMPORTANT: 除非你需要添加全局参数，如给所有请求加上 header，否则不能修改此文件
 */
export namespace Network {
    const createUrl = (url: string): string => {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            return url
        }
        return `${PROJECT_DOMAIN}${url}`
    }

    export const request: typeof Taro.request = option => {
        return Taro.request({
            ...option,
            url: createUrl(option.url),
        })
    }

    export const uploadFile: typeof Taro.uploadFile = option => {
        return Taro.uploadFile({
            ...option,
            url: createUrl(option.url),
        })
    }

    export const downloadFile: typeof Taro.downloadFile = option => {
        return Taro.downloadFile({
            ...option,
            url: createUrl(option.url),
        })
    }

    // ============ 云托管容器调用（payment 专用，免备案/免白名单/无中间页）============
    // 后端云托管服务 express-0t0n 所在环境，与前端 cloud.ts 的 CLOUD_ENV(cloud1-...) 不是同一环境，
    // 需走「跨环境调用」形态（new wx.cloud.Cloud + resourceAppid/resourceEnv）。
    const CLOUD_RUN_ENV = 'prod-d7gbzeqxm077320af'
    const CLOUD_RUN_SERVICE = 'express-0t0n'
    // 资源方 AppID：prod-d7 环境所属的小程序 AppID（同主体一般为 wx59ff44101d3bfb0e；若不同请改此处）
    const CLOUD_RUN_APPID = 'wx59ff44101d3bfb0e'

    let _containerCloud: any = null
    let _containerCloudInit: Promise<any> | null = null

    function getContainerCloud(): Promise<any> {
        const wx = (globalThis as any).wx
        if (!wx?.cloud) return Promise.reject(new Error('[Network] wx.cloud 不可用'))
        if (_containerCloud) return Promise.resolve(_containerCloud)
        if (!_containerCloudInit) {
            _containerCloudInit = (async () => {
                const c = new wx.cloud.Cloud({
                    resourceAppid: CLOUD_RUN_APPID,
                    resourceEnv: CLOUD_RUN_ENV,
                })
                await c.init()
                _containerCloud = c
                return c
            })()
        }
        return _containerCloudInit
    }

    /**
     * 调用云托管后端（支付/退款等 /api/payment/*），走 wx.cloud.callContainer 云调用通道。
     * 优势：免 ICP 备案、免小程序服务器域名白名单、无「测试域名」中间页；
     *       且云托管会自动注入 X-WX-OPENID（与后端 create-order 取 openid 的逻辑一致）。
     * option.url 为相对路径，例如 '/api/payment/create-order'。
     */
    export const containerRequest = async (option: any): Promise<any> => {
        const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP
        if (!isWeapp) {
            // 非小程序端（H5 开发期）回退原 request
            return Taro.request({ ...option, url: createUrl(option.url) })
        }
        const cloud = await getContainerCloud()
        return cloud.callContainer({
            path: option.url,
            method: option.method || 'GET',
            data: option.data,
            header: { 'X-WX-SERVICE': CLOUD_RUN_SERVICE, ...(option.header || {}) },
        })
    }
}
```

---

### 文件 2：`projects/src/pages/payment/index.tsx`（完整覆盖）
```typescript
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { Network } from '@/network'
import { getOpenid } from '@/utils/cloud'
import './index.css'

// 商品配置
const PRODUCTS = [
  {
    type: 'single',
    name: '单次解读',
    price: 38,
    description: '单次详细解读报告',
    features: ['完整数理盘解读', '详细分析报告', '永久保存'],
  },
  {
    type: 'monthly',
    name: '包月会员',
    price: 98,
    description: '30天无限次解读',
    features: ['无限次解读', '完整数理盘解读', '云端记录同步', '专属成长方案'],
    badge: '热门',
  },
  {
    type: 'yearly',
    name: '包年会员',
    price: 398,
    description: '365天无限次解读',
    features: ['无限次解读', '完整数理盘解读', '云端记录同步', '专属成长方案', '优先客服支持'],
    badge: '推荐',
    originalPrice: 98 * 12,
  },
]

export default function PaymentPage() {
  const [loading, setLoading] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null)

  // 发起支付
  const handlePay = async (productType: string) => {
    setLoading(true)
    setSelectedProduct(productType)

    try {
      // 获取用户 openid
      const openid = getOpenid()
      if (!openid) {
        Taro.showToast({ title: '请先登录', icon: 'none' })
        return
      }

      // 调用后端创建订单（云托管容器调用，免备案免白名单）
      const res = await Network.containerRequest({
        url: '/api/payment/create-order',
        method: 'POST',
        data: { openid, productType },
      })

      console.log('[Payment] Create order response:', res)

      const resData = res.data as any
      if (resData.code !== 200 || !resData.data) {
        Taro.showToast({ title: resData.msg || '创建订单失败', icon: 'none' })
        return
      }

      const { timeStamp, nonceStr, package: packageStr, signType, paySign } = resData.data

      // 调起微信支付
      await Taro.requestPayment({
        timeStamp,
        nonceStr,
        package: packageStr,
        signType,
        paySign,
      })

      // 支付成功
      Taro.showToast({ title: '支付成功', icon: 'success' })
      
      // 延迟跳转历史记录页
      setTimeout(() => {
        Taro.navigateTo({ url: '/pages/history/index' })
      }, 1500)
    } catch (error: any) {
      console.error('[Payment] Error:', error)
      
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

  return (
    <View className='payment-page'>
      {/* 页面标题 */}
      <View className='header'>
        <Text className='title'>开通会员</Text>
        <Text className='subtitle'>解锁完整解读功能</Text>
      </View>

      {/* 商品列表 */}
      <View className='product-list'>
        {PRODUCTS.map((product) => (
          <View
            key={product.type}
            className={`product-card ${product.badge ? 'has-badge' : ''}`}
          >
            {product.badge && (
              <View className='badge'>{product.badge}</View>
            )}
            
            <View className='product-info'>
              <Text className='product-name'>{product.name}</Text>
              <Text className='product-desc'>{product.description}</Text>
              
              <View className='product-price'>
                <Text className='price-symbol'>¥</Text>
                <Text className='price-value'>{product.price}</Text>
                {product.originalPrice && (
                  <Text className='original-price'>¥{product.originalPrice}</Text>
                )}
              </View>

              <View className='product-features'>
                {product.features.map((feature, idx) => (
                  <Text key={idx} className='feature-item'>✓ {feature}</Text>
                ))}
              </View>
            </View>

            <Button
              className={`pay-btn ${loading && selectedProduct === product.type ? 'loading' : ''}`}
              disabled={loading}
              onClick={() => handlePay(product.type)}
            >
              {loading && selectedProduct === product.type ? '处理中...' : '立即购买'}
            </Button>
          </View>
        ))}
      </View>

      {/* 底部说明 */}
      <View className='footer'>
        <Text className='footer-text'>购买即表示同意</Text>
        <Text
          className='footer-link'
          onClick={() => Taro.navigateTo({ url: '/pages/terms/index' })}
        >
          《服务条款》
        </Text>
      </View>
    </View>
  )
}
```

---

### 文件 3：`projects/src/components/PaidUnlockArea/index.tsx`（完整覆盖）
```typescript
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState, useEffect } from 'react'
import { Network } from '@/network'
import { getOpenid, getCloudDB } from '@/utils/cloud'
import { getPaidKnowledge, formatKnowledgeForDisplay } from '@/utils/paid-knowledge'

// 商品配置（文案严格按规格第4章）
const PRODUCTS = [
  { type: 'single', price: 38, text: '支付 ¥38 解锁本次详细解读' },
  { type: 'monthly', price: 98, text: '开通包月 ¥98（30天全码无限）' },
  { type: 'yearly', price: 398, text: '开通包年 ¥398（365天全码无限+会员云存储）' },
]

interface PaidUnlockAreaProps {
  // 当前解读的联合码（3位数字，如 "112"）
  contentRef: string
  // 支付成功回调
  onPaid?: () => void
}

export default function PaidUnlockArea({ contentRef, onPaid }: PaidUnlockAreaProps) {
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

  // 发起支付
  const handlePay = async (productType: string) => {
    setLoading(true)
    setSelectedProduct(productType)

    try {
      const openid = getOpenid()
      if (!openid) {
        Taro.showToast({ title: '请先登录', icon: 'none' })
        return
      }

      // 调用后端创建订单
      const res = await Network.containerRequest({
        url: '/api/payment/create-order',
        method: 'POST',
        data: { productType, contentRef },
      })

      console.log('[PaidUnlockArea] Create order response:', res)

      const resData = res.data as any
      if (resData.code !== 200 || !resData.data) {
        Taro.showToast({ title: resData.msg || '创建订单失败', icon: 'none' })
        return
      }

      const { timeStamp, nonceStr, package: packageStr, signType, paySign } = resData.data

      // 调起微信支付
      await Taro.requestPayment({
        timeStamp,
        nonceStr,
        package: packageStr,
        signType,
        paySign,
      })

      // 支付成功
      Taro.showToast({ title: '支付成功', icon: 'success' })
      setIsPaid(true)
      loadPaidContent()

      // 写入 history_records 补3字段
      await saveHistoryRecord(productType)

      // 触发回调
      onPaid?.()
    } catch (error: any) {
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

  // 保存历史记录（补3字段）
  const saveHistoryRecord = async (paidTier: string) => {
    try {
      const openid = getOpenid()
      if (!openid) return

      const db = getCloudDB()
      if (!db) return

      const now = new Date()
      const retainUntil = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000) // 365天后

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
        },
      })
    } catch (err) {
      console.error('[PaidUnlockArea] saveHistoryRecord error:', err)
    }
  }

  // 已付费状态：显示完整方案
  if (isPaid) {
    return (
      <View className="mt-6">
        <View className="bg-white rounded-xl p-5 shadow-sm">
          <Text className="block text-lg font-bold text-[#1A1A1A] mb-4">完整成长方案</Text>
          <Text className="block text-sm text-[#666666] leading-relaxed whitespace-pre-wrap">{paidContent}</Text>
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
```

---

## 发布步骤
1. 用上面 3 个文件**整体覆盖**扣子前端项目里同名路径的文件（不要只改某一行）。
2. 在扣子里重新构建 / 发布前端新版。
3. 发布后用微信开发者工具预览，走一遍：选 38 单码 → 调起微信支付 → 付完看内容是否解锁、次数是否 +1。

## 验证要点
- 创建订单 / 查会员状态 / 查退款状态 这 3 类请求应走 `callContainer`。
- **大概率情况 A 直接通**（prod-d7 即当前小程序自身环境，跨环境调用默认允许），不用开共享。
- 若开发者工具报「环境不存在 / 无权限」类错误 → 才是情况 B（prod-d7 属另一账号），需额外在 CloudBase 给 prod-d7 开「云开发环境共享」+ 部署 `cloudbase_auth` 云函数；先按情况 A 测。
- 历史记录 / 登录 仍走原 `network.request`（cloud1 环境），不受影响。

## 关键提醒
- 本次**只动前端这 3 个文件**，后端（server v3）不动。
- 发布前务必逐字节核对 3 个文件与上方一致，尤其确认 `network.ts` 里 `containerRequest` 处于 `export namespace Network { }` **内部**（这是上一版 bug 的修正点）。
