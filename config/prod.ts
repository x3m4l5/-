import type { UserConfigExport } from '@tarojs/cli'

export default {
  env: {
    NODE_ENV: '"production"',
  },
  defineConstants: {
    DEV_INTERNAL_PWD: JSON.stringify(''),
    DEV_TEST_MEMBER_PWD: JSON.stringify(''),
  },
  patterns: [],
  options: {},
  outputRoot: process.env.TARO_ENV === 'h5' ? 'dist-h5' : 'dist-weapp',
} satisfies UserConfigExport
