export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '数字性格密码' })
  : { navigationBarTitleText: '数字性格密码' }