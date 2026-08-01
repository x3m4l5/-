export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '历史解读详情', navigationStyle: 'custom' })
  : { navigationBarTitleText: '历史解读详情', navigationStyle: 'custom' }
