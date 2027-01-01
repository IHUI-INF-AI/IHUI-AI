// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门 338：页面级 AI 协作路径覆盖（AGENTS.md §0b 第 1 条）
 *
 * 判据口径（三层，缺一条就不叫覆盖好）：
 *   ① 全局骨架健康：根 layout 必须挂 GlobalShell，GlobalShell 必须渲染 AISidePanel，
 *      AISidePanel 必须带 PageAssistChip（页面上下文），侧栏必须保留 AI 入口。
 *      任一项缺失 ⇒ 全站骨架不成立，判红。
 *      注：不再检查 MainShell 的 mobile-ai-button —— Web 端明确不渲染 RN 式底部
 *      Tab 栏（MainShell-scroll-reset.test.tsx 已钉住 mobile-tab-bar / mobile-ai-button
 *      必须为 null），手机端入口由 GlobalShell / AISidePanel 的窄屏形态承接。
 *   ② 每页归类：扫 apps/web/app 下全部 page.tsx，按 URL 归类为
 *      页面级语义入口（page 或其同目录源码引用 AiAssist / AiAlert / AiDiagnosis）、
 *      骨架覆盖（GlobalShell 常驻入口）、
 *      白名单豁免（GlobalShell 里显式早退的路径，清单唯一真相源在 GlobalShell.tsx
 *      的 [AI-ENTRY-EXEMPT] 块，本脚本只解析不另抄）。
 *   ③ 覆盖结论：missing = 既非页面级、也非豁免、而骨架又不健康时仍未覆盖的页面数。
 *      骨架健康时非豁免页面 100% 有协作路径；骨架不健康时 covered-by-shell 全部算 missing。
 *
 * 判定纪律（AGENTS.md §0.3）：
 *   - 解析不到 GlobalShell 的豁免清单 ⇒ 显式「未判定」exit 2，不回落硬编码白名单；
 *   - 枚举到 0 个页面 ⇒ exit 2，不记绿。
 *
 * 用法：
 *   node scripts/check-ai-entry-coverage.mjs [--json] [--verbose] [--head|--staged|--worktree|--face=<面>]
 *   --json      机器可读输出（state/coverage/number/shell）
 *   --verbose   列出全部缺口页面
 *   --staged    判索引 blob（提交链默认面）；--head 判 HEAD blob；缺省 worktree（人读档）
 */

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// 判面层(门 312):直跑单门必须走共享判面层,由它做「门体与被判修订同代」自检
import { selectFace } from './lib/face-reader.mjs'

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO_ROOT = process.env.IHUI_AI_ENTRY_ROOT
  ? path.resolve(process.env.IHUI_AI_ENTRY_ROOT)
  : DEFAULT_ROOT

export const EXEMPT_MARKER = '[AI-ENTRY-EXEMPT]'
const PAGE_ENTRY_MARKERS = ['AiAssist', 'AiAlert', 'AiDiagnosis']

/** 取材面：head=HEAD blob / staged=索引 blob / worktree=工作区（门 312 要求显式声明） */
function resolveFace(argv = process.argv, env = process.env) {
  const envFace = env.IHUI_GATE_FACE
  const wantStaged = argv.includes('--staged') || envFace === 'staged'
  const wantWorktree = argv.includes('--worktree') || envFace === 'worktree'
  // --head / --face=<面> 不另立旗:非 staged/worktree 一律回落到 def=head(AGENTS §0.4 全量档纪律)
  const { face, error } = selectFace({ staged: wantStaged, worktree: wantWorktree, def: 'head' })
  if (error) {
    console.error(error)
    process.exit(2)
  }
  return face
}

function gitOut(args) {
  // 2027-01-01:execSync 经 cmd.exe 派生 git 在本机 100% EBUSY(gate 193);改成 argv 数组 + stdio。
  const argv = args.match(/(?:[^\s"]+|"[^"]*")+/g).map((t) => t.replace(/^"|"$/g, ''))
  return execFileSync('git', argv, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function repoRel(file) {
  return path.relative(REPO_ROOT, file).replace(/\\/g, '/')
}

/** 按面读单个文件：head/staged 走 git blob，worktree 走磁盘 */
function readFace(file, face = 'worktree') {
  if (face === 'head' || face === 'staged') {
    try {
      const ref = face === 'head' ? `HEAD:${repoRel(file)}` : `:${repoRel(file)}`
      return gitOut(`show "${ref}"`)
    } catch {
      return ''
    }
  }
  return readSafe(file)
}

function readSafe(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

/** 枚举 app 目录下所有 page.tsx（跳过 node_modules 与 __tests__）；head/staged 走 git 清单 */
export function listPages(dir, out = [], face = 'worktree') {
  if (face === 'head' || face === 'staged') {
    const rel = repoRel(dir)
    const cmd =
      face === 'head' ? `ls-tree -r --name-only HEAD -- "${rel}"` : `ls-files --cached -- "${rel}"`
    try {
      for (const line of gitOut(cmd).split('\n')) {
        if (line.endsWith('/page.tsx')) out.push(path.join(REPO_ROOT, line))
      }
    } catch {
      /* 取不到就交给上层判未判定 */
    }
    return out
  }
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__tests__') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      listPages(full, out, face)
    } else if (entry.name === 'page.tsx') {
      out.push(full)
    }
  }
  return out
}

/** page.tsx 的落盘位置 → 用户可见 URL（去掉路由组括号，动态段归一成 :param） */
export function routeOf(pageFile, appDir) {
  const rel = path.relative(appDir, pageFile).replace(/\\/g, '/')
  const segments = rel.split('/').slice(0, -1)
  const kept = segments.filter((s) => !(s.startsWith('(') && s.endsWith(')')))
  if (kept.length === 0) return '/'
  const url = '/' + kept.map((s) => s.replace(/^\[\.{0,3}([^\]]+)\]$/, ':$1')).join('/')
  const normalized = url.endsWith('/') ? url.slice(0, -1) : url
  return normalized === '' ? '/' : normalized
}

/** 从 GlobalShell.tsx 的 [AI-ENTRY-EXEMPT] 块解析豁免路径清单（单一真相源） */
export function parseExemptPaths(shellSource) {
  const at = shellSource.indexOf(EXEMPT_MARKER)
  if (at < 0) return null
  const slice = shellSource.slice(at, Math.min(shellSource.length, at + 1200))
  const arrayMatch = slice.match(/=\s*\[([\s\S]*?)\]/)
  if (!arrayMatch) return null
  const paths = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1])
  return paths.length > 0 ? paths : null
}

/** 页面级语义入口：page.tsx 或其同目录非测试源码里出现 AI 入口组件 */
/** judge() 每次进入时按「面 + app 根」预取一次全量入口命中集：1000 页逐页起 git 进程
 *  实测要 88 秒（全量档 300 秒看门狗下太贴边）。预取后逐页只做集合成员判断，判据不变。
 *  直接调用 pageHasEntry（单测/外部）时没有预取集，回落到逐目录 grep，语义相同。 */
let entrySetCache = null
function buildEntrySet(face, appRel) {
  const markerArgs = PAGE_ENTRY_MARKERS.map((m) => `-e "${m}"`).join(' ')
  const cmd =
    face === 'head'
      ? `grep -l -F ${markerArgs} HEAD -- "${appRel}"`
      : `grep --cached -l -F ${markerArgs} -- "${appRel}"`
  try {
    return new Set(
      gitOut(cmd)
        .split('\n')
        .filter(Boolean)
        .map((f) => (f.startsWith('HEAD:') ? f.slice(5) : f)),
    )
  } catch {
    return new Set()
  }
}

function pageHasEntry(pageFile, face = 'worktree') {
  if (face === 'head' || face === 'staged') {
    const dirRel = repoRel(path.dirname(pageFile))
    const depth = dirRel.split('/').length + 1
    const direct = (f) =>
      f.split('/').length === depth && /\.(tsx|ts)$/.test(f) && !/\.(test|spec)\./.test(f)
    if (entrySetCache && entrySetCache.face === face) {
      const prefix = `${dirRel}/`
      const inScope = entrySetCache.appRel && dirRel.startsWith(`${entrySetCache.appRel}/`)
      if (!inScope) return false
      return [...entrySetCache.files].some((f) => f.startsWith(prefix) && direct(f))
    }
    // 一次 `git grep` 取代「逐目录 ls-tree + 逐文件 show」：后者的进程数是页面数×同目录文件数
    // （实测 1000 页要 308 秒、超全量档 300 秒看门狗被判未判定）；grep 走 git 内建多模式匹配，
    // 判据不变（同目录直接子级非测试源码里出现任一入口标记），只是把 N 次进程压成每页 1 次。
    const markerArgs = PAGE_ENTRY_MARKERS.map((m) => `-e "${m}"`).join(' ')
    const cmd =
      face === 'head'
        ? `grep -l -F ${markerArgs} HEAD -- "${dirRel}"`
        : `grep --cached -l -F ${markerArgs} -- "${dirRel}"`
    let files = []
    try {
      files = gitOut(cmd)
        .split('\n')
        .filter(Boolean)
        .map((f) => (f.startsWith('HEAD:') ? f.slice(5) : f))
    } catch {
      // git grep 无命中时 exit 1（stderr 为空），不是取不到输入；其余错误交给上层判未判定
      files = []
    }
    return files.some(direct)
  }
  const dir = path.dirname(pageFile)
  const candidates = [pageFile]
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && /\.(tsx|ts)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) {
      candidates.push(path.join(dir, entry.name))
    }
  }
  return candidates.some((file) => {
    const src = readSafe(file)
    return PAGE_ENTRY_MARKERS.some((marker) => src.includes(marker))
  })
}

/** 全局骨架健康检查：全站 AI 协作路径的每一环都必须在 */
function shellHealth(appDir, srcDir, face = 'worktree') {
  const rootLayout = readFace(path.join(appDir, 'layout.tsx'), face)
  const shell = readFace(path.join(srcDir, 'components/layout/GlobalShell.tsx'), face)
  const panel = readFace(path.join(srcDir, 'components/ai/ai-side-panel.tsx'), face)
  const quickActions = readFace(
    path.join(srcDir, 'components/sidebar/SidebarQuickActions.tsx'),
    face,
  )

  const checks = [
    {
      id: 'root-layout-globalshell',
      ok: rootLayout.includes('GlobalShell'),
      hint: 'apps/web/app/layout.tsx 未挂 GlobalShell',
    },
    {
      id: 'shell-renders-ai-panel',
      ok: shell.includes('<AISidePanel'),
      hint: 'GlobalShell 未渲染 AISidePanel',
    },
    {
      id: 'panel-page-assist',
      ok: panel.includes('PageAssistChip'),
      hint: 'AISidePanel 未带 PageAssistChip（页面上下文丢失）',
    },
    {
      id: 'sidebar-ai-entry',
      ok: /openMaster\(|openPanel\(/.test(quickActions),
      hint: '侧栏缺少 AI 入口（openMaster/openPanel）',
    },
  ]
  return { ok: checks.every((c) => c.ok), checks }
}

/**
 * 核心判定（可注入目录，供单测构造 fixture）。
 * @param {{ appDir: string, srcDir: string, shellFile?: string }} opts
 */
export function judge({ appDir, srcDir, shellFile, face = 'worktree' }) {
  const shellPath = shellFile ?? path.join(srcDir, 'components/layout/GlobalShell.tsx')
  const exemptPaths = parseExemptPaths(readFace(shellPath, face))
  if (!exemptPaths) {
    return { state: 'undetermined', reason: `GlobalShell 里未找到 ${EXEMPT_MARKER} 豁免清单` }
  }

  const pages = listPages(appDir, [], face)
  if (pages.length === 0) {
    return { state: 'undetermined', reason: 'app 目录下枚举到 0 个 page.tsx' }
  }

  entrySetCache =
    face === 'head' || face === 'staged'
      ? { face, appRel: repoRel(appDir), files: buildEntrySet(face, repoRel(appDir)) }
      : null

  const health = shellHealth(appDir, srcDir, face)
  const rows = pages.map((file) => {
    const route = routeOf(file, appDir)
    const exempt = exemptPaths.some((p) => route === p || route.startsWith(`${p}/`))
    const pageLevel = pageHasEntry(file, face)
    const bucket = exempt ? 'exempt' : pageLevel ? 'pageLevel' : health.ok ? 'shell' : 'missing'
    return {
      file: path.relative(path.dirname(appDir), file).replace(/\\/g, '/'),
      route,
      bucket,
      exempt,
      pageLevel,
    }
  })

  const number = {
    total: rows.length,
    shell: rows.filter((r) => r.bucket === 'shell').length,
    pageLevel: rows.filter((r) => r.bucket === 'pageLevel').length,
    exempt: rows.filter((r) => r.bucket === 'exempt').length,
    missing: rows.filter((r) => r.bucket === 'missing').length,
    covered: rows.filter((r) => r.bucket !== 'missing').length,
  }
  const coverage = `${((number.covered / number.total) * 100).toFixed(1)}%`
  const state = health.ok && number.missing === 0 ? 'ok' : 'bad'

  return {
    state,
    coverage,
    number,
    exemptPaths,
    shell: health,
    missing: rows
      .filter((r) => r.bucket === 'missing')
      .map((r) => ({ route: r.route, file: r.file })),
    rows,
  }
}

function main() {
  const wantJson = process.argv.includes('--json')
  const verbose = process.argv.includes('--verbose')
  const face = resolveFace()
  const root = REPO_ROOT
  const appDir = path.join(root, 'apps/web/app')
  const srcDir = path.join(root, 'apps/web/src')

  if (face === 'worktree' && !fs.existsSync(appDir)) {
    const result = { state: 'undetermined', reason: `web app 目录不存在：${appDir}` }
    console.log(
      wantJson
        ? JSON.stringify(result, null, 2)
        : `AI-ENTRY-COVERAGE face=${face} state=undetermined reason=${result.reason}`,
    )
    process.exit(2)
  }

  const result = judge({ appDir, srcDir, face })

  if (result.state === 'undetermined') {
    console.log(
      wantJson
        ? JSON.stringify(result, null, 2)
        : `AI-ENTRY-COVERAGE face=${face} state=undetermined reason=${result.reason}`,
    )
    process.exit(2)
  }

  if (wantJson) {
    const { rows: _rows, ...rest } = result
    console.log(JSON.stringify({ ...rest, face }, null, 2))
  } else {
    const n = result.number
    console.log(
      `AI-ENTRY-COVERAGE face=${face} total=${n.total} shell=${n.shell} pageLevel=${n.pageLevel} exempt=${n.exempt} missing=${n.missing} coverage=${result.coverage} state=${result.state}`,
    )
    if (!result.shell.ok) {
      for (const check of result.shell.checks.filter((c) => !c.ok)) {
        console.log(`  [shell:${check.id}] ${check.hint}`)
      }
    }
    if (verbose) {
      for (const row of result.missing) {
        console.log(`  [missing] ${row.route}  ${row.file}`)
      }
    }
  }

  process.exit(result.state === 'ok' ? 0 : 1)
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isDirectRun) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
