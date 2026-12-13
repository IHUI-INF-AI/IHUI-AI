#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * repair-dangling-env-paths.mjs —— 「生产资产断链」的**药**（体检器只报，本器治）。
 *
 * 立因（2026-12-12，用户原话：「得有治病能力啊，这能力没有叫什么全自动」）：
 *   check-asset-path-health.mjs 每 6 小时扫一次受管 .env，发现绝对路径指向不存在的文件就报红。
 *   近 7 天这条 `git-guardian;生产资产断链:1 条路径不可达` 报了 9 封，一直是同一处：
 *     apps/api/.env  COZE_PRIVATE_KEY_PATH -> D:/DevEnv/secrets/coze-oauth-private.pem
 *   查下去这个键**全仓代码 0 处引用**、文件也从未存在过 —— 是历史遗留的死配置。
 *   也就是说：这条红不是"要补一个文件"，而是"这行配置本就该退休"。体检器分不出这两种，
 *   只能一直红；人也容易一直当成"去补个 pem 吧"。**分不出就该有专门的器来分。**
 *
 * 判定（只对"断链"成立，不做别的）：
 *   ① 该键在整个源码面 0 处引用  ⇒ 死配置，处置=注释掉该行（就地留痕，不删、不备份）
 *   ② 该键仍有引用                ⇒ 活配置真缺文件，处置=报人（不碰 .env，避免把服务弄坏）
 *
 * 为什么是"注释"不是"删除"：用户在 2026-12-11 明确过「不建任何备份，直接改并保留最终结果」。
 * 注释行本身就是最终结果的一部分（可追溯到原值与处置时间），既不是备份文件，也没丢信息。
 *
 * 用法：
 *   node scripts/repair-dangling-env-paths.mjs              # 干跑：只说我打算怎么治
 *   node scripts/repair-dangling-env-paths.mjs --apply      # 真改 .env
 *   node scripts/repair-dangling-env-paths.mjs --json
 */

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkManagedEnvFiles } from './check-asset-path-health.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')

const argv = process.argv.slice(2)
const APPLY = argv.includes('--apply')
const AS_JSON = argv.includes('--json')
const STAMP = new Date().toISOString().slice(0, 10)

/** 找"还有没有代码引用这个键"。只扫源码面，跳过一坨不该算数的目录。
 *
 * 三条降误报的硬规则（2026-12-12 首跑踩出来的）：
 *   ① 跳过本文件自身 —— 否则它自己注释里写的 `${key} -> path` 会被算成"1 处引用"
 *   ② 跳过注释行（`//`、`*`、`#` 开头）—— 注释里写"这个键已废弃"不是"在用"
 *   ③ 只认可执行源码扩展名 —— .md/.json/.yml 里出现键名属于文档/配置面，不构成"代码在用"
 *      这条最要紧：判错方向会把死配置当活配置放过，永远治不好。
 */
const CODE_DIRS = ['apps', 'scripts', 'packages', 'deploy']
const SKIP = /(^|[\\/])(node_modules|\.git|dist|build|\.next|\.ihui-agent|quarantine|tmp|coverage)([\\/]|$)/
const CODE_EXT = /\.(ts|tsx|js|mjs|cjs|ps1)$/
const SELF = fileURLToPath(import.meta.url)

function collectCodeFiles() {
  const out = []
  const walk = (dir, depth) => {
    if (depth > 8) return
    let ents
    try {
      ents = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of ents) {
      const p = join(dir, e.name)
      if (SKIP.test(p)) continue
      if (e.isDirectory()) {
        walk(p, depth + 1)
        continue
      }
      if (CODE_EXT.test(e.name)) out.push(p)
    }
  }
  for (const d of CODE_DIRS) {
    const abs = join(ROOT, d)
    if (existsSync(abs)) walk(abs, 0)
  }
  return out
}

/** 一个键名在源码面出现了几次、在哪（排除它自己那行 .env）。 */
function findReferences(key, codeFiles) {
  const hits = []
  // 用词边界，避免 COZE_PRIVATE_KEY 命中 COZE_PRIVATE_KEY_PATH 之类前缀包含
  const re = new RegExp(`(?<![A-Za-z0-9_])${key}(?![A-Za-z0-9_])`)
  for (const f of codeFiles) {
    if (resolve(f) === SELF) continue // ① 不把自己算进去
    let text
    try {
      text = readFileSync(f, 'utf8')
    } catch {
      continue
    }
    if (!text.includes(key)) continue // 便宜的预筛
    const lines = text.split(/\r?\n/)
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]
      if (!re.test(line)) continue
      if (/^\s*(\/\/|\*|#|<!--)/.test(line)) continue // ② 注释不算在用
      hits.push({ file: relative(ROOT, f).replace(/\\/g, '/'), line: i + 1, text: line.trim().slice(0, 160) })
      break // 一个文件只报第一处，够判断"有人在用"
    }
    if (hits.length >= 12) break
  }
  return hits
}

/**
 * 把 .env 里「键名 + 值」唯一匹配的那一行注释掉。返回 { ok, line, reason }。
 *
 * **为什么不吃体检器给的行号**（2026-12-12 实测踩到的险）：
 *   check-asset-path-health.mjs 报 `apps/api/.env:409 COZE_PRIVATE_KEY_PATH`，
 *   而该键实际在 PowerShell 数出来的第 417 行 —— 差 8 行。原因是两边对换行的切法不同
 *   （文件里有裸 \r 等历史脏渍），谁都不算错，但**用别人的行号去改文件就是拿刀对着别人的坐标**。
 *   首版就是这么写的，幸好那一次被体检器的顶层 process.exit 拦住没落笔，
 *   否则会把第 409 行的 TURNSTILE_SITE_KEY 注释掉 —— 一条真配置换一条死配置。
 *   所以这里改为自带定位：只按 \n 切（保留行尾 \r），用「键名正则 + 值归一化后相等」双重锚定，
 *   匹配到 0 行或 >1 行一律拒绝动笔。
 */
function commentOutKey(envAbs, key, expectedValue) {
  const raw = readFileSync(envAbs, 'utf8')
  const lines = raw.split('\n') // 只按 LF 切，行尾 CR 留在内容里
  const needle = new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`)
  const norm = (s) => String(s).replace(/\\/g, '/').trim()
  const want = norm(expectedValue)
  const hits = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (/^\s*#/.test(line)) continue
    if (!needle.test(line)) continue
    if (!norm(line).includes(want)) continue
    hits.push(i)
  }
  if (hits.length !== 1) return { ok: false, reason: `匹配 ${hits.length} 行（需恰好 1 行），拒绝改写` }
  const idx = hits[0]
  lines[idx] = `# [dangling-env ${STAMP}] 全仓 0 引用，已退休 | ${lines[idx]}`
  writeFileSync(envAbs, lines.join('\n'), 'utf8')
  return { ok: true, line: idx + 1 }
}

function main() {
  const { scanned, missing } = checkManagedEnvFiles({ repoRoot: ROOT })

  const codeFiles = collectCodeFiles()
  const cases = []
  for (const m of missing) {
    const refs = findReferences(m.key, codeFiles)
    const verdict = refs.length === 0 ? '死配置(可自动治)' : '活配置真缺文件(需人治)'
    cases.push({ ...m, refs, verdict, action: refs.length === 0 ? 'comment-out' : 'report-only' })
  }

  const applied = []
  const skipped = []
  if (APPLY) {
    // 按「键名 + 值」自定位改写，不依赖任何外部行号；同一文件多行互不影响定位顺序
    for (const c of cases.filter((x) => x.action === 'comment-out')) {
      const envAbs = join(ROOT, c.file)
      const r = commentOutKey(envAbs, c.key, c.path)
      if (r.ok) applied.push({ file: c.file, line: r.line, key: c.key })
      else skipped.push({ file: c.file, key: c.key, reason: r.reason })
    }
  }

  // 治完立刻复核：再跑一次体检，看红有没有消失
  let recheck = null
  if (APPLY && applied.length > 0) {
    const after = checkManagedEnvFiles({ repoRoot: ROOT })
    recheck = { before: missing.length, after: after.missing.length, remaining: after.missing.map((x) => `${x.file}:${x.key} -> ${x.path}`) }
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    mode: APPLY ? 'apply' : 'dry-run',
    scanned,
    missingCount: missing.length,
    cases,
    applied,
    skipped,
    recheck,
  }

  if (AS_JSON) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`)
    return 0
  }

  console.log(`生产资产断链 · 药剂（${APPLY ? '实做' : '干跑，加 --apply 才改文件'}）`)
  console.log(`受管 .env ${scanned.length} 个，断链 ${missing.length} 条`)
  if (cases.length === 0) console.log('没有断链，无需处置。')
  for (const c of cases) {
    console.log('')
    console.log(`✗ ${c.file}:${c.line}  ${c.key} -> ${c.path}`)
    console.log(`   判: ${c.verdict}`)
    if (c.refs.length === 0) {
      console.log('   引: 全仓 0 处引用 ⇒ 注释掉该行（就地留痕，不删不备份）')
    } else {
      console.log(`   引: ${c.refs.length} 处仍在使用 ⇒ 不碰 .env，交人决定补文件还是改用法`)
      for (const r of c.refs.slice(0, 6)) console.log(`       · ${r.file}:${r.line}  ${r.text}`)
    }
  }
  if (APPLY) {
    console.log('')
    console.log(`已注释 ${applied.length} 行，跳过 ${skipped.length} 行`)
    for (const a of applied) console.log(`   ✓ ${a.file}:${a.line}  ${a.key}`)
    if (recheck) {
      console.log('')
      console.log(`复核：断链 ${recheck.before} → ${recheck.after}`)
      for (const r of recheck.remaining) console.log(`   仍在: ${r}`)
    }
  } else if (cases.some((c) => c.action === 'comment-out')) {
    console.log('')
    console.log('（干跑未改任何文件。确认无误后加 --apply。）')
  }
  return 0
}

process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
