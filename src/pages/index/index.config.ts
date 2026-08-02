export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '数理盘'
    })
  : { navigationBarTitleText: '数理盘' }
