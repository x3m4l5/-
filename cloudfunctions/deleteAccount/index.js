// 云函数：deleteAccount
// 功能：根据 openid 删除云端该用户的付费记录
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return { code: 401, msg: '未获取到用户身份' }
  }

  try {
    // 删除该用户的所有付费记录
    const { data: records } = await db
      .collection('payment_records')
      .where({ _openid: openid })
      .get()

    if (records.length === 0) {
      return { code: 200, msg: '无付费记录需要删除' }
    }

    // 逐条删除
    const deleteTasks = records.map((record) =>
      db.collection('payment_records').doc(record._id).remove()
    )
    await Promise.all(deleteTasks)

    return {
      code: 200,
      msg: '账号数据已删除',
      data: { deletedCount: records.length },
    }
  } catch (err) {
    console.error('deleteAccount error:', err)
    return { code: 500, msg: '删除失败', error: err.message }
  }
}
