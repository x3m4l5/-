export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '文影数理盘',
      navigationStyle: 'custom',
      enableShareAppMessage: true,
      enableShareTimeline: true,
    })
  : {
      navigationBarTitleText: '文影数理盘',
      navigationStyle: 'custom',
      enableShareAppMessage: true,
      enableShareTimeline: true,
    }
