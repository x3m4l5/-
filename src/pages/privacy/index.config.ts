export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '隐私协议' })
  : { navigationBarTitleText: '隐私协议' }
