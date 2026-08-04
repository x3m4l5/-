import type { UserConfigExport } from '@tarojs/cli'

export default {
  env: {
    NODE_ENV: '"development"',
  },
  defineConstants: {
    DEV_INTERNAL_PWD: JSON.stringify('wenying2026'),
    DEV_TEST_MEMBER_PWD: JSON.stringify('273456'),
  },
  copy: {
    patterns: [],
    options: {},
  },
  outputRoot: 'dist',
} satisfies UserConfigExport
