import type { UserConfigExport } from '@tarojs/cli'

export default {
  env: {
    NODE_ENV: '"development"',
  },
  defineConstants: {},
  copy: {
    patterns: [],
    options: {},
  },
  outputRoot: 'dist',
} satisfies UserConfigExport
