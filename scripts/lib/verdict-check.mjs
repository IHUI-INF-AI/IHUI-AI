// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 验证脚本统一把一条 PASS/FAIL/SKIP/UNJUDGED 结论同时记账并打印。 */
export function recordVerdict(results, id, verdict, detail) {
  results.push({ id, verdict, detail })
  const mark = { PASS: '✅', FAIL: '❌', SKIP: '⏭️ ', UNJUDGED: '❔' }[verdict]
  console.log(`${mark} ${id.padEnd(4)} ${verdict.padEnd(8)} ${detail}`)
}

/** 收集型检查器：成功打印 ✓，失败同时记入 errors 并打印 ✗。 */
export function makeErrorCheck(errors, log = console) {
  return (label, cond, hint) => {
    if (cond) {
      log.log(`  \u2713 ${label}`)
    } else {
      errors.push(`${label}${hint ? ' — ' + hint : ''}`)
      log.log(`  \u2717 ${label}${hint ? ' — ' + hint : ''}`)
    }
  }
}

/** 构造绑定 results 的结论记录器(id, verdict, detail) => void。 */
export function makeVerdictChecker(results) {
  return (id, verdict, detail) => recordVerdict(results, id, verdict, detail)
}

/** 构造按结论档位计数的查询函数。 */
export function countByVerdict(results) {
  return (v) => results.filter((r) => r.verdict === v).length
}
