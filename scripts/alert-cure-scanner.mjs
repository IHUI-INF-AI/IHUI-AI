#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * alert-cure-scanner.mjs —— 告警自愈候选识别器（**只读，不改任何东西**）。
 *
 * 立因（2026-12-12）：
 *   「证据链对账 breach」连报 126 封，查下去发现病早在 2026-12-10 就治好了 ——
 *   seal-evidence-chain.mjs 把分叉的旧链封存、另起 v2（2682 条、零重复零缺号），
 *   但 evidence-audit.mjs 仍硬编码审旧链 ⇒ 每天忠实地审一条已知损坏的封存件。
 *   **不是没药，是药做好了没人喂。**
 *
 * 这类病例的特征很稳定，可以机检：
 *   A. 同一 alertId 近 N 天反复报（说明一直没解决）
 *   B. 生产脚本里硬编码了盘符（§15 违规：换机/换盘即静默失效）
 *   C. 脚本引用的文件旁边存在「新代次」兄弟（.v2. / -seal- / .new.），但脚本还用旧名
 *   D. 脚本所在链的 lib 里已有 resolveXxx / currentXxx / pickXxx 这类"选新单点"，脚本没用
 *
 * 命中 C/D 的，基本就是"药已备好、没接上线"，修起来成本极低（改几行路径）；
 * 只命中 A/B 的，是别的问题，需要人看。本器只负责把这两类分开。
 *
 * 用法：
 *   node scripts/alert-cure-scanner.mjs            # 人读表格
 *   node scripts/alert-cure-scanner.mjs --json     # 机器读
 *   node scripts/alert-cure-scanner.mjs --days 7 --min 3
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CURE_REGISTRY, normalizeAlertId } from './lib/alert-cure-registry.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')

const argv = process.argv.slice(2)
const asJson = argv.includes('--json')
const pickNum = (flag, dflt) => {
  const i = argv.indexOf(flag)
  if (i < 0) return dflt
  const n = Number(argv[i + 1])
  return Number.isFinite(n) && n > 0 ? n : dflt
}
const DAYS = pickNum('--days', 7)
const MIN_COUNT = pickNum('--min', 3)

const LEDGER = join(ROOT, '.ihui-agent', 'state', 'mail-send-ledger.jsonl')
/** 扫哪些目录找生产脚本。刻意只扫这两个：它们是告警发起的实际来源。 */
const SCAN_DIRS = [join(ROOT, 'scripts'), join(ROOT, 'apps')]
const SKIP_DIR = /(^|[\\/])(node_modules|\.git|dist|build|\.ihui-agent|quarantine|tmp)([\\/]|$)/i

function readJsonl(path) {
  if (!existsSync(path)) return []
  const out = []
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t) continue
    try {
      out.push(JSON.parse(t))
    } catch {
      /* 坏行跳过，不要让一条脏行使整个扫描失败 */
    }
  }
  return out
}

/** 递归收集候选脚本（仅 .mjs/.ts/.js，深度有限，避免扫穿整个 node_modules） */
function collectScripts(dirs, limitDepth = 6) {
  const out = []
  const walk = (dir, depth) => {
    if (depth > limitDepth) return
    let ents
    try {
      ents = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of ents) {
      const p = join(dir, e.name)
      if (SKIP_DIR.test(p)) continue
      if (e.isDirectory()) {
        walk(p, depth + 1)
        continue
      }
      if (!/\.(mjs|ts|js)$/.test(e.name)) continue
      if (/\.test\.|\.spec\./.test(e.name)) continue
      out.push(p)
    }
  }
  for (const d of dirs) if (existsSync(d)) walk(d, 0)
  return out
}

/** A：近 N 天同一身份寄了几封 */
function hotAlerts(rows, days, minCount) {
  const from = Date.now() - days * 24 * 3600 * 1000
  const buckets = new Map()
  for (const r of rows) {
    if (r?.disposition !== 'delivered') continue
    const at = Date.parse(String(r?.at ?? ''))
    if (!Number.isFinite(at) || at < from) continue
    const key = String(r?.alertId || '').trim() || (String(r?.subject || '').replace(/\d+/g, 'N') || '?')
    const b = buckets.get(key) ?? { key, count: 0, sources: new Set(), subjects: new Set(), lastAt: '' }
    b.count += 1
    if (r?.source) b.sources.add(String(r.source))
    if (r?.subject) b.subjects.add(String(r.subject))
    if (String(r?.at) > b.lastAt) b.lastAt = String(r.at)
    buckets.set(key, b)
  }
  return [...buckets.values()]
    .filter((b) => b.count >= minCount)
    .sort((a, b) => b.count - a.count)
}

/** 用 source（如 ihui/evidence-audit）猜生产脚本文件名，比全仓 grep 快且准 */
function guessProducers(source, scripts) {
  const tail = String(source || '')
    .split('/')
    .pop()
    .trim()
  if (!tail) return []
  const want = `${tail}.mjs`
  const wantTs = `${tail}.ts`
  return scripts.filter((p) => basename(p) === want || basename(p) === wantTs)
}

/** B：硬编码盘符 */
function findHardcodedDrive(text) {
  const hits = []
  const re = /['"`]([A-Za-z]:[\\/][^'"`\r\n]{2,120})['"`]/g
  let m
  while ((m = re.exec(text)) !== null) {
    hits.push(m[1])
    if (hits.length >= 8) break // 够报告用，不刷屏
  }
  return hits
}

/** C：引用的文件旁边有「新代次」兄弟 */
function findSupersededRefs(text) {
  const out = []
  const re = /['"`]([^'"`\r\n]{4,160}\.(?:jsonl|json|log|txt))['"`]/g
  let m
  while ((m = re.exec(text)) !== null) {
    const ref = m[1]
    if (ref.includes('${') || ref.includes('*')) continue // 动态拼的不判
    const abs = ref.startsWith('D:') || ref.startsWith('C:') ? ref : join(ROOT, ref.replace(/^[\\/]+/, ''))
    const dir = dirname(abs)
    const base = basename(abs)
    if (!existsSync(dir)) continue
    let sibs
    try {
      sibs = readdirSync(dir)
    } catch {
      continue
    }
    // 新代次兄弟的三种常见命名：a.v2.jsonl / a-new.jsonl / a.new.jsonl
    const stem = base.replace(/\.(jsonl|json|log|txt)$/, '')
    const newer = sibs.filter((s) => {
      if (s === base) return false
      if (!s.startsWith(stem)) return false
      return /\.v\d+\.|-seal-|\.new\.|-new\./.test(s)
    })
    if (newer.length > 0) out.push({ ref, newer: newer.slice(0, 4) })
    if (out.length >= 6) break
  }
  return out
}

/**
 * D：脚本自己引用了某个「旧代次」字面路径，而同一 lib 里有选新单点却没用。
 *
 * 判据必须同时满足三条，否则就是纯误报（实测：security-event-intake.mjs 根本不写
 * 证据链，但 lib/ 目录里恰好有 resolveChainPath，只按"有没有用"判会把它冤枉成可治）：
 *   ① 脚本文本里出现该 lib 管理的那类文件名（如 evidence-chain.jsonl）
 *   ② 该 lib 导出 resolveXxx/currentXxx/pickXxx
 *   ③ 脚本没 import 或没调用它
 */
function findUnusedResolver(text, producerPath) {
  const libDir = join(dirname(producerPath), 'lib')
  if (!existsSync(libDir)) return []
  let libs
  try {
    libs = readdirSync(libDir).filter((f) => /\.(mjs|ts)$/.test(f))
  } catch {
    return []
  }
  const out = []
  for (const f of libs) {
    let src
    try {
      src = readFileSync(join(libDir, f), 'utf8')
    } catch {
      continue
    }
    const defs = [...src.matchAll(/export\s+function\s+(resolve\w+|current\w+|pick\w+|active\w+)\s*\(/g)].map((m) => m[1])
    if (defs.length === 0) continue
    const semantic = /选链|选新|当前可写|封存|resolve the current|active chain/i.test(src)
    if (!semantic) continue
    // ① 这个 lib 管的文件名（取 lib 里出现过的 *.jsonl / *.json 字面量，去掉 .v2. 之类新代次）
    const managed = new Set()
    for (const m of src.matchAll(/['"`]([^'"`\r\n/\\]{3,80}\.(?:jsonl|json))['"`]/g)) {
      const name = m[1]
      if (/\.v\d+\.|-seal-|\.new\.|-new\./.test(name)) continue
      managed.add(name)
    }
    if (managed.size === 0) continue
    const touchedOld = [...managed].filter((n) => text.includes(n))
    if (touchedOld.length === 0) continue // ①②③ 里的①不成立 ⇒ 不冤判
    for (const fn of defs) {
      const imported = new RegExp(`import[^\\n]*\\b${fn}\\b`).test(text)
      const called = new RegExp(`\\b${fn}\\s*\\(`).test(text)
      if (imported && called) continue
      out.push({ lib: `lib/${f}`, fn, imported, oldRefs: touchedOld.slice(0, 3) })
    }
    if (out.length >= 6) break
  }
  return out
}

function main() {
  const rows = readJsonl(LEDGER)
  const hot = hotAlerts(rows, DAYS, MIN_COUNT)
  const scripts = collectScripts(SCAN_DIRS)

  const cases = []
  for (const h of hot) {
    const producers = new Set()
    for (const s of h.sources) for (const p of guessProducers(s, scripts)) producers.add(p)

    const findings = { producers: [...producers].map((p) => relative(ROOT, p).replace(/\\/g, '/')), hardcodedDrive: [], superseded: [], unusedResolver: [] }
    for (const p of producers) {
      let text
      try {
        text = readFileSync(p, 'utf8')
      } catch {
        continue
      }
      const drv = findHardcodedDrive(text)
      if (drv.length) findings.hardcodedDrive.push({ file: relative(ROOT, p).replace(/\\/g, '/'), hits: drv })
      const sup = findSupersededRefs(text)
      if (sup.length) findings.superseded.push({ file: relative(ROOT, p).replace(/\\/g, '/'), items: sup })
      const res = findUnusedResolver(text, p)
      if (res.length) findings.unusedResolver.push({ file: relative(ROOT, p).replace(/\\/g, '/'), items: res })
    }

    /**
     * 「有药未喂」只认两种真信号：旁边有新一代文件(C)、lib 里有选新单点却没用(D)。
     *
     * 刻意**不把硬编码盘符(B)算进可自动治**：实测 git-guardian.mjs 里
     * 系统目录下的 nssm.exe、开发机缓存目录这类是合法系统/数据路径，
     * 一算进来就把 8 类告警全判成"可治"，等于骗自己。B 只作为附带风险单列。
     */
    const curable =
      findings.producers.length > 0 && (findings.superseded.length > 0 || findings.unusedResolver.length > 0)

    cases.push({
      alertId: h.key,
      count: h.count,
      lastAt: h.lastAt,
      sampleSubject: [...h.subjects][0] ?? '',
      registeredKind: (() => {
        const n = normalizeAlertId(h.key)
        const hit = CURE_REGISTRY.find((d) => n.includes(normalizeAlertId(d.match)))
        return hit ? hit.kind : null
      })(),
      verdict: curable ? '有药未喂(可自动治)' : findings.producers.length === 0 ? '找不到生产脚本(需人定位)' : '无现成修复(需人治)',
      findings,
    })
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    windowDays: DAYS,
    minCount: MIN_COUNT,
    ledgerRows: rows.length,
    hotCount: hot.length,
    curableCount: cases.filter((c) => c.verdict.startsWith('有药未喂')).length,
    undiagnosedCount: cases.filter((c) => c.verdict.startsWith('找不到')).length,
    humanOnlyCount: cases.filter((c) => c.verdict.startsWith('无现成')).length,
  }

  if (asJson) {
    process.stdout.write(`${JSON.stringify({ summary, cases }, null, 2)}\n`)
    return 0
  }

  console.log(`告警自愈候选识别（只读）—— 近 ${DAYS} 天同一身份 ≥${MIN_COUNT} 封；台账 ${rows.length} 行`)
  console.log(`高频 ${summary.hotCount} 类 ⇒ 有药未喂 ${summary.curableCount} / 找不到生产脚本 ${summary.undiagnosedCount} / 无现成修复 ${summary.humanOnlyCount}`)
  console.log('')
  for (const c of cases) {
    console.log(`[${String(c.count).padStart(3)} 封] ${c.alertId}`)
    console.log(`        判: ${c.verdict}   源: ${c.findings.producers.join(', ') || '(未定位)'}`)
    if (c.findings.unusedResolver.length) {
      for (const u of c.findings.unusedResolver) {
        console.log(`        · 选新单点未用: ${u.file} → ${u.items.map((i) => `${i.lib}:${i.fn}${i.imported ? '(已import未调用)' : ''}`).join('; ')}`)
      }
    }
    if (c.findings.superseded.length) {
      for (const s of c.findings.superseded) {
        console.log(`        · 旁边有新一代文件: ${s.file} → ${s.items.map((i) => `${i.ref} 旁有 ${i.newer.join('/')}`).join('; ')}`)
      }
    }
    if (c.findings.hardcodedDrive.length) {
      for (const d of c.findings.hardcodedDrive) {
        console.log(`        · 硬编码盘符(§15): ${d.file} → ${d.hits.slice(0, 3).join(', ')}`)
      }
    }
    console.log('')
  }
  console.log('（本器只读：未写文件、未发消息、未重启服务。修复动作在各"治"里，不由它代做。）')
  console.log('')
  console.log('⚠️ 口径提醒：本表读的是**投递台账**（历史），不是当前实况。一条告警最后出现于 N 天前，')
  console.log('   很可能早已自然转绿 —— 2026-12-12 实测：.env 键值漂移(最后 12-06) 与 converge-align-stall(最后 12-06)')
  console.log('   复跑检查器均为绿。判定"此刻还红不红"必须跑各自的检查器，别拿这张表当现状。')
  return 0
}

process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
