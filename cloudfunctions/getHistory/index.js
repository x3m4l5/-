const cloud = require('wx-server-sdk');

cloud.init({ env: 'cloud1-d8gz3phr182975390' });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  const { featureType, page = 1, pageSize = 20 } = event;

  const where = { _openid: openid };
  if (featureType) {
    where.feature_type = featureType;
  }

  try {
    const countResult = await db
      .collection('history_records')
      .where(where)
      .count();

    const total = countResult.total;

    const records = await db
      .collection('history_records')
      .where(where)
      .orderBy('created_at', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return {
      code: 0,
      data: {
        records: records.data,
        total,
        page,
        pageSize,
      },
    };
  } catch (err) {
    return {
      code: -1,
      msg: err.message || '查询失败',
    };
  }
};
