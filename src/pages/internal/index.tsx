import { useState } from 'react'
import Taro, { useDidShow, eventCenter } from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import { Button } from '@/components/ui/button'
import { Network } from '@/network'
import './index.css'

export default function InternalPage() {
  const [pwd, setPwd] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useDidShow(() => {
    setPwd('')
    setError('')
  })

  const handleSubmit = async () => {
    if (!pwd.trim()) {
      setError('请输入密码')
      return
    }

    // ========== 临时测试密码：273456 ==========
    // 用途：测试会员身份（正式部署时删除此段代码）
    if (pwd.trim() === '273456') {
      Taro.setStorageSync('isTestMember', '1')
      Taro.setStorageSync('testMemberQuota', 999)
      Taro.showToast({
        title: '已开启测试会员（额度999）',
        icon: 'success',
        duration: 1500
      })
      // 触发事件让首页更新状态
      eventCenter.trigger('testMemberActivated')
      setTimeout(() => {
        Taro.navigateBack()
      }, 1500)
      return
    }
    // ========== 临时测试密码结束 ==========

    setLoading(true)
    setError('')

    try {
      const res = await Network.containerRequest({
        url: '/api/internal/verify',
        method: 'POST',
        data: { pwd: pwd.trim() }
      })

      console.log('[Internal] verify response:', res.data)

      if (res.data?.code === 200 && res.data?.data?.ok) {
        Taro.setStorageSync('isInternal', true)
        Taro.showToast({
          title: '已切换内部视图',
          icon: 'success',
          duration: 1500
        })
        setTimeout(() => {
          Taro.navigateBack()
        }, 1500)
      } else {
        // 后端验证失败，本地兜底检查
        const localPwd = Taro.getStorageSync('internalPwd') || 'wenying2026'
        if (pwd.trim() === localPwd) {
          Taro.setStorageSync('isInternal', true)
          Taro.showToast({
            title: '已切换内部视图',
            icon: 'success',
            duration: 1500
          })
          setTimeout(() => {
            Taro.navigateBack()
          }, 1500)
        } else {
          setError('密码错误')
        }
      }
    } catch (err) {
      console.error('[Internal] verify error:', err)
      // 后端验证失败，本地兜底检查
      const localPwd = Taro.getStorageSync('internalPwd') || 'wenying2026'
      if (pwd.trim() === localPwd) {
        Taro.setStorageSync('isInternal', true)
        Taro.showToast({
          title: '已切换内部视图',
          icon: 'success',
          duration: 1500
        })
        setTimeout(() => {
          Taro.navigateBack()
        }, 1500)
      } else {
        setError('验证失败，请重试')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="internal-page">
      <View className="internal-header">
        <Text className="internal-title block">内部视图</Text>
        <Text className="internal-desc block">请输入内部密码以解锁完整视图</Text>
      </View>

      <View className="internal-form">
        <View className="input-wrapper">
          <Input
            className="internal-input"
            type="text"
            placeholder="请输入内部密码"
            value={pwd}
            onInput={(e) => setPwd(e.detail.value)}
            password
          />
        </View>

        {error && (
          <Text className="error-text block">{error}</Text>
        )}

        <Button
          className="submit-btn"
          onClick={handleSubmit}
          disabled={loading}
        >
          <Text>{loading ? '验证中...' : '确认'}</Text>
        </Button>
      </View>
    </View>
  )
}
