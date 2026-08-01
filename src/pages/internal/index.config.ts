export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '内部视图',
      navigationBarBackgroundColor: '#f5f7fa',
      navigationBarTextStyle: 'black'
    })
  : {
      navigationBarTitleText: '内部视图',
      navigationBarBackgroundColor: '#f5f7fa',
      navigationBarTextStyle: 'black'
    }
