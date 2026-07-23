# 文影数理盘 - 设计指南

## 品牌定位
- 品牌名：文影数理盘
- Slogan：「以文载道，以影观心」
- 风格：温暖、知性、东方美学、现代简约
- 目标用户：对数字命理感兴趣的用户

## 配色方案
| 用途 | 色值 | Tailwind 参考 |
|------|------|---------------|
| 主色调 | #8B7355 | 暖棕色，TabBar选中、品牌强调 |
| 辅助色 | #C4A882 | 浅棕色，边框、分割线 |
| 强调色 | #E8A87C | 暖橙/杏色，按钮、高亮 |
| 页面背景 | #F8F6F0 | 米白色 |
| 卡片背景 | #FFFFFF | 纯白 |
| 主文字 | #1A1A1A | 深黑，标题 |
| 辅助文字 | #666666 | 中灰，正文 |
| 次要文字 | #999999 | 浅灰，提示 |

## 字体
- 字体族：PingFang SC, Microsoft YaHei, sans-serif
- 导航栏标题：18px 加粗
- Slogan主标题：20px 加粗
- 功能名称：14px 加粗
- 功能副标题：10px
- TabBar文字：10px

## 圆角与阴影
- 功能图标色块：12px，无阴影
- 卡片：16px，阴影 0 2px 12px rgba(0,0,0,0.06)
- 按钮：24px（全圆角），阴影 0 4px 12px rgba(232,168,124,0.3)
- 输入框：24px，无阴影

## 间距
- 页面左右边距：20px (40rpx)
- 卡片间距：14px (28rpx)
- Slogan与导航栏间距：20px
- Slogan与功能宫格间距：24px

## 组件选型原则
- 通用 UI 组件优先使用 `@/components/ui/*`
- 按钮：`@/components/ui/button`
- 输入框：`@/components/ui/input`
- 卡片：`@/components/ui/card`
- 弹窗：`@/components/ui/dialog`
- 标签：`@/components/ui/badge`
- 头像：`@/components/ui/avatar`
- 分隔线：`@/components/ui/separator`

## 导航结构
- TabBar：首页 / 历史 / 我的（3个标签）
- 选中色：#8B7355，未选中色：#999999
- TabBar页面用 `Taro.switchTab`，非TabBar页面用 `Taro.navigateTo`

## 功能宫格色块
| 功能 | 色块颜色 | 图标 |
|------|---------|------|
| 生日数理盘 | #FF8C6B（珊瑚橙） | 📅 |
| 手机号后四位 | #5B9BD5（钢蓝） | 📱 |
| 姓名解读 | #9B7ED8（薰衣草紫） | ✏️ |
| 文影生辰专属成长方案 | #6BC78F（草绿） | 📚 |
