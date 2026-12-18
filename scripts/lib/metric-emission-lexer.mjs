// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * metric-emission-lexer.mjs — Prometheus 指标发射点的唯一词法层(2026-12-15 立)。
 *
 * 为什么存在:`check-grafana-metric-exists.mjs`(大屏指标对账)与
 * `check-panel-metric-exists.mjs`(面板指标对账)是同一件事的两个判面 —— 一个判
 * Grafana 大屏 JSON,一个判 panel-defs 面板 JSON。它们的"指标名长什么样、哪些文件算
 * 发射点、怎么从 git 审面一次性捞回声明"整套词法与取样逻辑是逐字相同的一百多行副本。
 * 一旦两份漂开,同一条指标名会在一个门里活着、在另一个门里成幽灵(§6 单一真相源)。
 *
 * 边界:本模块只管「把发射点文本解析成指标名集合」,不判红、不读台账有效期、不做棘轮。
 * 判据留在各自的门里,两边按同一个 `EMISSION_ROOTS` 与同一套正则取样。
 */

import { gitRaw } from './face-reader.mjs'

/** 扫发射点的代码根(相对仓库根)。两份门共用,加根目录只改这一处。 */
export const EMISSION_ROOTS = ['apps/ai-service/app', 'apps/api/src', 'packages', 'monitoring/alertbridge']

export const PY_METRIC_RE =
  /(?:Counter|Histogram|Gauge|Summary|Info|Enum)\(\s*(?:\r?\n\s*)?['"]([a-zA-Z_:][a-zA-Z0-9_:]*)['"]/g
export const TS_NAME_RE = /\bname:\s*['"]([a-zA-Z_:][a-zA-Z0-9_:]*)['"]/g
// 手写渲染型端点(如 apps/api 的 /business-metrics 自己拼 PromQL 文本)不用 prom-client
// 的 name: 声明,指标名以字符串字面量出现 —— 不认这一形会把它们误判成幽灵。
export const TS_LITERAL_RE = /['"]([a-z][a-z0-9_]{3,}_(?:total|seconds|bytes|ms|info|ratio))['"]/g
// 手拼 Prometheus 文本的两种真实形状:HELP 行里的名字,与模板串里"名字{标签}"的序列行。
// 只认相邻引号的那一条会漏掉这两形(business_ai_* / business_funnel_total 都住在这里),
// 漏了就是门把自己的仓判成幽灵 —— 判据假阳比漏判更贵,因为它逼人跳门。
export const TS_HELP_RE = /#\s*HELP\s+([a-zA-Z_:][a-zA-Z0-9_:]*)/g
export const TS_SERIES_RE = /[`'"]([a-z][a-z0-9_]{3,})\{/g

/** 按 prometheus_client / prom-client 的后缀规则展开一个声明名的合法暴露形态。 */
export function normalizedNameVariants(name) {
  const base = name.endsWith('_total') ? name.slice(0, -6) : name
  return new Set([
    name,
    base,
    `${base}_total`,
    `${base}_bucket`,
    `${base}_count`,
    `${base}_sum`,
    `${base}_created`,
    `${base}_info`,
  ])
}

/**
 * 发射点源文件筛选:只要源码,且绝不进 node_modules/dist/.venv(junction 会递归穿透)。
 * `cjs` 必须在表里:monitoring/alertbridge/alert-webhook-bridge.cjs 是常驻生产服务,
 * 它手拼 ihui_alertbridge_* 的 HELP/样本行。少了这一档,桥的全部指标在门眼里都是幽灵,
 * 而它们在本机 Prometheus 里天天有序列 ⇒ 逼人来一句"这名字明明是活的"。
 */
export function isSourceFile(p) {
  if (/(^|\/)(node_modules|dist|build|\.venv|venv|__pycache__|\.next|coverage)(\/|$)/.test(p)) return false
  return /\.(py|ts|tsx|mjs|cjs|js)$/.test(p)
}

/** 读外部导出器台账,按 until 过期窗过滤;取不到返回 missing(调用方自判是否未判定)。 */
export function readExternalLedger(faceRead, ledgerRel) {
  const raw = faceRead(ledgerRel)
  if (raw === null) return { prefixes: [], entries: [], missing: true }
  const parsed = JSON.parse(raw)
  const now = Date.now()
  const live = (parsed.entries || []).filter((e) => !e.until || new Date(e.until).getTime() > now)
  return {
    prefixes: live.map((e) => e.prefix),
    entries: live,
    missing: false,
    expired: (parsed.entries || []).length - live.length,
  }
}

/** 用 git grep 一次取回审面上的发射点声明(逐文件 git show 要几千次调用,进不了提交链)。 */
export function emittedViaGitGrep(root, face) {
  // git grep 无命中时 exit 1 且 stdout 为空 —— 那是"一个都没有",不是"取不到"§0.3
  const raw = (args) => {
    try {
      return gitRaw(args, root, { maxBuffer: 128 * 1024 * 1024 })
    } catch (e) {
      if (typeof e?.stdout === 'string') return e.stdout
      return null
    }
  }
  // git grep 的参数次序是 pattern → rev → -- pathspec;把 HEAD 写在 pattern 前面
  // 会被当成"用 HEAD 这个字串去搜",静默返回空 ⇒ 判据失明(§0.3 宁可判未判定)
  const opts = face === 'staged' ? ['--cached'] : []
  const rev = face === 'staged' ? [] : ['HEAD']
  const calls = [
    {
      args: [
        'grep',
        '-h',
        '-E',
        '-A',
        '1',
        ...opts,
        '(Counter|Histogram|Gauge|Summary|Info|Enum)\\(',
        ...rev,
        '--',
        'apps/ai-service/app',
      ],
      re: PY_METRIC_RE,
    },
    // 路径清单唯一来源 = EMISSION_ROOTS(去掉 python 那一格,它有自己的调用);
    // 在这里再手抄一遍就是第二份真相,加根目录时必漏(2026-10-17 monitoring/alertbridge 漏了一整天)。
    {
      args: [
        'grep',
        '-h',
        '-E',
        ...opts,
        '\\bname:\\s*[\'"][a-z_][a-z0-9_]*[\'"]|[\'"][a-z][a-z0-9_]{3,}_(total|seconds|bytes|ms|info|ratio)[\'"]|#\\s*HELP\\s+[a-z_][a-z0-9_]*',
        ...rev,
        '--',
        ...EMISSION_ROOTS.filter((r) => r !== 'apps/ai-service/app'),
      ],
      re: null,
      res: [TS_NAME_RE, TS_LITERAL_RE, TS_HELP_RE, TS_SERIES_RE],
    },
  ]
  const set = new Set()
  let scanned = 0
  for (const c of calls) {
    const out = raw(c.args)
    if (out === null) return { set: null, scanned: 0, reason: `审面(${face})上 git grep 失败,取不到发射点` }
    scanned++
    for (const re of c.res || [c.re]) {
      re.lastIndex = 0
      let m
      while ((m = re.exec(out)) !== null) {
        for (const v of normalizedNameVariants(m[1])) set.add(v)
      }
    }
  }
  return { set, scanned }
}

/** 逐文件读回发射点集合(worktree 面与 git grep 早退时的回退路)。 */
export function buildEmittedSet(pathsOf, readText) {
  const set = new Set()
  let scanned = 0
  for (const root of EMISSION_ROOTS) {
    for (const p of pathsOf(root)) {
      if (!isSourceFile(p)) continue
      const text = readText(p)
      if (text === null) continue
      scanned++
      const regexes = p.endsWith('.py') ? [PY_METRIC_RE] : [TS_NAME_RE, TS_LITERAL_RE, TS_HELP_RE, TS_SERIES_RE]
      for (const re of regexes) {
        re.lastIndex = 0
        let m
        while ((m = re.exec(text)) !== null) {
          for (const v of normalizedNameVariants(m[1])) set.add(v)
        }
      }
    }
  }
  return { set, scanned }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 递归收集 JSON 结构里 expr/definition/query 三类表达式文本(两门指标门共用)。 */
export function collectExprTexts(node, out) {
  if (Array.isArray(node)) {
    for (const v of node) collectExprTexts(v, out)
    return
  }
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === 'string' && (k === 'expr' || k === 'definition' || k === 'query')) out.push(v)
      else collectExprTexts(v, out)
    }
  }
}
