#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具，需 console 输出诊断信息 */
/**
 * 守门 334：AI Super App 验收清单（AGENTS.md §0b 第 5 条）。
 *
 * 射程刻意收窄到 `docs/acceptance/**`：目录即约定 —— 放进来的交付报告就是「要接受验收」的那份，
 * 必须带 `<!-- ai-super-app-acceptance:v1 -->` 标记并逐条回答五问。存量报告逐份合规，
 * 增量由本门在提交前（--staged）拦；不放进该目录的历史文档一份都不扫。
 *
 * 用法：
 *   node scripts/check-ai-super-app-acceptance.mjs                 # 全量：判 HEAD blob（缺省面 head）
 *   node scripts/check-ai-super-app-acceptance.mjs --staged        # pre-commit：只判本次暂存的报告（索引面）
 *   node scripts/check-ai-super-app-acceptance.mjs --worktree      # 人工逃生舱：判磁盘工作树
 *   node scripts/check-ai-super-app-acceptance.mjs --file <路径>   # 交付前自检任意一份报告（读工作树）
 *   node scripts/check-ai-super-app-acceptance.mjs --json          # 机器可读结论
 *
 * 判面（AGENTS §0.4）：全量判 HEAD blob、--staged 判索引 blob、--worktree 仅人工逃生舱。
 * 判面解析走 scripts/lib/gate-body-provenance.mjs 单一入口（IHUI_GATE_FACE > 显式旗 > 声明表缺省面），
 * 所以派发层问「有没有资格回答」时本门不再落 exit 2。
 *
 * 三态：0=全通过（或射程内 0 份）；1=有报告不合规；2=取不到输入（未判定，不冒充绿）。
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { catBatch, gitRaw } from './lib/face-reader.mjs'
import { resolveGateFace } from './lib/gate-body-provenance.mjs'
import { judgeReport, loadSpec } from './lib/ai-super-app-acceptance.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const TARGET_DIR = 'docs/acceptance'
const ENTRY_REL = 'scripts/check-ai-super-app-acceptance.mjs'

const argv = process.argv.slice(2)
const asJson = argv.includes('--json')
const fileIdx = argv.indexOf('--file')
const explicitFile = fileIdx >= 0 ? argv[fileIdx + 1] : null

const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

function rel(p) {
  return path.relative(ROOT, path.resolve(ROOT, p)).split(path.sep).join('/')
}

function listAcceptanceFiles() {
  const dir = path.join(ROOT, TARGET_DIR)
  if (!existsSync(dir)) return []
  const out = []
  const walk = (d) => {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name)
      if (ent.isDirectory()) walk(p)
      else if (ent.name.endsWith('.md')) out.push(rel(p))
    }
  }
  walk(dir)
  return out.sort()
}

/** 本次改动是否显式要了判面（--file 与面旗同给属口径冲突，不许猜）。 */
function hasExplicitFaceFlag(list) {
  return list.some((a) => {
    const s = String(a)
    return (
      s === '--head' ||
      s === '--staged' ||
      s === '--worktree' ||
      s === '--face' ||
      s.startsWith('--face=') ||
      s === '--revision' ||
      s.startsWith('--revision=')
    )
  })
}

function listStagedAcceptanceFiles() {
  let out = ''
  try {
    out = String(gitRaw(['diff', '--cached', '--name-only', '--diff-filter=ACMR'], ROOT) ?? '')
  } catch (e) {
    return { ok: false, error: e?.message ?? String(e), files: [] }
  }
  const files = out
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s && s.startsWith(`${TARGET_DIR}/`) && s.endsWith('.md'))
  return { ok: true, error: '', files }
}

/** 按判面列报告：head / rev:<sha> 读树清单，staged 读本次暂存改动，worktree 走磁盘。 */
function listFaceAcceptanceFiles(face) {
  if (face === 'worktree') return { ok: true, error: '', files: listAcceptanceFiles() }
  if (face === 'staged') return listStagedAcceptanceFiles()
  const rev = face === 'head' ? 'HEAD' : String(face).slice(4)
  try {
    const out = String(
      gitRaw(['ls-tree', '-r', '--name-only', '-z', rev, '--', TARGET_DIR], ROOT) ?? '',
    )
    const files = out
      .split('\u0000')
      .map((s) => s.trim())
      .filter((s) => s && s.endsWith('.md'))
    return { ok: true, error: '', files: files.sort() }
  } catch (e) {
    return { ok: false, error: `取不到 ${rev} 的清单：${e?.message ?? String(e)}`, files: [] }
  }
}

/** 读一批报告：head / rev 用 git blob，staged 用索引 blob，worktree 读磁盘。 */
function readBatch(files, face) {
  const texts = new Map()
  const missing = []
  if (face === 'worktree') {
    for (const f of files) {
      try {
        texts.set(f, readFileSync(path.join(ROOT, f), 'utf8'))
      } catch (e) {
        missing.push({ file: f, error: e?.message ?? String(e) })
      }
    }
    return { texts, missing }
  }
  const prefix = face === 'head' ? 'HEAD:' : face === 'staged' ? ':' : `${String(face).slice(4)}:`
  let got
  try {
    got = catBatch(
      ROOT,
      files.map((f) => `${prefix}${f}`),
    )
  } catch (e) {
    return { texts, missing: files.map((f) => ({ file: f, error: e?.message ?? String(e) })) }
  }
  for (const f of files) {
    const v = got.get(`${prefix}${f}`)
    if (typeof v === 'string') texts.set(f, v)
    else missing.push({ file: f, error: `该判面取不到该 blob（${prefix}${f}）` })
  }
  return { texts, missing }
}

function main() {
  let spec
  try {
    spec = loadSpec()
  } catch (e) {
    console.error(`${C.red}✗ 判据数据读不到（scripts/data/ai-super-app-acceptance.json）：${e?.message ?? e}${C.reset}`)
    console.error('AI-SUPER-APP-ACCEPTANCE ok=0 exempt=0 bad=0 undetermined=1 state=undetermined')
    process.exit(2)
  }

  let files = []
  let face = 'worktree'
  let faceSource = '--file'
  let faceIssue = null

  if (explicitFile) {
    if (hasExplicitFaceFlag(argv) || process.env.IHUI_GATE_FACE) {
      faceIssue = '--file 只做交付前单份自检，不得与判面旗 / IHUI_GATE_FACE 同给（面冲突，不猜）'
    }
    files = [rel(explicitFile)]
  } else {
    try {
      const info = resolveGateFace({ root: ROOT, entryRel: ENTRY_REL, argv })
      face = info.face
      faceSource = info.source
    } catch (e) {
      faceIssue = e?.message ?? String(e)
    }
    if (!faceIssue) {
      const listed = listFaceAcceptanceFiles(face)
      if (!listed.ok) faceIssue = listed.error
      else files = listed.files
    }
  }

  if (faceIssue) {
    console.error(`${C.red}✗ 判面/射程取不到：${faceIssue}${C.reset}`)
    console.error('AI-SUPER-APP-ACCEPTANCE ok=0 exempt=0 bad=0 undetermined=1 state=undetermined')
    process.exit(2)
  }

  const { texts, missing } = readBatch(files, face)

  const results = []
  for (const f of files) {
    const md = texts.get(f)
    if (typeof md !== 'string') continue
    const r = judgeReport(md, spec)
    results.push({ file: f, ...r })
  }

  const okCount = results.filter((r) => r.ok && !r.exempt).length
  const exemptCount = results.filter((r) => r.ok && r.exempt).length
  const bad = results.filter((r) => !r.ok)
  const undetermined = missing.length
  const state = bad.length > 0 ? 'bad' : undetermined > 0 ? 'undetermined' : 'ok'

  if (asJson) {
    console.log(
      JSON.stringify(
        {
          state,
          face,
          faceSource,
          scope: explicitFile ? explicitFile : TARGET_DIR,
          files: results.map((r) => ({
            file: r.file,
            ok: r.ok,
            exempt: r.exempt,
            exemptReason: r.exemptReason,
            issues: r.issues,
            answers: r.answers,
          })),
          missing,
          summary: { ok: okCount, exempt: exemptCount, bad: bad.length, undetermined },
        },
        null,
        2,
      ),
    )
  } else {
    const faceLabel = explicitFile
      ? '工作树（--file 交付前自检）'
      : face === 'head'
        ? 'HEAD blob'
        : face === 'staged'
          ? '索引 blob（--staged）'
          : face === 'worktree'
            ? '工作树（--worktree 人工逃生舱）'
            : `修订 ${String(face).slice(4)}`
    console.log(
      `${C.dim}面=${faceLabel} 出处=${faceSource} 射程=${explicitFile ? files[0] : TARGET_DIR} 候选=${files.length}${C.reset}`,
    )

    for (const r of results) {
      if (r.ok && r.exempt) {
        console.log(`${C.yellow}○${C.reset} ${r.file} — 合规豁免：${r.exemptReason}`)
        continue
      }
      if (r.ok) {
        console.log(`${C.green}✓${C.reset} ${r.file}`)
        continue
      }
      console.log(`${C.red}✗${C.reset} ${r.file}`)
      for (const it of r.issues) {
        console.log(`   ${C.red}·${C.reset} [${it.id}] ${it.title}：${it.reason}`)
      }
    }
    for (const m of missing) {
      console.log(`${C.yellow}?${C.reset} ${m.file} — 取不到：${m.error}`)
    }
    if (files.length === 0) {
      console.log(`${C.dim}射程内 0 份报告（这是量到了 0，不是没量）${C.reset}`)
    }
  }

  const verdict = `AI-SUPER-APP-ACCEPTANCE ok=${okCount} exempt=${exemptCount} bad=${bad.length} undetermined=${undetermined} state=${state}`
  if (asJson) process.stderr.write(verdict + '\n')
  else console.log(`${C.bold}${verdict}${C.reset}`)

  if (bad.length > 0) process.exit(1)
  if (undetermined > 0) process.exit(2)
  process.exit(0)
}

if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`守门 334：AI Super App 验收清单（AGENTS.md §0b）

用法:
  node scripts/check-ai-super-app-acceptance.mjs [--head|--staged|--worktree] [--file <路径>] [--json]

判面: 缺省 head（全量判 HEAD blob）；--staged 判索引；--worktree 仅人工逃生舱
射程: docs/acceptance/**/*.md（目录即约定）
判据: docs/acceptance 里的报告必须带 <!-- ai-super-app-acceptance:v1 --> 并回答五问
模板: docs/templates/delivery-report.md
数据: scripts/data/ai-super-app-acceptance.json（问句/关键词/最小字数的唯一真相源）`)
  process.exit(0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
