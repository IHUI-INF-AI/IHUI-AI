#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 2026-12-16 立的守门：禁止再从 lucide-react 具名导入这 13 个「桶优化黑洞」图标。
 *
 * ## 背景（生产实证，不是推测）
 * Next 16.4.6 把 lucide-react 硬并入 optimizePackageImports
 * （next/dist/server/config.js 里 new Set([...user, 'lucide-react'])），
 * 任何具名导入会被改写为 `__barrel_optimize__?names=X!=!lucide-react`，
 * 再由 next-barrel-loader 读 dist/esm/lucide-react.mjs 的 SWC 导出表回填。
 *
 * 实测下列 13 个名字在该导出表里解析失败（webpack: Attempted import error），
 * 运行时拿到的是 **undefined**：
 *   AlertCircle ArrowUpDown ArrowUpRight ChevronDown ChevronUp ExternalLink
 *   Eye EyeOff Flame Link ListTree Maximize2 Minimize2
 *
 * 由此产生的真实事故（生产产物 t13，BUILD_ID YEVio8hbDpmaFfv1-5X96）：
 *   - /settings/appearance 每请求新增 Element type is invalid（digest 146830290）
 *   - /settings/gateway 等 settings 子页每请求新增（digest 848033796）
 *   - 两页 SSR HTML 里 lucide-list-tree / lucide-eye-off 计数均为 0
 *   - dev(turbopack) 不复现，所以「dev 绿」不能证明生产可用
 *
 * ## 正确写法
 *   import { EyeOff } from '@/components/icons/lucide-safe'   // 内联 SVG，零桶优化
 * 需要新增名字时先进 lucide-safe.tsx，再改调用方，不要为了省事回到 lucide-react。
 *
 * ## 本题口径：差值棘轮（AGENTS.md §12e）
 * 存量 280 个文件已登记在 scripts/data/lucide-safe-icons-baseline.json，
 * **基线只报数、不拦提交**；只拦「本次新增」把危险导入带回来。
 * 存量收敛后把基线条目删掉即可（删完就变成零容忍）。
 *
 * 用法：
 *   node scripts/check-lucide-safe-icons.mjs            # 默认判 HEAD（守门取面规范：全量判 HEAD blob）
 *   node scripts/check-lucide-safe-icons.mjs --head     # 显式 HEAD 面
 *   node scripts/check-lucide-safe-icons.mjs --staged   # 判索引面（pre-commit 用）
 *   node scripts/check-lucide-safe-icons.mjs --worktree # 判工作树（人工复核用，含未提交改动）
 *   node scripts/check-lucide-safe-icons.mjs --list     # 打印全部命中明细
 *   node scripts/check-lucide-safe-icons.mjs --write-baseline  # 重写基线（人工确认后用）
 * 应急：HUSKY_SKIP_LUCIDE_SAFE_ICONS=1（须在提交信息写定向说明）
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { selectFace } from './lib/face-reader.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const BASELINE = resolve(ROOT, 'scripts/data/lucide-safe-icons-baseline.json')

/** 桶优化下解析为 undefined 的 13 个名字（与 src/components/icons/lucide-safe.tsx 同源） */
const DANGEROUS_ICONS = Object.freeze([
  'AlertCircle',
  'ArrowUpDown',
  'ArrowUpRight',
  'ChevronDown',
  'ChevronUp',
  'ExternalLink',
  'Eye',
  'EyeOff',
  'Flame',
  'Link',
  'ListTree',
  'Maximize2',
  'Minimize2',
])

// 只匹配单条具名导入：[^}]* 防止从文件第一条无关 import 一路跨到 lucide-react，
// 曾因此漏报每条 lucide 导入里的第一个危险图标（如 AdminDataMonitor 的 Eye）。
const IMPORT_RE = /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g

function git(args) {
  return execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true })
}

/**
 * 待扫文件清单。
 * - head 面：`git grep -l` 在 HEAD 树里定位含 lucide-react 的文件，再用 `git cat-file --batch` 一次读回 blob
 * - worktree 面：全部已跟踪文件里筛出 apps/web 与 packages/ui-react 的 ts/tsx
 * - staged 面：只列本次暂存变更。踩过的坑：对每个已跟踪文件都起一次
 *   `git show :file` 会起 2000+ 个子进程，实测 3 分钟还没跑完，pre-commit 直接不可用；
 *   而「新增的危险导入」必然出现在本次变更的文件里，只扫变更集语义完全等价。
 *
 * **范围必须靠前缀判，不能交给 git pathspec**：`git ls-files apps/web -- '*.ts' '*.tsx'`
 * 里两组 pathspec 是「或」关系，实测把 rescue/ 归档件、apps/extension 都扫了进来
 * （2026-12-16 首次生成基线时 385 条里混进 22 条 rescue/、2 条 extension）。
 */
const SCOPE_PREFIXES = ['apps/web/', 'packages/ui-react/']
const SOURCE_RE = /\.(ts|tsx)$/
// 安全图标源文件与 Web 兼容出口的 JSDoc 里有 `import { EyeOff } from 'lucide-react'` 示例文字，
// 不是真实导入；二者是唯一安全实现本身，不纳入危险导入扫描。
const SAFE_SOURCE_FILES = new Set([
  'apps/web/src/components/icons/lucide-safe.tsx',
  'packages/ui-react/src/components/icons/lucide-safe.tsx',
])

function inScope(file) {
  if (file.startsWith('rescue/')) return false
  if (SAFE_SOURCE_FILES.has(file)) return false
  if (!SOURCE_RE.test(file)) return false
  return SCOPE_PREFIXES.some((p) => file.startsWith(p))
}

function listFiles(face) {
  const raw =
    face === 'staged'
      ? git(['diff', '--cached', '--name-only', '--diff-filter=AMR'])
      : face === 'head'
        ? git(['ls-tree', '-r', '--name-only', 'HEAD'])
        : git(['ls-files'])
  return raw
    .split('\n')
    .map((s) => s.trim())
    .filter((f) => f.length > 0 && inScope(f))
}

/**
 * HEAD 面候选文件：先用 `git grep -l` 在 HEAD 树里找含 "lucide-react" 字样的文件，
 * 只对这些文件读 blob。踩过的坑：对全部在册文件逐个 `git show HEAD:<file>` 会起 2000+
 * 个子进程，实测 >3 分钟；改批量 `git cat-file --batch` 一次取回。
 */
function headCandidateFiles() {
  try {
    const raw = git(['grep', '-l', '-F', '-e', 'lucide-react', 'HEAD', '--', 'apps/web', 'packages/ui-react'])
    return raw
      .split('\n')
      .map((s) => s.trim().replace(/^HEAD:/, ''))
      .filter((f) => f.length > 0 && inScope(f))
  } catch {
    return [] // 没有命中时 git grep 返回 1
  }
}

/** 用单个 `git cat-file --batch` 进程读回一批 HEAD blob（返回 file → 文本） */
function readHeadBlobs(files) {
  const map = new Map()
  if (!files.length) return map
  const input = files.map((f) => `HEAD:${f}`).join('\n') + '\n'
  const buf = execFileSync('git', ['cat-file', '--batch'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: ROOT,
    input,
    maxBuffer: 512 * 1024 * 1024,
    windowsHide: true,
  })
  let pos = 0
  for (const f of files) {
    const nl = buf.indexOf(0x0a, pos)
    if (nl < 0) break
    const header = buf.toString('utf8', pos, nl)
    pos = nl + 1
    if (header.endsWith(' missing')) continue
    const size = Number(header.split(' ')[2])
    if (!Number.isFinite(size)) continue
    map.set(f, buf.toString('utf8', pos, pos + size))
    pos += size + 1 // 每个对象后面跟一个换行
  }
  return map
}

/** 读文件内容：staged 走索引 blob，head 走 HEAD blob，worktree 走工作树 */
function readSource(file, face) {
  if (face === 'staged') {
    try {
      return git(['show', `:${file}`])
    } catch {
      return null // 新增未暂存的路径不在索引里
    }
  }
  if (face === 'head') {
    try {
      return git(['show', `HEAD:${file}`])
    } catch {
      return null // HEAD 里已不存在的旧路径
    }
  }
  const abs = resolve(ROOT, file)
  return existsSync(abs) ? readFileSync(abs, 'utf8') : null
}

/** 提取某文件从 lucide-react 具名导入命中的危险图标 */
function hitsOf(source) {
  const hits = new Set()
  IMPORT_RE.lastIndex = 0
  let m
  while ((m = IMPORT_RE.exec(source))) {
    for (const part of m[1].split(',')) {
      const clean = part
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0]
        .trim()
      if (DANGEROUS_ICONS.includes(clean)) hits.add(clean)
    }
  }
  return hits
}

function scan(face) {
  const pairs = []
  if (face === 'head') {
    const blobs = readHeadBlobs(headCandidateFiles())
    for (const [file, src] of blobs) {
      for (const icon of hitsOf(src)) pairs.push(`${file}::${icon}`)
    }
    return pairs.sort()
  }
  for (const file of listFiles(face)) {
    const src = readSource(file, face)
    if (!src) continue
    for (const icon of hitsOf(src)) pairs.push(`${file}::${icon}`)
  }
  return pairs.sort()
}

function loadBaseline() {
  if (!existsSync(BASELINE)) return { pairs: [] }
  return JSON.parse(readFileSync(BASELINE, 'utf8'))
}

const argv = new Set(process.argv.slice(2))
// 判面：--staged ⇒ 索引 blob；--worktree ⇒ 工作树（人工复核）；否则（含 --head）⇒ HEAD blob。
const picked = selectFace({ staged: argv.has('--staged'), worktree: argv.has('--worktree'), def: 'head' })
if (picked.error) {
  console.error(`[lucide-safe-icons] 用法错:${picked.error}`)
  process.exit(2)
}
const face = picked.face

if (argv.has('--write-baseline')) {
  const pairs = scan(face)
  const payload = {
    note:
      'lucide-react 13 个桶优化黑洞图标的历史导入清单（差值棘轮基线）。' +
      '只拦新增；存量收敛后逐条删除，删空即零容忍。生成器: scripts/check-lucide-safe-icons.mjs --write-baseline',
    dangerousIcons: DANGEROUS_ICONS,
    generatedAt: new Date().toISOString().slice(0, 10),
    face,
    count: pairs.length,
    pairs,
  }
  writeFileSync(BASELINE, JSON.stringify(payload, null, 2) + '\n', 'utf8')
  console.log(`[lucide-safe-icons] 基线已写入 ${BASELINE}（${pairs.length} 条）`)
  process.exit(0)
}

if (process.env.HUSKY_SKIP_LUCIDE_SAFE_ICONS === '1') {
  console.log('[lucide-safe-icons] 应急跳过（HUSKY_SKIP_LUCIDE_SAFE_ICONS=1）')
  process.exit(0)
}

const current = scan(face)
const baselineSet = new Set(loadBaseline().pairs)
const added = current.filter((p) => !baselineSet.has(p))
// staged 面只看本次变更文件，基线里没被扫到的存量条目不代表"已修好"，不能算 healed
const healed = face === 'staged' ? [] : [...baselineSet].filter((p) => !current.includes(p))

if (argv.has('--list')) {
  console.log(`[lucide-safe-icons] 面=${face} 当前命中 ${current.length} 条，基线 ${baselineSet.size} 条\n`)
  for (const p of current) console.log(`  ${baselineSet.has(p) ? '存量' : '新增'}  ${p}`)
  if (healed.length) {
    console.log(`\n基线内已不再命中（可摘）${healed.length} 条：`)
    for (const p of healed) console.log(`  ${p}`)
  }
  process.exit(0)
}

if (added.length) {
  console.error('\n[lucide-safe-icons] 发现新增的危险图标导入：\n')
  for (const p of added) console.error(`  - ${p}`)
  console.error(
    '\n修复：把这几个名字改从 \'@/components/icons/lucide-safe\' 导入（内联 SVG，绕开 Next 桶优化）。\n' +
      '理由与生产事故证据见 apps/web/src/components/icons/lucide-safe.tsx 头部。\n',
  )
  process.exit(1)
}

console.log(
  `[lucide-safe-icons] OK：面=${face} 当前 ${current.length} 条全部在基线内，无新增` +
    (healed.length ? `；基线内已不再命中 ${healed.length} 条（可删除）` : ''),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
