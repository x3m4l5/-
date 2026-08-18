# 稿M：测试/内部密码「构建模式分离」（替代稿L硬编码写法）

## 目标
把内部视图密码 `wenying2026` 和测试会员密码 `273456` 从「前端硬编码」改成「编译期常量」，
让**生产构建（部署包）自动不含这两个密码字符串**，而**本地调试构建仍可用**。
实现手段：Taro 已有的 `config/dev.ts`（development）/ `config/prod.ts`（production）+ `defineConstants`。
部署用 `pnpm build:weapp`（默认 production → 走 config/prod.ts，密码为空）；
本地调试用 `pnpm dev:weapp`（development → 走 config/dev.ts，含密码）。
无需手动搬文件，杜绝「忘了移出/移回」。

> 本稿**替代**此前稿L在 catch 里硬编码 `wenying2026` 的写法：稿L的本地兜底保留，但改为读 `DEV_INTERNAL_PWD`，
> 生产构建时该常量被替换为空串 → 兜底在生产环境自动失效，仅开发环境可用。

---

## 改动 1：config/dev.ts（开发构建注入真密码）

文件：`config/dev.ts`
把 `defineConstants: {}` 改为：

```ts
  defineConstants: {
    DEV_INTERNAL_PWD: JSON.stringify('wenying2026'),
    DEV_TEST_MEMBER_PWD: JSON.stringify('273456'),
  },
```

## 改动 2：config/prod.ts（生产构建注入空串 → 密码不进包）

文件：`config/prod.ts`
把 `defineConstants: {}` 改为：

```ts
  defineConstants: {
    DEV_INTERNAL_PWD: JSON.stringify(''),
    DEV_TEST_MEMBER_PWD: JSON.stringify(''),
  },
```

> 说明：`config/index.ts` 里原有的 `PROJECT_DOMAIN`、`TARO_ENV` 保持不变（dev/prod 会与 index.ts 深合并，不冲突）。

## 改动 3：全局类型声明（避免 TS 报未定义）

文件：`types/global.d.ts`
在文件内追加两行（与已有 declare 放一起）：

```ts
declare const DEV_INTERNAL_PWD: string
declare const DEV_TEST_MEMBER_PWD: string
```

## 改动 4：src/pages/internal/index.tsx（用常量替换硬编码）

### 4.1 测试会员分支（当前 L24-41，注释说「正式部署时删除此段代码」）
- 把 `if (pwd.trim() === '273456') {` 改为 `if (pwd.trim() === DEV_TEST_MEMBER_PWD) {`
- 把那段注释更新为：
  ```
  // ========== 测试会员开关（构建模式控制） ==========
  // 开发构建(config/dev.ts) DEV_TEST_MEMBER_PWD='273456' 可用；
  // 生产构建(config/prod.ts) 该常量为空串，此分支恒不成立 → 自动失效，无需手动删代码。
  ```
- 结尾的 `// ========== 临时测试密码结束 ==========` 改为 `// ========== 测试会员开关结束 ==========`

### 4.2 内部密码本地兜底（稿L 在 catch 块里添加的兜底）
找到 catch 块中「后端不可达时本地比对」的那段，把硬编码的 `'wenying2026'` 改为 `DEV_INTERNAL_PWD`。
预期逻辑（若当前写法不同，按"比对本地常量"对齐即可）：
```ts
    } catch (err) {
      console.error('[Internal] verify error:', err)
      // 本地兜底：仅开发构建(DEV_INTERNAL_PWD 非空)生效；生产构建为空串→恒不成立
      if (pwd.trim() === DEV_INTERNAL_PWD && DEV_INTERNAL_PWD !== '') {
        Taro.setStorageSync('isInternal', true)
        Taro.showToast({ title: '已切换内部视图（本地兜底）', icon: 'success', duration: 1500 })
        setTimeout(() => Taro.navigateBack(), 1500)
        return
      }
      setError('验证失败，请重试')
    }
```

> 注意：`DEV_INTERNAL_PWD`/`DEV_TEST_MEMBER_PWD` 是 Taro `defineConstants` 注入的**全局常量**，代码中直接引用，无需 import。

---

## 不动项（红线）
- 后端 `server/src/payment/interpretation.controller.ts` 的 `/api/internal/verify`（读 MySQL `config.internal_pwd`）**保持不动**，仍是生产环境的主解锁路径。
- 其他页面的 `isInternal` / `isTestMember` 守卫逻辑不动。
- 付费门（`isMember` / `eduUnlocked`）逻辑不动。

## 验收标准（请你执行后对照）
1. `pnpm validate`（或 `pnpm tsc`）通过，无 TS 报错（确认 global.d.ts 声明生效）。
2. **开发构建** `pnpm dev:weapp`：
   - 输入 `273456` → 仍能开启测试会员（额度999）。
   - 后端不可达时输入 `wenying2026` → 仍能本地兜底解锁内部视图。
3. **生产构建** `pnpm build:weapp`：
   - 在产物 `dist/` 中搜索 `wenying2026` 与 `273456`：除 `config/dev.ts` 源文件外，**打包产物里不得出现这两个字符串**（可用 `grep -rn "wenying2026\|273456" dist/` 验证，应只在 dev 配置上下文，且 dev.ts 不被 prod 构建引入）。
   - 输入 `273456` → 不能开启测试会员（常量空串，分支不成立）。
   - 后端不可达时输入 `wenying2026` → 不能本地兜底（常量空串）；但后端可达且 MySQL `internal_pwd` 正确时，仍可通过 `/api/internal/verify` 正常解锁内部视图。

## 给 WorkBuddy 核验的提示
我会解包后重点查：
- `config/dev.ts` 与 `config/prod.ts` 的 `defineConstants` 是否分别填了真密码 / 空串；
- `internal/index.tsx` 中 `'273456'` 与 `'wenying2026'` 字面量是否已删除、改为常量；
- `types/global.d.ts` 是否加了声明；
- 若有生产构建产物，确认无密码字符串泄露。
