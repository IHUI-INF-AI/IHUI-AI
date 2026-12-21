#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 工具脚本需输出结论与诊断 */
/**
 * check-web-rn-sync-contract.mjs — Web 页面 ↔ RN 原生屏「同生命周期」守门(2026-12-14 李总定案)
 *
 * 制度(AGENTS.md §0c):
 *   ① 每个 `apps/web/app/(main)/**‍/page.tsx` 页面必须有 RN 承载:原生屏优先;
 *      存量 WebView 门户(web-portal.ts)只许减、不许增 —— 新增页面只能同批建原生屏。
 *   ② Web 删除页必须同批删门户条目 / 台账行 / 原生屏映射,不许留死链。
 *   ③ 门户条目必须指向在位的 web 路由;与原生屏重叠的存量 43 条是债务队列,只许缩不许增。
 *
 * 判据零复算:路由集 / 门户集合 / 登记表 / RN 屏 一律 import
 * `check-web-rn-screen-parity.mjs` 的 `__test__`(§0.6 单一真相源),本文件不另写第二把尺子。
 *
 * 五条规则:
 *   R1 新增 web 页没人判过承载(unmapped) ⇒ 红
 *   R2 门户指向不存在的 web 路由(死链) ⇒ 红
 *   R3 门户条目数 > 基线(基线落 scripts/data/web-rn-sync-contract-baseline.json) ⇒ 红
 *   R4 门户 × 原生屏 新增重叠(基线 nativeDuplicateRoutes 之外的新重复) ⇒ 红
 *   R5 被删的 web 页仍留在门户 / 台账里 ⇒ 红(仅 --staged 判本次索引面的删除)
 *   R8 RN 源码里仍有 navigate('WebView') 指向本仓 web 片段的直连 ⇒ 红(外部链接/远控画面走基线豁免,带到期日)
 *
 * 判定面:默认 HEAD;`--staged` 判索引 blob(提交链用);`--worktree` 仅人工逃生舱。
 *
 * 用法:
 *   node scripts/check-web-rn-sync-contract.mjs [--staged|--worktree] [--json] [--full]
 *   node scripts/check-web-rn-sync-contract.mjs --self-test
 * 退出码: 0 通过 / 1 违约 / 2 未判定(取不到输入,不冒充绿)
 * 应急: HUSKY_SKIP_WEB_RN_SYNC_CONTRACT=1(须在提交信息写定向说明)
 */
import { makePassWhyCasePusher } from './lib/selftest-registrant.mjs'
import { makeQuietLogger } from './lib/script-utils.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { __test__ as parity } from './check-web-rn-screen-parity.mjs'

const ROOT = join(import.meta.dirname, '..')
const BASELINE_REL = 'scripts/data/web-rn-sync-contract-baseline.json'
const WEB_PREFIX = 'apps/web/app/(main)/'

function git(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/** 按被审面读文件:head/staged 走 git blob(不读工作树),worktree 才读盘 */
function readFaceFile(face, rel) {
  try {
    if (face === 'worktree') {
      const abs = join(ROOT, rel)
      return existsSync(abs) ? readFileSync(abs, 'utf8') : null
    }
    return git(['show', face === 'staged' ? `:${rel}` : `${face}:${rel}`])
  } catch {
    return null
  }
}

function normalizeRoute(v) {
  return String(v ?? '')
    .split('?')[0]
    .split('#')[0]
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
}

/** page.tsx 相对路径 → 路由形态(与 parity.collectWebRoutes 同口径:剥路由组、剥语言镜像段) */
export function routeFromPagePath(p) {
  const rel = String(p ?? '').replace(/\\/g, '/')
  if (!rel.startsWith(WEB_PREFIX) || !rel.endsWith('/page.tsx')) return null
  const segs = rel
    .slice(WEB_PREFIX.length, -'/page.tsx'.length)
    .split('/')
    .filter((s) => !/^\([a-z-]+\)$/.test(s))
  if (segs.some((s) => parity.LANG_SEGS?.has?.(s))) return null
  return segs.join('/') || '(root)'
}

/** 纯函数:本次索引面删除 / 改名离开的 web 路由(仅 --staged 用) */
export function deletedRoutesFromNameStatus(text) {
  const routes = []
  const unreadable = []
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue
    const [status, ...paths] = line.split('\t')
    const leaving = status === 'D' || status.startsWith('R') || status.startsWith('C')
    if (!leaving) continue
    const route = routeFromPagePath(paths[0])
    if (route) routes.push(route)
    else unreadable.push(line)
  }
  return { routes, unreadable }
}

/** RN 源码里 navigate('WebView') 直连 ${WEB_BASE_URL}/<path> 的路由键(仅本仓 web 片段)。 */
export function collectDirectWebviewRoutes(face) {
  const dir = 'apps/mobile-rn/src'
  let files
  try {
    const out =
      face === 'head'
        ? git(['ls-tree', '-r', '--name-only', 'HEAD', '--', dir])
        : git(['ls-files', '--cached', '--', dir])
    files = out
      .split(/\r?\n/)
      .filter((f) => /(?:screens|components|navigation)\/.*\.(?:tsx|ts)$/.test(f))
  } catch {
    return { unreadable: true }
  }
  const routes = []
  for (const rel of files) {
    if (/__tests__|\.test\./.test(rel)) continue
    const text = readFaceFile(face, rel)
    if (!text || !text.includes("navigate('WebView'")) continue
    const re = /\$\{WEB_BASE_URL\}\/+([^_`'"\s?]+)/g
    for (const m of text.matchAll(re)) {
      const route = normalizeRoute(m[1] ?? '')
      if (route) routes.push(route)
    }
  }
  return { routes: [...new Set(routes)] }
}

/**
 * 纯函数:五条规则一次判完。入参全部是现读集合,不做二次取数。
 * 返回 violations[];空数组 = 五条全过。
 */
export function evaluateContract({
  unmapped = [],
  portalSet = new Set(),
  portalRowCount = null,
  portalUnmatched = [],
  mapRows = [],
  gapRoutes = [],
  staleMapRoutes = [],
  directWebviewRoutes = [],
  baseline,
  deletedRoutes = [],
} = {}) {
  const violations = []
  const push = (rule, detail, items = []) => violations.push({ rule, detail, items })

  // R0:基线形状坏 ⇒ 不判绿(少一条判据不等于通过)
  if (
    !baseline ||
    !Number.isInteger(baseline.portalEntries) ||
    !Array.isArray(baseline.nativeDuplicateRoutes) ||
    !Array.isArray(baseline.gapRoutes)
  ) {
    push('R0', '基线形状坏:portalEntries 必须是整数、nativeDuplicateRoutes / gapRoutes 必须是数组')
    return violations
  }

  // R1:新增 web 页必须有承载(原生屏 / 门户 / 豁免 / 缺口登记,四档之一)
  if (unmapped.length) {
    push(
      'R1',
      `新增/未登记承载的 web 页 ${unmapped.length} 条 —— 每个 web 页必须有 RN 原生屏或已登记判定`,
      unmapped.slice(0, 20).map((x) => x.route ?? x),
    )
  }

  // R2:门户不得指向不存在的 web 路由(死链 = App 点开 404)
  //     存量在飞页(knownDeadLinks)按到期日短期豁免;新死链一律红。
  const knownDead = new Set((baseline?.knownDeadLinks ?? []).map(normalizeRoute))
  const deadNow = portalUnmatched.map((x) => normalizeRoute(x.raw ?? x.route ?? x))
  const unexpectedDead = deadNow.filter((r) => !knownDead.has(r))
  if (unexpectedDead.length) {
    push(
      'R2',
      `新增门户死链 ${unexpectedDead.length} 条 —— 门户条目必须指向在位 web 路由`,
      unexpectedDead,
    )
  }
  const expiry = baseline?.deadLinksExpiry ? Date.parse(baseline.deadLinksExpiry) : NaN
  if (Number.isFinite(expiry) && Date.now() > expiry && deadNow.length) {
    push(
      'R2x',
      `存量死链豁免已于 ${baseline.deadLinksExpiry} 到期,仍有 ${deadNow.length} 条 —— 必须清零或重新裁定`,
      deadNow,
    )
  }

  // R3:门户只许减不许增(新增页面只能建原生屏,不许再进 WebView 门户)
  // 口径 = 门户表行数(含 1 条参数模板形状),不是去重路由数:
  // 修一条重复指向(如 /admin/users → /admin/member/users)不算新增承载。
  const portalCount = Number.isInteger(portalRowCount) ? portalRowCount : portalSet.size
  if (Number.isInteger(baseline?.portalEntries) && portalCount > baseline.portalEntries) {
    push(
      'R3',
      `门户条目 ${portalCount} > 基线 ${baseline.portalEntries} —— 本次新增了 WebView 承载`,
      [],
    )
  }

  // R4:门户 × 原生屏 的重叠只许缩
  const alignedRoutes = new Set(
    mapRows.filter((r) => r.status === 'aligned').map((r) => normalizeRoute(r.web ?? r.route)),
  )
  const allowedDup = new Set((baseline?.nativeDuplicateRoutes ?? []).map(normalizeRoute))
  const dupNow = [...portalSet].filter((r) => alignedRoutes.has(r))
  const newDup = dupNow.filter((r) => !allowedDup.has(r))
  if (newDup.length) {
    push(
      'R4',
      `新增 ${newDup.length} 条「已有原生屏却仍挂门户」的重复入口 —— 只能删门户条目,不许再挂`,
      newDup,
    )
  }

  // R5:web 页删除必须同批删门户 / 台账
  const mapKeys = new Set(mapRows.map((r) => normalizeRoute(r.web ?? r.route)))
  const r5a = deletedRoutes.filter((r) => portalSet.has(r))
  const r5b = deletedRoutes.filter((r) => mapKeys.has(r))
  if (r5a.length) push('R5a', `web 页已删除但门户仍挂着 ${r5a.length} 条 —— 必须同批删条目`, r5a)
  if (r5b.length) push('R5b', `web 页已删除但跨端台账仍有 ${r5b.length} 行 —— 必须同批删行`, r5b)

  // R6:新增 web 页不许登记成 gap 拖账 —— 要么同批建屏(aligned),要么按规则豁免(excluded)
  const allowedGap = new Set((baseline?.gapRoutes ?? []).map(normalizeRoute))
  const newGap = gapRoutes.map(normalizeRoute).filter((r) => !allowedGap.has(r))
  if (newGap.length)
    push(
      'R6',
      `新增 ${newGap.length} 条 web 页被登记成 gap(零承载拖账)—— 必须同批建原生屏,存量缺口只许缩`,
      newGap,
    )

  // R7:台账行必须指向在位的 web 路由(已删页不许留在台账里)。
  // 存量 23 行已按 HEAD 现状清除(2026-12-14);之后任何陈旧键一律红。
  if (staleMapRoutes.length)
    push(
      'R7',
      `台账有 ${staleMapRoutes.length} 行指向不存在的 web 路由 —— 删 web 页必须同批删台账行`,
      staleMapRoutes.slice(0, 20),
    )

  // R8:RN 源码里不许再新增 navigate('WebView') 直连本仓 web 片段。
  // 外部链接(MIIT 查询)、远控画面等确需内嵌的,只能进基线 webviewAllowlist 且带到期日。
  const wvAllow = new Map(
    (baseline?.webviewAllowlist ?? []).map((x) => [normalizeRoute(x.route), x]),
  )
  const directNow = (directWebviewRoutes ?? []).map(normalizeRoute)
  const newDirect = directNow.filter((r) => !wvAllow.has(r))
  if (newDirect.length)
    push(
      'R8',
      `新增 ${newDirect.length} 条 RN 直连 WebView 的本仓 web 片段 —— 必须改原生屏;外部/远控只能进基线豁免并带到期日`,
      newDirect,
    )
  const expiredDirect = directNow.filter((r) => {
    const a = wvAllow.get(r)
    return a && a.until && Number.isFinite(Date.parse(a.until)) && Date.now() > Date.parse(a.until)
  })
  if (expiredDirect.length)
    push(
      'R8x',
      `WebView 直连豁免已到期(${expiredDirect.join(', ')})—— 必须改原生或重新裁定`,
      expiredDirect,
    )

  return violations
}

function loadBaseline(face) {
  const text = readFaceFile(face, BASELINE_REL)
  if (text === null) return { unreadable: true, why: `基线取不到(${BASELINE_REL} @ ${face})` }
  try {
    const json = JSON.parse(text)
    if (
      !Number.isInteger(json.portalEntries) ||
      !Array.isArray(json.nativeDuplicateRoutes) ||
      !Array.isArray(json.gapRoutes)
    ) {
      return {
        unreadable: true,
        why: '基线字段形状坏: portalEntries / nativeDuplicateRoutes / gapRoutes 缺',
      }
    }
    return { data: json }
  } catch (e) {
    return { unreadable: true, why: `基线 JSON 破:${String(e?.message ?? e).slice(0, 90)}` }
  }
}

function run({ face = 'head', json = false, full = false } = {}) {
  const say = makeQuietLogger({ jsonMode: json })
  const undet = (why) => {
    if (!json) console.log(`WEB-RN-SYNC state=undetermined 未判定:${why}`)
    return { state: 'undetermined', why }
  }
  const baseline = loadBaseline(face)
  if (baseline.unreadable) return undet(baseline.why)

  let webRoutes
  let portal
  let mapRows
  let rnScreens
  try {
    webRoutes = parity.collectWebRoutes(face)
    portal = parity.collectPortalRoutes(face)
    mapRows = parity.loadMap(face)
    rnScreens = parity.collectRnScreens(face)
  } catch (e) {
    return undet(`判据取数失败:${String(e?.message ?? e).slice(0, 120)}`)
  }
  if (portal?.unreadable) return undet('门户表取不到(不回落另一个面)')
  if (!Array.isArray(mapRows) || !mapRows.length)
    return undet('跨端台账取不到或为空(枚举到 0 个候选不记绿)')

  const evaluated = parity.evaluateMap(webRoutes, mapRows, rnScreens, face, portal)
  if (evaluated?.mapUnreadable) return undet('evaluateMap 报台账不可读(不冒充通过)')

  let deletedRoutes = []
  if (face === 'staged') {
    let out
    try {
      // PR 面:只看 web 页面目录的删除/改名。R 行首列是旧路径(离开的那一侧)。
      out = git(['diff', '--cached', '--name-status', '--diff-filter=DR', '--', WEB_PREFIX])
    } catch (e) {
      return undet(`索引删除集取不到:${String(e?.message ?? e).slice(0, 90)}`)
    }
    const parsed = deletedRoutesFromNameStatus(out)
    if (parsed.unreadable.length) {
      const bad = parsed.unreadable.filter((l) => !/\t.*\.(tsx|ts|md|json)$/.test(l))
      if (bad.length)
        return undet(`删除集有 ${bad.length} 行解析不出路由(不猜):${bad.slice(0, 3).join(' | ')}`)
    }
    deletedRoutes = parsed.routes
  }

  const webRouteSet = new Set(webRoutes.map((r) => normalizeRoute(r.route)))
  const directWebview = collectDirectWebviewRoutes(face)
  if (directWebview.unreadable) return undet('RN WebView 直连扫描取不到源码')
  const directWebviewRoutes = (directWebview.routes ?? []).filter((r) => webRouteSet.has(r))
  // start 是 web 专属超级入口壳页(真实 page.tsx 存在,但路由收集按 redirect 壳剥掉);
  // 台账把它记 excluded 且理由已写明 web-only,不能按「陈旧键」误杀。
  const PAGE_ONLY_SHELLS = new Set(['start'])
  const staleMapRoutes = mapRows
    .map((r) => normalizeRoute(r.web ?? r.route))
    .filter((r) => r && !String(r).includes('*') && !PAGE_ONLY_SHELLS.has(r) && !webRouteSet.has(r))
  const violations = evaluateContract({
    unmapped: evaluated.unmapped ?? [],
    portalSet: portal.set ?? new Set(),
    portalRowCount: portal.rows?.length ?? 0,
    portalUnmatched: evaluated.portalUnmatched ?? [],
    mapRows,
    gapRoutes: (evaluated.judgedGap ?? []).map((x) => x.web ?? x.route),
    staleMapRoutes,
    baseline: baseline.data,
    deletedRoutes,
    directWebviewRoutes,
  })

  const counts = {
    face,
    webRoutes: webRoutes.length,
    portalEntries: portal.rows?.length ?? portal.set?.size ?? 0,
    portalBaseline: baseline.data.portalEntries,
    duplicateQueue: [...(portal.set ?? [])].filter((r) => {
      const aligned = new Set(
        mapRows.filter((x) => x.status === 'aligned').map((x) => normalizeRoute(x.web ?? x.route)),
      )
      return aligned.has(r)
    }).length,
    knownDuplicateBudget: baseline.data.nativeDuplicateRoutes.length,
    gapQueue: (evaluated.judgedGap ?? []).length,
    knownGapBudget: baseline.data.gapRoutes.length,
    deadLinks: (evaluated.portalUnmatched ?? []).length,
    knownDeadLinks: (baseline.data.knownDeadLinks ?? []).length,
    unmapped: (evaluated.unmapped ?? []).length,
    deletedRoutes: deletedRoutes.length,
    staleMapRows: staleMapRoutes.length,
    directWebview: directWebviewRoutes.length,
  }

  const state = violations.length ? 'violated' : 'pass'
  say(
    `WEB-RN-SYNC face=${face} state=${state} web=${counts.webRoutes} portal=${counts.portalEntries}(基线${counts.portalBaseline}) ` +
      `重复队列=${counts.duplicateQueue}/${counts.knownDuplicateBudget} 缺口=${counts.gapQueue}/${counts.knownGapBudget} ` +
      `死链=${counts.deadLinks} 未登记=${counts.unmapped} 本次删除=${counts.deletedRoutes} 陈旧台账=${counts.staleMapRows} 直连WebView=${counts.directWebview}`,
  )

  if (violations.length) {
    say('')
    say('❌ Web↔RN 同生命周期守门未过:')
    for (const v of violations) {
      say(`  [${v.rule}] ${v.detail}`)
      const items = full ? v.items : v.items.slice(0, 10)
      for (const it of items) say(`     · ${it}`)
      if (!full && v.items.length > 10) say(`     …其余 ${v.items.length - 10} 条见 --full`)
    }
    say('')
    say('改法:① 新增 web 页 → 同批建 RN 原生屏并在 scripts/data/web-rn-screen-map.jsonl 登记;')
    say('      ② 删除 web 页 → 同批删 web-portal.ts 条目与台账行;')
    say('      ③ 不许把新页面塞进 WebView 门户(门户只许减不许增)。')
  }

  return { state, violations, counts }
}

function selfTest() {
  const cases = []
  const ok = makePassWhyCasePusher(cases)
  const base = {
    portalEntries: 2,
    nativeDuplicateRoutes: ['news'],
    knownDeadLinks: [],
    deadLinksExpiry: '2027-01-01',
    gapRoutes: [],
  }
  const row = (web, status = 'aligned') => ({ web, status })
  const clean = {
    unmapped: [],
    portalSet: new Set(['docs', 'news']),
    portalUnmatched: [],
    mapRows: [row('news'), row('docs', 'portal')],
    baseline: base,
    deletedRoutes: [],
  }

  ok('T0 干净样本通过', evaluateContract(clean).length === 0)

  ok(
    'T1 未登记承载的 web 页被判红',
    evaluateContract({ ...clean, unmapped: [{ route: 'brand-new' }] }).some((v) => v.rule === 'R1'),
  )
  ok(
    'T2 新增门户死链被判红',
    evaluateContract({ ...clean, portalUnmatched: [{ raw: 'gone/page' }] }).some(
      (v) => v.rule === 'R2',
    ),
  )
  ok(
    'T2b 存量死链在到期前不判红',
    evaluateContract({
      ...clean,
      baseline: { ...base, knownDeadLinks: ['gone/page'] },
      portalUnmatched: [{ raw: 'gone/page' }],
    }).length === 0,
  )
  ok(
    'T3 门户超过基线被判红',
    evaluateContract({ ...clean, portalSet: new Set(['docs', 'news', 'brand-new']) }).some(
      (v) => v.rule === 'R3',
    ),
  )
  ok(
    'T4 新增重复入口被判红',
    evaluateContract({
      ...clean,
      portalSet: new Set(['docs', 'news', 'letters']),
      mapRows: [row('news'), row('letters'), row('docs', 'portal')],
    }).some((v) => v.rule === 'R4'),
  )
  ok(
    'T5 存量重复入口不判红(只缩不增)',
    evaluateContract({ ...clean, portalSet: new Set(['news']) }).length === 0,
  )
  ok(
    'T6 删除 web 页仍挂门户被判红',
    evaluateContract({ ...clean, deletedRoutes: ['docs'] }).some((v) => v.rule === 'R5a'),
  )
  ok(
    'T7 删除 web 页仍在台账被判红',
    evaluateContract({
      ...clean,
      deletedRoutes: ['gone'],
      mapRows: [row('news'), row('docs', 'portal'), row('gone')],
    }).some((v) => v.rule === 'R5b'),
  )
  ok(
    'T8 删除 web 页且同批删门户/台账 ⇒ 通过',
    evaluateContract({
      ...clean,
      portalSet: new Set(['news']),
      mapRows: [row('news'), row('docs', 'portal')].filter((r) => r.web !== 'docs'),
      deletedRoutes: ['docs'],
    }).length === 0,
  )
  ok(
    'T9 路由组被剥、语言镜像段不进门户集',
    routeFromPagePath('apps/web/app/(main)/(float)/company/page.tsx') === 'company' &&
      routeFromPagePath('apps/web/app/(main)/en/about/page.tsx') === null,
  )
  ok(
    'T10 改名离开的旧路由被识别',
    deletedRoutesFromNameStatus(
      'R100\tapps/web/app/(main)/old/page.tsx\tapps/web/app/(main)/new/page.tsx',
    ).routes[0] === 'old',
  )
  ok(
    'T12 新增 gap 拖账被判红',
    evaluateContract({ ...clean, gapRoutes: ['brand-new'] }).some((v) => v.rule === 'R6'),
  )
  ok(
    'T12b 存量 gap 不判红(只许缩)',
    evaluateContract({
      ...clean,
      baseline: { ...base, gapRoutes: ['old-gap'] },
      gapRoutes: ['old-gap'],
    }).length === 0,
  )
  ok(
    'T13 台账指向不存在的路由被判红(R7)',
    evaluateContract({ ...clean, staleMapRoutes: ['gone-page'] }).some((v) => v.rule === 'R7'),
  )
  ok(
    'T14 RN 直连 WebView 本仓片段被判红(R8)',
    evaluateContract({ ...clean, directWebviewRoutes: ['some-page'] }).some((v) => v.rule === 'R8'),
  )
  ok(
    'T15 WebView 直连豁免到期被判红(R8x)',
    evaluateContract({
      ...clean,
      directWebviewRoutes: ['remote'],
      baseline: {
        ...clean.baseline,
        webviewAllowlist: [{ route: 'remote', reason: '远控画面', until: '2000-01-01' }],
      },
    }).some((v) => v.rule === 'R8x'),
  )
  ok(
    'T11 基线形状坏 ⇒ 不判绿(R0)',
    evaluateContract({ ...clean, baseline: { portalEntries: '139' } }).some((v) => v.rule === 'R0'),
  )

  for (const c of cases)
    console.log(`${c.pass ? '✅' : '❌'} ${c.name}${c.why ? ` — ${c.why}` : ''}`)
  const bad = cases.filter((c) => !c.pass)
  console.log(
    bad.length
      ? `SELF-TEST FAIL ${bad.length}/${cases.length}`
      : `SELF-TEST OK ${cases.length}/${cases.length}`,
  )
  return bad.length ? 1 : 0
}

const argv = process.argv.slice(2)
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  if (argv.includes('--self-test')) process.exit(selfTest())
  const face = argv.includes('--staged')
    ? 'staged'
    : argv.includes('--worktree')
      ? 'worktree'
      : 'head'
  const r = run({ face, json: argv.includes('--json'), full: argv.includes('--full') })
  if (argv.includes('--json')) console.log(JSON.stringify(r))
  process.exit(r.state === 'pass' ? 0 : r.state === 'violated' ? 1 : 2)
}

export const __test__ = {
  routeFromPagePath,
  deletedRoutesFromNameStatus,
  evaluateContract,
  loadBaseline,
  run,
  BASELINE_REL,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
