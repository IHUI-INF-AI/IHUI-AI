#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:Web 端空态单源(差值棘轮,只拦新增)
 *
 * 立因(2026-12-15 实测现读):
 *   apps/web 下带「暂无 / 还没有」文案的文件 200+,其中约 70 个有「整屏空态」的类名特征,
 *   而 apps/web/src/components/common/Empty.tsx 在此前全仓只有 1 个调用点(admin/crew)。
 *   根因不是没人想复用,是 Empty 长期只有「64 图标砖」一档,后台表格要的「图标 + 一行灰字」
 *   根本表达不出来,于是每个页面各写一套 span —— 图标尺寸 h-5/h-6/h-8 乱飞、
 *   opacity-40/50 混用、文案上下留白各给各的。
 *   Empty 已于 2026-12-15 补齐 dense / bare / bare+icon 三档(与 RN EmptyState 同源),
 *   存量该逐批迁走;但不设闸的话,迁一批的同时会长出两批。
 *
 * 判据(三档,都是「同一件事应当只有一个出口」):
 *   W1 手搓完整档空态   → 64 图标砖(h-16 w-16 + bg-muted) + 空态文案 ⇒ <Empty />
 *   W2 手搓行内空态     → flex-col items-center + lucide 图标(opacity-40/50/60) + 空态文案
 *                         ⇒ <Empty variant="bare" icon={X} title="…" />
 *   W3 手搓紧凑档空态   → 44 圆底(h-11 w-11 + rounded-full) + 空态文案 ⇒ <Empty variant="dense" />
 *
 * 棘轮口径(§12e):
 *   - 基线 = HEAD 面逐文件计数,落 scripts/data/web-empty-state-baseline.json
 *   - 当前某文件计数 > 基线 ⇒ 红;只拦新增,存量一律只报数
 *   - 存量下降不自动改基线,只在提示里点名可下移
 *
 * 豁免:文件内出现 `empty-exempt: <原因>` 即整文件免(与 RN 门 344 R31 同口径)。
 *
 * 取材纪律(§0 规则 4):全量判 HEAD blob、--staged 判索引 blob、--worktree 仅人工;
 * 取不到一律 exit 2 显式未判定,不冒绿。
 *
 * 用法:
 *   node scripts/check-web-empty-state-single-source.mjs                  判 HEAD 面(全量档默认)
 *   node scripts/check-web-empty-state-single-source.mjs --staged         判索引面(提交链用)
 *   node scripts/check-web-empty-state-single-source.mjs --worktree       判工作区(人工逃生舱)
 *   node scripts/check-web-empty-state-single-source.mjs --report         只报数,不判红
 *   node scripts/check-web-empty-state-single-source.mjs --update-baseline 从 HEAD 重算基线
 *   node scripts/check-web-empty-state-single-source.mjs --self-test      判据自检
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
const BASELINE_PATH = 'scripts/data/web-empty-state-baseline.json'
const CODE_RE = /\.tsx$/

/** 空态文案词族:命中其一才认为这块是空态,避免把「暂无权限」之类错误文案算进来。 */
const EMPTY_COPY_RE = /暂无|还没有|暂时没有|空空如也|还没有添加|还没有创建/

const RULES = [
  {
    id: 'W1',
    label: '手搓完整档空态(64 图标砖 + 文案)',
    fix: "用 apps/web/src/components/common/Empty.tsx 的 <Empty icon={X} title=\"…\" description=\"…\" />",
  },
  {
    id: 'W2',
    label: '手搓行内/表格空态(图标 + 一行文案竖排)',
    fix: '用 <Empty variant="bare" icon={X} title="…" />',
  },
  {
    id: 'W3',
    label: '手搓紧凑档空态(44 圆底 + 文案)',
    fix: '用 <Empty variant="dense" icon={X} title="…" />',
  },
]

/** 组件自身与错误态出口不算手搓(它们就是出口本尊)。 */
const SELF_FILES = new Set([
  'apps/web/src/components/common/Empty.tsx',
  'apps/web/src/components/common/ErrorState.tsx',
])

const EXEMPT_RE = /empty-exempt:\s*\S+/

/** 空态文案是否出现在「够近」的范围里(避免拿整文件里任意一句「暂无权限」误判)。 */
function hasNearbyEmptyCopy(text, index, window = 600) {
  const from = Math.max(0, index - window)
  const to = Math.min(text.length, index + window)
  return EMPTY_COPY_RE.test(text.slice(from, to))
}

/**
 * 逐文件计数:同一规则在一个文件里命中多处只记 1 次(与 RN 门 344 R31 同口径,
 * 这样基线数字读的是「几个文件在犯」,而不是「犯了几次」,清存量时按文件推进)。
 */
export function countWebEmpty(text, file = '') {
  const out = { W1: 0, W2: 0, W3: 0 }
  if (SELF_FILES.has(file)) return out
  /* 豁免判原文:empty-exempt 本身就写在注释里,hideComments 之后会被一并抹掉 ——
     拿去注释文本判豁免,等于留痕通道永远失效(自检第 6 例就是钉这个)。 */
  if (EXEMPT_RE.test(text)) return out
  const body = hideComments(text)

  // W1: 64 图标砖(h-16 w-16 + bg-muted),且同一处附近有空态文案
  for (const m of body.matchAll(/\bh-16\s+w-16\b/g)) {
    if (/bg-muted/.test(body.slice(m.index, m.index + 200)) && hasNearbyEmptyCopy(body, m.index)) {
      out.W1 += 1
      break
    }
  }

  // W2: flex-col 竖排 + lucide 图标(opacity-40/50/60) + 空态文案
  const stackRe = /(?:inline-)?flex\s+flex-col\s+items-center[\s\S]{0,400}?<[A-Z]\w+[^>]*className="[^"]*opacity-(?:40|50|60)\b/g
  for (const m of body.matchAll(stackRe)) {
    if (hasNearbyEmptyCopy(body, m.index)) {
      out.W2 += 1
      break
    }
  }

  // W3: 44 圆底(h-11 w-11 + rounded-full) + 空态文案
  for (const m of body.matchAll(/\bh-11\s+w-11\b/g)) {
    if (/rounded-full/.test(body.slice(m.index, m.index + 200)) && hasNearbyEmptyCopy(body, m.index)) {
      out.W3 += 1
      break
    }
  }

  return out
}

function tally(texts) {
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  const files = Object.fromEntries(RULES.map((r) => [r.id, {}]))
  let hitFiles = 0
  for (const [file, text] of Object.entries(texts)) {
    const c = countWebEmpty(text, file)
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
    note: 'HEAD 面逐文件计数;只拦新增,存量只报数。更新:node scripts/check-web-empty-state-single-source.mjs --update-baseline',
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
    // W1 正例:64 砖 + bg-muted + 空态文案
    {
      text: '<div className="flex h-16 w-16 items-center justify-center bg-muted"><Inbox /></div><p>暂无数据</p>',
      id: 'W1',
      want: 1,
    },
    // W1 反例:有砖但文案是错误提示,不是空态
    {
      text: '<div className="h-16 w-16 bg-muted"><AlertTriangle /></div><p>加载失败,请重试</p>',
      id: 'W1',
      want: 0,
    },
    // W2 正例:竖排 + opacity-40 图标 + 空态文案
    {
      text: '<span className="inline-flex flex-col items-center gap-2"><Key className="h-6 w-6 opacity-40" />暂无数据</span>',
      id: 'W2',
      want: 1,
    },
    // W2 反例:竖排图标但文案不是空态
    {
      text: '<div className="flex flex-col items-center"><Key className="h-6 w-6 opacity-40" />支付成功</div>',
      id: 'W2',
      want: 0,
    },
    // W3 正例:44 圆底 + 空态文案
    {
      text: '<div className="h-11 w-11 rounded-full bg-muted"><Users /></div><p>还没有成员</p>',
      id: 'W3',
      want: 1,
    },
    // 反例:豁免留痕一出现即整文件免
    {
      text: '// empty-exempt: 营销式空态带自定义按钮\n<span className="inline-flex flex-col items-center"><Key className="h-6 w-6 opacity-40" />暂无数据</span>',
      id: 'W2',
      want: 0,
    },
    // 反例:注释里的示例不算
    {
      text: '/**\n * 示例:\n * <span className="inline-flex flex-col items-center"><Key className="h-6 w-6 opacity-40" />暂无数据</span>\n */\n<div />',
      id: 'W2',
      want: 0,
    },
    // 反例:出口组件自身不算手搓
    {
      text: '<div className="h-11 w-11 rounded-full bg-muted"><Users /></div><p>还没有成员</p>',
      id: 'W3',
      want: 0,
      file: 'apps/web/src/components/common/Empty.tsx',
    },
  ]
  let failed = 0
  for (const c of cases) {
    const got = countWebEmpty(c.text, c.file ?? '')[c.id]
    if (got !== c.want) {
      failed += 1
      console.error(`❌ 自检失败 ${c.id}: want=${c.want} got=${got}\n   ${c.text.slice(0, 120)}`)
    }
  }
  if (failed > 0) {
    console.error(`❌ 自检 ${failed}/${cases.length} 例失败`)
    process.exit(1)
  }
  console.log(`✅ 自检通过(${cases.length} 例)`)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    selfTest()
    return
  }
  const root = repoRoot()

  if (argv.includes('--update-baseline')) {
    const baseline = buildBaselineFromHead(root)
    writeFileSync(join(root, BASELINE_PATH), JSON.stringify(baseline, null, 2) + '\n')
    const summary = RULES.map((r) => `${r.id} ${baseline.totals[r.id]}`).join(' / ')
    console.log(
      `✅ 基线已从 HEAD 重算并写入 ${BASELINE_PATH}:${summary}(${baseline.fileCount} 个 tsx)`,
    )
    return
  }

  const baseline = readBaseline(root)
  if (!baseline) {
    console.error(`❌ 未判定:缺基线 ${BASELINE_PATH}(先跑 --update-baseline)`)
    process.exit(2)
  }

  const picked = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`❌ 未判定:${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  const texts = loadFaceTexts(root, face)
  const cur = tally(texts)
  const added = judge(cur, baseline)

  const head = RULES.map((r) => {
    const base = baseline.totals?.[r.id] ?? 0
    const now = cur.totals[r.id] ?? 0
    const mark = now > base ? '↑' : now < base ? '↓' : '='
    return `${r.id} ${now}(${mark}基线 ${base})`
  }).join(' / ')
  console.log(`[web-empty-state] 面=${face} ${head};命中文件 ${cur.hitFiles} 个`)

  if (argv.includes('--report')) {
    for (const r of RULES) {
      const files = Object.entries(cur.files[r.id] ?? {})
      if (files.length > 0) console.log(`  ${r.id} ${r.label}:${files.length} 文件`)
    }
    console.log('(--report 只报数,不判红)')
    return
  }

  if (added.length > 0) {
    console.error('\n❌ 本次新增手搓空态(空态必须走 Empty 单源):')
    for (const a of added) {
      console.error(`  ${a.rule.id} ${a.file}:基线 ${a.before} → 现在 ${a.now}`)
      console.error(`    改法:${a.rule.fix}`)
    }
    console.error('\n豁免:确属特化布局,行内写 `empty-exempt: <原因>`。')
    process.exit(1)
  }

  const droppable = RULES.filter((r) => (cur.totals[r.id] ?? 0) < (baseline.totals?.[r.id] ?? 0))
  console.log('✅ 无新增(存量按棘轮只报数,不阻塞)')
  if (droppable.length > 0) {
    console.log(
      `提示:${droppable.map((r) => r.id).join('/')} 存量已下降,可跑 --update-baseline 下移基线`,
    )
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('check-web-empty-state-single-source.mjs')) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
