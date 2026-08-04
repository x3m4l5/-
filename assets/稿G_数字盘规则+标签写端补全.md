# 稿G：数字盘显示规则修正 + 历史标签写端补全

> 基于 v16 包（project_20260804_161952.tar.gz，最新 commit 19b1a59，Tue Aug 4 16:15）真代码核验。
> 稿F 三题目中「返回顶部」「历史空白」已 PASS；「历史标签」读/渲染端已做、写端缺失；**数字盘规则尚未按用户最终拍板落实**。本稿补齐。

---

## 一、数字盘新规则（用户最终拍板，全局统一）

**数字盘（DigitalDisk 组件）显示条件 = 内部人员(isInternal) 或 会员(isMember)；消耗/解锁(unlocked / eduUnlocked) 不显示。**

适用范围：实时解读页 + 历史详情页，所有功能（生日 / 手机 / 姓名 / 文影）一致。
即：把"消耗"从数字盘显隐条件里剔除，只保留"内部 或 会员"。

---

## 二、需修改三处（把"消耗"从数字盘显隐条件中剔除）

### 2.1 实时解读页 `src/pages/index/index.tsx` L1119
```tsx
// 旧（含消耗 eduUnlocked）：
{(isMember || eduUnlocked) && (
  <DigitalDisk ... />
)}

// 新（仅内部或会员）：
{(isInternal || isMember) && (
  <DigitalDisk ... />
)}
```

### 2.2 历史详情页（文影路径）`src/pages/history-detail/index.tsx` L269
```tsx
// 旧（含消耗 unlocked）：
{(isMember || unlocked) && (
  <Card>...<DigitalDisk .../>...</Card>
)}

// 新（仅内部或会员）：
{(isInternal || isMember) && (
  <Card>...<DigitalDisk .../>...</Card>
)}
```

### 2.3 历史详情页（renderFullResult）`src/pages/history-detail/index.tsx` L556
```tsx
// 旧（含消耗 unlocked）：
{(isMember || unlocked) && <DigitalDisk .../>}

// 新（仅内部或会员）：
{(isInternal || isMember) && <DigitalDisk .../>}
```

---

## 三、历史标签写端补全（稿F问题③遗留：读/渲染已做，写未做）

**现状**：`HistoryRecord` 接口（history.ts L21）、历史列表渲染（history/index.tsx L211-224）已实现，但**新解读记录从未写入 `accessType`** → 本地与云端历史标签永不显示。
**需补写端**：

1. `src/utils/history.ts` `saveRecord` 参数接口（L71-81）增加字段：
   ```ts
   accessType?: 'member' | 'consumed' | 'free'
   ```
2. `src/utils/history.ts` 创建 record 对象（L87-100）增加：
   ```ts
   accessType: params.accessType,
   ```
3. `src/pages/index/index.tsx` `saveHistory`（L425-442）内部推导并传入：
   ```ts
   const accessType = isMember ? 'member' : (eduUnlocked ? 'consumed' : 'free')
   ```
   并在 `saveRecord({ ... })`（L436）中加入 `accessType`。
   （`isMember` / `eduUnlocked` 为组件级状态，闭包可访问；若 useCallback 依赖为空导致取值陈旧，请一并把 `isMember, eduUnlocked` 加入依赖数组。）
4. （建议同步）`src/pages/index/index.tsx` `saveHistoryToCloud`（L447-451）调用增加 `accessType` 字段，保证云端记录也带标签。

---

## 四、明确不动项（防止误伤）

- `history-detail.tsx` L285 `{isMember || unlocked ?` 的**文影付费联合码解读**显隐：**不动**（那是付费教育方案完整解读，含原始联合码数字，受付费守卫；用户本次只拍板"数字盘"，未要求改此块）。
- `index.tsx` L948 基础信息 `(isMember || eduUnlocked)`、**L1058 付费完整解读** `(eduUnlocked || isMember)`：**不动**（教育付费逻辑，与数字盘是两回事）。
- 历史主结果块（12组联合码）：无守卫、只显 `kbLabel` 分组标签、不显原始码（稿F已验收）：**不动**。
- 返回顶部 `index.tsx` L464 已改为 `{ top: 0, duration: 300 }`：**不动**。

---

## 五、验收

- 实时解读页：普通用户（非会员、非内部，**无论是否消耗**）→ **看不到数字盘**；会员 / 内部 → 看到。
- 历史详情页（任一功能）：消耗态用户 → **看不到数字盘**；会员 / 内部 → 看到。
- 历史列表：会员态解读记录显「会员」；消耗态显「已消耗」；免费显「免费」（写端补全后生效）；旧记录无 `accessType` → 默认显「免费」或不显、不报错。

---

## 六、交付铁律（沿用）

1. **真 build 部署**：代码改动必须「手动上传代码包」走真 build，镜像拉取模式不会重编源码。
2. **守卫自检**：数字盘改完务必确认三处都是 `(isInternal || isMember)`，**不得残留 `eduUnlocked` / `unlocked`**；同时不得把任何主结果块误套付费或内部守卫。
3. **出包后 WorkBuddy 真解包逐行核验**：扣子自报 PASS 不算数，WB 会读改后真代码核对行号。
4. 改完请附「变更视图 / diff」供核验，并说明每处改动对应本稿哪一条。
