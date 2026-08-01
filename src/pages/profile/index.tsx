import { useState, useEffect } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card, CardContent } from '@/components/ui/card'
import {
  ChevronRight,
  CreditCard,
  Headphones,
  Info,
  ShieldCheck,
  FileText,
  Settings,
  LogOut,
} from 'lucide-react-taro'
import { getOpenid, logout } from '@/utils/cloud'

interface MenuItem {
  icon: React.ReactNode
  label: string
  onClick: () => void
}

export default function ProfilePage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [openId, setOpenId] = useState('')

  useEffect(() => {
    // 检查登录状态
    const checkLoginStatus = () => {
      const cachedOpenId = getOpenid()
      if (cachedOpenId) {
        setIsLoggedIn(true)
        setOpenId(cachedOpenId)
      }
    }
    checkLoginStatus()
  }, [])

  const menuItems: MenuItem[] = [
    {
      icon: <CreditCard size={20} color="#8B7355" />,
      label: '付费记录',
      onClick: () => {
        Taro.switchTab({ url: '/pages/history/index' })
      },
    },
    {
      icon: <Headphones size={20} color="#8B7355" />,
      label: '联系客服',
      onClick: () => {
        Taro.showModal({
          title: '联系客服',
          content: '如有问题，请联系：18924741392',
          showCancel: false,
          confirmText: '知道了',
        })
      },
    },
    {
      icon: <Info size={20} color="#8B7355" />,
      label: '关于我们',
      onClick: () => {
        Taro.showModal({
          title: '关于文影数理盘',
          content: '文影数理盘 v1.0.0\n\n融合多元数理体系，帮助您读懂自己、读懂孩子，提供个性化的成长方案与教育指导。',
          showCancel: false,
          confirmText: '知道了',
        })
      },
    },
    {
      icon: <ShieldCheck size={20} color="#8B7355" />,
      label: '隐私协议',
      onClick: () => {
        Taro.navigateTo({ url: '/pages/privacy/index' })
      },
    },
    {
      icon: <FileText size={20} color="#8B7355" />,
      label: '服务条款',
      onClick: () => {
        Taro.navigateTo({ url: '/pages/terms/index' })
      },
    },
    {
      icon: <Settings size={20} color="#8B7355" />,
      label: '设置',
      onClick: () => {
        Taro.navigateTo({ url: '/pages/settings/index' })
      },
    },
    ...(isLoggedIn ? [{
      icon: <LogOut size={20} color="#8B7355" />,
      label: '退出登录',
      onClick: () => {
        Taro.showModal({
          title: '退出登录',
          content: '确定要退出登录吗？',
          success: (res) => {
            if (res.confirm) {
              logout()
              setIsLoggedIn(false)
              setOpenId('')
              Taro.showToast({
                title: '已退出登录',
                icon: 'success',
              })
            }
          },
        })
      },
    }] : []),
  ]

  return (
    <View className='min-h-screen bg-[#F8F6F0]'>
      {/* 顶部用户区域 */}
      <View
        className='flex flex-col items-center pt-12 pb-8'
        style={{ backgroundColor: '#FFFFFF' }}
      >
        <Avatar className='w-20 h-20 mb-3'>
          <AvatarFallback className='bg-[#F5F5F5] text-[#999999] text-2xl'>
            {isLoggedIn ? 'U' : '?'}
          </AvatarFallback>
        </Avatar>
        <Text className='block text-base font-bold text-[#1A1A1A]'>
          {isLoggedIn ? '已登录' : '未登录'}
        </Text>
        {isLoggedIn && openId && (
          <Text className='block text-xs text-[#999999] mt-1'>
            ID: {openId.slice(0, 8)}...
          </Text>
        )}
      </View>

      {/* 开通会员按钮 */}
      <View className='px-5 mt-4'>
        <View
          className='flex items-center justify-between px-5 py-4 rounded-2xl active:opacity-80'
          style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          }}
          onClick={() => {
            Taro.navigateTo({ url: '/pages/payment/index' })
          }}
        >
          <View className='flex items-center gap-3'>
            <CreditCard size={20} color="#FFFFFF" />
            <Text className='block text-sm font-bold text-white'>开通会员</Text>
          </View>
          <View className='flex items-center gap-2'>
            <Text className='block text-xs text-white/80'>解锁完整功能</Text>
            <ChevronRight size={16} color="#FFFFFF" />
          </View>
        </View>
      </View>

      {/* 功能列表 */}
      <View className='px-5 mt-4'>
        <Card className='shadow-sm' style={{ borderRadius: '16px' }}>
          <CardContent className='p-0'>
            {menuItems.map((item, idx) => (
              <View key={idx}>
                <View
                  className='flex items-center justify-between px-5 py-4 active:opacity-60'
                  onClick={item.onClick}
                >
                  <View className='flex items-center gap-3'>
                    {item.icon}
                    <Text className='block text-sm text-[#1A1A1A]'>{item.label}</Text>
                  </View>
                  <ChevronRight size={16} color='#C4A882' />
                </View>
                {idx < menuItems.length - 1 && (
                  <View className='mx-5 h-px bg-[#F5F5F5]' />
                )}
              </View>
            ))}
          </CardContent>
        </Card>
      </View>

      {/* 底部版本信息 */}
      <View className='flex items-center justify-center mt-8 pb-8'>
        <Text className='block text-xs text-[#999999]'>文影数理盘 v1.0.0</Text>
      </View>
    </View>
  )
}
