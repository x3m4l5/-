const cloud = require('wx-server-sdk');

cloud.init({ env: 'cloud1-d8gz3phr182975390' });

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  return {
    openid: wxContext.OPENID,
    appid: wxContext.APPID,
    unionid: wxContext.UNIONID || null,
  };
};
