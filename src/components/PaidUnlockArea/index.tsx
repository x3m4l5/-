/**
 * 付费解锁区域组件
 * 支持微信小程序和H5两种环境
 */
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Network } from '@/network'
import { getPaidKnowledge } from '@/utils/paid-knowledge'

interface PaidUnlockAreaProps {
  efgCode: string
  type?: 'education'
  isMember?: boolean
  eduUnlocked?: boolean
  onUnlockSuccess?: (result: { E: number; F: number; G: number; fullText: string }) => void
  isInternal?: boolean
}

const PRODUCTS = [
  { id: 'edu_unlock', name: '解锁完整方案', desc: '解锁完整教育解读方案', price: 9.9 },
]

export function PaidUnlockArea({ efgCode, type = 'education', isMember, eduUnlocked, isInternal }: PaidUnlockAreaProps) {
  const [showPanel, setShowPanel] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // 内部视图或会员或已解锁：直接显示内容
  if ((isInternal || isMember || eduUnlocked) && !showPanel) {
    const fullText = getPaidKnowledge(efgCode)?.fullText || ''
    return (
      <View className='mt-6'>
        {type === 'education' && (
          <View>
            <Text className='block text-lg font-bold text-green-600 mb-3'>教育解读</Text>
            <Text className='block text-sm text-gray-700 leading-relaxed'>
              {fullText || '教育解读内容'}
            </Text>
          </View>
        )}
      </View>
    )
  }

  // 未解锁：显示解锁面板
  return (
    <View className='mt-6'>
      <Card>
        <CardContent className='p-4'>
          <View className='text-center mb-4'>
            <Text className='block text-2xl font-bold text-orange-500 mb-2'>
              解锁完整方案
            </Text>
            <Text className='block text-sm text-gray-500'>
              支付 ¥{PRODUCTS[0].price} 解锁完整解读内容
            </Text>
          </View>
          <Button
            className='w-full'
            onClick={() => setShowPanel(true)}
          >
            {isMember ? '查看完整方案' : '立即解锁'}
          </Button>
        </CardContent>
      </Card>

      {showPanel && (
        <Card className='mt-4'>
          <CardContent className='p-4'>
            <View className='text-center mb-4'>
              <Text className='block text-lg font-bold'>确认支付</Text>
              <Text className='block text-3xl font-bold text-orange-500 mt-2'>
                ¥{PRODUCTS[0].price}
              </Text>
            </View>
            <View className='flex gap-3'>
              <Button
                variant='outline'
                className='flex-1'
                onClick={() => setShowPanel(false)}
              >
                取消
              </Button>
              <Button
                className='flex-1'
                onClick={async () => {
                  setLoading(true)
                  setError('')
                  try {
                    // 微信浏览器：调用后端创建订单
                    const res = await Network.containerRequest({
                      url: '/api/payment/h5/create-order',
                      method: 'POST',
                      data: {
                        productId: PRODUCTS[0].id,
                        efgCode: efgCode,
                      },
                    })
                    if (res.data?.code === 200 && res.data?.data) {
                      const { checkoutUrl } = res.data.data
                      // 跳转到微信支付中间页
                      window.location.href = checkoutUrl
                    } else {
                      setError(res.data?.msg || '创建订单失败')
                    }
                  } catch (err) {
                    console.error('[H5Pay] error', err)
                    setError('支付初始化失败')
                  } finally {
                    setLoading(false)
                  }
                }}
              >
                {loading ? '处理中...' : '确认支付'}
              </Button>
            </View>
            {error && (
              <Text className='block text-red-500 text-sm text-center mt-3'>
                {error}
              </Text>
            )}
          </CardContent>
        </Card>
      )}
    </View>
  )
}
