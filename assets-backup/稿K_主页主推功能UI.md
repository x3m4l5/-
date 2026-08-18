# 稿K · 主页「文影专属成长方案」主推视觉改造

> 给编程 AI 的指令稿。目标：让用户在主页一眼看出「文影专属成长方案」是**主推功能**。
> 方向（用户已拍板）：**顶部主推大卡片**，下面三宫格只放 3 个免费功能。

## 一、当前结构（v20 真代码，勿凭记忆）
- `src/pages/index/index.tsx`
  - L33-38：`GRID_ITEMS` 数组含 4 项（birthday 数理盘 / phone 手机号后四位 / name 姓名解读 / education 文影专属成长方案 绿色 #6BC78F）。
  - L639-677：四宫格渲染，`{GRID_ITEMS.map(...)}`，每项 56px 圆角色块 + 加粗标签；仅 `item.mode==='education'` 多渲染一行 `desc` 副标题（L669-674）。
  - 点击事件（L646-651）：`if (item.mode === 'education' && shouldShow('edu_intro_dismissed')) setShowEduIntroModal(true); setGridMode(item.mode)`。

## 二、改造方案（两步）

### 步骤 1：抽出 hero 项，宫格只剩 3 个免费项
在 `GRID_ITEMS` 定义后（L38 之后）新增：
```ts
const HERO_ITEM = GRID_ITEMS.find((i) => i.mode === 'education')!
const FREE_ITEMS = GRID_ITEMS.filter((i) => i.mode !== 'education')
```
（不改 `GRID_ITEMS` 本身，避免影响其他引用。）

### 步骤 2：在 L639 的「4列功能宫格」**之前**插入 hero 卡片，并把宫格 map 改成 `FREE_ITEMS`
替换 L639-677 整段内容为：

```tsx
{/* ===== 顶部主推大卡片：文影专属成长方案 ===== */}
<View
  onClick={() => {
    if (HERO_ITEM.mode === 'education' && shouldShow('edu_intro_dismissed')) {
      setShowEduIntroModal(true)
    }
    setGridMode(HERO_ITEM.mode)
  }}
  className='relative mb-5 flex flex-col justify-between overflow-hidden active:opacity-90'
  style={{
    borderRadius: '16px',
    padding: '18px 18px 16px',
    background: 'linear-gradient(135deg, #6BC78F 0%, #4BAE8C 100%)',
    boxShadow: '0 6px 18px rgba(75,174,140,0.35)',
    minHeight: '96px',
  }}
>
  {/* 主推角标 */}
  <View
    className='absolute'
    style={{ top: '12px', right: '12px', backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: '999px', padding: '3px 10px' }}
  >
    <Text style={{ color: '#FFFFFF', fontSize: '12px', fontWeight: 'bold' }}>🌟 主推</Text>
  </View>
  {/* 标题 */}
  <Text style={{ color: '#FFFFFF', fontSize: '19px', fontWeight: 'bold', marginTop: '4px' }}>
    {HERO_ITEM.label}
  </Text>
  {/* 卖点副标题 */}
  <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: '13px', marginTop: '6px', lineHeight: '18px' }}>
    因材施教 · 发现孩子天赋
  </Text>
  {/* 行动引导 */}
  <View className='flex items-center justify-end' style={{ marginTop: '10px' }}>
    <Text style={{ color: '#FFFFFF', fontSize: '13px', fontWeight: 'bold' }}>立即体验 →</Text>
  </View>
</View>

{/* 免费功能宫格（3列） */}
<View className='flex justify-between gap-2'>
  {FREE_ITEMS.map((item) => (
    <View
      key={item.mode}
      className='flex-1 flex flex-col items-center active:opacity-80'
      style={{ transition: 'transform 0.2s' }}
      onClick={() => {
        if (item.mode === 'education' && shouldShow('edu_intro_dismissed')) {
          setShowEduIntroModal(true)
        }
        setGridMode(item.mode)
      }}
    >
      {/* 图标色块 */}
      <View
        className='flex items-center justify-center mb-2'
        style={{
          width: '56px',
          height: '56px',
          borderRadius: '12px',
          backgroundColor: item.color,
        }}
      >
        <Text className='block text-2xl'>{item.emoji}</Text>
      </View>
      {/* 功能名称 */}
      <Text className='block text-sm font-bold text-[#1A1A1A] text-center'>
        {item.label}
      </Text>
    </View>
  ))}
</View>
```

> 注：原 L669-674 仅 education 显示的 `desc` 副标题已不需要（移入 hero 卡片），FREE_ITEMS 不含 education，故宫格内不再渲染 desc。

## 三、验收标准（WorkBuddy 会逐行核验）
1. ✅ 主页顶部出现一张**绿色渐变大卡片**，含「🌟 主推」角标 + 「文影专属成长方案」标题 + 「因材施教 · 发现孩子天赋」卖点 + 「立即体验 →」。
2. ✅ 点击该卡片行为与原 education 宫格一致（触发 edu 介绍弹窗条件 + `setGridMode('education')` 进入文影输入页）。
3. ✅ 下方宫格只剩 3 个免费功能（数理盘 / 手机号后四位 / 姓名解读），等权排列，图标块+标签样式不变。
4. ✅ 不含 education 的 `desc` 副标题残留在宫格里。
5. ✅ 无新增报错、布局不溢出（真机截图确认）。

## 四、明确不动项（红线）
- 数字盘守卫（`isInternal || isMember`）、付费联合码解读、`getPaidKnowledge` 付费库逻辑、历史标签 `accessType`、稿J 的 fullText 保存 —— **一律不动**。
- 「文影专属成长方案」仍是付费功能（会员/消耗解锁），本稿只改**主页入口视觉层级**，不改其付费属性与任何后端/解锁逻辑。

## 五、交付铁律（沿用）
- 真机/模拟器实跑确认布局正常再导出；导出包名字带时间戳。
- 勿删任何既有功能；改动仅限 `src/pages/index/index.tsx` 的 GRID_ITEMS 后派生 + 主页渲染段。
