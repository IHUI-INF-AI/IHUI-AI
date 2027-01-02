// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
//
// 液态玻璃 / 静止态半透明底区间守门(2027-01-02 立):
// 立因(真实生产阻断): web 构建 prebuild 跑 scripts/check-no-glass.mjs 全量硬门,但推送接收端
// (scripts/lib/push-gate-check.mjs)此前没有这道门 —— 提交 63337f8880 在总管记忆/工具包面板写了
// bg-master-soft/40|50|60(静止态半透明底),push-gate 放行、部署构建才失败,生产部署被阻断
// 并触发「生产环境部署失败」告警。本模块把同一份判据(scripts/lib/no-glass-scan.mjs)做成
// 推送接收端可用的区间守门:只审本次改动新增/改写行,存量历史违规不误伤、不挡正常提交。
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isExcludedDirName } from './lib/exclude-dirs.mjs'
import {
  scanSurfaceAlpha,
  stripComments,
  RULES,
  SCAN_ROOTS,
  EXTRA_FILES,
  EXT,
  isTestFile,
} from './lib/no-glass-scan.mjs'

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

function git(root, args, env) {
  return spawnSync('git', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: root,
    env,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
    maxBuffer: 64 * 1024 * 1024,
  })
}

function parseAddedLineSet(diff) {
  const added = new Set()
  let cur = 0
  for (const line of String(diff || '').split('\n')) {
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line)
    if (h) {
      cur = Number(h[1])
      continue
    }
    if (line.startsWith('+++') || line.startsWith('---')) continue
    if (line.startsWith('+')) {
      added.add(cur)
      cur++
    } else if (line.startsWith(' ')) {
      cur++
    }
  }
  return added
}

/** 与 scripts/lib/no-glass-scan.mjs 的 collectEntries 同口径:哪些路径属于产品面扫描射程 */
function inNoGlassScope(rel) {
  if (EXTRA_FILES.includes(rel)) return true
  return SCAN_ROOTS.some((r) => rel === r || rel.startsWith(`${r}/`))
}

/**
 * @param {{root?:string, base:string, target:string, only?:string[]|string|null, env?:NodeJS.ProcessEnv}} opts
 * @returns {{ok:boolean, violations:string[], scanned:number, error:string|null}}
 */
export function checkNoGlassRange({
  root = process.cwd(),
  base,
  target,
  only = null,
  env = process.env,
}) {
  const violations = []
  let candidates
  if (only) {
    candidates = Array.isArray(only) ? only : [only]
  } else {
    const r = git(root, ['diff', '--name-only', '--diff-filter=ACMR', '--no-renames', base, target, '--'], env)
    if (r.status !== 0) {
      return {
        ok: false,
        violations,
        scanned: 0,
        error: `取不到改动清单:${String(r.stderr || r.stdout || r.status).trim().slice(0, 160)}`,
      }
    }
    candidates = String(r.stdout || '').split(/\r?\n/)
  }
  const files = [...new Set(candidates.map((p) => String(p).replace(/\\/g, '/').trim()).filter(Boolean))]
    .filter((p) => EXT.test(p))
    .filter((p) => !p.split('/').some((seg) => isExcludedDirName(seg)))
    .filter((p) => !isTestFile(p))
    .filter((p) => inNoGlassScope(p))
  if (files.length === 0) return { ok: true, violations, scanned: 0, error: null }

  const effectiveBase = base === 'EMPTY' ? EMPTY_TREE : base
  const entries = []
  const addedByFile = new Map()
  for (const file of files) {
    const show = git(root, ['show', `${target}:${file}`], env)
    if (show.status !== 0) {
      return {
        ok: false,
        violations,
        scanned: files.length,
        error: `取不到目标文件 ${file}:${String(show.stderr || show.status).trim().slice(0, 120)}`,
      }
    }
    const targetText = String(show.stdout || '').replace(/\r\n/g, '\n')
    let added
    if (effectiveBase === EMPTY_TREE) {
      added = new Set(Array.from({ length: targetText.split('\n').length }, (_, i) => i + 1))
    } else {
      const diff = git(
        root,
        ['diff', '--unified=0', '--no-color', '--no-ext-diff', effectiveBase, target, '--', file],
        env,
      )
      if (diff.status !== 0) {
        return {
          ok: false,
          violations,
          scanned: files.length,
          error: `取不到区间差异 ${file}:${String(diff.stderr || diff.status).trim().slice(0, 120)}`,
        }
      }
      added = parseAddedLineSet(diff.stdout)
    }
    if (added.size === 0) continue
    addedByFile.set(file, added)
    entries.push({ file, rel: file, source: targetText, raw: stripComments(targetText) })
  }
  if (entries.length === 0) return { ok: true, violations, scanned: files.length, error: null }

  const all = []
  // ① 模糊/玻璃规则(RULES):与 scanNoGlass 同一表同一写法
  for (const { rel, raw } of entries) {
    const lines = raw.split('\n')
    lines.forEach((line, index) => {
      for (const rule of RULES) {
        if (rule.re.test(line)) {
          all.push(`${rel}:${index + 1} [${rule.name}] ${line.trim().slice(0, 140)}`)
        }
      }
    })
  }
  // ② 结构面/静止态半透明底等全部内容扫描族:复用 scanSurfaceAlpha 单源(entries 只喂改动文件)
  let surface
  try {
    surface = scanSurfaceAlpha(root, entries)
  } catch (e) {
    return {
      ok: false,
      violations,
      scanned: files.length,
      error: `半透明底扫描异常:${String((e && e.message) || e).slice(0, 160)}`,
    }
  }
  all.push(...surface)

  for (const v of all) {
    const m = /^(.+?):(\d+) \[/.exec(v)
    if (!m) continue
    const rel = m[1]
    const lineNo = Number(m[2])
    const added = addedByFile.get(rel)
    if (!added || !added.has(lineNo)) continue
    violations.push(v)
  }
  return { ok: violations.length === 0, violations, scanned: files.length, error: null }
}

function parseCliArgs(argv) {
  const out = { root: process.cwd(), rev: '', base: '', only: '' }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--root') out.root = argv[++i] || out.root
    else if (a === '--rev') out.rev = argv[++i] || ''
    else if (a === '--base') out.base = argv[++i] || ''
    else if (a === '--only') out.only = argv[++i] || ''
  }
  return out
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2))
  const target = args.rev || 'HEAD'
  let base = args.base
  if (!base) {
    const p = git(args.root, ['rev-parse', `${target}^`], process.env)
    base = p.status === 0 ? String(p.stdout || '').trim() : EMPTY_TREE
  }
  const r = checkNoGlassRange({
    root: args.root,
    base,
    target,
    only: args.only || null,
    env: process.env,
  })
  if (r.error) {
    console.error(`❌ 液态玻璃/半透明底区间守门未判定:${r.error}`)
    process.exit(2)
  }
  if (!r.ok) {
    console.error(`❌ 液态玻璃/半透明底区间守门失败：本次改动新增 ${r.violations.length} 处违规`)
    for (const v of r.violations) console.error(`  ${v}`)
    process.exit(1)
  }
  console.log(`✅ 液态玻璃/半透明底区间守门通过（扫描 ${r.scanned} 个改动文件）`)
}

const isDirectRun = (() => {
  try {
    return realpathSync(process.argv[1] || '') === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()
if (isDirectRun) await main()
