import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState, useEffect } from 'react'
import { isPC, isInWechatBrowser } from '@/utils/env'
import { Network } from '@/network'
import { Button } from '@/components/ui/button'
import './index.css'

// 安全隐藏Toast
const safeHideToast = () => {
  try { Taro.hideToast() } catch (e) {}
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
  const [showPayGuide, setShowPayGuide] = useState(false)
  const [h5PayUrl, setH5PayUrl] = useState('')

  // 页面加载时查询权益状态
  useEffect(() => {
    checkBenefits()
  }, [])

  const checkBenefits = async () => {
    try {
      const res = await Network.containerRequest({
        url: '/api/payment/benefits/status',
        method: 'GET',
      })
      if (res.data?.code === 200 && res.data?.data) {
        setQuota(res.data.data.singleQuota || 0)
        setIsMember(res.data.data.membership?.isActive || false)
      }
    } catch (e) {
      console.error('[Payment] checkBenefits error:', e)
    }
  }

  // 发起H5支付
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
      // 显示加载中
      Taro.showLoading({ title: '创建订单中...', mask: true })

      // 调用后端创建H5支付订单
      const res = await Network.containerRequest({
        url: '/api/payment/h5-pay',
        method: 'POST',
        data: { productType },
      })

      Taro.hideLoading()

      console.log('[Payment] H5 Pay response:', res.data)

      if (res.data?.code !== 200 || !res.data?.data?.mwebUrl) {
        Taro.showToast({ title: res.data?.msg || '创建订单失败', icon: 'none' })
        return
      }

      const mwebUrl = res.data.data.mwebUrl
      const redirectUrl = encodeURIComponent(`${window.location.origin}/#/pages/payment/success`)
      const payUrl = `${mwebUrl}&redirect_url=${redirectUrl}`
      
      setH5PayUrl(payUrl)
      setShowPayGuide(true)
    } catch (error: any) {
      safeHideToast()
      console.error('[Payment] Error:', error)
      Taro.showToast({ title: '支付失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  // 确认跳转支付
  const confirmPay = () => {
    if (h5PayUrl) {
      window.location.href = h5PayUrl
    }
  }

  // PC端提示
  if (isPC()) {
    return (
      <View className='payment-page'>
        <View className='pc-tip'>
          <Text className='block text-center text-lg text-gray-600 mb-2'>
            PC端暂不支持支付
          </Text>
          <Text className='block text-center text-sm text-gray-500'>
            请在手机浏览器中打开完成支付
          </Text>
        </View>
      </View>
    )
  }

  // H5支付引导弹窗
  if (showPayGuide) {
    return (
      <View className='payment-page'>
        <View className='pay-guide-modal'>
          <View className='modal-content bg-white rounded-2xl p-6 max-w-sm mx-auto'>
            <Text className='block text-lg font-bold text-center mb-4'>即将跳转到支付</Text>
            
            {isInWechatBrowser() && (
              <View className='bg-yellow-50 rounded-xl p-4 mb-4'>
                <Text className='block text-sm text-yellow-800 mb-2'>
                  ⚠️ 微信内访问可能无法调起支付
                </Text>
                <Text className='block text-xs text-yellow-700'>
                  请截图保存支付链接，然后用手机浏览器打开完成支付
                </Text>
              </View>
            )}
            
            <Text className='block text-gray-600 text-sm text-center mb-6'>
              支付完成后，刷新页面即可查看会员状态
            </Text>
            
            <View className='flex gap-3'>
              <View className='flex-1'>
                <Button 
                  variant='outline' 
                  className='w-full'
                  onClick={() => setShowPayGuide(false)}
                >
                  取消
                </Button>
              </View>
              <View className='flex-1'>
                <Button 
                  className='w-full bg-primary text-white'
                  onClick={confirmPay}
                >
                  确认支付
                </Button>
              </View>
            </View>
            
            <Text className='block text-xs text-gray-400 text-center mt-4'>
              支付安全由微信支付提供保障
            </Text>
          </View>
        </View>
      </View>
    )
  }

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
                  <View key={idx} className='feature-item'>
                    <View className='feature-check'>✓</View>
                    <Text className='feature-text'>{feature}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View className='product-action'>
              <Button
                className={`pay-btn ${selectedProduct === product.type ? 'selected' : ''}`}
                onClick={() => handlePay(product.type)}
                disabled={loading}
              >
                {loading && selectedProduct === product.type ? '处理中...' : '立即开通'}
              </Button>
            </View>
          </View>
        ))}
      </View>

      {/* 支付安全保障 */}
      <View className='security-tip'>
        <Text className='block text-center text-xs text-gray-400'>
          支付安全由微信支付提供保障 · 7天无理由退款
        </Text>
      </View>
    </View>
  )
}
