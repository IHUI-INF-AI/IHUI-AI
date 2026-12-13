// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门：收编屏行数回涨（2026-12-13 立）。
 *
 * 立因（真实事故）：`41bf6dfc5` 基于早于 `a38587ae0` 的旧基线合并，把设备屏
 * 整块盖回旧形态 —— 端内 98 行宿主壳被打回 916 行自包含屏、共享包里的
 * `renderTopSlot?` 插槽被删、5 语言 3 枚词条被削。门 344 判不出这种形态
 * （旧版自包含屏本身不违反 R1–R24，但「同一件事的第二条出口」又回来了），
 * 靠人记得跑报告里的对账命令不可靠 ⇒ 必须有常驻闸。
 *
 * 判据（任一不成立 exit 1；取不到输入 exit 2）：
 *  C1 登记文件在判定面必须存在（缺失 = 被删/改名，需人工确认后改基线）。
 *  C2 行数不得超过 maxLines + tolerance（只许降不许涨；回滚级回涨必红）。
 *  C3 mustContain 里的关键形态片段必须命中（如共享屏的 renderTopSlot 插槽）。
 *
 * 取材面：默认判 HEAD blob；`--staged` 判索引 blob；`--worktree` 仅人工排障。
 * 基线单源：`scripts/data/rn-screen-collapse-baseline.json`，**只允许在「重新收编」
 * 的那一笔手改**，刻意不提供 --update-baseline：回滚后谁都能自动抹平 = 闸失效。
 * 应急：`HUSKY_SKIP_RN_SCREEN_COLLAPSE=1`（判据误报时用，须在提交信息写定向说明）。
 * 自检：`--self-test`（内存正反样本，不碰仓库文件）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { selectFace, catBatch } from './lib/face-reader.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const BASELINE_REL = 'scripts/data/rn-screen-collapse-baseline.json'
const ARGV = process.argv.slice(2)
const SELF_TEST = ARGV.includes('--self-test')

/** 行数口径：按换行切分并去掉末尾因结束换行产生的空段（与基线读数同源）。 */
export function lineCountOf(text) {
  if (!text) return 0
  const lines = text.split(/\r?\n/)
  while (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines.length
}

/** 单条目判据（纯函数，供 --self-test 与真跑共用，禁止第二份实现）。 */
export function judgeEntry(entry, content) {
  if (content === null || content === undefined) return [`C1 文件在判定面不存在: ${entry.file}`]
  const issues = []
  const n = lineCountOf(content)
  const tolerance = Number.isFinite(entry.tolerance) ? entry.tolerance : 0
  const limit = entry.maxLines + tolerance
  if (n > limit)
    issues.push(
      `C2 行数回涨: ${entry.file} ${n} 行 > 上限 ${limit}` +
        `(基线 ${entry.maxLines} + 余量 ${tolerance})；收编笔 ${entry.collapsedBy ?? '-'}` +
        (entry.restoredBy ? ` / 恢复笔 ${entry.restoredBy}` : '') +
        '——这是收编被整块回滚的形态，按 collapsedBy 的产物恢复，不是涨上限',
    )
  for (const frag of entry.mustContain ?? []) {
    if (!content.includes(frag))
      issues.push(
        `C3 关键形态丢失: ${entry.file} 缺「${frag}」` +
          (entry.restoredBy ? `（恢复笔 ${entry.restoredBy}）` : ''),
      )
  }
  return issues
}

if (SELF_TEST) {
  const okEntry = { file: 'x.tsx', maxLines: 100, tolerance: 10, mustContain: ['renderTopSlot?: () => ReactNode'] }
  const noFragEntry = { file: 'y.tsx', maxLines: 100, tolerance: 10, mustContain: [] }
  const SLOT = '\nrenderTopSlot?: () => ReactNode\n'
  const pad = (n) => Array.from({ length: n }, (_, i) => 'line' + i).join('\n')
  const cases = [
    ['正样本(98 行且含插槽)', judgeEntry(okEntry, pad(98) + SLOT).length === 0, true],
    ['反样本(916 行回涨)', judgeEntry(okEntry, pad(916) + SLOT).some((p) => p.startsWith('C2')), true],
    ['反样本(缺插槽)', judgeEntry(okEntry, pad(98)).some((p) => p.startsWith('C3')), true],
    ['反样本(文件不存在)', judgeEntry(okEntry, null).some((p) => p.startsWith('C1')), true],
    ['边界(109 行=上限内)', judgeEntry(noFragEntry, pad(109)).length === 0, true],
    ['边界(111 行=上限外)', judgeEntry(noFragEntry, pad(111)).some((p) => p.startsWith('C2')), true],
    ['边界(100 行带上限值)', judgeEntry(noFragEntry, pad(100)).length === 0, true],
  ]
  let bad = 0
  for (const [name, got, want] of cases) {
    const pass = got === want
    if (!pass) bad++
    console.log(`  ${pass ? '✓' : '✗'} ${name}`)
  }
  if (bad) {
    console.error(`[rn-screen-collapse] 自测失败 ${bad} 例`)
    process.exit(1)
  }
  console.log(`[rn-screen-collapse] ✅ 自测通过(${cases.length} 例)`)
  process.exit(0)
}

const picked = selectFace({
  staged: ARGV.includes('--staged'),
  worktree: ARGV.includes('--worktree'),
  def: 'head',
})
if (picked.error) {
  console.error(`[rn-screen-collapse] 未判定:${picked.error}`)
  process.exit(2)
}
const FACE = picked.face

let baseline
try {
  baseline = JSON.parse(fs.readFileSync(path.join(ROOT, BASELINE_REL), 'utf8'))
} catch (e) {
  console.error(`[rn-screen-collapse] 未判定:基线读不到或坏(${String(e?.message || e).split('\n')[0]})`)
  process.exit(2)
}
if (!Array.isArray(baseline?.entries) || baseline.entries.length === 0) {
  console.error('[rn-screen-collapse] 未判定:基线 entries 为空或形状不对')
  process.exit(2)
}

const specs = baseline.entries.map((e) => (FACE === 'staged' ? ':' : 'HEAD:') + e.file)
let cache = null
if (FACE !== 'worktree') {
  try {
    cache = catBatch(ROOT, specs, { timeout: 120000 })
  } catch (e) {
    console.error(`[rn-screen-collapse] 未判定:判定面 blob 批量预取失败(${String(e?.message || e).split('\n')[0]})`)
    process.exit(2)
  }
}

const problems = []
for (const entry of baseline.entries) {
  let content = null
  if (FACE === 'worktree') {
    try {
      content = fs.readFileSync(path.join(ROOT, entry.file), 'utf8')
    } catch {
      content = null
    }
  } else {
    content = cache.get((FACE === 'staged' ? ':' : 'HEAD:') + entry.file) ?? null
  }
  problems.push(...judgeEntry(entry, content))
}

if (problems.length) {
  console.error('[rn-screen-collapse] RED\n' + problems.map((p) => '  - ' + p).join('\n'))
  console.error(
    '  出路:按 entries[].collapsedBy 的产物恢复被回滚的文件/插槽/词条;' +
      '只有「重新收编」才允许手改基线(scripts/data/rn-screen-collapse-baseline.json)。' +
      '应急 HUSKY_SKIP_RN_SCREEN_COLLAPSE=1 须在提交信息写定向说明。',
  )
  process.exit(1)
}
console.log(
  `[rn-screen-collapse] OK: ${baseline.entries.length} 个收编屏均未回涨(面=${FACE})` +
    '——设备/巡查/仓库文档/团队知识四屏 + 共享设备屏 renderTopSlot 插槽',
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
