// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * canary-verdict — 金丝雀发布观察窗的采样、比对与裁决(O65 第 2 期 · 2026-10-26 立)。
 *
 * 补的那一格:部署环此前只有「健康门禁」(三项全绿的瞬时证明)。门禁答不出两个问题:
 *   ① 新版本相对**上一版**有没有回归(错误率抬了、P95 延迟慢了);
 *   ② 切流之后持续几十秒里还稳不稳(门禁是逐轮探测,末轮全绿即放行)。
 * 本模块把这两件事做成可复核的判据:同一批源站端点先采基线(上一版)、再采候选(新版),
 * 按 scripts/data/canary-policy.json 的阈值出 `pass/fail/unknown` 三态,并由调用方
 * (deploy/win/ihui-deploy-loop.ps1)在 fail 时自动回滚、写 deploy-decision 台账。
 *
 * 判据纪律(违反任何一条 = 观察窗变成误报机器):
 *  - **只有 kind=origin 的端点参与裁决**:127.0.0.1 直探不经 Cloudflare,量得出真错误率/延迟;
 *    kind=public 只记录、只报告 —— 隧道抖一下就把好构建判成坏,等于给发布链加一道恒红门(§12e)。
 *  - **未知不算失败**:fetch 超时/传输不可达/HTTP 429 记 unknown,不计入错误率分母;
 *    未知占比过高 ⇒ 该端点判 unknown ⇒ 整轮 unknown(不据此回滚,也不冒充通过)。
 *  - **拿不到基线不是罪**:首次运行没有上一版样本 ⇒ 只按绝对阈值判;有基线才启用相对阈值,
 *    且基线样本数不足 minSamples 时不启用相对判据 —— 不拿 1 个样本的 P95 当基准。
 *  - 阈值只在 scripts/data/canary-policy.json,本文件不内置第二份数值;形状坏 ⇒ 抛
 *    CanaryShapeError,CLI exit 2(未判定),绝不回落默认值放行(§0.3)。
 *  - 裁决与台账写入分开:台账写失败只喊一声,**不改**裁决退出码(记账不改变落地成败,
 *    与 commit-attestation 同一条边界)。
 *
 * 退出码:
 *   0 — pass(放量完成)
 *   3 — fail(观察窗异常 ⇒ 调用方自动回滚)
 *   2 — unknown / 输入或策略形状坏(不判过、不回滚,如实喊)
 *
 * 用法:
 *   node scripts/canary-verdict.mjs --sample --stage candidate --out <候选.jsonl>
 *   node scripts/canary-verdict.mjs --decide --candidate <候选.jsonl> [--baseline <基线.jsonl>] --json
 *   node scripts/canary-verdict.mjs --decide --candidate <c> --baseline <b> --record-decision \
 *        --deploy-sha <sha> --ledger <deploy-decisions.jsonl> [--reason-append "<一行观测读数>"] \
 *        [--defer-fail-record:判红不写台账,记录时机交回调用方处置分支(pass/unknown 照旧)]
 *   node scripts/canary-verdict.mjs --self-test
 */
import { makeThrowingCaseCollector } from './lib/selftest-registrant.mjs'
import { parseDashArgs } from './lib/dash-args.mjs'
import { nearestRankPercentile } from './lib/percentile.mjs'
import { lookup } from 'node:dns/promises'
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { appendDecision, buildDecision, formatDecisionLine } from './deploy-decision.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const POLICY_PATH = join(ROOT, 'scripts', 'data', 'canary-policy.json')

export const EXIT_PASS = 0
export const EXIT_UNKNOWN = 2
export const EXIT_FAIL = 3

const VERDICTS = ['pass', 'fail', 'unknown']
const KINDS = ['origin', 'public']
const MAX_TEXT = 400

export class CanaryShapeError extends Error {}

const asText = (v) =>
  (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v)).trim()
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isPosInt = (v) => Number.isInteger(v) && v > 0
const pct = (n) => `${(n * 100).toFixed(1)}%`

/**
 * 策略加载 + 形状锁。任何一处不合规都抛 CanaryShapeError ⇒ CLI exit 2「未判定」。
 * 端点集必须至少有一条 origin 腿 —— 只有 public 腿的策略无法出可回滚的结论。
 */
export function loadPolicy(rawText) {
  let doc
  try {
    doc = JSON.parse(rawText)
  } catch (e) {
    throw new CanaryShapeError(`金丝雀策略不是合法 JSON:${e?.message ?? e}`)
  }
  if (!isPlainObject(doc)) throw new CanaryShapeError('金丝雀策略必须是 JSON 对象')
  if (!isPosInt(doc.version)) throw new CanaryShapeError('策略形状坏:version 必须是正整数')

  const win = doc.window
  if (!isPlainObject(win)) throw new CanaryShapeError('策略形状坏:缺 window 对象')
  for (const k of ['ticks', 'gapMs', 'timeoutMs']) {
    if (!isPosInt(win[k])) throw new CanaryShapeError(`策略形状坏:window.${k} 必须是正整数`)
  }
  // 预热轮数(可选,缺省 0 —— 既有策略/夹具不写这一项时口径完全不变)。
  // 必须 < ticks:预热拍会被剔除,若把观察窗全部吃掉就没有稳态样本可判,等于用"没样本"放行。
  if (win.warmupTicks !== undefined) {
    if (!Number.isInteger(win.warmupTicks) || win.warmupTicks < 0) {
      throw new CanaryShapeError('策略形状坏:window.warmupTicks 必须是非负整数')
    }
    if (win.warmupTicks >= win.ticks) {
      throw new CanaryShapeError(
        '策略形状坏:window.warmupTicks 必须小于 window.ticks(否则没有稳态样本可判)',
      )
    }
  }

  const th = doc.thresholds
  if (!isPlainObject(th)) throw new CanaryShapeError('策略形状坏:缺 thresholds 对象')
  for (const k of ['minSamples', 'maxP95Ms', 'maxP95DeltaMs', 'minBaselineP95Ms']) {
    if (!isPosInt(th[k])) throw new CanaryShapeError(`策略形状坏:thresholds.${k} 必须是正整数`)
  }
  for (const k of ['maxErrorRate', 'maxErrorRateDelta', 'maxUnknownRatio']) {
    if (!Number.isFinite(th[k]) || th[k] < 0 || th[k] > 1) {
      throw new CanaryShapeError(`策略形状坏:thresholds.${k} 必须是 0..1 的数`)
    }
  }
  if (!Number.isFinite(th.maxP95Ratio) || th.maxP95Ratio < 1) {
    throw new CanaryShapeError('策略形状坏:thresholds.maxP95Ratio 必须 >= 1')
  }
  if (th.minSamples < 2)
    throw new CanaryShapeError('策略形状坏:minSamples 至少为 2(单样本算不出错误率)')
  // 可选:绝对 P95 维最少要几枚超阈样本才准判死。缺省 2 ⇒ 既有策略文件不写这一项时口径不变
  // (仍不会因为"没写"而退化成 1 枚即死)。写 1 = 显式要回到"单枚即判死"的旧行为,必须是人的决定。
  if (th.minAbsP95OverSamples !== undefined) {
    if (!Number.isInteger(th.minAbsP95OverSamples) || th.minAbsP95OverSamples < 1) {
      throw new CanaryShapeError('策略形状坏:thresholds.minAbsP95OverSamples 必须是 ≥1 的整数')
    }
    if (th.minAbsP95OverSamples > win.ticks) {
      throw new CanaryShapeError(
        `策略形状坏:minAbsP95OverSamples(${th.minAbsP95OverSamples})不得大于 window.ticks(${win.ticks})——` +
          '否则绝对 P95 维永远不会判死,那是把判据改成没有牙齿,而不是在调阈值',
      )
    }
  }

  const eps = doc.endpoints
  if (!Array.isArray(eps) || eps.length === 0)
    throw new CanaryShapeError('策略形状坏:endpoints 必须是非空数组')
  const seen = new Set()
  const out = []
  for (let i = 0; i < eps.length; i += 1) {
    const ep = eps[i]
    if (!isPlainObject(ep)) throw new CanaryShapeError(`端点[${i}] 不是对象`)
    const id = asText(ep.id)
    if (!id) throw new CanaryShapeError(`端点[${i}] 缺 id`)
    if (seen.has(id)) throw new CanaryShapeError(`端点 id 重复:${id}`)
    seen.add(id)
    if (!KINDS.includes(ep.kind))
      throw new CanaryShapeError(`端点 ${id} 的 kind 必须是 ${KINDS.join('/')}`)
    let u
    try {
      u = new URL(asText(ep.url))
    } catch {
      throw new CanaryShapeError(`端点 ${id} 的 url 不是合法绝对 URL`)
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      throw new CanaryShapeError(`端点 ${id} 的 url 必须是 http(s)`)
    }
    if (ep.contains !== undefined && typeof ep.contains !== 'string') {
      throw new CanaryShapeError(`端点 ${id} 的 contains 必须是字符串`)
    }
    out.push({ id, kind: ep.kind, url: u.toString(), contains: ep.contains ?? '' })
  }
  if (!out.some((e) => e.kind === 'origin')) {
    throw new CanaryShapeError('策略形状坏:至少要有一条 kind=origin 的端点(否则无法出可回滚的结论)')
  }
  return { ...doc, window: { ...win }, thresholds: { ...th }, endpoints: out }
}

/**
 * 单条样本形状锁。采样器写盘、判定器读盘共用这一份 —— 两侧各写一遍必然漂移。
 * 未知行(半截/坏 JSON/缺键)不参与统计,但由调用方如实计数,不得当成"没有样本"。
 */
export function normalizeSample(raw, where = 'sample') {
  if (!isPlainObject(raw)) throw new CanaryShapeError(`${where} 不是对象`)
  const endpoint = asText(raw.endpoint)
  if (!endpoint) throw new CanaryShapeError(`${where} 缺 endpoint`)
  const kind = asText(raw.kind) || 'origin'
  if (!KINDS.includes(kind)) throw new CanaryShapeError(`${where} 的 kind 非法:${kind}`)
  const verdict = asText(raw.verdict)
  if (!VERDICTS.includes(verdict)) throw new CanaryShapeError(`${where} 的 verdict 非法:${verdict}`)
  const ms = Number(raw.ms)
  if (!Number.isFinite(ms) || ms < 0) throw new CanaryShapeError(`${where} 的 ms 必须是非负数`)
  const status = Number.isInteger(raw.status) ? raw.status : 0
  return {
    endpoint,
    kind,
    verdict,
    ms,
    status,
    stage: asText(raw.stage) || 'candidate',
    ts: asText(raw.ts),
  }
}

/** 解析 JSONL:返回 {records, badLines}。坏行不静默丢弃 —— 由调用方决定怎么喊。 */
export function parseSampleLines(text, where = 'samples') {
  const records = []
  const badLines = []
  const lines = String(text ?? '').split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const t = lines[i].trim()
    if (!t) continue
    let obj
    try {
      obj = JSON.parse(t)
    } catch {
      badLines.push({ line: i + 1, why: 'JSON 解析失败' })
      continue
    }
    try {
      records.push(normalizeSample(obj, `${where}:${i + 1}`))
    } catch (e) {
      badLines.push({ line: i + 1, why: e?.message ?? String(e) })
    }
  }
  return { records, badLines }
}

/** 最近秩法的 P95:排序后取 ceil(0.95n) 那一个(n=1 时就是它自己)。 */
export function percentile95(values) {
  return nearestRankPercentile(values, 95, { filterFinite: true })
}

/**
 * 按端点汇总。measured = pass + fail(unknown 不进分母 —— 拿不到答案的探测不是答案);
 * errorRate = fail/measured;P95 只取 pass 样本的耗时(失败响应的耗时没有延迟语义)。
 */
export function summarizeSamples(records) {
  const byId = new Map()
  for (const r of records) {
    if (!byId.has(r.endpoint)) {
      byId.set(r.endpoint, { id: r.endpoint, kind: r.kind, pass: [], fail: 0, unknown: 0 })
    }
    const s = byId.get(r.endpoint)
    if (r.verdict === 'pass') s.pass.push(r.ms)
    else if (r.verdict === 'fail') s.fail += 1
    else s.unknown += 1
  }
  const out = new Map()
  for (const [id, s] of byId) {
    const total = s.pass.length + s.fail + s.unknown
    const measured = s.pass.length + s.fail
    out.set(id, {
      id,
      kind: s.kind,
      total,
      pass: s.pass.length,
      fail: s.fail,
      unknown: s.unknown,
      measured,
      errorRate: measured > 0 ? s.fail / measured : 0,
      p95Ms: percentile95(s.pass),
      // 单枚样本判死的成因面(2026-11-06 实测,见 judgeEndpoint 内 B 档注释):最近秩 P95 在
      // n≤20 时恒等于最大值 ⇒ 光看 p95Ms 分不出"整体变慢"与"一枚离群"。这里把超阈样本数
      // 显式量出来交给调用方,不在本层做任何阈值判断(阈值仍只有 th 一份)。
      passMs: s.pass.slice(),
    })
  }
  return out
}

function judgeEndpoint({ id, kind, cand, base, th }) {
  // 单枚离群的读数槽(两维各自可能填一条:绝对阈值维 / 相对基线维;末行必须把它们都说出来)
  const outlierNotes = []
  if (!cand) {
    return { id, kind, verdict: 'unknown', reason: `${id}:候选无样本(未判定)` }
  }
  if (cand.total === 0) return { id, kind, verdict: 'unknown', reason: `${id}:零样本(未判定)` }
  if (cand.unknown / cand.total > th.maxUnknownRatio) {
    return {
      id,
      kind,
      verdict: 'unknown',
      reason: `${id}:未知占比 ${pct(cand.unknown / cand.total)} > ${pct(th.maxUnknownRatio)}(拿不到答案,不判过也不判坏)`,
    }
  }
  if (cand.measured < th.minSamples) {
    return {
      id,
      kind,
      verdict: 'unknown',
      reason: `${id}:有效样本 ${cand.measured} < ${th.minSamples}(样本不足,不出结论)`,
    }
  }
  if (cand.errorRate > th.maxErrorRate) {
    return {
      id,
      kind,
      verdict: 'fail',
      reason: `${id}:错误率 ${pct(cand.errorRate)} > 阈值 ${pct(th.maxErrorRate)}`,
    }
  }
  if (cand.p95Ms !== null && cand.p95Ms > th.maxP95Ms) {
    // B 档(2026-11-06 实测立案,B37):最近秩 P95 在 n≤20 时**恒等于最大值**
    // (`percentile95` 取 ceil(0.95n);n=8 ⇒ 索引 7 ⇒ 就是最慢那一拍)。于是"一枚离群"与
    // "整体变慢"在 p95Ms 这一个数上**不可区分**,而 8 拍的观察窗等于对单枚样本零容忍。
    // 现读近 5 枚 canary-rollback 里 4 枚是 `err=0.0%` 的单枚 P95 触发(1582/2938/3158/2977ms),
    // 其中被判定的是 api-origin,而回滚腿撤的却是 web 构建 ⇒ 一次与失败维无关的自动回滚。
    //
    // 修法只补**输入侧**条件,不抬阈值也不拉长窗口(那两处一字未动):超阈样本数 < 下限时
    // 不判 fail,但**必须出声**(reason 里点名样本数与最慢值),不得静默当"判过且干净"。
    // 真劣化仍会被判死:≥2 枚超阈即 fail,且错误率维与相对维一字未改。
    const minOver = Number.isInteger(th.minAbsP95OverSamples) ? th.minAbsP95OverSamples : 2
    const overCount = (cand.passMs || []).filter(
      (m) => Number.isFinite(m) && m > th.maxP95Ms,
    ).length
    if (overCount >= minOver) {
      return {
        id,
        kind,
        verdict: 'fail',
        reason: `${id}:P95 ${Math.round(cand.p95Ms)}ms > 绝对阈值 ${th.maxP95Ms}ms(超阈样本 ${overCount} 枚 ≥ ${minOver})`,
      }
    }
    // 落到这里 = 单枚离群 ⇒ 不判死,但把这一格挂进末行读数(调用方原样落台账,不是吞掉)。
    outlierNotes.push(
      `⚠️ 单枚离群未判死:P95 ${Math.round(cand.p95Ms)}ms > ${th.maxP95Ms}ms 但超阈样本仅 ${overCount} 枚(< ${minOver})⇒ 进队列并出声,不自动回滚`,
    )
  }
  const baseUsable = base && base.measured >= th.minSamples
  if (baseUsable && cand.errorRate - base.errorRate > th.maxErrorRateDelta) {
    return {
      id,
      kind,
      verdict: 'fail',
      reason: `${id}:错误率较基线抬升 ${pct(cand.errorRate - base.errorRate)} > ${pct(th.maxErrorRateDelta)}(基线 ${pct(base.errorRate)})`,
    }
  }
  if (
    baseUsable &&
    base.p95Ms !== null &&
    base.p95Ms >= th.minBaselineP95Ms &&
    cand.p95Ms !== null &&
    cand.p95Ms / base.p95Ms > th.maxP95Ratio &&
    cand.p95Ms - base.p95Ms > th.maxP95DeltaMs
  ) {
    // 与上面绝对阈值维同型(B37 当日只修了那一半,这一半漏了):最近秩 P95 在 n≤20 恒等于
    // 最大值 ⇒ "一枚离群"与"整体变慢"在 p95Ms 上一个数上不可区分。
    // 2026-11-10 实测备案(web-origin,sha 0d5844dcf8e):10 拍里首拍 5041ms 是 unknown
    // (status=0,灰度实例刚 up 连不上)、第二拍 4658ms 是冷启动首帧,其余 8 拍 27~138ms、
    // err=0.0%、公网腿 P95 259ms 全绿 ⇒ P95 被顶到 4658ms,对照基线 275ms 判 16.9x,
    // 触发自动回滚。而 warmup 剔除口径挡不住这一型:预热拍里一旦有 unknown 就"非全绿",
    // 按设计整批并入候选(见 canary-policy.json 的 $comment),冷启动首帧因此直接进判据。
    // 修法与绝对维同源:相对维也要求 ≥minOver 枚样本"各自"同时越过放大与增量阈值才判死,
    // 阈值与窗口一字未动;真劣化(多枚一致变慢)与整体回归照旧 fail。
    const minOverRel = Number.isInteger(th.minAbsP95OverSamples) ? th.minAbsP95OverSamples : 2
    const overRel = (cand.passMs || []).filter(
      (m) =>
        Number.isFinite(m) && m / base.p95Ms > th.maxP95Ratio && m - base.p95Ms > th.maxP95DeltaMs,
    ).length
    if (overRel >= minOverRel) {
      return {
        id,
        kind,
        verdict: 'fail',
        reason: `${id}:P95 ${Math.round(cand.p95Ms)}ms 较基线 ${Math.round(base.p95Ms)}ms 放大 > ${th.maxP95Ratio}x 且增量 > ${th.maxP95DeltaMs}ms(超阈样本 ${overRel} 枚 ≥ ${minOverRel})`,
      }
    }
    outlierNotes.push(
      `⚠️ 单枚离群未判死:P95 ${Math.round(cand.p95Ms)}ms 较基线 ${Math.round(base.p95Ms)}ms 放大 > ${th.maxP95Ratio}x 但超阈样本仅 ${overRel} 枚(< ${minOverRel})⇒ 进队列并出声,不自动回滚`,
    )
  }
  const outlierNote = outlierNotes.length ? ` ${outlierNotes.join(' ')}` : ''
  return {
    id,
    kind,
    verdict: 'pass',
    reason: `${id}:错误率 ${pct(cand.errorRate)} / P95 ${cand.p95Ms === null ? 'n/a' : Math.round(cand.p95Ms) + 'ms'}(基线 ${baseUsable ? pct(base.errorRate) + ' / ' + (base.p95Ms === null ? 'n/a' : Math.round(base.p95Ms) + 'ms') : '无可用基线'})${outlierNote}`,
  }
}

/**
 * 裁决本体(纯函数)。只让 origin 端点决定 verdict;public 端点逐条进 details 供人读,
 * 不进 reasons 的失败判据 —— 这是本模块头注那条纪律的唯一实现处。
 */
export function decideCanary({
  baseline = [],
  candidate = [],
  policy,
  baselineBadLines = 0,
  candidateBadLines = 0,
} = {}) {
  if (!policy) throw new CanaryShapeError('decideCanary 缺 policy')
  if (candidate.length === 0) throw new CanaryShapeError('候选样本为空 ⇒ 未判定(空数组不记绿)')
  const baseStats = summarizeSamples(baseline)
  const candStats = summarizeSamples(candidate)
  const originIds = policy.endpoints.filter((e) => e.kind === 'origin').map((e) => e.id)
  const publicIds = policy.endpoints.filter((e) => e.kind === 'public').map((e) => e.id)

  const details = []
  for (const id of originIds) {
    details.push(
      judgeEndpoint({
        id,
        kind: 'origin',
        cand: candStats.get(id),
        base: baseStats.get(id),
        th: policy.thresholds,
      }),
    )
  }
  for (const id of publicIds) {
    const c = candStats.get(id)
    const b = baseStats.get(id)
    details.push({
      id,
      kind: 'public',
      verdict:
        !c || c.total === 0
          ? 'unknown'
          : c.unknown / c.total > policy.thresholds.maxUnknownRatio
            ? 'unknown'
            : c.errorRate > policy.thresholds.maxErrorRate
              ? 'fail'
              : 'pass',
      reason: c
        ? `${id}:错误率 ${pct(c.errorRate)} / P95 ${c.p95Ms === null ? 'n/a' : Math.round(c.p95Ms) + 'ms'}(公网腿,仅记录、不参与回滚判据${b ? '' : ';无基线'})`
        : `${id}:候选无样本(公网腿,仅记录)`,
    })
  }

  const origin = details.filter((d) => d.kind === 'origin')
  const failing = origin.filter((d) => d.verdict === 'fail')
  const unknown = origin.filter((d) => d.verdict === 'unknown')
  let verdict = 'pass'
  if (failing.length > 0) verdict = 'fail'
  else if (unknown.length > 0) verdict = 'unknown'

  const reasons = []
  if (failing.length) reasons.push(...failing.map((d) => d.reason))
  if (unknown.length) reasons.push(...unknown.map((d) => d.reason))
  if (verdict === 'pass') reasons.push(...origin.map((d) => d.reason))
  if (candidateBadLines > 0)
    reasons.push(`候选样本含 ${candidateBadLines} 条坏行(已忽略,但样本面不完整)`)
  if (baselineBadLines > 0)
    reasons.push(`基线样本含 ${baselineBadLines} 条坏行(相对判据可能不完整)`)

  return {
    verdict,
    exitCode: verdict === 'pass' ? EXIT_PASS : verdict === 'fail' ? EXIT_FAIL : EXIT_UNKNOWN,
    comparedWithBaseline: baseStats.size > 0,
    dims: failing.length ? failing.map((d) => d.id) : unknown.map((d) => d.id),
    details,
    reasons,
    baseline: Object.fromEntries([...baseStats].map(([k, v]) => [k, v])),
    candidate: Object.fromEntries([...candStats].map(([k, v]) => [k, v])),
  }
}

/** 单次探测:pass = 状态码 2xx/3xx 且(如有)正文命中;429/网络错误 = unknown;其余 = fail。 */
async function probeEndpoint(ep, timeoutMs, fetchImpl) {
  const started = performance.now()
  try {
    const res = await fetchImpl(ep.url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'user-agent': 'ihui-canary/1' },
    })
    const body = await res.text()
    const ms = performance.now() - started
    if (res.status === 429) return { verdict: 'unknown', status: res.status, ms }
    if (res.status >= 200 && res.status < 400) {
      if (ep.contains && !body.includes(ep.contains))
        return { verdict: 'fail', status: res.status, ms }
      return { verdict: 'pass', status: res.status, ms }
    }
    return { verdict: 'fail', status: res.status, ms }
  } catch {
    return { verdict: 'unknown', status: 0, ms: performance.now() - started }
  }
}

/**
 * 采样:观察窗前固定预热 → 8 拍稳态窗口。逐条落 JSONL(只写进判据的样本)。
 *
 * 暖机口径(2026-11-02 立,window.warmupTicks 驱动):
 *  - **为什么剔除**:灰度实例刚起时 Next 的路由还没预编译、JS 还没热,第一拍的耗时是
 *    实例启动成本,不是线上表现。2026-11-02 实测 web-origin 首拍 2937.606ms、后续 7 拍
 *    38-50ms,而 8 拍最近秩 P95(n=8 取最大值)被首拍顶到 2938ms > 1500ms ⇒ 好构建被判死
 *    并自动回滚。剔除的是「冷启动那一拍」,不是把阈值放宽:阈值 1500ms 与 8 拍窗口一字未改。
 *  - **预热怎么打**:与观察窗同一端点集(web 首屏 HTML + api/llm 健康检查 + 公网腿,
 *    不另造第二份路由表),连续打 warmupTicks 轮、不插 gapMs —— 暖机要的是尽快把路由与
 *    JS 热起来;5s 间隔留给观察窗,保持原口径。
 *  - **失败不洗白(按端点)**:同一端点的预热拍只有**全绿**才整组剔除;该端点任一非 pass ⇒
 *    只把**该端点**的预热拍并入候选样本,让判据看见它 —— 硬失败(5xx/正文不命中)照样判死;
 *    拿不到答案(超时/429)按本模块三态纪律记 unknown,不冒充失败,也不静默吃掉。
 *    **不跨端点牵连**:公网腿预热 unknown 只是隧道抖一下,它本来就不进判据;若用"全场非绿"
 *    做剔除条件,一条 public 腿的 unknown 会把 origin 腿的冷启动首拍拖进 P95 —— 2026-11-02
 *    13:21 实测正是这样二次误杀(web-origin 暖机 3158ms,后 9 拍 55-73ms)。
 */
export async function runSampling({
  policy,
  stage,
  out,
  fetchImpl = globalThis.fetch,
  now = () => new Date(),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
}) {
  if (!policy) throw new CanaryShapeError('runSampling 缺 policy')
  if (!out) throw new CanaryShapeError('runSampling 缺 out 路径')
  const warmTicks = policy.window.warmupTicks ?? 0
  const warmRecords = []
  const probeOnce = async (ep) => {
    const r = await probeEndpoint(ep, policy.window.timeoutMs, fetchImpl)
    return {
      v: 1,
      ts: now().toISOString(),
      stage,
      endpoint: ep.id,
      kind: ep.kind,
      verdict: r.verdict,
      status: r.status,
      ms: Math.round(r.ms * 1000) / 1000,
    }
  }
  for (let tick = 0; tick < warmTicks; tick += 1) {
    for (const ep of policy.endpoints) warmRecords.push(await probeOnce(ep))
  }
  // 按端点决定剔除:某端点预热全绿 ⇒ 该端点预热拍不进候选;非绿 ⇒ 该端点预热拍整体并入。
  const mergedWarm = []
  const mergedIds = []
  for (const ep of policy.endpoints) {
    const rows = warmRecords.filter((r) => r.endpoint === ep.id)
    if (rows.every((r) => r.verdict === 'pass')) continue
    mergedWarm.push(...rows)
    mergedIds.push(ep.id)
  }
  const records = mergedWarm
  for (let tick = 0; tick < policy.window.ticks; tick += 1) {
    for (const ep of policy.endpoints) records.push(await probeOnce(ep))
    if (tick < policy.window.ticks - 1) await sleep(policy.window.gapMs)
  }
  mkdirSync(dirname(resolve(out)), { recursive: true })
  writeFileSync(out, `${records.map((r) => JSON.stringify(r)).join('\n')}\n`, 'utf8')
  return {
    out,
    count: records.length,
    records,
    warmup: {
      ticks: warmTicks,
      excluded: mergedIds.length === 0,
      merged: mergedIds,
      records: warmRecords,
    },
  }
}

function readIfExists(p) {
  if (!p || !existsSync(p)) return null
  return readFileSync(p, 'utf8')
}

// 参数解析走 scripts/lib/dash-args.mjs(单一真相源,2026-12-15 三族 20 份副本收成一份)
const parseArgs = (argv) => parseDashArgs(argv, { positional: true })

/** 决策出口:复用 deploy-decision 的唯一构造/追加实现,本文件不另拼一份台账格式。 */
export function recordCanaryDecision({ verdict, dims, reasons, sha, ledger, now }) {
  const action =
    verdict === 'pass' ? 'canary-pass' : verdict === 'fail' ? 'canary-rollback' : 'canary-unproven'
  const gateVerdict = verdict === 'pass' ? 'pass' : verdict === 'fail' ? 'fail' : 'unknown'
  const text = reasons.join(';')
  const decision = buildDecision(
    {
      action,
      sha,
      gateVerdict,
      failDims: dims,
      reason: text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text,
    },
    now ? { now } : {},
  )
  appendDecision(ledger, decision)
  return decision
}

async function selfTest() {
  const { checks, t } = makeThrowingCaseCollector()
  // 采样面用例要 await(假 fetch 自带延时才量得出冷启动耗时);同步用例继续走 t(),不重排既有断言。
  const ta = async (name, fn) => {
    try {
      await fn()
      checks.push({ name, ok: true })
    } catch (e) {
      checks.push({ name, ok: false, why: e?.message ?? String(e) })
    }
  }
  const th = {
    minSamples: 3,
    maxErrorRate: 0.2,
    maxErrorRateDelta: 0.1,
    maxP95Ms: 500,
    maxP95Ratio: 2,
    maxP95DeltaMs: 100,
    minBaselineP95Ms: 10,
    maxUnknownRatio: 0.5,
  }
  const policy = {
    window: { ticks: 1, gapMs: 1, timeoutMs: 1 },
    thresholds: th,
    endpoints: [
      { id: 'a', kind: 'origin', url: 'http://127.0.0.1:1/', contains: '' },
      { id: 'p', kind: 'public', url: 'http://127.0.0.1:2/', contains: '' },
    ],
  }
  const rec = (endpoint, verdict, ms, kind = 'origin') => ({
    endpoint,
    kind,
    verdict,
    ms,
    status: verdict === 'pass' ? 200 : 500,
    stage: 'candidate',
    ts: '',
  })

  t('全绿 ⇒ pass', () => {
    const r = decideCanary({
      policy,
      candidate: [rec('a', 'pass', 10), rec('a', 'pass', 12), rec('a', 'pass', 11)],
    })
    if (r.verdict !== 'pass' || r.exitCode !== 0) throw new Error(`实得 ${r.verdict}/${r.exitCode}`)
  })
  t('错误率超绝对阈值 ⇒ fail', () => {
    const c = [rec('a', 'fail', 10), rec('a', 'fail', 10), rec('a', 'pass', 10)]
    const r = decideCanary({ policy, candidate: c })
    if (r.verdict !== 'fail' || r.exitCode !== 3) throw new Error(`实得 ${r.verdict}/${r.exitCode}`)
  })
  t('P95 超绝对阈值 ⇒ fail', () => {
    const c = [rec('a', 'pass', 600), rec('a', 'pass', 700), rec('a', 'pass', 800)]
    const r = decideCanary({ policy, candidate: c })
    if (r.verdict !== 'fail') throw new Error(`实得 ${r.verdict}`)
  })
  // —— B 档成对用例(2026-11-06,B37:最近秩 P95 在 n≤20 恒等于最大值 ⇒ 一枚离群即判死)——
  t('B1 单枚超阈 + 其余快 ⇒ 不 fail,但 reason 必须出声点名"单枚离群未判死"', () => {
    const c = [rec('a', 'pass', 600), rec('a', 'pass', 10), rec('a', 'pass', 12)]
    const r = decideCanary({ policy, candidate: c })
    if (r.verdict !== 'pass') throw new Error(`实得 ${r.verdict}(期望 pass:超阈样本只有 1 枚)`)
    const line = JSON.stringify(r)
    if (!line.includes('单枚离群未判死'))
      throw new Error(`没出声就是静默放行(§0.3):${line.slice(0, 260)}`)
    if (!line.includes('超阈样本仅 1 枚')) throw new Error(`读数没给样本数:${line.slice(0, 260)}`)
  })
  t('B2 两枚超阈 ⇒ 仍 fail(证明 B 档不是把真劣化洗白)', () => {
    const c = [rec('a', 'pass', 600), rec('a', 'pass', 700), rec('a', 'pass', 12)]
    const r = decideCanary({ policy, candidate: c })
    if (r.verdict !== 'fail' || r.exitCode !== 3) throw new Error(`实得 ${r.verdict}/${r.exitCode}`)
  })
  t('B3 变异自证:minAbsP95OverSamples=1 时单枚立刻翻回 fail(证明确实是这个字段在起作用)', () => {
    const one = {
      ...policy,
      thresholds: { ...th, minAbsP95OverSamples: 1 },
      window: { ticks: 3, gapMs: 1, timeoutMs: 1 },
    }
    const c = [rec('a', 'pass', 600), rec('a', 'pass', 10), rec('a', 'pass', 12)]
    const r = decideCanary({ policy: one, candidate: c })
    if (r.verdict !== 'fail')
      throw new Error(`摘掉下限后仍 ${r.verdict} ⇒ B1 是被别的档顺手接住的,不是本档的功劳`)
  })
  t('B4 反证:下限写成非整数 / 大于 ticks ⇒ 抛形状错(不许把档位改成永远不会判死)', () => {
    const bad1 = { ...policy, thresholds: { ...th, minAbsP95OverSamples: 1.5 } }
    const bad2 = {
      ...policy,
      thresholds: { ...th, minAbsP95OverSamples: 9 },
      window: { ticks: 3, gapMs: 1, timeoutMs: 1 },
    }
    let n = 0
    for (const p of [bad1, bad2]) {
      try {
        loadPolicy(JSON.stringify(p))
      } catch (e) {
        if (!(e instanceof CanaryShapeError)) throw new Error(`抛错类型不对:${e?.message ?? e}`)
        n += 1
      }
    }
    if (n !== 2) throw new Error(`两条形状坏只有 ${n} 条被拦住`)
  })
  // —— B5~B7(2026-11-10 立:B37 漏掉的另一半 —— 相对基线 P95 维)——
  t('B5 相对基线单枚离群 ⇒ 不 fail,且相对维必须出声点名"单枚离群未判死"', () => {
    const base = [rec('a', 'pass', 275), rec('a', 'pass', 275), rec('a', 'pass', 275)]
    const c = [rec('a', 'pass', 4658), rec('a', 'pass', 117), rec('a', 'pass', 44)]
    const r = decideCanary({ policy, baseline: base, candidate: c })
    if (r.verdict !== 'pass') throw new Error(`实得 ${r.verdict}(期望 pass:两维各只有 1 枚超阈)`)
    const line = JSON.stringify(r)
    if (!line.includes('单枚离群未判死'))
      throw new Error(`没出声就是静默放行(§0.3):${line.slice(0, 300)}`)
    if (!line.includes('较基线'))
      throw new Error(`相对基线维没出声,只被绝对维接住了:${line.slice(0, 300)}`)
    if (!line.includes('超阈样本仅 1 枚')) throw new Error(`读数没给样本数:${line.slice(0, 300)}`)
  })
  t('B6 相对基线两枚离群 ⇒ 仍 fail(绝对阈值抬到不参战,证明相对维自己判死)', () => {
    const wide = { ...policy, thresholds: { ...th, maxP95Ms: 100000 } }
    const base = [rec('a', 'pass', 275), rec('a', 'pass', 275), rec('a', 'pass', 275)]
    const c = [rec('a', 'pass', 4658), rec('a', 'pass', 1200), rec('a', 'pass', 44)]
    const r = decideCanary({ policy: wide, baseline: base, candidate: c })
    if (r.verdict !== 'fail') throw new Error(`实得 ${r.verdict}(期望 fail:两枚各自越过放大与增量)`)
    if (!JSON.stringify(r).includes('超阈样本 2 枚'))
      throw new Error(`fail 理由没给超阈样本数:${JSON.stringify(r).slice(0, 300)}`)
  })
  t('B7 变异自证:minAbsP95OverSamples=1 时相对维单枚立刻翻回 fail(确证是本档在起作用)', () => {
    const one = { ...policy, thresholds: { ...th, maxP95Ms: 100000, minAbsP95OverSamples: 1 } }
    const base = [rec('a', 'pass', 275), rec('a', 'pass', 275), rec('a', 'pass', 275)]
    const c = [rec('a', 'pass', 4658), rec('a', 'pass', 117), rec('a', 'pass', 44)]
    const r = decideCanary({ policy: one, baseline: base, candidate: c })
    if (r.verdict !== 'fail')
      throw new Error(`摘掉下限后仍 ${r.verdict} ⇒ B5 是被别的档顺手接住的,不是相对维的功劳`)
  })
  t('相对基线错误率抬升 ⇒ fail', () => {
    const base = [rec('a', 'pass', 10), rec('a', 'pass', 10), rec('a', 'pass', 10)]
    const cand = [rec('a', 'fail', 10), rec('a', 'pass', 10), rec('a', 'pass', 10)]
    const r = decideCanary({ policy, baseline: base, candidate: cand })
    if (r.verdict !== 'fail') throw new Error(`实得 ${r.verdict}`)
  })
  t('未知占比过高 ⇒ unknown,不判 fail', () => {
    const c = [rec('a', 'unknown', 10), rec('a', 'unknown', 10), rec('a', 'pass', 10)]
    const r = decideCanary({ policy, candidate: c })
    if (r.verdict !== 'unknown' || r.exitCode !== 2)
      throw new Error(`实得 ${r.verdict}/${r.exitCode}`)
  })
  t('样本不足 ⇒ unknown', () => {
    const c = [rec('a', 'pass', 10), rec('a', 'pass', 10)]
    const r = decideCanary({ policy, candidate: c })
    if (r.verdict !== 'unknown') throw new Error(`实得 ${r.verdict}`)
  })
  t('public 腿坏不触发回滚', () => {
    const c = [
      rec('a', 'pass', 10),
      rec('a', 'pass', 10),
      rec('a', 'pass', 10),
      rec('p', 'fail', 10, 'public'),
      rec('p', 'fail', 10, 'public'),
      rec('p', 'fail', 10, 'public'),
    ]
    const r = decideCanary({ policy, candidate: c })
    if (r.verdict !== 'pass') throw new Error(`实得 ${r.verdict}`)
  })
  t('候选为空必须抛(空数组不记绿)', () => {
    let hit = false
    try {
      decideCanary({ policy, candidate: [] })
    } catch (e) {
      hit = e instanceof CanaryShapeError
    }
    if (!hit) throw new Error('未抛 CanaryShapeError')
  })
  t('策略缺 origin 腿必须拒', () => {
    let hit = false
    try {
      loadPolicy(
        JSON.stringify({
          version: 1,
          window: { ticks: 1, gapMs: 1, timeoutMs: 1 },
          thresholds: th,
          endpoints: [{ id: 'p', kind: 'public', url: 'http://127.0.0.1:1/' }],
        }),
      )
    } catch (e) {
      hit = e instanceof CanaryShapeError
    }
    if (!hit) throw new Error('未拒')
  })
  t('P95 最近秩法', () => {
    const v = percentile95([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    if (v !== 10) throw new Error(`实得 ${v}`)
    if (percentile95([]) !== null) throw new Error('空集应为 null')
  })
  t('坏行被计数但不污染样本', () => {
    const { records, badLines } = parseSampleLines(
      `${JSON.stringify(rec('a', 'pass', 10))}\nhalf-line\n`,
    )
    if (records.length !== 1 || badLines.length !== 1)
      throw new Error(`records=${records.length} bad=${badLines.length}`)
  })
  t('决策出口写到正确 action', () => {
    const dir = join(ROOT, '.ihui-agent', 'tmp')
    mkdirSync(dir, { recursive: true })
    const ledger = join(dir, `canary-selftest-${process.pid}.jsonl`)
    try {
      const d = recordCanaryDecision({
        verdict: 'fail',
        dims: ['a'],
        reasons: ['x'],
        sha: 'c05ca0d5',
        ledger,
      })
      if (d.action !== 'canary-rollback' || d.gateVerdict !== 'fail')
        throw new Error(`action=${d.action}`)
      const line = readFileSync(ledger, 'utf8').trim().split(/\r?\n/).pop()
      if (JSON.parse(line).action !== 'canary-rollback') throw new Error('台账行 action 不符')
    } finally {
      try {
        unlinkSync(ledger)
      } catch {}
    }
  })
  t('warmupTicks 形状锁:可选、非负、必须小于 ticks', () => {
    const base = {
      version: 1,
      window: { ticks: 8, gapMs: 1, timeoutMs: 1, warmupTicks: 2 },
      thresholds: th,
      endpoints: [{ id: 'a', kind: 'origin', url: 'http://127.0.0.1:1/' }],
    }
    const ok = loadPolicy(JSON.stringify(base))
    if (ok.window.warmupTicks !== 2) throw new Error('warmupTicks 未被保留')
    for (const bad of [-1, 1.5, 8, 9]) {
      let hit = false
      try {
        loadPolicy(JSON.stringify({ ...base, window: { ...base.window, warmupTicks: bad } }))
      } catch (e) {
        hit = e instanceof CanaryShapeError
      }
      if (!hit) throw new Error(`warmupTicks=${bad} 未拒`)
    }
  })

  // 采样面夹具:1 个 origin 端点、2 轮暖机 + 2 拍稳态(短窗口,只为验证口径;真策略是 2 + 8)。
  // 前 2 次调用落在暖机拍(1 端点 × 2 轮),其余落在稳态拍。
  const mkWarmPolicy = (thOver = {}) => ({
    window: { ticks: 2, gapMs: 1, timeoutMs: 1000, warmupTicks: 2 },
    thresholds: { ...th, minSamples: 2, ...thOver },
    endpoints: [{ id: 'a', kind: 'origin', url: 'http://127.0.0.1:1/', contains: '' }],
  })
  const fakeFetch = ({ warmMs = 0, warmStatus = 200, steadyMs = 0 }) => {
    let calls = 0
    return async () => {
      calls += 1
      const warm = calls <= 2
      const ms = warm ? warmMs : steadyMs
      if (ms > 0) await new Promise((r) => setTimeout(r, ms))
      return { status: warm ? warmStatus : 200, text: async () => '' }
    }
  }

  await ta('冷启动首拍:暖机全绿 ⇒ 预热拍剔除,稳态判 pass', async () => {
    const dir = join(ROOT, '.ihui-agent', 'tmp')
    mkdirSync(dir, { recursive: true })
    const out = join(dir, `canary-warm-pass-${process.pid}.jsonl`)
    try {
      const p = mkWarmPolicy({ maxP95Ms: 100 })
      const r = await runSampling({
        policy: p,
        stage: 'candidate',
        out,
        fetchImpl: fakeFetch({ warmMs: 100 }),
        sleep: async () => {},
      })
      if (r.count !== 2) throw new Error(`候选应只含稳态 2 条,实得 ${r.count}`)
      if (!r.warmup.excluded) throw new Error('预热全绿应判剔除')
      const ws = summarizeSamples(r.warmup.records).get('a')
      if (!ws || ws.p95Ms === null || ws.p95Ms < 50)
        throw new Error(`暖机 P95 未采到冷启动耗时(实得 ${ws && ws.p95Ms})`)
      const d = decideCanary({ policy: p, candidate: r.records })
      if (d.verdict !== 'pass')
        throw new Error(`稳态应判 pass,实得 ${d.verdict}:${d.reasons.join(';')}`)
    } finally {
      try {
        unlinkSync(out)
      } catch {}
    }
  })
  await ta('暖机硬失败不洗白:并入候选并判死', async () => {
    const dir = join(ROOT, '.ihui-agent', 'tmp')
    mkdirSync(dir, { recursive: true })
    const out = join(dir, `canary-warm-fail-${process.pid}.jsonl`)
    try {
      const p = mkWarmPolicy({ maxP95Ms: 100 })
      const r = await runSampling({
        policy: p,
        stage: 'candidate',
        out,
        fetchImpl: fakeFetch({ warmStatus: 500 }),
        sleep: async () => {},
      })
      if (r.count !== 4) throw new Error(`暖机失败应并入候选(2+2=4),实得 ${r.count}`)
      if (r.warmup.excluded) throw new Error('预热含 fail 不得剔除')
      const d = decideCanary({ policy: p, candidate: r.records })
      if (d.verdict !== 'fail')
        throw new Error(`暖机硬失败应判死,实得 ${d.verdict}:${d.reasons.join(';')}`)
    } finally {
      try {
        unlinkSync(out)
      } catch {}
    }
  })
  await ta('热态真慢仍然判死:暖机剔除不放宽阈值', async () => {
    const dir = join(ROOT, '.ihui-agent', 'tmp')
    mkdirSync(dir, { recursive: true })
    const out = join(dir, `canary-warm-slow-${process.pid}.jsonl`)
    try {
      const p = mkWarmPolicy({ maxP95Ms: 10 })
      const r = await runSampling({
        policy: p,
        stage: 'candidate',
        out,
        fetchImpl: fakeFetch({ warmMs: 30, steadyMs: 30 }),
        sleep: async () => {},
      })
      const d = decideCanary({ policy: p, candidate: r.records })
      if (d.verdict !== 'fail') throw new Error(`稳态 30ms > 阈值 10ms 应判死,实得 ${d.verdict}`)
      const ss = summarizeSamples(r.records).get('a')
      if (!ss || ss.p95Ms === null || ss.p95Ms <= p.thresholds.maxP95Ms)
        throw new Error(`稳态 P95 应仍超阈,实得 ${ss && ss.p95Ms}`)
    } finally {
      try {
        unlinkSync(out)
      } catch {}
    }
  })

  await ta('公网腿暖机 unknown 不牵连 origin 暖机剔除(2026-11-02 13:21 二次误杀回归)', async () => {
    const dir = join(ROOT, '.ihui-agent', 'tmp')
    mkdirSync(dir, { recursive: true })
    const out = join(dir, `canary-warm-mixed-${process.pid}.jsonl`)
    try {
      const p = {
        ...mkWarmPolicy({ maxP95Ms: 100 }),
        endpoints: [
          { id: 'a', kind: 'origin', url: 'http://127.0.0.1:1/', contains: '' },
          { id: 'p', kind: 'public', url: 'http://127.0.0.1:2/', contains: '' },
        ],
      }
      const seen = new Map()
      const fetchImpl = async (url) => {
        const id = url.includes(':1') ? 'a' : 'p'
        const n = (seen.get(id) ?? 0) + 1
        seen.set(id, n)
        const warm = n <= 2
        if (id === 'a' && warm) await new Promise((r) => setTimeout(r, 100))
        if (id === 'p' && warm) return { status: 429, text: async () => '' }
        return { status: 200, text: async () => '' }
      }
      const r = await runSampling({
        policy: p,
        stage: 'candidate',
        out,
        fetchImpl,
        sleep: async () => {},
      })
      if (r.warmup.merged.join(',') !== 'p')
        throw new Error(`只应并入 public 腿,实得 [${r.warmup.merged}]`)
      if (r.count !== 6) throw new Error(`候选应为 p 暖机 2 + 稳态 4 = 6 条,实得 ${r.count}`)
      const a = summarizeSamples(r.records).get('a')
      if (!a || a.total !== 2 || a.p95Ms === null || a.p95Ms >= 50)
        throw new Error(`origin 稳态应只含 2 条快样本,实得 ${JSON.stringify(a)}`)
      const d = decideCanary({ policy: p, candidate: r.records })
      if (d.verdict !== 'pass')
        throw new Error(
          `公网腿 unknown 不应影响 origin 判定,实得 ${d.verdict}:${d.reasons.join(';')}`,
        )
    } finally {
      try {
        unlinkSync(out)
      } catch {}
    }
  })

  const failed = checks.filter((c) => !c.ok)
  for (const c of checks)
    console.log(`${c.ok ? 'ok  ' : 'FAIL'}  ${c.name}${c.ok ? '' : ` — ${c.why}`}`)
  console.log(`\n通过 ${checks.length - failed.length} / 失败 ${failed.length}`)
  if (failed.length) process.exitCode = 1
}

async function relaxLoopbackTls(endpoints) {
  // 本机 hosts 把公网域名收敛到 127.0.0.1 的本机边缘(自签证书);公网腿仅记录不判死,
  // 但若 TLS 直接拒绝就会永远 unknown ⇒ 目标全解析到回环时放宽证书校验(只读 GET)。
  for (const ep of endpoints || []) {
    try {
      const u = new URL(ep.url)
      if (u.protocol !== 'https:') continue
      const addrs = await lookup(u.hostname, { all: true })
      if (
        addrs.length > 0 &&
        addrs.every(
          (a) =>
            a.address === '127.0.0.1' || a.address === '::1' || a.address === '::ffff:127.0.0.1',
        )
      ) {
        // 过滤 Node 对 NODE_TLS_REJECT_UNAUTHORIZED 的固定警告,避免部署日志多出两行噪音。
        const origEmitWarning = process.emitWarning
        process.emitWarning = function (warning, ...rest) {
          if (String(warning || '').includes('NODE_TLS_REJECT_UNAUTHORIZED')) return
          return origEmitWarning.call(this, warning, ...rest)
        }
        process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
        return
      }
    } catch {}
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args['self-test']) return selfTest()

  const policyPath = args.policy || POLICY_PATH
  let policy
  try {
    policy = loadPolicy(readFileSync(policyPath, 'utf8'))
  } catch (e) {
    console.error(`金丝雀策略未判定(${policyPath}):${e?.message ?? e}`)
    process.exit(EXIT_UNKNOWN)
  }

  if (args.sample) {
    const out = args.out
    if (!out) {
      console.error('--sample 必须给 --out <jsonl>')
      process.exit(EXIT_UNKNOWN)
    }
    const stage = args.stage || 'candidate'
    await relaxLoopbackTls(policy.endpoints)
    const r = await runSampling({ policy, stage, out })
    // 暖机读数单独打一行:报告要能对比「暖机样本 vs 稳态样本」,证明被剔除的是冷启动成本。
    if (r.warmup.ticks > 0) {
      const ws = summarizeSamples(r.warmup.records)
      const mergedIds = r.warmup.merged.length ? ` merged=${r.warmup.merged.join(',')}` : ''
      console.log(
        `CANARY-WARM ticks=${r.warmup.ticks} excluded=${r.warmup.excluded ? 'yes' : 'no'}${mergedIds}(按端点:全绿剔除,非绿只并入该端点)`,
      )
      for (const [id, v] of ws) {
        console.log(
          `CANARY-WARM-SAMPLE ${id} total=${v.total} pass=${v.pass} fail=${v.fail} unknown=${v.unknown} p95=${v.p95Ms === null ? 'n/a' : Math.round(v.p95Ms) + 'ms'}`,
        )
      }
    }
    const s = summarizeSamples(r.records)
    for (const [id, v] of s) {
      console.log(
        `CANARY-SAMPLE ${id} total=${v.total} pass=${v.pass} fail=${v.fail} unknown=${v.unknown} err=${pct(v.errorRate)} p95=${v.p95Ms === null ? 'n/a' : Math.round(v.p95Ms) + 'ms'}`,
      )
    }
    console.log(`CANARY-SAMPLE-OUT ${out} lines=${r.count}`)
    return
  }

  if (args.decide || args.candidate) {
    if (!args.candidate) {
      console.error('--decide 必须给 --candidate <jsonl>')
      process.exit(EXIT_UNKNOWN)
    }
    let candidateText
    try {
      candidateText = readFileSync(args.candidate, 'utf8')
    } catch (e) {
      console.error(`候选样本读不到(${args.candidate}):${e?.message ?? e}`)
      process.exit(EXIT_UNKNOWN)
    }
    const cand = parseSampleLines(candidateText, 'candidate')
    let base = { records: [], badLines: [] }
    if (args.baseline) {
      const baseText = readIfExists(args.baseline)
      if (baseText === null) {
        console.log(`CANARY-BASELINE 缺失(${args.baseline})⇒ 只按绝对阈值判`)
      } else {
        base = parseSampleLines(baseText, 'baseline')
      }
    }
    let result
    try {
      result = decideCanary({
        policy,
        baseline: base.records,
        candidate: cand.records,
        baselineBadLines: base.badLines.length,
        candidateBadLines: cand.badLines.length,
      })
    } catch (e) {
      console.error(`金丝雀判定未判定:${e?.message ?? e}`)
      process.exit(EXIT_UNKNOWN)
    }
    const payload = {
      verdict: result.verdict,
      comparedWithBaseline: result.comparedWithBaseline,
      dims: result.dims,
      reasons: result.reasons,
      details: result.details,
    }
    if (args.json) console.log(JSON.stringify(payload))
    else {
      console.log(
        `CANARY-VERDICT ${result.verdict}${result.comparedWithBaseline ? ' (含基线对照)' : ' (无基线,仅绝对阈值)'}`,
      )
      for (const d of result.details)
        console.log(`  ${d.kind === 'origin' ? '[判据]' : '[记录]'} ${d.reason}`)
    }
    if (args['record-decision']) {
      const ledger = args.ledger || join(ROOT, '.ihui-agent', 'deploy-decisions.jsonl')
      if (args['defer-fail-record'] && result.verdict === 'fail') {
        // --defer-fail-record(2026-11-11 立,B37 根因):fail 时本器不抢先写 canary-rollback ——
        // 部署环处置分支随后还会经子脚本再写一行同 action 台账,而 intake 同桶「后行替换前行」,
        // 抢先那行带的 dims 会被无 dims 的后行覆盖成 (none)。把记录时机整体交回分支:
        // 回滚 web ⇒ 子脚本带 dims 记 canary-rollback;判红维不含 web ⇒ 由环记 canary-unproven。
        console.log('CANARY-RECORD-DEFERRED fail(记录时机交回部署环分支)')
      } else
        try {
          // --reason-append:观测面读数(部署环的「GRAY 实切=」那一行)并入 reason 后一起进台账。
          // 截断由 deploy-decision 的唯一构造器负责(MAX_REASON=400),本层不另写一份算式(§0.6);
          // 计数**只住 reason/message**,绝不进任何去重身份(AGENTS §5e-3)。
          const reasons = Array.isArray(result.reasons) ? [...result.reasons] : []
          if (typeof args['reason-append'] === 'string' && args['reason-append'].trim())
            reasons.push(args['reason-append'].trim())
          const d = recordCanaryDecision({
            verdict: result.verdict,
            dims: result.dims,
            reasons,
            sha: args['deploy-sha'] ?? '',
            ledger,
          })
          console.log(formatDecisionLine(d))
        } catch (e) {
          // 记账失败不改变裁决退出码(与 commit-attestation 同一条边界):只喊,不冒充记成了。
          console.error(`DECISION 未记录(action=canary-${result.verdict}):${e?.message ?? e}`)
        }
    }
    process.exit(result.exitCode)
  }

  console.error(
    '用法:--sample --stage <s> --out <jsonl> | --decide --candidate <jsonl> [--baseline <jsonl>] [--json] | --self-test',
  )
  process.exit(EXIT_UNKNOWN)
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
