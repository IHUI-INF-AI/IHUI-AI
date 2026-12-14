#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
//
// 预构建门：改动里被删除的导出，如果还有别的模块在 import，next build 必挂。
//
// 立因（2026-12-15）：821ce9598ee 用旧快照整文件覆盖 unit-workbench-shared.ts，
// 把 ffce40c4c27 刚补的 TAB_ITEMS 冲掉，而 unit-workbench.tsx 仍在 import 它。
// next build 直接 "The export TAB_ITEMS was not found"，连挂十余轮、线上停 3 小时。
//
// 判据口径（重要）：部署循环构建的是**工作树**，不是某个提交树。文件可能已被某次提交删除、
// 又被重建为「已暂存未提交」，拿提交树比对会误拦（实测 12-15 12 条假阳性全是这个成因）。
// 故默认 `--to WORKTREE`：旧版取 from 提交，新版取磁盘现状；要复盘历史提交对再显式传 --to <sha>。
//
// 用法：
//   node scripts/ops/export-removal-guard.mjs --from <sha> [--to <sha>|--to WORKTREE] [--json]
//   node scripts/ops/export-removal-guard.mjs --self-test
// 退出码：0 通过 / 1 命中违规 / 2 无法判断（from 无效等，调用方按通过处理）
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const args = process.argv.slice(2)
function arg(name, dflt = '') {
  const i = args.indexOf('--' + name)
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : dflt
}
const has = (name) => args.includes('--' + name)

const REPO = arg('repo', 'D:\\IHUI-AI')
const FROM = arg('from', '')
const TO = arg('to', 'WORKTREE')
const WORKTREE = TO === 'WORKTREE' || TO === ''
const JSONOUT = has('json')
const INCLUDE_TESTS = has('include-tests')

const ROOTS = ['apps/web/src', 'apps/web/app', 'packages']
const EXT = new Set(['.ts', '.tsx'])
const SKIP = /(^|\/)(node_modules|\.next[^/]*|dist|\.turbo|coverage|\.git|out|\.worktree-trash|\.tmp)(\/|$)/
const TESTY = /(^|\/)(__tests__|__mocks__)(\/|$)|\.(test|spec)\.(ts|tsx)$/
const MAX_FILE_BYTES = 512 * 1024

function git(a) {
  const r = spawnSync('git', ['--no-optional-locks', '-C', REPO, ...a], {
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
  })
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim(), status: r.status }
}

const EXPORT_DECL = /\bexport\s+(?:declare\s+)?(?:async\s+)?(const|let|var|function|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/g
const EXPORT_LIST = /\bexport\s*(?:type\s*)?\{([^}]*)\}/g
const EXPORT_STAR = /\bexport\s*\*\s*(?:as\s+[\w$]+\s*)?from\b/

function exportsOf(src) {
  const s = new Set()
  if (!src) return s
  for (const m of src.matchAll(EXPORT_DECL)) s.add(m[2])
  for (const m of src.matchAll(EXPORT_LIST)) {
    for (const part of m[1].split(',')) {
      const t = part.trim().replace(/^type\s+/, '')
      if (!t) continue
      const base = t.split(/\s+as\s+/)[0].trim()
      if (/^[A-Za-z_$][\w$]*$/.test(base)) s.add(base)
    }
  }
  return s
}

function stripExt(p) {
  return p.replace(/\.(tsx?|mts|cts)$/, '')
}
function stripIndex(p) {
  return p.replace(/\/index$/, '')
}

function walk(dir, out) {
  let ents
  try {
    ents = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of ents) {
    const p = path.join(dir, e.name)
    const rel = path.relative(REPO, p).replace(/\\/g, '/')
    if (SKIP.test(rel)) continue
    if (!INCLUDE_TESTS && TESTY.test(rel)) continue
    if (e.isDirectory()) {
      walk(p, out)
      continue
    }
    if (!EXT.has(path.extname(e.name))) continue
    let st
    try {
      st = fs.statSync(p)
    } catch {
      continue
    }
    if (st.size > MAX_FILE_BYTES) continue
    let src
    try {
      src = fs.readFileSync(p, 'utf8')
    } catch {
      continue
    }
    if (!src.includes('from ')) continue
    const imports = []
    for (const m of src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      const names = new Set()
      for (const part of m[1].split(',')) {
        const t = part.trim().replace(/^type\s+/, '')
        if (!t) continue
        const base = t.split(/\s+as\s+/)[0].trim()
        if (/^[A-Za-z_$][\w$]*$/.test(base)) names.add(base)
      }
      if (names.size) imports.push({ spec: m[2], names })
    }
    if (imports.length) out.push({ file: rel, imports })
  }
}

function buildIndex() {
  const out = []
  for (const r of ROOTS) {
    const abs = path.join(REPO, r)
    if (fs.existsSync(abs)) walk(abs, out)
  }
  return out
}

// 只承认可证明的解析：相对路径、@/ → apps/web/src、@ihui/<pkg>[/rest] → packages/<pkg>/src[/rest]。
// 解析不出来一律不算违规（宁可少报，不可误拦部署）。
function resolveTo(importerRel, spec, moduleNoExt) {
  const target = stripIndex(moduleNoExt)
  const hit = (base) => base === moduleNoExt || base === target

  if (spec.startsWith('.')) {
    const base = path.posix.normalize(path.posix.join(path.posix.dirname(importerRel), spec))
    return hit(base)
  }
  if (spec.startsWith('@/')) {
    return hit(path.posix.normalize('apps/web/src/' + spec.slice(2)))
  }
  const m = spec.match(/^@ihui\/([^/]+)(?:\/(.+))?$/)
  if (m) {
    const pkg = m[1]
    const rest = m[2] || 'index'
    const pkgDir = path.join(REPO, 'packages', pkg)
    if (!fs.existsSync(pkgDir)) return false
    for (const prefix of ['src/', '']) {
      if (hit(path.posix.normalize('packages/' + pkg + '/' + prefix + rest))) return true
    }
  }
  return false
}

function changedFiles(from, to) {
  const wt = to === 'WORKTREE' || !to
  const spec = ['diff', '--name-status', '--no-renames', from]
  if (!wt) spec.push(to)
  spec.push('--', '*.ts', '*.tsx')
  const r = git(spec)
  if (!r.ok) return null
  return r.out
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => {
      const parts = l.split('\t')
      return { status: parts[0], file: parts.slice(1).join('\t') }
    })
    .filter((x) => x.file && EXT.has(path.extname(x.file)))
}

function newContent(file, status, to) {
  if (status === 'D') return ''
  if (to === 'WORKTREE' || !to) {
    const abs = path.join(REPO, file)
    try {
      return fs.readFileSync(abs, 'utf8')
    } catch {
      return ''
    }
  }
  const r = git(['show', to + ':' + file])
  return r.ok ? r.out : ''
}

function run(from, to) {
  if (!from) return { error: 'missing --from' }
  const wt = to === 'WORKTREE' || !to
  const files = changedFiles(from, to)
  if (!files) return { error: 'git diff failed (invalid --from ?)' }

  const candidates = files.filter(
    (f) => f.status !== 'A' && ROOTS.some((r) => f.file.startsWith(r + '/')) && !SKIP.test(f.file),
  )

  let index = null
  const violations = []
  let removedTotal = 0
  let scanned = 0
  let skippedStar = 0

  for (const f of candidates) {
    const oldR = git(['show', from + ':' + f.file])
    if (!oldR.ok) continue // 旧版不存在，无「删除导出」可言
    const oldSet = exportsOf(oldR.out)
    const nowSrc = newContent(f.file, f.status, to)
    // export * 会把名字转出去，静态不可判 —— 保守跳过，避免误拦
    if (EXPORT_STAR.test(nowSrc)) {
      skippedStar++
      continue
    }
    const newSet = exportsOf(nowSrc)
    const removed = [...oldSet].filter((x) => !newSet.has(x))
    if (!removed.length) continue
    scanned++
    removedTotal += removed.length
    if (!index) index = buildIndex()
    const moduleNoExt = stripExt(f.file)
    for (const name of removed) {
      for (const imp of index) {
        if (imp.file === f.file) continue
        for (const im of imp.imports) {
          if (!im.names.has(name)) continue
          if (!resolveTo(imp.file, im.spec, moduleNoExt)) continue
          violations.push({ file: f.file, name, importer: imp.file, spec: im.spec })
        }
      }
    }
  }

  return {
    mode: wt ? 'worktree' : 'commit',
    from,
    to: wt ? 'WORKTREE' : to,
    changed: files.length,
    candidates: candidates.length,
    scanned,
    skippedStar,
    removedTotal,
    violations,
    indexSize: index ? index.length : 0,
  }
}

function selfTest() {
  const cases = [
    { from: 'ffce40c4c27', to: '821ce9598ee', wantName: 'TAB_ITEMS', why: '历史事故：整文件覆盖冲掉导出' },
    { from: '408f771beffa', to: '408f771beffa', wantName: null, why: '同一提交应零违规' },
  ]
  let pass = 0
  for (const c of cases) {
    const r = run(c.from, c.to)
    if (r.error) {
      console.log('FAIL ' + c.why + ' → ' + r.error)
      continue
    }
    const hit = c.wantName ? r.violations.some((v) => v.name === c.wantName) : r.violations.length === 0
    if (hit) pass++
    console.log(
      (hit ? 'PASS' : 'FAIL') +
        ' ' +
        c.why +
        ' → violations=' +
        r.violations.length +
        (r.violations[0] ? ' 首个: ' + r.violations[0].name + ' @ ' + r.violations[0].file + ' ← ' + r.violations[0].importer : ''),
    )
  }
  console.log('self-test ' + pass + '/' + cases.length)
  return pass === cases.length ? 0 : 1
}

if (has('self-test')) process.exit(selfTest())

const r = run(FROM, TO)
if (r.error) {
  process.stdout.write(JSONOUT ? JSON.stringify({ ok: false, error: r.error }) + '\n' : 'GUARD_ERROR ' + r.error + '\n')
  process.exit(2)
}
r.ok = r.violations.length === 0
if (JSONOUT) {
  process.stdout.write(JSON.stringify(r) + '\n')
} else {
  console.log(
    'GUARD mode=' + r.mode + ' from=' + r.from.slice(0, 8) + ' to=' + String(r.to).slice(0, 8) +
      ' changed=' + r.changed + ' scanned=' + r.scanned + ' star=' + r.skippedStar +
      ' removed=' + r.removedTotal + ' violations=' + r.violations.length,
  )
  for (const v of r.violations) {
    console.log('VIOLATION name=' + v.name + ' file=' + v.file + ' importer=' + v.importer + ' spec=' + v.spec)
  }
}
process.exit(r.ok ? 0 : 1)