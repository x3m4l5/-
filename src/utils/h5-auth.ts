import Taro from '@tarojs/taro'

/**
 * H5 外部站身份工具（账号密码登录体系）
 * - 注册：系统分配专属ID + 自设密码
 * - 登录：专属ID + 密码
 * - 之后所有后端请求带 Authorization: Bearer <JWT>（network.ts 自动注入）
 * 小程序端不依赖此文件（身份由云托管网关 X-WX-OPENID 注入）。
 */
const TOKEN_KEY = 'wy_token'
const LOGIN_ID_KEY = 'wy_login_id'

export function getToken(): string {
  try {
    return Taro.getStorageSync(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function getLoginId(): string {
  try {
    return Taro.getStorageSync(LOGIN_ID_KEY) || ''
  } catch {
    return ''
  }
}

export function isLoggedIn(): boolean {
  return !!getToken()
}

function setSession(token: string, loginId: string) {
  try {
    Taro.setStorageSync(TOKEN_KEY, token)
    Taro.setStorageSync(LOGIN_ID_KEY, loginId)
  } catch {
    /* noop */
  }
}

/** 返回请求头片段，供 network.ts 注入 */
export function authHeader(): Record<string, string> {
  const t = getToken()
  return t ? { Authorization: `Bearer ${t}` } : {}
}

/** 注册：系统生成专属ID，返回该ID（展示给用户保存） */
export async function register(password: string, displayName?: string): Promise<{ loginId: string }> {
  const res = await Taro.request({
    url: `${PROJECT_DOMAIN}/api/auth/register`,
    method: 'POST',
    data: { password, displayName: displayName || null },
    header: { 'Content-Type': 'application/json' },
  })
  const d: any = res.data
  if (d?.code === 200 && d.data?.token) {
    setSession(d.data.token, d.data.loginId)
    return { loginId: d.data.loginId }
  }
  throw new Error(d?.msg || '注册失败')
}

/** 登录：专属ID + 密码 */
export async function login(loginId: string, password: string): Promise<void> {
  const res = await Taro.request({
    url: `${PROJECT_DOMAIN}/api/auth/login`,
    method: 'POST',
    data: { loginId, password },
    header: { 'Content-Type': 'application/json' },
  })
  const d: any = res.data
  if (d?.code === 200 && d.data?.token) {
    setSession(d.data.token, d.data.loginId)
    return
  }
  throw new Error(d?.msg || '登录失败')
}

export function logout(): void {
  try {
    Taro.removeStorageSync(TOKEN_KEY)
    Taro.removeStorageSync(LOGIN_ID_KEY)
  } catch {
    /* noop */
  }
}
