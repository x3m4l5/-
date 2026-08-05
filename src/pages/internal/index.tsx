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
  const [isInternalNow, setIsInternalNow] = useState<boolean>(false)

  useDidShow(() => {
    setPwd('')
    setError('')
    setIsInternalNow(Taro.getStorageSync('isInternal') === true)
  })

  const handleExit = () => {
    Taro.removeStorageSync('isInternal')
    setIsInternalNow(false)
    Taro.showToast({ title: '已退出内部视图', icon: 'success', duration: 1500 })
    eventCenter.trigger('internalStatusChanged')
  }

  const handleSubmit = async () => {
    if (!pwd.trim()) {
      setError('请输入密码')
      return
    }
    if (DEV_TEST_MEMBER_PWD && pwd.trim() === DEV_TEST_MEMBER_PWD) {
      Taro.setStorageSync('isTestMember', '1')
      Taro.setStorageSync('testMemberQuota', 999)
      Taro.showToast({ title: '已开启测试会员（额度999）', icon: 'success', duration: 1500 })
      eventCenter.trigger('testMemberActivated')
      setTimeout(() => { Taro.navigateBack() }, 1500)
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await Network.containerRequest({ url: '/api/internal/verify', method: 'POST', data: { pwd: pwd.trim() } })
      if (res.data?.code === 200 && res.data?.data?.ok) {
        Taro.setStorageSync('isInternal', true)
        setIsInternalNow(true)
        Taro.showToast({ title: '已切换内部视图', icon: 'success', duration: 1500 })
        setTimeout(() => { Taro.navigateBack() }, 1500)
      } else if (pwd.trim() === DEV_INTERNAL_PWD) {
        Taro.setStorageSync('isInternal', true)
        setIsInternalNow(true)
        Taro.showToast({ title: '已切换内部视图', icon: 'success', duration: 1500 })
        setTimeout(() => { Taro.navigateBack() }, 1500)
      } else {
        setError('密码错误')
      }
    } catch (err) {
      if (pwd.trim() === DEV_INTERNAL_PWD) {
        Taro.setStorageSync('isInternal', true)
        setIsInternalNow(true)
        Taro.showToast({ title: '已切换内部视图', icon: 'success', duration: 1500 })
        setTimeout(() => { Taro.navigateBack() }, 1500)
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

      {isInternalNow && (
        <View className="internal-status-bar flex flex-col items-center bg-[#ecfdf5] border border-[#a7f3d0] rounded-xl px-4 py-3 mb-4">
          <Text className="block text-sm text-[#059669] mb-2">当前已开启内部视图</Text>
          <Button className="bg-[#ef4444]" onClick={handleExit}>
            <Text className="text-white text-sm">退出内部视图</Text>
          </Button>
        </View>
      )}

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
        {error && (<Text className="error-text block">{error}</Text>)}
        <Button className="submit-btn" onClick={handleSubmit} disabled={loading}>
          <Text>{loading ? '验证中...' : '确认'}</Text>
        </Button>
      </View>
    </View>
  )
}
