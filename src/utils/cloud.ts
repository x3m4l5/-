/**
 * 微信云开发服务模块
 * 封装云开发初始化、登录、历史记录存储与查询
 */
import Taro from '@tarojs/taro';

const CLOUD_ENV = 'cloud1-d8gz3phr182975390';
const OPENID_KEY = 'cloud_openid';

let cloudInitialized = false;

/**
 * 获取云数据库实例
 * 仅在微信小程序端可用
 */
export function getCloudDB(): any {
  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;
  if (!isWeapp) return null;
  
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const wx = (globalThis as any).wx;
    if (!wx?.cloud) return null;
    return wx.cloud.database();
  } catch {
    return null;
  }
}

/**
 * 初始化云开发环境
 * 仅在微信小程序端生效，H5端静默跳过
 */
export function initCloud(): boolean {
  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;
  if (!isWeapp) return false;

  if (cloudInitialized) return true;

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const wx = (globalThis as any).wx;
    if (!wx || !wx.cloud) {
      console.warn('[Cloud] wx.cloud 不可用');
      return false;
    }
    wx.cloud.init({
      env: CLOUD_ENV,
      traceUser: true,
    });
    cloudInitialized = true;
    console.log('[Cloud] 云开发初始化成功, env:', CLOUD_ENV);
    return true;
  } catch (err) {
    console.error('[Cloud] 云开发初始化失败:', err);
    return false;
  }
}

/**
 * 调用云函数获取 openid 并缓存
 */
export async function login(): Promise<string | null> {
  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;
  if (!isWeapp) return null;

  // 先检查缓存
  const cached = Taro.getStorageSync(OPENID_KEY);
  if (cached) return cached;

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await (globalThis as any).wx.cloud.callFunction({
      name: 'login',
    });
    const openid = res?.result?.openid;
    if (openid) {
      Taro.setStorageSync(OPENID_KEY, openid);
      console.log('[Cloud] 登录成功, openid:', openid);
      return openid;
    }
    return null;
  } catch (err) {
    console.error('[Cloud] 登录失败:', err);
    return null;
  }
}

/**
 * 获取缓存的 openid
 */
export function getOpenid(): string | null {
  return Taro.getStorageSync(OPENID_KEY) || null;
}

/**
 * 退出登录：清除本地缓存的 openid
 */
export function logout(): void {
  Taro.removeStorageSync(OPENID_KEY);
  console.log('[Cloud] 已退出登录');
}

// ---- 历史记录 ----

export type FeatureType = 'birthday' | 'phone' | 'name' | 'education';

export interface HistoryRecord {
  feature_type: FeatureType;
  input_data: string;
  result_summary: string;
  is_paid?: boolean;
}

/**
 * 保存历史记录到云数据库
 * 通过云函数直接操作数据库（云开发安全规则自动填充 _openid）
 */
export async function saveHistory(record: HistoryRecord): Promise<boolean> {
  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;
  if (!isWeapp) return false;

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = (globalThis as any).wx.cloud.database();
    await db.collection('history_records').add({
      data: {
        feature_type: record.feature_type,
        input_data: record.input_data,
        result_summary: record.result_summary,
        is_paid: record.is_paid || false,
        created_at: db.serverDate(),
      },
    });
    console.log('[Cloud] 历史记录保存成功');
    return true;
  } catch (err) {
    console.error('[Cloud] 历史记录保存失败:', err);
    return false;
  }
}

export interface HistoryQueryResult {
  records: Array<HistoryRecord & { _id: string; _openid: string; created_at: string }>;
  total: number;
  page: number;
  pageSize: number;
}

export type CloudHistoryRecord = HistoryRecord & { _id: string; _openid: string; created_at: string };

/**
 * 查询历史记录（通过 getHistory 云函数）
 * @param featureType 可选，按功能类型筛选
 * @param page 页码，从1开始
 * @param pageSize 每页条数
 */
export async function getHistory(
  featureType?: FeatureType,
  page = 1,
  pageSize = 20,
): Promise<HistoryQueryResult | null> {
  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;
  if (!isWeapp) return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await (globalThis as any).wx.cloud.callFunction({
      name: 'getHistory',
      data: {
        featureType: featureType || '',
        page,
        pageSize,
      },
    });

    if (res?.result?.code === 0) {
      return res.result.data as HistoryQueryResult;
    }
    console.warn('[Cloud] 查询历史记录失败:', res?.result?.msg);
    return null;
  } catch (err) {
    console.error('[Cloud] 查询历史记录异常:', err);
    return null;
  }
}
