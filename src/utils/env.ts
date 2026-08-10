/**
 * 环境探测工具
 * 判断：微信内 / PC / 手机外部浏览器
 */

/**
 * 判断是否微信内置浏览器
 * 微信内置浏览器可通过 window.__wxjs_environment 或 MicroMessenger 判断
 */
export function isWechat(): boolean {
  if (typeof window === 'undefined') return false
  const ua = navigator.userAgent.toLowerCase()
  return (
    // 微信小程序 webview
    (window as any).__wxjs_environment === 'miniprogram' ||
    // 微信浏览器
    ua.includes('micromessenger')
  )
}

/**
 * 判断是否 PC 设备（桌面浏览器）
 * 通过 UserAgent 和屏幕宽度综合判断
 */
// isInWechatBrowser 是 isWechat 的别名（兼容旧代码）
export const isInWechatBrowser = isWechat

export function isPC(): boolean {
  if (typeof window === 'undefined') return false
  const ua = navigator.userAgent.toLowerCase()
  // 排除移动端
  const isMobile = /android|iphone|ipad|ipod|micromessenger/i.test(ua)
  // PC 屏幕宽度 >= 768px
  const isDesktopWidth = window.innerWidth >= 768
  // 桌面浏览器 UA
  const isDesktopUA = /windows|win32|macintosh|linux/i.test(ua) && !isMobile
  return isDesktopUA || (isDesktopWidth && !isMobile)
}

/**
 * 判断是否移动端设备
 */
export function isMobile(): boolean {
  if (typeof window === 'undefined') return false
  const ua = navigator.userAgent.toLowerCase()
  return /android|iphone|ipad|ipod/i.test(ua)
}

/**
 * 判断是否手机外部浏览器（非微信内）
 */
export function isMobileExternal(): boolean {
  return isMobile() && !isWechat()
}

/**
 * 获取支付方式
 * - 'native': PC 浏览器，生成二维码扫码支付
 * - 'h5': 手机外部浏览器，调起微信H5支付
 * - 'jsapi': 微信内置浏览器，JSAPI支付
 * - 'none': 无法支付
 */
export function getPaymentMethod(): 'native' | 'h5' | 'jsapi' | 'none' {
  if (isWechat()) {
    // 微信内：暂不支持JSAPI（Phase 2）
    return 'none'
  }
  if (isPC()) {
    return 'native'
  }
  if (isMobileExternal()) {
    return 'h5'
  }
  return 'none'
}

/**
 * 环境信息汇总（调试用）
 */
export function getEnvInfo(): {
  isWechat: boolean
  isPC: boolean
  isMobile: boolean
  isMobileExternal: boolean
  paymentMethod: 'native' | 'h5' | 'jsapi' | 'none'
  userAgent: string
  screenWidth: number
} {
  return {
    isWechat: isWechat(),
    isPC: isPC(),
    isMobile: isMobile(),
    isMobileExternal: isMobileExternal(),
    paymentMethod: getPaymentMethod(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    screenWidth: typeof window !== 'undefined' ? window.innerWidth : 0,
  }
}
