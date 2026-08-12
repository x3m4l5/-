import Taro from '@tarojs/taro'
import { authHeader } from './utils/h5-auth'

/**
 * 网络请求模块
 * 封装 Taro.request、Taro.uploadFile、Taro.downloadFile，自动添加项目域名前缀
 * 如果请求的 url 以 http:// 或 https:// 开头，则不会添加域名前缀
 *
 * IMPORTANT: 项目已经全局注入 PROJECT_DOMAIN
 * 本次改造：H5（WEB）环境下，给所有请求自动注入 Authorization: Bearer <JWT>，
 * 使后端 @Identity() 能在外部站识别身份（小程序端仍走网关 X-WX-OPENID，不受影响）。
 */
export namespace Network {
    const createUrl = (url: string): string => {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            return url
        }
        return `${PROJECT_DOMAIN}${url}`
    }

    const isH5 = (): boolean => Taro.getEnv() === Taro.ENV_TYPE.WEB

    export const request: typeof Taro.request = option => {
        const header = { ...(option.header || {}) }
        if (isH5()) {
            Object.assign(header, authHeader())
        }
        return Taro.request({
            ...option,
            header,
            url: createUrl(option.url),
        })
    }

    export const uploadFile: typeof Taro.uploadFile = option => {
        const header = { ...(option.header || {}) }
        if (isH5()) {
            Object.assign(header, authHeader())
        }
        return Taro.uploadFile({
            ...option,
            header,
            url: createUrl(option.url),
        })
    }

    export const downloadFile: typeof Taro.downloadFile = option => {
        const header = { ...(option.header || {}) }
        if (isH5()) {
            Object.assign(header, authHeader())
        }
        return Taro.downloadFile({
            ...option,
            header,
            url: createUrl(option.url),
        })
    }

    // ============ 云托管容器调用（payment 专用，免备案/免白名单/无中间页）============
    const CLOUD_RUN_ENV = 'prod-d7gbzeqxm077320af'
    const CLOUD_RUN_SERVICE = 'express-0t0n'
    const CLOUD_RUN_APPID = 'wx59ff44101d3bfb0e'

    let _containerCloud: any = null
    let _containerCloudInit: Promise<any> | null = null

    const getContainerCloud = (): Promise<any> => {
        const wx = (globalThis as any).wx
        if (!wx?.cloud) return Promise.reject(new Error('[Network] wx.cloud 不可用'))
        if (_containerCloud) return Promise.resolve(_containerCloud)
        if (!_containerCloudInit) {
            _containerCloudInit = (async () => {
                const c = new wx.cloud.Cloud({
                    resourceAppid: CLOUD_RUN_APPID,
                    resourceEnv: CLOUD_RUN_ENV,
                })
                await c.init()
                _containerCloud = c
                return c
            })()
        }
        return _containerCloudInit
    }

    /**
     * 调用云托管后端（支付/退款等 /api/payment/*），走 wx.cloud.callContainer 云调用通道。
     * 小程序端：网关注入 X-WX-OPENID。
     * H5 端：回退 Taro.request 并注入 Bearer JWT（外部站身份）。
     */
    export const containerRequest = async (option: any): Promise<any> => {
        const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP
        if (!isWeapp) {
            const header = { ...(option.header || {}), ...authHeader() }
            return Taro.request({ ...option, header, url: createUrl(option.url) })
        }
        const cloud = await getContainerCloud()
        return cloud.callContainer({
            path: option.url,
            method: option.method || 'GET',
            data: option.data,
            header: { 'X-WX-SERVICE': CLOUD_RUN_SERVICE, ...(option.header || {}) },
        })
    }

    /**
     * 预热云托管容器调用（根治 102002）
     */
    export const preloadContainerCloud = async (): Promise<void> => {
        const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP
        if (!isWeapp) return
        try {
            const cloud = await getContainerCloud()
            await cloud.callContainer({
                config: { timeout: 10000 },
                method: 'GET',
                header: { 'X-WX-SERVICE': CLOUD_RUN_SERVICE },
                path: '/api/payment/benefits/status',
                success: () => {
                    console.log('[Network] 云托管预热成功')
                },
                fail: (err: any) => {
                    console.warn('[Network] 云托管预热失败:', err)
                },
            })
        } catch (e) {
            console.warn('[Network] 云托管预热失败:', e)
        }
    }
}
