import Taro from '@tarojs/taro'

/**
 * 网络请求模块
 * 封装 Taro.request、Taro.uploadFile、Taro.downloadFile，自动添加项目域名前缀
 * 如果请求的 url 以 http:// 或 https:// 开头，则不会添加域名前缀
 *
 * IMPORTANT: 项目已经全局注入 PROJECT_DOMAIN
 * IMPORTANT: 除非你需要添加全局参数，如给所有请求加上 header，否则不能修改此文件
 */
export namespace Network {
    const createUrl = (url: string): string => {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            return url
        }
        return `${PROJECT_DOMAIN}${url}`
    }

    export const request: typeof Taro.request = option => {
        return Taro.request({
            ...option,
            url: createUrl(option.url),
        })
    }

    export const uploadFile: typeof Taro.uploadFile = option => {
        return Taro.uploadFile({
            ...option,
            url: createUrl(option.url),
        })
    }

    export const downloadFile: typeof Taro.downloadFile = option => {
        return Taro.downloadFile({
            ...option,
            url: createUrl(option.url),
        })
    }

    // ============ 云托管容器调用（payment 专用，免备案/免白名单/无中间页）============
    // 后端云托管服务 express-0t0n 所在环境，与前端 cloud.ts 的 CLOUD_ENV(cloud1-...) 不是同一环境，
    // 需走「跨环境调用」形态（new wx.cloud.Cloud + resourceAppid/resourceEnv）。
    const CLOUD_RUN_ENV = 'prod-d7gbzeqxm077320af'
    const CLOUD_RUN_SERVICE = 'express-0t0n'
    // 资源方 AppID：prod-d7 环境所属的小程序 AppID（同主体一般为 wx59ff44101d3bfb0e；若不同请改此处）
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
     * 优势：免 ICP 备案、免小程序服务器域名白名单、无「测试域名」中间页；
     *       且云托管会自动注入 X-WX-OPENID（与后端 create-order 取 openid 的逻辑一致）。
     * option.url 为相对路径，例如 '/api/payment/create-order'。
     */
    export const containerRequest = async (option: any): Promise<any> => {
        const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP
        if (!isWeapp) {
            // 非小程序端（H5 开发期）回退原 request
            return Taro.request({ ...option, url: createUrl(option.url) })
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
     * 初始化后真发一次轻量请求，确保容器已启动
     */
    export const preloadContainerCloud = async (): Promise<void> => {
        const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP
        if (!isWeapp) return
        try {
            const cloud = await getContainerCloud()
            // 真发一次轻量请求，确保容器已启动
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
            // 预热失败不阻塞启动，支付时会重试
            console.warn('[Network] 云托管预热失败:', e)
        }
    }
}
