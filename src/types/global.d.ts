declare module '@tarojs/taro' {
  interface GlobalConfig {
    defineConstants: {
      DEV_INTERNAL_PASSWORD?: string
      DEV_TEST_MEMBER_PASSWORD?: string
    }
  }
}

declare const DEV_INTERNAL_PASSWORD: string | undefined
declare const DEV_TEST_MEMBER_PASSWORD: string | undefined
