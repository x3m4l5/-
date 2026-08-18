import { useState, useEffect, useRef } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card, CardContent } from '@/components/ui/card'
import {
  ChevronRight,
  CreditCard,
  Headphones,
  History,
  Info,
  ShieldCheck,
  FileText,
  Settings,
  LogOut,
} from 'lucide-react-taro'
import { getOpenid, logout } from '@/utils/cloud'
import { Network } from '@/network'

interface MenuItem {
  icon: React.ReactNode
  label: string
  onClick: () => void
  extra?: string
}

export default function ProfilePage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [openId, setOpenId] = useState('')
  const [quota, setQuota] = useState(0)
  const [isMember, setIsMember] = useState(false)
  const [isTestMember, setIsTestMember] = useState(false)
  const aboutClickCount = useRef(0)
  const aboutClickTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    // 检查登录状态
    const checkLoginStatus = () => {
      const cachedOpenId = getOpenid()
      
      // 优先检查本地测试会员状态
      const localTestMember = Taro.getStorageSync('isTestMember')
      const localQuota = Taro.getStorageSync('testMemberQuota')
      if (localTestMember) {
        setIsLoggedIn(true)
        setOpenId(cachedOpenId || 'test-user')
        setQuota(localQuota || 999)
        setIsMember(true)
        setIsTestMember(true)
        return
      }
      
      if (cachedOpenId) {
        setIsLoggedIn(true)
        setOpenId(cachedOpenId)
        
        // 查询权益状态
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
      }
    }
    checkLoginStatus()
  }, [])

  useDidShow(() => {
    // 每次进入页面时重新检查本地测试会员状态
    const localTestMember = Taro.getStorageSync('isTestMember')
    const localQuota = Taro.getStorageSync('testMemberQuota')
    if (localTestMember) {
      setIsLoggedIn(true)
      setOpenId(getOpenid() || 'test-user')
      setQuota(localQuota || 999)
      setIsMember(true)
      setIsTestMember(true)
    } else {
      setIsTestMember(false)
    }
  })

  // 清空测试会员状态（仅清除本地，不影响真实会员）
  const handleClearTestMember = () => {
    Taro.showModal({
      title: '清空测试会员状态',
      content: '此操作仅清除本机的测试会员状态，真实会员额度不受影响。确定要清空吗？',
      confirmText: '确定清空',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          // 仅清除本地存储
          Taro.removeStorageSync('isTestMember')
          Taro.removeStorageSync('testMemberQuota')
          setIsTestMember(false)
          setQuota(0)
          setIsMember(false)
          Taro.showToast({
            title: '已清空测试会员状态',
            icon: 'success',
          })
        }
      },
    })
  }

  // 内部密码验证（简化版：使用 prompt 替代）
  const handleInternalVerify = async () => {
    // 微信小程序不支持 showModal 的 editable 属性
    // 这里使用一个简单的输入框方式
    Taro.showModal({
      title: '内部验证',
      content: '请在下方输入框中输入内部密码',
      showCancel: true,
      confirmText: '输入',
      cancelText: '取消',
    }).then(result => {
      if (result.confirm) {
        // 使用 Taro.showModal 的 content 作为输入提示
        // 实际实现需要创建一个专门的输入页面
        Taro.navigateTo({ url: '/pages/internal/index' })
      }
    })
  }

  // 关于按钮连点7下触发内部密码
  const handleAboutClick = () => {
    aboutClickCount.current += 1
    if (aboutClickTimer.current) {
      clearTimeout(aboutClickTimer.current)
    }
    aboutClickTimer.current = setTimeout(() => {
      aboutClickCount.current = 0
    }, 2000)
    
    if (aboutClickCount.current >= 7) {
      aboutClickCount.current = 0
      handleInternalVerify()
    }
  }

  const menuItems: MenuItem[] = [
    // 权益状态（仅登录时显示）
    ...(isLoggedIn ? [{
      icon: <CreditCard size={20} color="#8B7355" />,
      label: isMember ? '会员状态' : '剩余解读次数',
      onClick: () => {},
      extra: isTestMember 
        ? `测试会员 ${quota} 次` 
        : (isMember ? '不限次解读' : `${quota} 次`),
    }] : []),
    // 清空测试会员状态按钮（仅测试会员显示）
    ...(isTestMember ? [{
      icon: <ShieldCheck size={20} color="#FF6B6B" />,
      label: '清空测试会员状态',
      onClick: handleClearTestMember,
      extra: '仅清除本地，不影响真实会员',
    }] : []),
    // 历史记录同步状态（会员显示"云端同步中/已完成"，非会员显示"本地存储"）
    {
      icon: <History size={20} color="#8B7355" />,
      label: '历史记录',
      onClick: () => {
        Taro.switchTab({ url: '/pages/history/index' })
      },
      extra: isTestMember 
        ? '测试状态' 
        : (isMember ? '云端已同步' : '本地存储'),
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
      onClick: handleAboutClick,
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

      {/* 小程序构建：隐藏开通会员入口（BUILD_MINI_PAY 编译期常量，weapp=false 不渲染） */}
      {BUILD_MINI_PAY && (
      <View className='px-5 mt-4'>
        <View
          className={`flex items-center justify-between px-5 py-4 rounded-2xl ${isTestMember ? 'opacity-50' : 'active:opacity-80'}`}
          style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          }}
          onClick={() => {
            if (isTestMember) {
              Taro.showToast({ title: '测试会员状态无法支付', icon: 'none' })
              return
            }
            Taro.navigateTo({ url: '/pages/payment/index' })
          }}
        >
          <View className='flex items-center gap-3'>
            <CreditCard size={20} color="#FFFFFF" />
            <Text className='block text-sm font-bold text-white'>
              {isTestMember ? '测试会员中' : '开通会员'}
            </Text>
          </View>
          <View className='flex items-center gap-2'>
            <Text className='block text-xs text-white/80'>
              {isTestMember ? '请先清空测试状态' : '解锁完整功能'}
            </Text>
            <ChevronRight size={16} color="#FFFFFF" />
          </View>
        </View>
      </View>
      )}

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
                  <View className='flex items-center gap-2'>
                    {item.extra && (
                      <Text className='block text-xs text-[#8B7355]'>{item.extra}</Text>
                    )}
                    <ChevronRight size={16} color='#C4A882' />
                  </View>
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
        <Text 
          className='block text-xs text-[#999999]'
          onClick={handleAboutClick}
        >
          文影数理盘 v1.0.0
        </Text>
      </View>
    </View>
  )
}
