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
