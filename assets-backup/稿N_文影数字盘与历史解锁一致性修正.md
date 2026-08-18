# 稿N：文影数字盘与历史解锁一致性修正

## 一、问题背景（v21 真机预览发现）

1. 会员/测试会员状态下，**文影专属成长方案实时页没有 DigitalDisk 数字盘组件**，但历史详情页有。
2. 退出会员（登出）后查看会员时生成的文影历史记录：
   - 主性格联合码不显示；
   - "完整方案解读"仍提示"用1次解读解锁"（剩余0次）。
3. `types/global.d.ts` 未声明 `DEV_INTERNAL_PWD` / `DEV_TEST_MEMBER_PWD`，TypeScript 编译会报错（虽然 defineConstants 运行时替换可跑，但应补声明）。

## 二、根因（读 v21 真代码确认）

### 根因A：文影实时页缺 DigitalDisk，且联合码数字显示守卫含消耗
- `src/pages/index/index.tsx` 中文影结果分支（`renderEducationResult`，约 L960 起）：
  - L976 直接显示 "主性格联合码：{efgCode}"，守卫为 `(isMember || eduUnlocked)` —— **含消耗解锁，违反"数字盘/原始联合码仅内部或会员可见"铁律**。
  - L1089 再次显示 "主性格联合码：{efgCode}"，守卫同样含 `eduUnlocked`。
  - 整个 `renderEducationResult` **没有 `<DigitalDisk>` 组件**；而 `history-detail/index.tsx` L269 有 DigitalDisk，守卫为 `(isInternal || isMember)`。
  - 导致实时页与历史页不一致：实时页会员看不到数字盘，历史页能看到。

### 根因B：文影记录保存时 `isPaid` 硬传 `false`
- `src/pages/index/index.tsx` L542：
  ```tsx
  saveHistory('education', `${y}年${m}月${d}日 ${eduGender}`, r, false, ...)
  ```
  第4个参数 `isPaid` 永远传 `false`。
- 历史详情页 `history-detail/index.tsx` L48：
  ```tsx
  const unlocked = record?.isPaid && record?.fullText ? true : false
  ```
  因此会员/测试会员生成的记录 `isPaid=false`，退出会员后 `unlocked=false`：
  - 主性格联合码解读被藏（L285 走 else 分支显示"解锁后查看完整解读"）；
  - 完整方案解读板块显示"用1次解读解锁完整方案"（L350 条件成立）。

### 根因C：`types/global.d.ts` 缺全局常量声明
- `config/dev.ts` 和 `config/prod.ts` 定义了 `DEV_INTERNAL_PWD` / `DEV_TEST_MEMBER_PWD`。
- `internal/index.tsx` 直接使用这两个全局常量，但 `types/global.d.ts` 没有 `declare const`，TS 会报 `Cannot find name`。

## 三、修正指令

### 1. 补全类型声明
**文件：`src/types/global.d.ts`**

在现有 `declare const PROJECT_DOMAIN` 下方加两行：
```ts
declare const DEV_INTERNAL_PWD: string;
declare const DEV_TEST_MEMBER_PWD: string;
```

### 2. 文影实时页数字盘与联合码数字显示统一
**文件：`src/pages/index/index.tsx` 的 `renderEducationResult` 函数**

#### 2.1 删除/改造 L976 的重复文本
找到 L970-980 基础信息卡片里的这段：
```tsx
{/* 会员或消耗次数后显示联合码数值 */}
{(isMember || eduUnlocked) && (
  <Text className='block text-sm text-[#666666]'>
    主性格联合码：{efgCode}
  </Text>
)}
```
**改成**：
```tsx
{/* 数字盘：仅内部或会员显示，消耗解锁不显示 */}
{(isInternal || isMember) && (
  <View className='mt-3 pt-3 border-t border-[#E5E5E5]'>
    <DigitalDisk a={result.A} b={result.B} c={result.C} d={result.D} />
  </View>
)}
```

#### 2.2 调整 L1089 主性格联合码文本守卫
找到 L1085-1091：
```tsx
{(eduUnlocked || isMember) && (
  <View>
    {/* 显示主性格联合码 */}
    <Text className='block text-center text-sm text-[#8B7355] mb-4'>
      主性格联合码：{efgCode}
    </Text>
```
**改成**：
```tsx
{(eduUnlocked || isMember) && (
  <View>
    {/* 主性格联合码数字：仅内部或会员可见，消耗解锁只看解读文字/完整方案 */}
    {(isInternal || isMember) && (
      <Text className='block text-center text-sm text-[#8B7355] mb-4'>
        主性格联合码：{efgCode}
      </Text>
    )}
```
（`paidKnowledgeText` / `eduInterpretation` 等解读内容仍保留在 `(eduUnlocked || isMember)` 内，消耗解锁后仍可见。）

### 3. 历史详情页主性格联合码数字与解读拆分
**文件：`src/pages/history-detail/index.tsx` 的 L280-300**

当前：
```tsx
{isMember || unlocked ? (
  <>
    <Text className="block text-sm text-[#1A1A1A] mb-2">主性格联合码：{efgCode}</Text>
    {/* childInterp ... */}
  </>
) : (
  <Text className="block text-sm text-[#999]">解锁后查看完整解读</Text>
)}
```
**改成**：
```tsx
{/* 原始联合码数字：仅内部或会员可见 */}
{(isInternal || isMember) && (
  <Text className="block text-sm text-[#1A1A1A] mb-2">主性格联合码：{efgCode}</Text>
)}
{unlocked ? (
  <>
    {(() => {
      const childInterp = getChildInterpretation(efgCode)
      return childInterp ? (
        <>
          <Text className="block text-sm font-bold text-[#1A1A1A]">{childInterp.title}</Text>
          <Text className="block text-sm text-[#666] leading-relaxed">{childInterp.content}</Text>
        </>
      ) : (
        <Text className="block text-sm text-[#999]">暂无解读</Text>
      )
    })()}
  </>
) : (
  <Text className="block text-sm text-[#999]">解锁后查看完整解读</Text>
)}
```

### 4. 文影记录保存时正确标记 `isPaid`
**文件：`src/pages/index/index.tsx` L537-542**

当前：
```tsx
const lastFullText = (isMember || Taro.getStorageSync('isTestMember')) 
  ? getPaidKnowledge(efg)?.fullText || '' 
  : ''
saveHistory('education', `${y}年${m}月${d}日 ${eduGender}`, r, false, (isMember || Taro.getStorageSync('isTestMember')) ? 'member' : 'free', lastFullText)
```
**改成**：
```tsx
const hasFullAccess = isMember || Taro.getStorageSync('isTestMember') === '1'
const lastFullText = hasFullAccess 
  ? getPaidKnowledge(efg)?.fullText || '' 
  : ''
saveHistory('education', `${y}年${m}月${d}日 ${eduGender}`, r, hasFullAccess, hasFullAccess ? 'member' : 'free', lastFullText)
```

## 四、不动项（红线）

- **数字盘显示条件**：继续守住 `(isInternal || isMember)`，消耗解锁不显示。三功能（生日/手机/姓名）通用 `renderResult` 里的 L1147 已正确，不要改。
- **十神/血亲/基础数字位**：继续仅 `isInternal` 显示。
- **付费完整解读内容**：`eduUnlocked || isMember` 可见，消耗解锁后应能看——不要缩窄。
- **历史详情 DigitalDisk 守卫**：L269 已是 `(isInternal || isMember)`，不要改。
- **后端 `/api/internal/verify`**：不动，仍是生产主解锁路径。
- **`config/dev.ts` / `config/prod.ts` 的 defineConstants**：不动，稿M 已正确。

## 五、验收标准

1. `pnpm dev:weapp` 编译无新增 TS 报错（`DEV_INTERNAL_PWD` / `DEV_TEST_MEMBER_PWD` 能找到类型）。
2. 测试会员/真实会员进入文影专属成长方案实时页：
   - 能看到 DigitalDisk 数字盘组件；
   - "主性格联合码：{efgCode}" 文本可见。
3. 消耗解锁（非会员用额度）进入文影实时页：
   - 看不到 DigitalDisk；
   - 看不到 "主性格联合码：{efgCode}" 文本；
   - 完整方案解读内容可见。
4. 会员/测试会员生成的文影历史记录：
   - `record.isPaid` 为 `true`；
   - 退出登录/退出会员后再次打开该历史记录：
     - 主性格联合码解读可见（因为 `unlocked=true`）；
     - 完整方案解读直接显示全文，不再提示"用1次解读解锁"。
5. 非会员消耗解锁生成的历史记录：
   - `record.isPaid` 为 `false`；
   - 退出登录后仍可看完整方案解读（因为 `record.fullText` 已写），但看不到原始联合码数字。
