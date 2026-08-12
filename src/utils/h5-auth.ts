import Taro from '@tarojs/taro'

/**
 * H5 外部站身份工具（设备匿名令牌方案）
 * - 首次打开生成 deviceId（本地存储）
 * - 调 /api/auth/h5-login 换 JWT
 * - 之后所有后端请求带 Authorization: Bearer <JWT>
 * 小程序端不依赖此文件（身份由云托管网关 X-WX-OPENID 注入）。
 */
const DEVICE_ID_KEY = 'h5_device_id'
const JWT_KEY = 'h5_jwt'

function getDeviceId(): string {
  let id = Taro.getStorageSync(DEVICE_ID_KEY)
  if (!id || id.length < 8) {
    id = 'dev_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
    Taro.setStorageSync(DEVICE_ID_KEY, id)
  }
  return id
}

let jwt: string = (() => {
  try {
    return Taro.getStorageSync(JWT_KEY) || ''
  } catch {
    return ''
  }
})()

export function getJwt(): string {
  return jwt
}

/** 确保有可用 JWT：本地有就复用，没有就登录换取 */
export async function ensureJwt(): Promise<string> {
  if (jwt) return jwt
  const deviceId = getDeviceId()
  try {
    const res = await Taro.request({
      url: `${PROJECT_DOMAIN}/api/auth/h5-login`,
      method: 'POST',
      data: { deviceId },
      header: { 'Content-Type': 'application/json' },
    })
    const data: any = res.data
    if (data && data.code === 200 && data.data && data.data.token) {
      jwt = data.data.token
      Taro.setStorageSync(JWT_KEY, jwt)
    }
  } catch (e) {
    console.warn('[h5-auth] login failed', e)
  }
  return jwt
}

/** 返回请求头片段，供 network.ts 注入 */
export function authHeader(): Record<string, string> {
  return jwt ? { Authorization: `Bearer ${jwt}` } : {}
}

export function clearJwt(): void {
  jwt = ''
  try {
    Taro.removeStorageSync(JWT_KEY)
  } catch {
    /* noop */
  }
}
