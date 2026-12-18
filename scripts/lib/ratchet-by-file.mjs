// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 逐文件「差值棘轮」的唯一判据实现(AGENTS §5 / §12e / §6)。
 *
 * 恒红门禁令:存量违规不是本次提交造成的,不能一直判红。所以所有此类门都按
 * 「逐文件对锚点面的差值」判 —— 只有「现读数 > 该文件锚点读数」才算新增。
 * 锚点面由各门自己给(head → HEAD^、staged → HEAD、worktree → HEAD),本层不管取材。
 *
 * 只数枚数、不吃行号:行号一次 append 就挪位,拿行号做键会让基线天天腐烂。
 * 第二份实现一旦出现必然漂移 —— 新门一律 import 这里,禁止各写一遍。
 */

/** sink → 每文件违规数。 */
export function countByFile(sink) {
  const map = new Map()
  for (const v of sink) map.set(v.file, (map.get(v.file) ?? 0) + 1)
  return map
}

/**
 * 当前面 vs 锚点面的逐文件差值(纯判据;self-test 直接喂样本)。
 * 只有「现读数 > 锚点读数」的文件才算新增;其余计入存量,只报数不阻塞。
 * stock 只累计「锚点里已有」的那部分,不与新增重复计数。
 */
export function compareWithAnchor(currentSink, anchorSink) {
  const now = countByFile(currentSink)
  const base = countByFile(anchorSink)
  const increased = []
  let stock = 0
  for (const [file, n] of now) {
    const anchor = base.get(file) ?? 0
    if (n > anchor) {
      increased.push({ file, now: n, anchor, added: n - anchor })
      stock += anchor
    } else {
      stock += n
    }
  }
  const added = increased.reduce((sum, r) => sum + r.added, 0)
  return { increased, added, stock }
}
