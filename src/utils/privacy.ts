/**
 * 隐私协议和服务条款管理模块
 * 纯本地逻辑，不依赖云开发
 */
import Taro from '@tarojs/taro'

/** 当前协议版本号，更新协议内容时需升级 */
export const PRIVACY_VERSION = '1.0.0'

const STORAGE_KEY = 'privacy_agreed'
const VERSION_KEY = 'privacy_version'
const TIME_KEY = 'privacy_agreed_time'

/** 检查用户是否已同意当前版本的协议 */
export function isPrivacyAgreed(): boolean {
  try {
    const agreed = Taro.getStorageSync(STORAGE_KEY)
    const version = Taro.getStorageSync(VERSION_KEY)
    return agreed === true && version === PRIVACY_VERSION
  } catch (_e) {
    return false
  }
}

/** 记录用户同意协议 */
export function agreePrivacy(): void {
  try {
    Taro.setStorageSync(STORAGE_KEY, true)
    Taro.setStorageSync(VERSION_KEY, PRIVACY_VERSION)
    Taro.setStorageSync(TIME_KEY, new Date().toISOString())
  } catch (_e) {
    // ignore
  }
}

/** 清除同意状态（用于调试或强制重新同意） */
export function resetPrivacy(): void {
  try {
    Taro.removeStorageSync(STORAGE_KEY)
    Taro.removeStorageSync(VERSION_KEY)
    Taro.removeStorageSync(TIME_KEY)
  } catch (_e) {
    // ignore
  }
}

/** 获取同意时间 */
export function getAgreedTime(): string | null {
  try {
    return Taro.getStorageSync(TIME_KEY) || null
  } catch (_e) {
    return null
  }
}
