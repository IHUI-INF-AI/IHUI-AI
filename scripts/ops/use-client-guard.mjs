#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { makeArgHas } from '../lib/script-utils.mjs'

// use-client-guard.mjs — 'use client' 位置门（2026-12-15 立）
//
// 立因：当天 models-section.tsx / timeline-event.tsx 把 'use client' 写在 import 之后，
// Next 判成服务端组件，引用 useState 直接构建失败；这类错误要烧掉一整轮 3 分钟构建才暴露。
// 本门在构建前秒级扫 apps/web，指令前面只要出现任何非注释语句（import/表达式）即判违规。
//
// 用法：
//   node scripts/ops/use-client-guard.mjs [--repo <路径>] [--json]
//   node scripts/ops/use-client-guard.mjs --self-test
// 退出码：0 通过；1 有违规；2 参数/自检失败。
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { flagLookup } from '../lib/flag-value.mjs'

const argv = process.argv.slice(2)
const has = makeArgHas(argv)
const val = flagLookup(argv)

const COMMENT = (t) => t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('*/')

export function inspectText(text) {
  const lines = text.split(/\r?\n/)
  const limit = Math.min(lines.length, 80)
  let di = -1
  for (let i = 0; i < limit; i++) {
    const t = lines[i].trim()
    if (t === "'use client'" || t === '"use client"') {
      di = i
      break
    }
  }
  if (di < 0) return null
  for (let i = 0; i < di; i++) {
    const t = lines[i].trim()
    if (!t || COMMENT(t)) continue
    return { line: i + 1, text: t.slice(0, 100) }
  }
  return null
}

function walk(dir, out = []) {
  let entries = []
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === '.next' || e.name.startsWith('.next-')) continue
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p)
  }
  return out
}

function scan(repo) {
  const roots = ['apps/web/app', 'apps/web/src'].map((r) => join(repo, r))
  const files = roots.flatMap((r) => walk(r))
  const violations = []
  for (const f of files) {
    let text = ''
    try {
      if (statSync(f).size > 2 * 1024 * 1024) continue
      text = readFileSync(f, 'utf8')
    } catch {
      continue
    }
    if (!text.includes('use client')) continue
    const bad = inspectText(text)
    if (bad) violations.push({ file: relative(repo, f).replace(/\\/g, '/'), line: bad.line, text: bad.text })
  }
  return { scanned: files.length, violations }
}

function selfTest() {
  const good = `'use client'\n\nimport { x } from 'y'\n`
  const good2 = `// 版权注释\n/* 块注释 */\n'use client'\nimport { x } from 'y'\n`
  const bad = `import { x } from 'y'\n\n'use client'\n`
  const bad2 = `const a = 1\n'use client'\n`
  const none = `import { x } from 'y'\n`
  const cases = [
    ['指令在首', good, false],
    ['注释后指令', good2, false],
    ['import 后指令', bad, true],
    ['表达式后指令', bad2, true],
    ['无指令', none, false],
  ]
  let pass = 0
  for (const [name, text, want] of cases) {
    const got = !!inspectText(text)
    const ok = got === want
    if (ok) pass++
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} → ${got ? '违规' : '通过'}`)
  }
  console.log(`self-test ${pass}/${cases.length}`)
  return pass === cases.length ? 0 : 1
}

if (has('--self-test')) process.exit(selfTest())

const repo = resolve(val('--repo', process.cwd()))
const { scanned, violations } = scan(repo)
if (has('--json')) {
  console.log(JSON.stringify({ ok: violations.length === 0, scanned, violations }))
} else {
  for (const v of violations) console.log(`VIOLATION ${v.file}:${v.line} 指令前有非注释语句: ${v.text}`)
  console.log(`use-client-guard scanned=${scanned} violations=${violations.length}`)
}
process.exit(violations.length === 0 ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
