export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '文影数理盘' })
  : { navigationBarTitleText: '文影数理盘' }
