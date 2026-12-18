// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * O100 回归：轮末自结清（autonomy-close）静态契约测试。
 *
 * 目的（静态断言，不联网、不执行被测脚本）：
 *   1) auto-evolve 轮末确实调用 autonomy-close，且带 --no-close 闸（以及 --dry-run 闸）；
 *   2) autonomy-close 只把 "- [ ]" 翻成 "- [x] ✅(日期/自治)"，且保留题面。
 *
 * 取材纪律：只读源码做文本/正则断言，不 spawn 子进程、不发网络请求；
 * 被测的两个脚本是受保护面（auto-evolve.mjs 为 gate-registry），本测试绝不修改它们。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const evolveSrc = readFileSync(join(ROOT, 'scripts', 'auto-evolve.mjs'), 'utf8')
const closeSrc = readFileSync(join(ROOT, 'scripts', 'autonomy-close.mjs'), 'utf8')

test('auto-evolve 轮末在 --no-close 闸后调用 autonomy-close --apply', () => {
  // 闸条件：带 --no-close 或 --dry-run 时整段结清轮跳过。
  assert.match(
    evolveSrc,
    /if\s*\(!args\.includes\('--no-close'\)\s*&&\s*!args\.includes\('--dry-run'\)\)\s*\{/,
    '结清轮必须由 --no-close（且 --dry-run）闸住',
  )
  // 闸体内确实调用 autonomy-close.mjs --apply。
  const gate = /!args\.includes\('--no-close'\)[^]*?\n\s*\}\n/.exec(evolveSrc)
  assert.ok(gate, '找不到结清轮闸体')
  const body = gate[0]
  assert.match(
    body,
    /autonomy-close\.mjs'\)\s*,\s*'--apply'/,
    '结清轮必须以 --apply 调用 autonomy-close',
  )
  assert.match(
    body,
    /action:\s*cr\.status === 0 \? 'autonomy-close' : 'autonomy-close-failed'/,
    '结清轮必须记录 autonomy-close 成败，不冒充结清',
  )
  assert.match(
    body,
    /cr\.status !== 0[^\n]*票行不动,不冒充结清/,
    '结清失败时必须显式记“票行不动”，不得记为成功',
  )
})

test('autonomy-close 只把 "- [ ]" 翻成 "- [x] ✅(日期/自治)" 且保留题面', () => {
  // doneLineOf 是结清行的唯一模板：勾选态 + ✅(日期/自治) + 原题面。
  assert.match(
    closeSrc,
    /function doneLineOf\(text, date\)\s*\{\s*return `- \[x\] ✅\(\$\{date\}\/自治\) \$\{text\}`\s*\}/,
    '结清行模板必须是 "- [x] ✅(日期/自治) <原题面>"',
  )
  // candidates 只认 "-" + "[ ]" 的未勾行；且 after 由 doneLineOf(原题面) 生成 ⇒ 题面逐字保留。
  assert.ok(
    closeSrc.includes("exec(line)") && closeSrc.includes("\\[ \\]"),
    '候选必须只匹配未勾 "- [ ]" 行',
  )
  assert.match(
    closeSrc,
    /out\.push\(\{ key, landed, before: line, after: doneLineOf\(row, date\), text: row \}\)/,
    '结清行必须由 doneLineOf(原题面) 生成，题面不得改写',
  )
  // apply 只做整行 replace，不做别的改写；命中数必须恰为 1。
  assert.match(closeSrc, /const hits = content\.split\(item\.before\)\.length - 1/, '改写前必须数命中数')
  // 命中数必须恰为 1；拒改分支的 'replace-miss' 在下一行,必须跨行取(2026-12-10 修:
  // 原断言的 [^\n] 只吃到行尾,把"正确实现"误判成红 —— 本门因此真拦过一次落账)。
  assert.match(closeSrc, /hits !== 1[^]*?replace-miss/, '命中数 ≠ 1 必须拒改，不猜')
  assert.match(
    closeSrc,
    /content = content\.replace\(item\.before, item\.after\)/,
    '改写只能是 before→after 的整行替换',
  )
  // selfTest 已钉住"勾选态 / 保留题面 / 不改租约前缀"三事。
  assert.match(closeSrc, /assert\('结清行是勾选态'/, 'selfTest 必须含勾选态断言')
  assert.match(closeSrc, /assert\('结清行保留原题面'/, 'selfTest 必须含保留题面断言')
  assert.match(closeSrc, /assert\('结清不改租约区前缀'/, 'selfTest 必须含不改租约前缀断言')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
