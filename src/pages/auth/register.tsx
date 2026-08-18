import { View, Text, Input, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { register } from '@/utils/h5-auth'

export default function RegisterPage() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [createdId, setCreatedId] = useState('')

  const onRegister = async () => {
    if (password.length < 6) {
      Taro.showToast({ title: '密码至少6位', icon: 'none' })
      return
    }
    if (password !== confirm) {
      Taro.showToast({ title: '两次密码不一致', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      const { loginId } = await register(password)
      setCreatedId(loginId)
      Taro.showToast({ title: '注册成功', icon: 'success' })
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '注册失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  if (createdId) {
    return (
      <View className="min-h-screen bg-[#F8F6F0] p-6">
        <Text className="block text-2xl font-bold text-[#1A1A1A] mt-10 mb-4">注册成功</Text>
        <View className="bg-white rounded-xl p-5 shadow-sm">
          <Text className="block text-sm text-[#666666] mb-2">这是你的专属ID，请妥善保存：</Text>
          <Text className="block text-xl font-bold text-[#8B7355] mb-4" selectable>{createdId}</Text>
          <Text className="block text-xs text-[#999999]">登录与找回权益均使用此ID，请记牢。</Text>
        </View>
        <Button
          className="w-full h-12 rounded-xl text-base font-medium text-white mt-6"
          style={{ backgroundColor: '#8B7355' }}
          onClick={() => Taro.navigateTo({ url: '/pages/auth/login' })}
        >
          去登录
        </Button>
      </View>
    )
  }

  return (
    <View className="min-h-screen bg-[#F8F6F0] p-6">
      <Text className="block text-2xl font-bold text-[#1A1A1A] mt-10 mb-2">注册账号</Text>
      <Text className="block text-sm text-[#666666] mb-8">系统将为你分配一个专属ID</Text>

      <View className="bg-white rounded-xl p-5 shadow-sm flex flex-col gap-4">
        <View>
          <Text className="block text-sm text-[#666666] mb-1">设置密码（至少6位）</Text>
          <Input
            className="border border-[#E5E0D8] rounded-lg px-3 py-2 text-base"
            placeholder="请输入密码"
            password
            value={password}
            onInput={(e) => setPassword(e.detail.value)}
          />
        </View>
        <View>
          <Text className="block text-sm text-[#666666] mb-1">确认密码</Text>
          <Input
            className="border border-[#E5E0D8] rounded-lg px-3 py-2 text-base"
            placeholder="请再次输入密码"
            password
            value={confirm}
            onInput={(e) => setConfirm(e.detail.value)}
          />
        </View>
        <Button
          className="w-full h-12 rounded-xl text-base font-medium text-white mt-2"
          style={{ backgroundColor: '#8B7355' }}
          loading={loading}
          onClick={onRegister}
        >
          注册并获取专属ID
        </Button>
        <View className="flex justify-center mt-2">
          <Text
            className="text-sm text-[#8B7355]"
            onClick={() => Taro.navigateTo({ url: '/pages/auth/login' })}
          >
            已有账号？去登录
          </Text>
        </View>
      </View>
    </View>
  )
}
