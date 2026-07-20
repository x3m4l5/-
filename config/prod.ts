import type { UserConfigExport } from '@tarojs/cli'

export default {
  env: {
    NODE_ENV: '"production"',
  },
  defineConstants: {},
  copy: {
    patterns: [],
    options: {},
  },
  outputRoot: 'dist',
} satisfies UserConfigExport
