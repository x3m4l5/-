export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '历史解读详情'
    })
  : { navigationBarTitleText: '历史解读详情' }
