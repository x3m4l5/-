import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { Network } from '@/network'
import { getOpenid } from '@/utils/cloud'
import './index.css'

// 安全隐藏 Toast（防止空调用崩溃）
const safeHideToast = () => {
  try {
    Taro.hideToast()
  } catch (e) {
    // ignore
  }
}

// 轮询订单状态
const pollOrderStatus = async (outTradeNo: string, maxAttempts = 10, interval = 2000): Promise<boolean> => {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await Network.containerRequest({
        url: `/api/payment/order/status?outTradeNo=${outTradeNo}`,
        method: 'GET',
      })
      const resData = res.data as any
      if (resData.code === 200 && resData.data?.status === 'paid') {
        return true
      }
    } catch (e) {
      console.error('[Payment] Poll error:', e)
    }
    await new Promise(resolve => setTimeout(resolve, interval))
  }
  return false
}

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
  const [quota, setQuota] = useState(0)
  const [isMember, setIsMember] = useState(false)

  // 页面加载时查询权益状态
  useState(() => {
    Network.containerRequest({
      url: '/api/payment/benefits/status',
      method: 'GET',
    }).then(res => {
      const resData = res.data as any
      if (resData.code === 200 && resData.data) {
        setQuota(resData.data.singleQuota || 0)
        setIsMember(resData.data.membership?.isActive || false)
      }
    }).catch(() => {})
  })

  // 发起支付
  const handlePay = async (productType: string) => {
    // 检查测试会员状态
    const isTestMember = Taro.getStorageSync('isTestMember')
    if (isTestMember) {
      Taro.showToast({ title: '测试会员状态无法支付', icon: 'none' })
      return
    }

    setLoading(true)
    setSelectedProduct(productType)

    try {
      // 获取用户 openid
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

      // 调用后端创建订单（云托管容器调用，免备案免白名单）
      const res = await Network.containerRequest({
        url: '/api/payment/create-order',
        method: 'POST',
        data: { openid, productType },
      })

      Taro.hideLoading()

      console.log('[Payment] Create order response:', res)

      const resData = res.data as any
      if (resData.code !== 200 || !resData.data) {
        Taro.showToast({ title: resData.msg || '创建订单失败', icon: 'none' })
        return
      }

      const { timeStamp, nonceStr, package: packageStr, signType, paySign, outTradeNo } = resData.data

      // 调起微信支付
      await Taro.requestPayment({
        timeStamp,
        nonceStr,
        package: packageStr,
        signType,
        paySign,
      })

      // 微信支付成功，轮询后端确认支付状态
      Taro.showLoading({ title: '确认支付结果...', mask: true })
      const paid = await pollOrderStatus(outTradeNo)
      Taro.hideLoading()

      if (paid) {
        Taro.showToast({ title: '支付成功', icon: 'success' })
        // 延迟跳转历史记录页
        setTimeout(() => {
          Taro.switchTab({ url: '/pages/history/index' })
        }, 1500)
      } else {
        Taro.showToast({ title: '支付结果确认中，请稍后查看', icon: 'none' })
        setTimeout(() => {
          Taro.switchTab({ url: '/pages/history/index' })
        }, 2000)
      }
    } catch (error: any) {
      safeHideToast()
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

  // 小程序构建：彻底隐藏支付页面（BUILD_MINI_PAY 编译期常量，weapp=false → 整个页面不渲染）
  if (!BUILD_MINI_PAY) return null

  return (
    <View className='payment-page'>
      {/* 页面标题 */}
      <View className='header'>
        <Text className='title'>开通会员</Text>
        <Text className='subtitle'>解锁完整解读功能</Text>
      </View>

      {/* 当前权益状态 */}
      <View className='quota-status'>
        {isMember ? (
          <Text className='quota-text'>当前状态：会员（不限次解读）</Text>
        ) : quota > 0 ? (
          <Text className='quota-text'>当前剩余解读次数：{quota} 次</Text>
        ) : (
          <Text className='quota-text'>当前剩余解读次数：0 次</Text>
        )}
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
