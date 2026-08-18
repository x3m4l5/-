export default defineAppConfig({
  // 微信官方隐私授权接口（开发者工具内触发隐私弹窗检测）
  __usePrivacyCheck__: true,
  pages: [
    'pages/index/index',
    'pages/history/index',
    'pages/history-detail/index',
    // 小程序构建不注册支付页（付费功能迁至 H5 外站 dongguanwenying.cn）
    ...(process.env.TARO_ENV !== 'weapp'
      ? ['pages/payment/index']
      : []),
    'pages/terms/index',
    'pages/privacy/index',
    'pages/profile/index',
    'pages/settings/index',
    'pages/internal/index',
    'pages/auth/login',
    'pages/auth/register'
  ],
  window: {
    backgroundTextStyle: 'dark',
    navigationBarBackgroundColor: '#F8F6F0',
    navigationBarTitleText: '文影数理盘',
    navigationBarTextStyle: 'black'
  },
  tabBar: {
    color: '#999999',
    selectedColor: '#8B7355',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/index/index',
        text: '首页',
        iconPath: './assets/tabbar/house.png',
        selectedIconPath: './assets/tabbar/house-active.png'
      },
      {
        pagePath: 'pages/history/index',
        text: '历史',
        iconPath: './assets/tabbar/clock.png',
        selectedIconPath: './assets/tabbar/clock-active.png'
      },
      {
        pagePath: 'pages/profile/index',
        text: '我的',
        iconPath: './assets/tabbar/user.png',
        selectedIconPath: './assets/tabbar/user-active.png'
      }
    ]
  }
})