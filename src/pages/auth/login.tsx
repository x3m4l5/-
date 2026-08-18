import { View, Text, Input, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { login } from '@/utils/h5-auth'

export default function LoginPage() {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const onLogin = async () => {
    if (!loginId || !password) {
      Taro.showToast({ title: '请填写专属ID和密码', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      await login(loginId.trim(), password)
      Taro.showToast({ title: '登录成功', icon: 'success' })
      // 登录后返回上一页（若从付费页跳来），否则回首页
      if (Taro.getCurrentPages().length > 1) {
        Taro.navigateBack()
      } else {
        Taro.reLaunch({ url: '/pages/index/index' })
      }
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '登录失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="min-h-screen bg-[#F8F6F0] p-6">
      <Text className="block text-2xl font-bold text-[#1A1A1A] mt-10 mb-2">登录</Text>
      <Text className="block text-sm text-[#666666] mb-8">使用你的专属ID和密码登录</Text>

      <View className="bg-white rounded-xl p-5 shadow-sm flex flex-col gap-4">
        <View>
          <Text className="block text-sm text-[#666666] mb-1">专属ID</Text>
          <Input
            className="border border-[#E5E0D8] rounded-lg px-3 py-2 text-base"
            placeholder="如 WY7K2M9Q4"
            value={loginId}
            onInput={(e) => setLoginId(e.detail.value)}
          />
        </View>
        <View>
          <Text className="block text-sm text-[#666666] mb-1">密码</Text>
          <Input
            className="border border-[#E5E0D8] rounded-lg px-3 py-2 text-base"
            placeholder="请输入密码"
            password
            value={password}
            onInput={(e) => setPassword(e.detail.value)}
          />
        </View>
        <Button
          className="w-full h-12 rounded-xl text-base font-medium text-white mt-2"
          style={{ backgroundColor: '#8B7355' }}
          loading={loading}
          onClick={onLogin}
        >
          登录
        </Button>
        <View className="flex justify-center mt-2">
          <Text
            className="text-sm text-[#8B7355]"
            onClick={() => Taro.navigateTo({ url: '/pages/auth/register' })}
          >
            没有账号？去注册
          </Text>
        </View>
      </View>
    </View>
  )
}
