# tt兜底修复指令（解决 `tt is not defined` 报错）

## 背景
体验版扫码进入首页后主内容区空白。vConsole 红字：
```
MiniProgramError
tt is not defined
ReferenceError: tt is not defined
at Bp.$p (app-service.js:7036:18173)
at Bp.call (app-service.js:7036:8987)
```
根因：`lucide-react-taro@^1.4.1`（多端图标库，app.tsx 用 `<LucideTaroProvider>` 包裹 + pages/index/index.tsx 第26行 `Clock/ArrowLeft/Share` import 该库）含未兜底的 `tt.xxx`（抖音 API）引用，微信下 `tt` 不存在 → 组件挂载时抛 ReferenceError 把整页挂掉。

修复策略：app.tsx 加载前打 `globalThis.tt = globalThis.tt || {}` 兜底空对象。

## 你要做的事（只动这 2 个文件）

### ① 新建文件 `projects/src/polyfills.ts`

完整内容：
```ts
// 多端 UI 库（lucide-react-taro）在微信构建下会引用 tt（抖音 API），微信下 tt 不存在导致 ReferenceError。
// 此兜底必须在所有 UI 库 import 之前执行（ES module 同文件 import 按源码顺序求值）。
if (typeof (globalThis as any).tt === 'undefined') {
  (globalThis as any).tt = {};
}
```

### ② 修改 `projects/src/app.tsx`

在所有 `import` 语句的最前面加一行 `import './polyfills';`。

**修改前**（当前文件第 1~8 行）：
```ts
import { PropsWithChildren, useEffect } from 'react';
import Taro from '@tarojs/taro';
import { LucideTaroProvider } from 'lucide-react-taro';
import '@/app.css';
import { Toaster } from '@/components/ui/toast';
import { Preset } from './presets';
import { initCloud, login } from '@/utils/cloud';
```

**修改后**：
```ts
import './polyfills';
import { PropsWithChildren, useEffect } from 'react';
import Taro from '@tarojs/taro';
import { LucideTaroProvider } from 'lucide-react-taro';
import '@/app.css';
import { Toaster } from '@/components/ui/toast';
import { Preset } from './presets';
import { initCloud, login } from '@/utils/cloud';
```

下面其余代码一字不动。

## 注意事项

- **不要改动其他任何文件**。这次只动 `polyfills.ts`（新建）和 `app.tsx`（仅顶部加一行 import）。
- 网络/callContainer 改造部分都不要再碰，本轮不动。
- 完成后跑一次 `pnpm validate`，确认通过。

## 完成后通知我

告诉我这两件事：
1. `polyfills.ts` 是否创建成功 + `app.tsx` 第 1 行是不是 `import './polyfills';`
2. `pnpm validate` 是否通过