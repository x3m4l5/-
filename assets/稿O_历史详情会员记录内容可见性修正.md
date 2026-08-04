# 稿O：历史详情「会员/测试会员记录」内容可见性修正

> 配套：针对 v22（commit 82b4e20）已执行稿N 后，仍遗留的「退出会员后历史付费内容为空」问题。
> 性质：仅改 `history-detail` 显示端兜底逻辑，**不动**数字藏铁律、付费属性、数字盘守卫、保存端。

## 〇、背景与根因（读 v22 一手源码定位）

用户真机反馈：会员/测试会员生成「文影专属成长方案」记录后，**退出会员**再打开历史详情——
- 主性格联合码数字显示 `***`（**正确**，符合铁律：数字仅内部/会员可见）；
- 但解读文字与「完整方案解读」**整段为空/不显示**（用户原话"它没内容啊"）。

真代码链路（文件 `src/pages/history-detail/index.tsx`）：

1. **L49-52** `unlocked` 初值判定：
   ```js
   const [unlocked, setUnlocked] = useState(() => {
     return record?.isPaid && record?.fullText ? true : false  // 必须 isPaid 且 fullText 同时成立
   })
   ```
2. 截图中那条记录是**稿N 之前（v21 及更早）**生成的：当时 education 保存 `isPaid` 被硬编码 `false`、`fullText` 未存（见 `src/pages/index/index.tsx` 旧 L542）。
   → 退出会员后 `unlocked = (false && undefined) = false`。
3. 后果：
   - **L292** 主性格联合码解读：`isInternal || isMember || unlocked` 全 false → 落 else 显"解锁后查看完整解读"（**空**）；
   - **L376** 完整方案解读：`unlocked &&` → false → **整段不渲染**。

**稿N 第⑤项只修了「保存端」**（`index.tsx` L539-542 新记录存 `isPaid=true`+`fullText`），对旧记录零作用；且显示端这个 `fullText` 闸门很脆弱——只要 `fullText` 缺失内容就消失，`isPaid` 本身不足以解锁。

结论：显示端必须把"会员/测试会员生成的记录"视为**永久已授权**，并能在 `fullText` 缺失时从本地付费库补全文（无需联网）。

## 一、修复点

### 1.1 导入本地付费库查询函数

文件 `src/pages/history-detail/index.tsx`，在现有导入（约 L15）后新增：

```js
import { getPaidKnowledge } from '@/utils/paid-knowledge'
```

### 1.2 放宽 `unlocked` 初值（L49-52）

将：
```js
  const [unlocked, setUnlocked] = useState(() => {
    // 如果记录已有完整解读且已付费，则直接解锁
    return record?.isPaid && record?.fullText ? true : false
  })
```
改为：
```js
  const [unlocked, setUnlocked] = useState(() => {
    // 会员/测试会员生成的记录（isPaid 或 accessType='member'）视为已永久授权，
    // 退出会员后仍可查看内容（仅藏数字），不依赖 fullText 是否存在
    const authorized = record?.isPaid === true || record?.accessType === 'member'
    return authorized || !!record?.fullText
  })
```

> 说明：`accessType==='member'` 可救回 v21 及以后由会员生成的旧 education 记录（当时 `isPaid` 被硬编码 false，但 `accessType` 已正确标 'member'）。

### 1.3 本地补全文（无需联网）

在 `useEffect`（L59 起）中，**「测试会员检查结束」注释（L86）之后、benefits/status 网络请求（L88）之前**，插入以下本地兜底块：

```js
    // ========== 已授权会员记录本地补全文（无需联网） ==========
    // 退出会员后：只要记录是会员/测试会员生成（isPaid 或 accessType='member'），
    // 即便 fullText 缺失，也用本地付费库补全文，确保历史详情有内容（仅藏数字）。
    if (
      record?.feature_type === 'education' &&
      (record?.isPaid === true || record?.accessType === 'member') &&
      !record?.fullText &&
      record?.result
    ) {
      const { E, F, G } = record.result
      const efg = `${E}${F}${G}`
      const entry = getPaidKnowledge(efg)
      if (entry?.fullText) {
        setFullText(entry.fullText)
        updateRecordById(record.id, { fullText: entry.fullText, isPaid: true })
      }
    }
    // ========== 已授权会员记录本地补全文结束 ==========
```

> 限制 `feature_type === 'education'` 是关键：本地付费库 `getPaidKnowledge` 仅对应「文影专属成长方案」，不可误用于生日/手机/姓名三功能。
> 该块在测试会员早返回（L62-85）之后、真实会员 benefits 分支之前执行；对仍处会员态的记录无副作用（仅当 `!record.fullText` 才触发，且本地/网络两次补全文内容一致）。

## 二、修复后预期行为

| 场景 | 主性格联合码数字 | 主性格联合码解读 | 完整方案解读 | 消耗按钮 |
|---|---|---|---|---|
| 内部人员 | 显示 | 显示 | 显示 | 不显 |
| 当前会员/测试会员 | 显示 | 显示 | 显示 | 不显 |
| **退出会员的会员记录（本稿修复目标）** | `***`（藏） | **显示** | **显示** | 不显 |
| 非会员未消耗免费用户 | `***`（藏） | 显"解锁后查看" | 不显 | 显（可消耗） |

→ 数字仍按铁律隐藏，但**内容正常显示、不再提示消耗**，且对**新/旧**会员记录均生效。

## 三、不动项（红线，勿动）

- L286-290：主性格联合码数字 `isInternal || isMember` 守卫（藏数字 `***`）——保持。
- L269：数字盘 `isInternal || isMember` 守卫——保持。
- `index.tsx` 保存端（稿N 第⑤项 `isPaid`/`fullText`）——保持，无需回退。
- 付费属性 / `getPaidKnowledge` 数据本身——保持。

## 四、验收要点（WB 解包逐行核，不凭自报）

1. `history-detail/index.tsx` L15 附近新增 `import { getPaidKnowledge } from '@/utils/paid-knowledge'`；
2. L49-52 `unlocked` 初值改为 `authorized = isPaid===true || accessType==='member'`（不再要求 `fullText`）；
3. useEffect 内「测试会员检查结束」后插入本地补全文块，且带 `feature_type === 'education'` 限制；
4. 制造一个**旧** education 记录（v21 式：`isPaid=false`、`accessType='member'`、`fullText` 空），在开发者工具清掉 `isTestMember`/`isInternal` 后打开历史详情：
   - 数字显示 `***`；
   - 主性格联合码解读有文字、完整方案解读有全文（本地补全文生效）；
   - 不出现"用1次解读解锁"按钮。

## 五、交付铁律

- 【项目AI】改完出真 `build`（development 便于真机验会员态），并自检：清空 `isTestMember`/`isInternal` 后历史详情内容仍显示。
- 【WorkBuddy】收到改动包后用导出时间 ≥ commit 时间的匹配包**逐行读真代码**核验上述 4 点，不凭 commit 视图/diff 截图。
- 核验 PASS 后本稿归档 `Desktop\发给扣子_已验收归档\`，出件箱仅留下一份待发指令。
