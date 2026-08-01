// 多端 UI 库（lucide-react-taro）在微信构建下会引用 tt（抖音 API），微信下 tt 不存在导致 ReferenceError。
// 此兜底必须在所有 UI 库 import 之前执行（ES module 同文件 import 按源码顺序求值）。
if (typeof (globalThis as any).tt === 'undefined') {
  (globalThis as any).tt = {};
}
