#!/usr/bin/env node
/**
 * i18n 语言包「结构完整性」守门（blocking 门 70c，2026-12-18 立）
 *
 * 来由（实证）：并行改动合并时把 git 冲突标记（`<<<<<<<` / `=======` / `>>>>>>>`）
 * 连同内容一起提交，5 个 web 语言包 JSON 全部不可解析 —— 前端取文案直接失败，
 * 界面整批回显键名。既有守门的判据是「键有没有人用」（死 key）与「五语言是否平齐」
 * （parity / KR 删键），这一类破坏的形态是**内容变多**（多出冲突块），键集对比看不见，
 * 只有「这个文件还能不能解析」能抓到。故单独立一门，判据只有结构，几十毫秒。
 *
 * 判据：
 *   ① 不得含 git 冲突标记行（行首 `<<<<<<<` / `=======` / `>>>>>>>`）
 *   ② 必须能被 JSON.parse，且顶层是对象
 *   ③ 不得带 BOM（端上 JSON 解析器同样不接受）
 *
 * 面：
 *   默认      = 磁盘全量（packages/i18n/messages 下全部 7 端 × 5 语言的包）
 *   --staged  = 索引面里本次变更的语言包（未 add 的半编辑态不参与，红点只可能来自本次提交）
 *
 * 出口：0 通过 / 1 违例 / 2 未判定（取材失败 —— 未判定≠通过，同样阻止提交）
 * 逃生：HUSKY_SKIP_I18N_PACK_SYNTAX=1（会在账面留痕，不静默）
 * 自检：--self-test（内存断言，不读磁盘、不落盘；判据被改坏时立刻自证）
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MESSAGES_DIR = join(ROOT, 'packages/i18n/messages')
const STAGED = process.argv.includes('--staged')
const SELF_TEST = process.argv.includes('--self-test')
const SKIP_ENV = 'HUSKY_SKIP_I18N_PACK_SYNTAX'
const CONFLICT_RE = /^(?:<{7}|={7}|>{7})/
const toPosix = (p) => p.split('\\').join('/')

if (process.env[SKIP_ENV] === '1') {
  console.log(`⏭  [i18n-pack-syntax] 按 ${SKIP_ENV}=1 跳过（账面留痕）`)
  process.exit(0)
}

const git = (args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })

/** 枚举磁盘上全部语言包（相对仓库根的 posix 路径）。 */
function listDiskPacks() {
  const out = []
  for (const end of readdirSync(MESSAGES_DIR)) {
    const endDir = join(MESSAGES_DIR, end)
    if (!statSync(endDir).isDirectory()) continue
    for (const name of readdirSync(endDir)) {
      if (!name.endsWith('.json')) continue
      out.push(`packages/i18n/messages/${end}/${name}`)
    }
  }
  return out.sort()
}

/** 本次提交涉及的语言包（索引面）。取材失败一律记未判定，不回落磁盘。 */
function listStagedPacks() {
  let names
  try {
    names = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR']).split('\n')
  } catch (e) {
    console.error(`❌ [i18n-pack-syntax] 取不到索引变更清单（未判定）:${String(e.message).split('\n')[0]}`)
    process.exit(2)
  }
  return names
    .map((s) => s.trim())
    .filter((p) => /^packages\/i18n\/messages\/[^/]+\/[^/]+\.json$/.test(p))
    .sort()
}

const stripBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s)

/** 判一个包的文本；返回违规描述数组（空数组=通过）。 */
function judge(rel, rawText) {
  const problems = []
  const text = stripBom(rawText)
  if (rawText !== text) problems.push('文件带 BOM（端上解析器不接受，去掉 BOM）')

  const markerLines = []
  text.split('\n').forEach((line, i) => {
    if (CONFLICT_RE.test(line)) markerLines.push(i + 1)
  })
  if (markerLines.length) {
    problems.push(
      `检出 ${markerLines.length} 处 git 冲突标记（行 ${markerLines.slice(0, 6).join(', ')}${markerLines.length > 6 ? ' …' : ''}）` +
        ' —— 合并时把冲突块当内容提交了',
    )
  }

  let parsed
  try {
    parsed = JSON.parse(text)
  } catch (e) {
    problems.push(`JSON 解析失败:${String(e.message).split('\n')[0]}`)
    return problems
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    problems.push('顶层不是对象（语言包必须是「命名空间 → 文案」的对象）')
  }
  return problems
}

// ─── 自检（内存断言，不读磁盘、不落盘）──────────────────────────────────────
// 判据的有效性必须能自证：把「真会被判红」的形态逐条喂进来，任一漏判即自检失败。
// 形态取自 2026-12-18 的真实事故包（末尾残留 ======= / >>>>>> fdd4cfc…）。
if (SELF_TEST) {
  const cases = [
    {
      name: '正常包',
      text: '{\n  "a": { "b": "x" },\n  "c": "y"\n}\n',
      want: [],
    },
    {
      name: '事故形态:末尾残留 ======= 与 >>>>>>>（一侧为空）',
      text: '{\n  "a": "x"\n=======\n>>>>>>> fdd4cfc49646ce5d9e3c1648793af32bf2af3f31\n}\n',
      wantCode: 1,
      wantHas: ['冲突标记'],
    },
    {
      name: '三段式冲突块（两侧都有成员）',
      text: '{\n<<<<<<< HEAD\n  "a": "1",\n=======\n  "b": "2"\n>>>>>>> fdd4cfc\n}\n',
      wantCode: 1,
      wantHas: ['冲突标记'],
    },
    {
      name: '无标记但结构坏（少逗号）',
      text: '{\n  "a": "x"\n  "b": "y"\n}\n',
      wantCode: 1,
      wantHas: ['JSON 解析失败'],
    },
    {
      name: '带 BOM（内容本身合法）',
      text: '\uFEFF{\n  "a": "x"\n}\n',
      wantCode: 1,
      wantHas: ['BOM'],
    },
    {
      name: '顶层是数组（不是语言包形状）',
      text: '["a", "b"]\n',
      wantCode: 1,
      wantHas: ['顶层不是对象'],
    },
  ]
  let failed = 0
  for (const c of cases) {
    const problems = judge('packages/i18n/messages/web/zh-CN.json', c.text)
    const code = problems.length ? 1 : 0
    const joined = problems.join(' | ')
    const codeOk = code === (c.wantCode ?? 0)
    const textOk = (c.wantHas ?? []).every((s) => joined.includes(s))
    if (codeOk && textOk) {
      console.log(`  ✅ ${c.name} → ${code ? '判红' : '判绿'}`)
    } else {
      failed += 1
      console.error(`  ❌ ${c.name} → 期望 rc=${c.wantCode ?? 0} 且含 ${JSON.stringify(c.wantHas ?? [])}，实际 rc=${code}：${joined || '(无问题)'}`)
    }
  }
  const total = cases.length
  if (failed) {
    console.error(`❌ [i18n-pack-syntax] 自检失败 ${failed}/${total} —— 判据已被改坏，先修判据`)
    process.exit(1)
  }
  console.log(`✅ [i18n-pack-syntax] 自检 ${total}/${total}（判据有效）`)
  process.exit(0)
}

const packs = STAGED ? listStagedPacks() : listDiskPacks()
const face = STAGED ? '索引面(本次提交)' : '磁盘全量'
if (STAGED && packs.length === 0) {
  console.log('✅ [i18n-pack-syntax] 本次提交未涉及语言包')
  process.exit(0)
}

const violations = []
const unreadable = []
for (const rel of packs) {
  let text
  try {
    text = STAGED ? git(['show', `:${rel}`]) : readFileSync(join(ROOT, rel), 'utf8')
  } catch (e) {
    unreadable.push(`${rel} — ${String(e.message).split('\n')[0]}`)
    continue
  }
  const problems = judge(rel, text)
  if (problems.length) violations.push({ rel, problems })
}

if (unreadable.length) {
  console.error(`❌ [i18n-pack-syntax] ${unreadable.length} 个语言包在「${face}」取不到（未判定，不是判绿）:`)
  for (const line of unreadable.slice(0, 10)) console.error(`   · ${line}`)
  process.exit(2)
}

if (violations.length) {
  console.error(`❌ [i18n-pack-syntax] ${violations.length} 个语言包结构损坏（面=${face}）:`)
  for (const v of violations) {
    console.error(`   · ${v.rel}`)
    for (const p of v.problems) console.error(`       ${p}`)
  }
  console.error('')
  console.error('   修法:node scripts/i18n-pack-repair.mjs --write（按冲突标记合并两侧内容并复核），')
  console.error('        不是整文件取一侧覆盖 —— 那会丢掉另一侧刚补的键。')
  console.error(`   紧急跳过（会在账面留痕）:${SKIP_ENV}=1`)
  process.exit(1)
}

console.log(`✅ [i18n-pack-syntax] ${packs.length} 个语言包结构完整（面=${face}）`)
process.exit(0)
