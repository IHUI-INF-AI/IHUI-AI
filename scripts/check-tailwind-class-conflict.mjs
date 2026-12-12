#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * Tailwind 同元素 size 类冲突守门(AGENTS.md 第 4 节派生规则)
 *
 * 根因(2026-07-21 M-64 类问题):JSX className 用模板字符串拼接时,基类
 * (e.g. `h-4 w-1.5`) 和三元条件分支(e.g. `${isActive ? '' : 'h-2 w-2'}`)
 * 会同时出现在 DOM 节点的 className 上。Tailwind 把同属性 utility 按源序
 * 排(`.h-4` 在 `.h-2` 之后,`.w-2` 在 `.w-1.5` 之后),后定义者获胜 →
 * 条件分支的 size 永远不生效,base 的 size 一直占主导,UI 与设计意图脱节。
 *
 * 正确写法:按 isX 分两套完整 className(分支互斥,DOM 上只出现一套)
 *   className={isActive ? 'h-4 w-1.5 ...' : 'h-2 w-2 ...'}
 * 错误写法(本守门要拦的):
 *   className={`h-4 w-1.5 ... ${isActive ? '' : 'h-2 w-2 ...'}`}
 *
 * 检测算法:
 *   1. className={...} 值是模板字面量(backticks) → 进入检查
 *   2. 提取 BASE = 模板字面量中 `${...}` 之外的字面文本
 *   3. 提取 BRANCHES = `${...}` 内所有字符串字面量(纯文字部分)
 *   4. 若 BASE 含 h-X 且任一 BRANCH 含 h-Y(X≠Y),或 BASE 含 w-X 且任一
 *      BRANCH 含 w-Y(X≠Y)→ CONFLICT
 *   5. 同一 BASE 多个 h 值 / BRANCH 多个 h 值不算冲突(用户可能就是想覆盖)
 *
 * 豁免(行内注释):
 *   // tailwind-class-conflict-allow  → 跳过该行
 *   /* tailwind-class-conflict-allow *\/  → 跳过该行
 *
 * 跳过场景:
 *   - className 是纯字符串("..."  或  '...'  无 backticks)
 *   - className 是纯三元 cond ? 'a' : 'b'(无模板字面量,分支互斥天然安全)
 *   - className 是 cn(...) 函数调用(无法静态分析,放过)
 *   - className 是变量引用(同上)
 *   - 纯注释行(说明规则)
 *   - 数值 size 类只在 BASE 或只在 BRANCH 出现(单边,无冲突)
 *
 * 用法:
 *   node scripts/check-tailwind-class-conflict.mjs --staged   (pre-commit, 阻塞)
 *   node scripts/check-tailwind-class-conflict.mjs             (全量扫描, exit 0)
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { isExcludedDirName } from './lib/exclude-dirs.mjs'
import { catBatch, gitRaw } from './lib/face-reader.mjs'

const ROOT = process.cwd()
const isStaged = process.argv.includes('--staged')

const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

const EXCLUDE_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.turbo',
  'dist',
  'build',
  '.worktrees',
  '.venv',
  'tests',
  '__tests__',
])

const SCAN_EXTS = ['.ts', '.tsx', '.js', '.jsx']

// Tailwind 标准数值 size 类(2.5% 步进 + 整数 + px)
const SIZE_VALUES =
  '(?:0\\.5|1|1\\.5|2|2\\.5|3|3\\.5|4|5|6|7|8|9|10|11|12|14|16|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96|px)'
// 静态 h-X / w-X(不含 hover:/group-hover:/focus: 等状态变体)
const H_STATIC_RE = new RegExp(`\\bh-(${SIZE_VALUES})\\b`, 'g')
const W_STATIC_RE = new RegExp(`\\bw-(${SIZE_VALUES})\\b`, 'g')

/**
 * 从文本中提取所有唯一的 h-X / w-X 数值
 */
function extractHValues(text) {
  return [...new Set([...text.matchAll(H_STATIC_RE)].map((m) => m[1]))]
}
function extractWValues(text) {
  return [...new Set([...text.matchAll(W_STATIC_RE)].map((m) => m[1]))]
}

/**
 * 解析 className 表达式,返回 { base, branches }
 * - 不是模板字面量 → 返回 null(无需检查)
 * - 是模板字面量 → 返回 BASE 文本(去除所有 ${...} 后拼接)与 BRANCHES 数组
 *   (每个 branch 是 `${...}` 内出现的字符串字面量)
 *
 * 例:
 *   "`h-4 w-1.5 ${x ? '' : 'h-2 w-2 bg-red'}`" →
 *   { base: "h-4 w-1.5 ", branches: ["", "h-2 w-2 bg-red"] }
 */
function parseTemplateClassName(expr) {
  // 必须是 backtick 包围
  if (!/^`[\s\S]*`$/.test(expr.trim())) return null
  // 去掉首尾 backtick
  const body = expr.trim().slice(1, -1)

  let base = ''
  const branches = []
  let i = 0
  while (i < body.length) {
    if (body[i] === '$' && body[i + 1] === '{') {
      // 找到匹配的 }
      let depth = 1
      let j = i + 2
      while (j < body.length && depth > 0) {
        if (body[j] === '{') depth++
        else if (body[j] === '}') depth--
        if (depth > 0) j++
      }
      const exprBody = body.slice(i + 2, j)
      // 提取表达式中所有字符串字面量(单/双引号)
      const strs = exprBody.match(/'([^'\\]*(?:\\.[^'\\]*)*)'|"([^"\\]*(?:\\.[^"\\]*)*)"/g) || []
      for (const s of strs) {
        const unq = s.slice(1, -1)
        if (unq) branches.push(unq)
      }
      i = j + 1
    } else {
      base += body[i]
      i++
    }
  }
  return { base, branches }
}

function collectFiles(dir, result = []) {
  if (!existsSync(dir)) return result
  // EPERM/EBUSY 兜底(2026-12-07):`.pytest_cache` / `data/scan-profiles/**` 被运行中进程
  // 锁住时旧实现 readdirSync 抛错让整门崩。这些目录不是源码,读不到即跳过。
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return result
  }
  for (const entry of entries) {
    if (EXCLUDE_DIRS.has(entry)) continue
    // pnpm 构建临时目录(dist.__building__<pid>)随构建起落:枚举到、读正文前就被 rename 掉,
    // 旧实现 readFileSync 直接 ENOENT 让整门崩(2026-12-13 全量档实测)。临时产物不是源码,跳过。
    if (/^dist\.__building__/.test(entry)) continue
    const full = join(dir, entry)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      collectFiles(full, result)
    } else if (SCAN_EXTS.some((e) => entry.endsWith(e))) {
      result.push(full)
    }
  }
  return result
}

function getStagedAddedLines() {
  const result = new Map()
  let output
  try {
    // 2026-10-26 G-54:git 派生收口到 face-reader(-U0 diff 文本解析路径;原 maxBuffer 50MB 小于层默认 64MB,不必再传)
    output = gitRaw(['diff', '--cached', '-U0', '--diff-filter=ACM', '--no-color'], ROOT)
  } catch {
    return result
  }
  if (!output) return result
  let curFile = null
  let curLine = 0
  for (const raw of output.split('\n')) {
    // 修复:`+++ b/path` 是 git diff 输出中的独立行(紧跟 `diff --git` 后),
    // 必须单独判断;原先错误地放在 `diff --git` 块内匹配,导致 `diff --git`
    // 行上匹配不到 `+++`(它在 `+++ b/...` 独立行上),curFile 始终为 null,
    // addedLinesMap 始终为空 → staged 模式永远"暂存区无变更"跳过,即使有违规。
    if (raw.startsWith('+++ b/')) {
      const m = raw.match(/^\+\+\+\s+b\/(.+)$/)
      curFile = m ? join(ROOT, m[1]) : null
      curLine = 0
      continue
    }
    if (raw.startsWith('diff --git')) {
      // `diff --git a/x b/x` 仅作分隔符,文件路径在下一行 `+++ b/` 上
      curFile = null
      curLine = 0
      continue
    }
    if (raw.startsWith('@@')) {
      const m = raw.match(/@@\s+-\d+(?:,\d+)?\s+\+(\d+)(?:,(\d+))?\s+@@/)
      curLine = m ? parseInt(m[1], 10) : 0
      continue
    }
    if (curFile && curLine > 0) {
      if (raw.startsWith('+') && !raw.startsWith('+++')) {
        if (!result.has(curFile)) result.set(curFile, new Set())
        result.get(curFile).add(curLine)
        curLine++
      } else if (raw.startsWith('-') && !raw.startsWith('---')) {
        // 删除行不推进
      } else {
        curLine++
      }
    }
  }
  return result
}

function getStagedFiles() {
  try {
    // 2026-10-26 G-54:git 派生收口到 face-reader(staged 清单)
    const output = gitRaw(['diff', '--cached', '--name-only', '--diff-filter=ACM'], ROOT)
    return output
      .split('\n')
      .filter(Boolean)
      .filter((f) => SCAN_EXTS.some((e) => f.endsWith(e)))
      .filter((f) => !EXCLUDE_DIRS.has(f.split('/')[0]) && !isExcludedDirName(f.split('/')[0]))
      .map((f) => join(ROOT, f))
  } catch {
    return []
  }
}

console.log(
  `${C.cyan}${C.bold}[Tailwind class 冲突守门] 扫描 className 模板字面量 BASE/BRANCH 尺寸类冲突...${C.reset}`,
)
console.log(
  `${C.dim}规则: BASE 含 h-X 且 BRANCH 含 h-Y(X≠Y) 或 w 同理 → 报冲突(AGENTS.md 第 4 节 + M-64 落地)${C.reset}`,
)
console.log(
  `${C.dim}豁免: 行内 // tailwind-class-conflict-allow | 纯三元 | 纯字符串 | cn() 调用${C.reset}`,
)
console.log(
  `${C.dim}模式: ${isStaged ? 'staged (新增违规阻塞 commit)' : '全量 (warn-only, exit 0)'}${C.reset}`,
)
console.log('')

let files = []
let addedLinesMap = new Map()

if (isStaged) {
  addedLinesMap = getStagedAddedLines()
  files = getStagedFiles().filter((f) => addedLinesMap.has(f))
  if (files.length === 0) {
    console.log(`${C.green}✅ 暂存区无 .ts/.tsx/.js/.jsx 变更,跳过${C.reset}`)
    process.exit(0)
  }
} else {
  for (const sub of ['apps', 'packages']) {
    files = files.concat(collectFiles(join(ROOT, sub)))
  }
}

let totalViolations = 0
const fileReports = []

// 清单与内容同面:--staged 的正文读索引 blob(与 addedLinesMap 的 diff 同源),不读工作树。
let stagedSources = null
if (isStaged) {
  try {
    const rels = files.map((f) => relative(ROOT, f).replace(/\\/g, '/'))
    stagedSources = catBatch(ROOT, rels.map((r) => `:${r}`))
  } catch (e) {
    console.error(`⚠️  索引 blob 取不到,无法判定:${e?.message ?? e}`)
    process.exit(2)
  }
}

for (const file of files) {
  const rel = relative(ROOT, file).replace(/\\/g, '/')
  let src
  if (isStaged) {
    src = stagedSources.get(`:${rel}`)
    if (src === null || src === undefined) {
      console.error(`⚠️  索引里取不到 ${rel},无法判定`)
      process.exit(2)
    }
  } else {
    // 并发构建会把刚枚举到的文件 rename 走(ENOENT/ENOTDIR):那是构建临时物不是源码,
    // 跳过并如实报数;其余读失败仍按未判定退出,不拿"跳过"冒充"判过"。
    try {
      src = readFileSync(file, 'utf8')
    } catch (e) {
      if (e?.code === 'ENOENT' || e?.code === 'ENOTDIR') {
        console.log(`${C.dim}⚠️  跳过并发构建中被移走的文件 ${rel}${C.reset}`)
        continue
      }
      console.error(`⚠️  ${rel} 读取失败,无法判定:${e?.message ?? e}`)
      process.exit(2)
    }
  }
  const lines = src.split('\n')
  lines._file = file // 给 findTemplateClassNames 用
  const findings = []

  // 单行扫描(本守门关心同一行内的 className,跨行模板字面量放过)
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx]
    const lineNumber = idx + 1
    if (isStaged) {
      const allowed = addedLinesMap.get(file)
      if (!allowed || !allowed.has(lineNumber)) continue
    }
    // 纯注释行跳过
    const trimmed = line.trim()
    if (/^(\/\/|\/\*|\*)/.test(trimmed)) continue
    // 行内豁免注释(同一行)
    if (/tailwind-class-conflict-allow/.test(line)) continue
    // 上方一行豁免注释(<span\n// tailwind-class-conflict-allow\nclassName={...} 形式)
    if (idx > 0 && /tailwind-class-conflict-allow/.test(lines[idx - 1])) continue

    // 找 className={`...`} 表达式
    const re = /className=\{`([^`]*)`\}/g
    let m
    while ((m = re.exec(line)) !== null) {
      const inner = m[1]
      const parsed = parseTemplateClassName('`' + inner + '`')
      if (!parsed) continue
      const { base, branches } = parsed
      const baseH = extractHValues(base)
      const baseW = extractWValues(base)
      const branchH = branches.flatMap((b) => extractHValues(b))
      const branchW = branches.flatMap((b) => extractWValues(b))

      const conflicts = []
      if (baseH.length > 0 && branchH.length > 0) {
        const bSet = new Set(baseH)
        const brSet = new Set(branchH)
        const both = [...bSet, ...brSet]
        const onlyBase = both.filter((v, i) => bSet.has(v) && !brSet.has(v) && i < bSet.size)
        const onlyBranch = both.filter((v) => !bSet.has(v) && brSet.has(v))
        if (onlyBase.length > 0 || onlyBranch.length > 0) {
          conflicts.push({
            axis: 'h',
            baseValues: baseH,
            branchValues: branchH,
          })
        }
      }
      if (baseW.length > 0 && branchW.length > 0) {
        const bSet = new Set(baseW)
        const brSet = new Set(branchW)
        const onlyBase = [...bSet].filter((v) => !brSet.has(v))
        const onlyBranch = [...brSet].filter((v) => !bSet.has(v))
        if (onlyBase.length > 0 || onlyBranch.length > 0) {
          conflicts.push({
            axis: 'w',
            baseValues: baseW,
            branchValues: branchW,
          })
        }
      }

      if (conflicts.length > 0) {
        findings.push({
          line: lineNumber,
          col: m.index + 1,
          snippet: line.trim().slice(0, 160),
          conflicts,
        })
        totalViolations += conflicts.length
      }
    }
  }

  if (findings.length > 0) {
    fileReports.push({ file: relative(ROOT, file), findings })
  }
}

console.log(`${C.bold}扫描结果:${C.reset}`)
console.log(`  扫描文件: ${files.length} 个`)
console.log(`  违规数:   ${totalViolations} 处`)
console.log('')

if (totalViolations === 0) {
  console.log(`${C.green}${C.bold}✅ Tailwind class 冲突守门通过${C.reset}`)
  process.exit(0)
}

console.log(`${C.red}${C.bold}❌ 发现 ${totalViolations} 处违规:${C.reset}`)
console.log('')
for (const { file, findings } of fileReports) {
  console.log(`${C.red}${file}${C.reset}`)
  for (const f of findings) {
    const conflictDesc = f.conflicts
      .map((c) => `[${c.axis}] base=[${c.baseValues.join(',')}] branch=[${c.branchValues.join(',')}]`)
      .join(' ')
    console.log(
      `  ${C.dim}行 ${f.line}:${f.col}${C.reset} ${C.red}${conflictDesc}${C.reset}`,
    )
    console.log(`    ${C.dim}${f.snippet}${C.reset}`)
  }
  console.log('')
}
console.log(`${C.dim}修复方法:${C.reset}`)
console.log(
  `  1. 改用顶层三元 className={cond ? 'class1' : 'class2'}(分支互斥,DOM 上只一套)`,
)
console.log(
  `  2. 共享 class 提取为常量: const base = 'rounded-full ...'; className={cond ? \`\${base} h-4\` : \`\${base} h-2\`}`,
)
console.log(
  `  3. 确认是合法覆盖模式时,加行内豁免: // tailwind-class-conflict-allow`,
)
console.log(
  `  4. 详细规则见 AGENTS.md 第 4 节"前端 UI 约束" + M-64 commit message`,
)
console.log('')

if (isStaged) {
  console.log(`${C.red}${C.bold}❌ Tailwind class 冲突守门失败 — 提交已阻止${C.reset}`)
  process.exit(1)
} else {
  console.log(`${C.yellow}${C.bold}⚠️  全量模式仅警告(exit 0)${C.reset}`)
  process.exit(0)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
