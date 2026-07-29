/**
 * 云函数：清理超过365天的历史记录
 * 触发器：每日 04:00 执行
 * 环境：cloud1-d8gz3phr182975390
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: 'cloud1-d8gz3phr182975390',
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const now = Date.now();
  const thirtyDaysAgo = now - 365 * 24 * 60 * 60 * 1000;
  
  console.log(`开始清理 365 天前的历史记录，截止时间戳: ${thirtyDaysAgo}`);
  
  try {
    // 查询需要删除的记录
    const { data: recordsToDelete } = await db.collection('history_records')
      .where({
        timestamp: _.lt(thirtyDaysAgo),
      })
      .get();
    
    console.log(`找到 ${recordsToDelete.length} 条需要删除的记录`);
    
    if (recordsToDelete.length === 0) {
      return {
        success: true,
        deleted: 0,
        message: '没有需要清理的记录',
      };
    }
    
    // 批量删除（每次最多删除100条）
    let deletedCount = 0;
    const batchSize = 100;
    
    for (let i = 0; i < recordsToDelete.length; i += batchSize) {
      const batch = recordsToDelete.slice(i, i + batchSize);
      const ids = batch.map(r => r._id);
      
      const deletePromise = db.collection('history_records')
        .doc(ids[0])
        .remove();
      
      // 逐条删除（云开发不支持批量删除）
      for (const id of ids) {
        try {
          await db.collection('history_records').doc(id).remove();
          deletedCount++;
        } catch (err) {
          console.error(`删除记录 ${id} 失败:`, err);
        }
      }
    }
    
    console.log(`成功删除 ${deletedCount} 条记录`);
    
    return {
      success: true,
      deleted: deletedCount,
      total: recordsToDelete.length,
      message: `成功清理 ${deletedCount} 条历史记录`,
    };
  } catch (err) {
    console.error('清理失败:', err);
    return {
      success: false,
      deleted: 0,
      error: err.message,
      message: '清理失败',
    };
  }
};
