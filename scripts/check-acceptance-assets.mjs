// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { faceFromArgvOf } from './lib/scan-utils.mjs'
import './lib/face-reader.mjs'

/**
 * 门 340：验收报告引用的证据资产必须真实存在（2026-12-09 立）。
 *
 * 立因（真实事故）：`docs/acceptance/assets/2026-12-09-rn-ask-ai-autosent.png` 是「空态问 AI
 * 自动发送」的真机验收截图，报告正文引用了它；另一笔并发提交在批量摘除"未落仓实现文件"
 * 时把这份资产一并删掉，报告引用的证据就此悬空 —— 提交链、CI、门 334 全都没拦住。
 *
 * 判据（单一来源 = 报告正文的引用）：
 *  - A1 每份 `docs/acceptance/` 下的 .md 报告里引用的 `assets/<file>` 必须在同一判定面存在；
 *  - A2 取不到的输入一律落 `undetermined`（exit 2），不冒充通过（§0.3）；
 *  - A3 存在于 assets/ 但没有任何报告引用的文件只报数（orphan），不拦提交。
 *
 * 判面（与全仓守门同一口径，§0.4）：
 *  - 默认 head：读 HEAD 面（`git ls-tree` + `git show HEAD:<path>`）；
 *  - --staged：读索引面（`git ls-files --stage` + `git show :<path>`），供 pre-commit 用；
 *  - --worktree：人工逃生舱，读磁盘工作树；
 *  - --json：机器可读结论。
 *
 * 用法：
 *   node scripts/check-acceptance-assets.mjs              # 全量：判 HEAD
 *   node scripts/check-acceptance-assets.mjs --staged     # pre-commit：判索引
 *   node scripts/check-acceptance-assets.mjs --worktree   # 人工：判磁盘
 *   node scripts/check-acceptance-assets.mjs --json
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { selectFace } from './lib/face-reader.mjs'

const ROOT = process.cwd()
const REPORT_DIR = 'docs/acceptance'
const ASSET_DIR = 'docs/acceptance/assets'
const ENTRY_REL = 'scripts/check-acceptance-assets.mjs'

/** @typedef {'head'|'staged'|'worktree'} Face */

/** 引用形态：docs/acceptance/assets/x.png、assets/x.png、../assets/x.png、![..](x.png) */
const REF_RE = /(?:docs\/acceptance\/)?assets\/([\w.\-@]+\.(?:png|jpe?g|gif|webp|svg))/g

/**
 * 从一份报告正文里抽出它引用的资产文件名（去重、按出现顺序）。
 * @param {string} content
 * @returns {string[]}
 */
export function extractAssetRefs(content) {
  const out = new Set()
  for (const m of String(content ?? '').matchAll(REF_RE)) {
    out.add(m[1])
  }
  return [...out]
}

/**
 * 判定一份报告引用的资产清单是否齐备（纯函数，便于自检/测试）。
 * @param {{ file: string, refs: string[] }[]} reports
 * @param {(asset: string) => boolean} hasAsset
 */
export function judgeReports(reports, hasAsset) {
  const missing = []
  let refCount = 0
  for (const r of reports) {
    for (const ref of r.refs) {
      refCount += 1
      if (!hasAsset(ref)) missing.push({ report: r.file, asset: ref })
    }
  }
  return { refCount, missing }
}

function git(args) {
  // §5b：派生 git 必须显式接管 stdio（门 193），并 windowsHide 防弹窗
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
}

/** @param {Face} face */
function readFace(face) {
  /** @type {string[]} */
  const mdFiles = []
  /** @type {Set<string>} */
  const assets = new Set()

  if (face === 'worktree') {
    const dir = path.join(ROOT, REPORT_DIR)
    if (!fs.existsSync(dir)) return { mdFiles, assets }
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith('.md')) continue
      mdFiles.push(`${REPORT_DIR}/${name}`)
    }
    const adir = path.join(ROOT, ASSET_DIR)
    if (fs.existsSync(adir)) {
      for (const name of fs.readdirSync(adir)) assets.add(name)
    }
    return { mdFiles, assets }
  }

  const lsArgs =
    face === 'staged'
      ? ['ls-files', '--cached', '--', `${REPORT_DIR}`]
      : ['ls-tree', '-r', '--name-only', 'HEAD', '--', `${REPORT_DIR}`]
  const listing = git(lsArgs)
  for (const rel of listing.split('\n')) {
    if (!rel) continue
    if (rel.startsWith(`${ASSET_DIR}/`)) {
      assets.add(path.basename(rel))
    } else if (rel.endsWith('.md')) {
      mdFiles.push(rel)
    }
  }
  return { mdFiles, assets }
}

/** @param {Face} face @param {string} rel */
function readFileAtFace(face, rel) {
  if (face === 'worktree') {
    const abs = path.join(ROOT, rel)
    return fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null
  }
  const spec = face === 'staged' ? `:${rel}` : `HEAD:${rel}`
  try {
    return git(['show', spec])
  } catch {
    return null
  }
}

function parseArgs(argv) {
  const picked = faceFromArgvOf(argv, { def: 'head' })
  if (picked.error) {
    console.error(`[check-acceptance-assets] ${picked.error}`)
    process.exit(2)
  }
  /** @type {Face} */
  const face = picked.face ?? 'head'
  return { face, json: argv.includes('--json') }
}

function main() {
  const { face, json } = parseArgs(process.argv.slice(2))
  let view
  try {
    view = readFace(face)
  } catch (e) {
    const msg = `ACCEPTANCE-ASSETS state=undetermined face=${face} reason=${String(e?.message ?? e).slice(0, 160)}`
    if (json)
      console.log(JSON.stringify({ state: 'undetermined', face, reason: String(e?.message ?? e) }))
    else console.log(msg)
    process.exit(2)
  }

  if (view.mdFiles.length === 0) {
    // 目录空 ⇒ 不恒红（§12e）；但把面与空事实如实写出
    const msg = `ACCEPTANCE-ASSETS state=ok face=${face} reports=0 refs=0 missing=0 orphans=${view.assets.size}`
    if (json)
      console.log(
        JSON.stringify({
          state: 'ok',
          face,
          reports: 0,
          refs: 0,
          missing: [],
          orphans: view.assets.size,
        }),
      )
    else console.log(msg)
    process.exit(0)
  }

  const reports = []
  for (const rel of view.mdFiles) {
    const content = readFileAtFace(face, rel)
    if (content === null) {
      const msg = `ACCEPTANCE-ASSETS state=undetermined face=${face} reason=read-failed path=${rel}`
      console.log(msg)
      process.exit(2)
    }
    reports.push({ file: rel, refs: extractAssetRefs(content) })
  }

  const { refCount, missing } = judgeReports(reports, (ref) => view.assets.has(ref))
  // 无引用资产：只报数
  const referenced = new Set(reports.flatMap((r) => r.refs))
  const orphans = [...view.assets].filter((a) => !referenced.has(a)).length

  const state = missing.length === 0 ? 'ok' : 'bad'
  if (json) {
    console.log(
      JSON.stringify({ state, face, reports: reports.length, refs: refCount, missing, orphans }),
    )
  } else {
    console.log(
      `ACCEPTANCE-ASSETS state=${state} face=${face} reports=${reports.length} refs=${refCount} missing=${missing.length} orphans=${orphans}`,
    )
    for (const m of missing) {
      console.log(`  ❌ ${m.report} 引用 ${m.asset}，但 ${ASSET_DIR}/ 下没有这个文件`)
    }
  }
  process.exit(state === 'ok' ? 0 : 1)
}

const invoked = process.argv[1] ? path.resolve(process.argv[1]) : ''
if (invoked.endsWith(ENTRY_REL) || invoked.endsWith('check-acceptance-assets.mjs')) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
