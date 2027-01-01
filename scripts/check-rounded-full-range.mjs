#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// 容器圆角区间守门：只拦本次改动新增/改写的胶囊/正圆容器违规，复用
// lib/rounded-full-rules.mjs 的唯一规则表，供推送接收端、对象空间落地与区间复验共用。
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isExcludedDirName } from './lib/exclude-dirs.mjs'
import {
  VIOLATION_PATTERNS,
  isExempt,
  isCssExempt,
} from './lib/rounded-full-rules.mjs'

const SCAN_EXTS = ['.ts', '.tsx', '.js', '.jsx', '.css', '.scss']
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

function isTestPath(p) {
  return /(^|\/)(tests?|__tests__|e2e)(\/|$)/.test(p) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(p)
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

/**
 * @param {{root?:string, base:string, target:string, only?:string[]|string|null, env?:NodeJS.ProcessEnv}} opts
 * @returns {{ok:boolean, violations:Array, scanned:number, error:string|null}}
 */
export function checkRoundedFullRange({
  root = process.cwd(),
  base,
  target,
  only = null,
  env = process.env,
} = {}) {
  const violations = []
  if (!base || !target) {
    return { ok: false, violations, scanned: 0, error: '缺少 base/target 修订' }
  }
  let candidates
  if (Array.isArray(only)) {
    candidates = only
  } else if (typeof only === 'string' && only.trim()) {
    candidates = only.split(/[;\n]/).map((s) => s.trim())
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
    .filter((p) => SCAN_EXTS.some((e) => p.endsWith(e)))
    .filter((p) => !p.split('/').some((seg) => isExcludedDirName(seg)))
    .filter((p) => !isTestPath(p))
  if (files.length === 0) return { ok: true, violations, scanned: 0, error: null }

  const effectiveBase = base === 'EMPTY' ? EMPTY_TREE : base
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
    const lines = targetText.split('\n')
    for (const lineNo of added) {
      const idx = lineNo - 1
      const line = lines[idx]
      if (line === undefined) continue
      if (isExempt(line, file, lines, idx)) continue
      if (isCssExempt(lines, idx, file)) continue
      for (const { re, label } of VIOLATION_PATTERNS) {
        const m = re.exec(line)
        if (!m) continue
        violations.push({
          file,
          line: lineNo,
          col: m.index + 1,
          label,
          snippet: line.trim().slice(0, 160),
        })
        break
      }
    }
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
  const r = checkRoundedFullRange({
    root: args.root,
    base,
    target,
    only: args.only || null,
    env: process.env,
  })
  if (r.error) {
    console.error(`❌ 容器圆角区间守门未判定:${r.error}`)
    process.exit(2)
  }
  if (!r.ok) {
    console.error(`❌ 容器圆角区间守门失败：本次改动新增 ${r.violations.length} 处胶囊/正圆容器违规`)
    for (const v of r.violations) {
      console.error(`  ${v.file}:${v.line}:${v.col} [${v.label}] ${v.snippet}`)
    }
    process.exit(1)
  }
  console.log(`✅ 容器圆角区间守门通过（扫描 ${r.scanned} 个改动文件）`)
}

const isDirectRun = (() => {
  try {
    return realpathSync(process.argv[1] || '') === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()
if (isDirectRun) await main()
