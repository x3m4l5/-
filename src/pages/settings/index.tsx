import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { resetPrivacy } from '@/utils/privacy'
import { clearAllRecords } from '@/utils/history'

export default function SettingsPage() {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isLoggedIn] = useState(() => {
    // 只有真实登录用户才显示注销账号（测试会员和内部码不算登录）
    const hasPhone = Taro.getStorageSync('userPhone')
    const hasToken = Taro.getStorageSync('token')
    return !!(hasPhone && hasToken)
  })

  const handleDeleteAccount = async () => {
    setIsDeleting(true)
    try {
      // 1. 清除本地所有Storage数据
      try {
        Taro.clearStorageSync()
      } catch (_e) { /* ignore */ }

      // 2. 清除隐私协议状态
      resetPrivacy()

      // 3. 清除本地历史记录
      clearAllRecords()

      // 4. 尝试调用云函数删除云端数据
      try {
        await Taro.cloud?.callFunction({
          name: 'deleteAccount',
          data: {},
        })
      } catch (_e) {
        // 云函数调用失败不影响本地清除
      }

      Taro.showToast({ title: '账号已注销', icon: 'success' })

      setTimeout(() => {
        // 退出小程序
        const env = Taro.getEnv()
        const isMiniApp = env === Taro.ENV_TYPE.WEAPP || env === Taro.ENV_TYPE.TT
        if (isMiniApp) {
          Taro.exitMiniProgram?.()
        }
      }, 1500)
    } catch (_e) {
      Taro.showToast({ title: '注销失败，请重试', icon: 'none' })
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  return (
    <View className='min-h-screen bg-[#F8F6F0]'>
      <View className='px-5 pt-6'>
        {/* 数据管理 */}
        <Card className='shadow-sm mb-4' style={{ borderRadius: '16px' }}>
          <CardContent className='p-5'>
            <Text className='block text-base font-bold text-[#1A1A1A] mb-3'>
              数据管理
            </Text>
            <Text className='block text-xs text-[#999999] mb-4'>
              清除本地缓存数据，包括历史记录、隐私协议状态等
            </Text>
            <Button
              variant='outline'
              className='w-full border-[#C4A882] text-[#8B7355] rounded-3xl'
              onClick={() => {
                Taro.showModal({
                  title: '清除缓存',
                  content: '确定要清除所有本地缓存数据吗？',
                  success: (res) => {
                    if (res.confirm) {
                      try {
                        Taro.clearStorageSync()
                        Taro.showToast({ title: '已清除', icon: 'success' })
                      } catch (_e) {
                        Taro.showToast({ title: '清除失败', icon: 'none' })
                      }
                    }
                  },
                })
              }}
            >
              清除本地缓存
            </Button>
          </CardContent>
        </Card>

        {/* 账号注销 */}
        <Card className='shadow-sm' style={{ borderRadius: '16px' }}>
          <CardContent className='p-5'>
            {isLoggedIn && (
              <>
                <Text className='block text-base font-bold text-[#1A1A1A] mb-3'>
                  账号注销
                </Text>
                <Text className='block text-xs text-[#999999] mb-4'>
                  注销后将删除您的所有数据，包括历史记录、付费记录和登录状态。此操作不可逆。
                </Text>
                <Button
                  variant='destructive'
                  className='w-full rounded-3xl'
                  onClick={() => setShowDeleteDialog(true)}
                >
                  注销账号
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </View>

      {/* 注销确认弹窗 */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认注销账号</DialogTitle>
          </DialogHeader>
          <Text className='block text-sm text-[#666666] py-2 leading-relaxed'>
            注销后将被删除以下数据：历史记录、付费记录、登录状态。此操作不可逆，确认要注销账号吗？
          </Text>
          <DialogFooter>
            <Button
              variant='outline'
              className='flex-1 border-[#C4A882] text-[#8B7355] rounded-3xl'
              onClick={() => setShowDeleteDialog(false)}
              disabled={isDeleting}
            >
              取消
            </Button>
            <Button
              variant='destructive'
              className='flex-1 rounded-3xl'
              onClick={handleDeleteAccount}
              disabled={isDeleting}
            >
              {isDeleting ? '注销中...' : '确认注销'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </View>
  )
}
