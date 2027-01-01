// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * lucide-react 具名导入守门(2026-12-15 立,告警辨析驱动)。
 *
 * 背景:生产构建稳定报 29 条
 *   `Attempted import error: 'X' is not exported from '__barrel_optimize__?names=X!=!lucide-react'`
 * 涉及 13 个图标(AlertCircle/ArrowUpDown/ArrowUpRight/ChevronDown/ChevronUp/ExternalLink/
 * Eye/EyeOff/Flame/Link/ListTree/Maximize2/Minimize2)。
 *   ① 这 13 个名字确实存在于 lucide-react 源码导出表(require 后共 6137 个导出)⇒ 本脚本 R1
 *      拦的是「拼错名字 / 压根不存在的名字」;
 *   ② 2026-12-15 曾据「6 页浏览器实测 SVG 正常」把它们判成误报无害 —— **该结论已被 2026-12-16
 *      的生产产物 t13 推翻**:经过 Next 16.4.6 的 `__barrel_optimize__` 后这 13 个名字运行时就是
 *      undefined,ListTree / EyeOff 致 /settings/appearance、/settings/gateway 整页
 *      `Element type is invalid`(证据见 apps/web/src/components/icons/lucide-safe.tsx 头部)。
 *      「危险名字不得再从 lucide-react 具名导入」由 scripts/check-lucide-safe-icons.mjs
 *      (guardian 门 354 差值棘轮)与构建期 LucideBarrelGuard 判,不在本脚本射程内。
 *
 * 判据(只判「名字是否真实存在」):
 *   R1 每个 `import { A, B as C } from 'lucide-react'` 的原名都必须在真实导出集合里;
 *      有不存在的名字 ⇒ 必然是 undefined 组件,判红(这是唯一能静态证死的形态)
 *   R2 命名空间导入(`import * as X`)无法静态判定,只计数不判红
 *   R3 同一名字被多处导入属正常(跨文件复用),不判红,只统计
 *
 * 用法:
 *   node scripts/check-lucide-icon-exports.mjs                # 默认判 HEAD blob(guardian 全量档口径)
 *   node scripts/check-lucide-icon-exports.mjs --head         # 显式 HEAD 面
 *   node scripts/check-lucide-icon-exports.mjs --staged       # 判索引面(pre-commit 用)
 *   node scripts/check-lucide-icon-exports.mjs --worktree     # 判工作树(人工复核)
 *   node scripts/check-lucide-icon-exports.mjs --json
 *   node scripts/check-lucide-icon-exports.mjs --root C:\IHUI-AI
 * 退出码:0 通过 / 1 有不存在名字 / 2 取不到 lucide-react 导出清单(§3 没判≠判过)
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import { flagArgValue } from './lib/flag-value.mjs'
import { selectFace } from './lib/face-reader.mjs'
import { flagArgValueOr } from './lib/flag-value.mjs'

const args = process.argv.slice(2)
const repoRoot = resolve(flagArgValueOr(args, '--root', process.cwd()))
const asJson = args.includes('--json')
// 判面统一走判面层 selectFace（门 312 直跑守卫）：--staged ⇒ 索引 blob；--worktree ⇒ 工作树（人工复核）；
// 否则（含 --head）⇒ HEAD blob。
const picked = selectFace({
  staged: args.includes('--staged'),
  worktree: args.includes('--worktree'),
  def: 'head',
})
if (picked.error) {
  console.error(`[lucide-exports] 用法错:${picked.error}`)
  process.exit(2)
}
const face = picked.face

const SCAN_ROOTS = [
  'apps/web/app',
  'apps/web/src',
  'packages/ui-react/src',
  'packages/app/src',
]
const SKIP_DIRS = new Set(['node_modules', '.next', '.next-prod', 'dist', 'build', '__tests__'])

const req = createRequire(join(repoRoot, 'apps/web/package.json'))
let exported
try {
  const mod = req('lucide-react')
  exported = new Set(Object.keys(mod))
} catch (err) {
  console.error(`[lucide-exports] 取不到 lucide-react 导出清单(未判定): ${String(err)}`)
  process.exit(2)
}
if (exported.size < 100) {
  console.error(`[lucide-exports] 导出清单异常偏小(${exported.size}),疑似解析失败(未判定)`)
  process.exit(2)
}

function walk(dir, out) {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(join(dir, entry.name), out)
    } else if (['.ts', '.tsx', '.mts', '.cts'].includes(extname(entry.name))) {
      out.push(join(dir, entry.name))
    }
  }
}

const SCRIPT_EXTS = ['.ts', '.tsx', '.mts', '.cts']
/** 与 walk 的跳过规则同口径的路径判定（HEAD/staged 面用：路径是 POSIX 斜杠的相对路径） */
function inScanScope(rel) {
  if (!SCRIPT_EXTS.includes(extname(rel))) return false
  if (rel.split('/').some((seg) => SKIP_DIRS.has(seg))) return false
  return SCAN_ROOTS.some((root) => rel === root || rel.startsWith(`${root}/`))
}

function git(gitArgs, opts = {}) {
  return execFileSync('git', gitArgs, {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    windowsHide: true,
    ...opts,
  })
}

/** 用单个 git cat-file --batch 进程批量读 blob（prefix：HEAD 面传 'HEAD:'，staged 面传 ':'） */
function readBatchObjects(prefix, rels) {
  if (!rels.length) return []
  const input = rels.map((r) => `${prefix}${r}`).join('\n') + '\n'
  const buf = execFileSync('git', ['cat-file', '--batch'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: repoRoot,
    input,
    maxBuffer: 1024 * 1024 * 1024,
    windowsHide: true,
  })
  const out = []
  let pos = 0
  for (const rel of rels) {
    const nl = buf.indexOf(0x0a, pos)
    if (nl < 0) break
    const header = buf.toString('utf8', pos, nl)
    pos = nl + 1
    if (header.endsWith(' missing')) continue
    const size = Number(header.split(' ')[2])
    if (!Number.isFinite(size)) continue
    out.push({ rel, text: buf.toString('utf8', pos, pos + size) })
    pos += size + 1
  }
  return out
}

/** 按判面取待扫源码：返回 [{ rel, text }]（rel 统一 POSIX 斜杠） */
function collectSources() {
  if (face === 'worktree') {
    const abs = []
    for (const root of SCAN_ROOTS) walk(join(repoRoot, root), abs)
    return abs.map((f) => ({
      rel: relative(repoRoot, f).split('\\').join('/'),
      text: readFileSync(f, 'utf8'),
    }))
  }
  if (face === 'staged') {
    let raw = ''
    try {
      raw = git(['diff', '--cached', '--name-only', '--diff-filter=AMR'])
    } catch {
      raw = ''
    }
    const rels = raw
      .split('\n')
      .map((s) => s.trim())
      .filter((r) => r.length > 0 && inScanScope(r))
    return readBatchObjects(':', rels)
  }
  // HEAD 面：git grep -l 在 HEAD 树里定位含 lucide-react 的文件，再批量读回 blob
  let raw = ''
  try {
    raw = git(['grep', '-l', '-F', '-e', 'lucide-react', 'HEAD', '--', ...SCAN_ROOTS])
  } catch {
    return [] // 没有命中时 git grep 退出码 1
  }
  const rels = raw
    .split('\n')
    .map((s) => s.trim().replace(/^HEAD:/, ''))
    .filter((r) => r.length > 0 && inScanScope(r))
  return readBatchObjects('HEAD:', rels)
}

const sources = collectSources()

// 分两组抓:`import type {...}` 整条是类型面(运行时被擦除,不该判红);
// `import {...}` 里的 `type X` 单项同理。两组都不参与实体导出比对。
const TYPE_IMPORT_RE = /import\s+type\s+\{[^}]*\}\s*from\s*['"]lucide-react['"]/g
const IMPORT_RE = /import\s+\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g
const NAMESPACE_RE = /import\s+\*\s+as\s+\w+\s+from\s*['"]lucide-react['"]/g

const missing = []
const usage = new Map()
let filesWithImport = 0
let namespaceImports = 0
let typeImports = 0
let totalNames = 0

for (const { rel, text } of sources) {
  if (!text.includes('lucide-react')) continue
  let touched = false
  TYPE_IMPORT_RE.lastIndex = 0
  let typeHits = 0
  while (TYPE_IMPORT_RE.exec(text)) typeHits += 1
  typeImports += typeHits
  if (typeHits > 0) touched = true
  IMPORT_RE.lastIndex = 0
  let m
  while ((m = IMPORT_RE.exec(text))) {
    const body = m[1]
    for (const raw of body.split(',')) {
      const piece = raw.trim()
      if (!piece) continue
      // 行内 `type LucideIcon` 是类型面,运行时不存在,不参与实体比对
      if (/^type\s+/.test(piece)) continue
      // `Eye as EyeIcon` 取原名
      const name = piece.split(/\s+as\s+/)[0].trim()
      if (!name || !/^[A-Za-z_$][\w$]*$/.test(name)) continue
      totalNames += 1
      usage.set(name, (usage.get(name) ?? 0) + 1)
      if (!exported.has(name)) {
        missing.push({ file: rel, name })
      }
      touched = true
    }
  }
  NAMESPACE_RE.lastIndex = 0
  if (NAMESPACE_RE.test(text)) {
    namespaceImports += 1
    touched = true
  }
  if (touched) filesWithImport += 1
}

// 2026-12-15 构建日志里被桶优化器点名的 13 个 —— 名字真实存在,但经桶优化后运行时为 undefined(危险名单,不是误报)
const BARREL_DANGEROUS_ICONS = [
  'AlertCircle', 'ArrowUpDown', 'ArrowUpRight', 'ChevronDown', 'ChevronUp',
  'ExternalLink', 'Eye', 'EyeOff', 'Flame', 'Link', 'ListTree', 'Maximize2', 'Minimize2',
]
const warned = BARREL_DANGEROUS_ICONS.filter((n) => usage.has(n))

const summary = {
  face,
  scannedFiles: sources.length,
  filesWithImport,
  totalNames,
  uniqueIcons: usage.size,
  namespaceImports,
  typeImports,
  exportedTotal: exported.size,
  missingCount: missing.length,
  dangerousIconsPresent: warned.length,
  dangerousUsage: warned.reduce((acc, n) => acc + (usage.get(n) ?? 0), 0),
}

if (asJson) {
  console.log(JSON.stringify({ summary, missing, dangerous: warned }, null, 2))
} else {
  console.log(
    `[lucide-exports] 面=${face} · 导出清单 ${summary.exportedTotal} 个 · 扫描 ${summary.scannedFiles} 个文件 · ` +
      `含导入 ${summary.filesWithImport} 个 · 具名导入 ${summary.totalNames} 处 / ${summary.uniqueIcons} 个唯一图标`,
  )
  console.log(
    `[lucide-exports] 桶优化黑洞名单(危险名单)命中 ${summary.dangerousIconsPresent}/${BARREL_DANGEROUS_ICONS.length} 个图标、` +
      `源码 ${summary.dangerousUsage} 处 — 名字在 lucide-react 存在,但经桶优化后运行时为 undefined;` +
      `回潮由 check-lucide-safe-icons.mjs 拦`,
  )
  console.log(
    `[lucide-exports] 类型导入 ${summary.typeImports} 处 · 命名空间导入 ${summary.namespaceImports} 处(无法静态判定,仅计数)`,
  )
  if (missing.length) {
    console.error('[lucide-exports] 以下导入名在 lucide-react 里根本不存在,运行时必为 undefined:')
    for (const item of missing) console.error(`  - ${item.name}  ← ${item.file}`)
    console.error(`[lucide-exports] 共 ${missing.length} 处,判红`)
  } else {
    console.log('[lucide-exports] ✅ 全部具名导入都能在 lucide-react 找到实体导出')
  }
}

process.exit(missing.length ? 1 : 0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
