#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:Web 端表单控件单源(差值棘轮,只拦新增)
 *
 * 立因(2026-12-15 实测现读):
 *   apps/web 下裸 `<textarea` 325 处 / 250 文件,而 apps/web/src/components/form/ 里
 *   Textarea / Select / Input / Checkbox / Radio / DatePicker 一整族早就存在。
 *   `form/Textarea` 只有 17 个文件在用 ⇒ 93% 的表单控件是各页自己搓的:
 *   内距 px-2/px-3 混用、圆角 rounded-md/rounded-lg 混用、聚焦环有的有有的没有、
 *   placeholder 灰度各写各的。这跟 RN 端「33 处手搓搜索框」是同一型病,只是规模大 7 倍。
 *   出口族补全之后设闸,迁一批不会同时长出两批。
 *
 * 判据(两条,都是「同一件事应当只有一个出口」):
 *   F1 裸 <textarea>  → 走 apps/web/src/components/form/Textarea.tsx
 *   F2 裸 <select>    → 走 apps/web/src/components/form/Select.tsx
 *
 * 棘轮口径(§12e):
 *   - 基线 = HEAD 面逐文件计数,落 scripts/data/web-form-controls-baseline.json
 *   - 当前某文件计数 > 基线 ⇒ 红;只拦新增,存量一律只报数
 *   - 存量下降不自动改基线,只在提示里点名可下移
 *
 * 豁免:文件内出现 `form-exempt: <原因>` 即整文件免(与 RN 门 344 R31 同口径)。
 *   出口族自身(SELF_FILES)天然免 —— 它们就是被收编的目标。
 *
 * 取材纪律(§0 规则 4):全量判 HEAD blob、--staged 判索引 blob、--worktree 仅人工;
 * 取不到一律 exit 2 显式未判定,不冒绿。
 *
 * 用法:
 *   node scripts/check-web-form-controls-single-source.mjs                  判 HEAD 面(全量档默认)
 *   node scripts/check-web-form-controls-single-source.mjs --staged         判索引面(提交链用)
 *   node scripts/check-web-form-controls-single-source.mjs --worktree       判工作区(人工逃生舱)
 *   node scripts/check-web-form-controls-single-source.mjs --report         只报数,不判红
 *   node scripts/check-web-form-controls-single-source.mjs --update-baseline 从 HEAD 重算基线
 *   node scripts/check-web-form-controls-single-source.mjs --self-test      判据自检
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  Undetermined,
  catBatch,
  gitRaw,
  hideComments,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
} from './lib/face-reader.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCAN_ROOTS = ['apps/web/app', 'apps/web/src']
const BASELINE_PATH = 'scripts/data/web-form-controls-baseline.json'
const CODE_RE = /\.tsx$/

const RULES = [
  {
    id: 'F1',
    label: 'Web 端裸 <textarea>(应走 Textarea 出口)',
    fix: "基座原语:import { Textarea } from '@ihui/ui-react'(与 Input 同源 input-spec:透明底/轻阴影/field 描边);需要 label/error/字数计数复合时用 @/components/form 的 Textarea",
  },
  {
    id: 'F2',
    label: 'Web 端裸 <select>(应走 Select 家族)',
    fix: '原生 option/onChange 字段零改写迁移用 @ihui/ui-react 的 NativeSelect(与 Input/Textarea 同源);需要 label/error/搜索/多选/options 数据驱动用 @/components/form 的 Select;要自定义弹层且与同页 Radix 表单一致时用 @ihui/ui-react 的 Select/SelectTrigger/SelectContent 家族(onValueChange 协议不同,勿机械替换)',
  },
]

/** 出口定义文件不算手搓(它们内部当然有原生标签)。 */
const SELF_FILES = new Set([
  // 业务复合层(带 label/error/计数)
  'apps/web/src/components/form/Textarea.tsx',
  'apps/web/src/components/form/Select.tsx',
  'apps/web/src/components/form/Input.tsx',
  'apps/web/src/components/form/Checkbox.tsx',
  'apps/web/src/components/form/Radio.tsx',
  'apps/web/src/components/form/DatePicker.tsx',
  'apps/web/src/components/form/FormField.tsx',
  // 基座原语(在 packages 下,本门扫描根是 apps/web,登记仅为语义完整)
  'packages/ui-react/src/components/textarea.tsx',
  'packages/ui-react/src/components/native-select.tsx',
])

const EXEMPT_RE = /form-exempt:\s*\S+/

/**
 * 逐文件计数:同一规则在一个文件里命中多处只记 1 次
 * (基线读的是「几个文件在犯」,清存量时按文件推进,不看单文件犯了几次)。
 */
export function countWebForm(text, file = '') {
  const out = { F1: 0, F2: 0 }
  if (SELF_FILES.has(file)) return out
  /* 豁免判原文:form-exempt 本身就写在注释里,hideComments 之后会被一并抹掉。 */
  if (EXEMPT_RE.test(text)) return out
  const body = hideComments(text)
  if (/<textarea\b/.test(body)) out.F1 = 1
  if (/<select\b/.test(body)) out.F2 = 1
  return out
}

function tally(texts) {
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  const files = Object.fromEntries(RULES.map((r) => [r.id, {}]))
  let hitFiles = 0
  for (const [file, text] of Object.entries(texts)) {
    const c = countWebForm(text, file)
    let any = false
    for (const r of RULES) {
      if (c[r.id] > 0) {
        files[r.id][file] = c[r.id]
        totals[r.id] += c[r.id]
        any = true
      }
    }
    if (any) hitFiles += 1
  }
  return { totals, files, hitFiles }
}

function repoRoot() {
  return String(gitRaw(['rev-parse', '--show-toplevel'], process.cwd(), { timeout: 30_000 })).trim()
}

function faceRelPaths(root, face) {
  const all = listFaceFiles(root, face, { paths: SCAN_ROOTS })
  return all
    .filter((p) => CODE_RE.test(p))
    .filter((p) => SCAN_ROOTS.some((r) => p === r || p.startsWith(r + '/')))
    .filter(
      (p) => !p.includes('/__tests__/') && !p.includes('/tests/') && !p.includes('/node_modules/'),
    )
}

function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0) {
    throw new Undetermined(`面 ${face} 在 ${SCAN_ROOTS.join(' / ')} 下枚举到 0 个 tsx`)
  }
  const texts = {}
  let missing = 0
  if (face === 'worktree') {
    for (const rel of rels) {
      const t = readWorktreeFile(root, rel)
      if (t === null || t === undefined) missing += 1
      else texts[rel] = t
    }
  } else {
    const specs = rels.map((rel) => (face === 'head' ? `HEAD:${rel}` : `:${rel}`))
    const got = catBatch(root, specs)
    rels.forEach((rel, i) => {
      const v = got.get(specs[i])
      if (typeof v === 'string') texts[rel] = v
      else missing += 1
    })
  }
  if (missing > 0) {
    console.error(`⚠️  面 ${face}:${missing} 个文件取不到正文,按缺省不计入(不当作 0 违规)`)
  }
  if (Object.keys(texts).length === 0) {
    throw new Undetermined(`面 ${face} 一个文件都没读到`)
  }
  return texts
}

function readBaseline(root) {
  const p = join(root, BASELINE_PATH)
  if (!existsSync(p)) return null
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch {
    return null
  }
}

function buildBaselineFromHead(root) {
  const texts = loadFaceTexts(root, 'head')
  const t = tally(texts)
  return {
    schema: 1,
    note: 'HEAD 面逐文件计数;只拦新增,存量只报数。更新:node scripts/check-web-form-controls-single-source.mjs --update-baseline',
    generatedAt: new Date().toISOString(),
    fileCount: Object.keys(texts).length,
    rules: RULES.map((r) => ({ id: r.id, label: r.label, fix: r.fix })),
    totals: t.totals,
    files: t.files,
  }
}

function judge(current, baseline) {
  const added = []
  for (const r of RULES) {
    const baseFiles = baseline.files?.[r.id] ?? {}
    const curFiles = current.files[r.id] ?? {}
    for (const [file, n] of Object.entries(curFiles)) {
      const before = baseFiles[file] ?? 0
      if (n > before) added.push({ rule: r, file, before, now: n })
    }
  }
  return added
}

function selfTest() {
  const cases = [
    // F1 正例:裸 textarea
    { text: '<textarea className="w-full" />', id: 'F1', want: 1 },
    // F1 出口本尊:form/Textarea.tsx 内部不算
    { text: '<textarea />', id: 'F1', want: 0, file: 'apps/web/src/components/form/Textarea.tsx' },
    // F1 豁免:整文件带 form-exempt
    { text: '/* form-exempt: 聊天输入框需自定义几何 */\n<textarea />', id: 'F1', want: 0 },
    // F1 反例:只有 import 没有标签
    { text: "import { Textarea } from '@/components/form'\n<Textarea />", id: 'F1', want: 0 },
    // F2 正例:裸 select
    { text: '<select name="x"><option>a</option></select>', id: 'F2', want: 1 },
    // F2 出口本尊
    { text: '<select />', id: 'F2', want: 0, file: 'apps/web/src/components/form/Select.tsx' },
    // F2 反例:注释里的 select 不算(hideComments 抹掉)
    { text: '{/* 旧实现 <select> 已删 */}', id: 'F2', want: 0 },
    // 多规则同文件各记 1
    { text: '<textarea /><select />', id: 'F1', want: 1 },
  ]
  let pass = 0
  for (const [i, c] of cases.entries()) {
    const got = countWebForm(c.text, c.file ?? 'apps/web/x.tsx')[c.id]
    if (got === c.want) pass += 1
    else console.error(`  ✗ 自检第 ${i + 1} 例:${c.id} 期望 ${c.want} 实得 ${got}`)
  }
  console.log(`自检:${pass}/${cases.length} 例通过`)
  return pass === cases.length
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    process.exit(selfTest() ? 0 : 1)
  }

  const root = repoRoot()
  const updateBaseline = argv.includes('--update-baseline')
  const reportOnly = argv.includes('--report')

  if (updateBaseline) {
    const b = buildBaselineFromHead(root)
    writeFileSync(join(root, BASELINE_PATH), JSON.stringify(b, null, 2) + '\n')
    console.log(
      `✅ 基线已从 HEAD 重算并写入 ${BASELINE_PATH}:` +
        RULES.map((r) => `${r.id} ${b.totals[r.id]}`).join(' / ') +
        `(${b.fileCount} 个 tsx)`,
    )
    process.exit(0)
  }

  const { face, error } = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
  if (error) {
    console.error(`[UNDETERMINED] ${error}`)
    process.exit(2)
  }

  let texts
  try {
    texts = loadFaceTexts(root, face)
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`[UNDETERMINED] 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }

  const current = tally(texts)
  const baseline = readBaseline(root)
  if (!baseline) {
    console.error(`[UNDETERMINED] 未判定:基线 ${BASELINE_PATH} 不存在`)
    process.exit(2)
  }

  const summary = RULES.map((r) => {
    const cur = current.totals[r.id]
    const base = baseline.totals?.[r.id] ?? 0
    const mark = cur > base ? '↑' : cur < base ? '↓' : '='
    return `${r.id} ${cur}(${mark}基线 ${base})`
  }).join(' / ')
  console.log(`[web-form-controls] 面=${face} ${summary};命中文件 ${current.hitFiles} 个`)

  if (reportOnly) {
    for (const r of RULES) {
      const f = current.files[r.id] ?? {}
      const n = Object.keys(f).length
      if (n > 0) console.log(`  ${r.id} ${r.label}:${n} 个文件`)
    }
    process.exit(0)
  }

  const added = judge(current, baseline)
  if (added.length === 0) {
    console.log('✅ 无新增(存量按棘轮只报数,不阻塞)')
    for (const r of RULES) {
      const cur = current.totals[r.id]
      const base = baseline.totals?.[r.id] ?? 0
      if (cur < base) {
        console.log(`提示:${r.id} 存量已下降,可跑 --update-baseline 下移基线`)
      }
    }
    process.exit(0)
  }

  console.error(`❌ 新增 ${added.length} 处手搓表单控件:`)
  for (const a of added) {
    console.error(`  ${a.rule.id} ${a.file}  ${a.before} → ${a.now}`)
    console.error(`     ${a.rule.fix}`)
  }
  process.exit(1)
}

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
