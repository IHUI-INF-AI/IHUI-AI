// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * deploy-feedback — 消费「部署结果信号」→ 可派单候选 → 自动登记台账(端到端反馈闭环第二切片,2026-10-26 立)。
 *
 * 边界(与 auto-triage 同一套分诊纪律,只换输入面):
 *  - 输入只吃 `.ihui-agent/state/incident-signals.jsonl` 里 `source === 'deploy_outcome'` 的行,
 *    按契约 v2 的字段校验;非本源的行走「不是我的面」,不参与聚类也不判坏;
 *  - 聚类/身份一律复用 `scripts/lib/incident-cluster.mjs`:validateSignal / identityOf / clusterSignals,
 *    本器不写第二份"什么算同一缺陷";「部署失败单次即真事故」这档门槛也不在本器自持,
 *    一律问契约 `dispatch.minCountBySource.deploy_outcome`(现读 1),消费方不得写第二个数字;
 *  - 达标簇构造「台账登记行」,标题含 action 与稳定 route,证据含 dims/action/时间窗;行宽 ≤400;
 *    行内 7~64 位 hex 一律过 `sanitizeHexRuns`(守门 117 会把短 sha 判住、整块拒落);
 *  - 编号**只写 live-doc-edit 的取号令牌**,不在本器拼号。族前缀现读 `scripts/lib/plan-task-index.mjs`
 *    的 usedIdsOfPrefix/nextTaskIdLabel 先筛「族在册 + 有余号」;只过这一关不够 —— 还要问
 *    **可发性探针**(`auto-triage.pickRegistrationFamily`,判据 = live-doc-edit.resolveIdTokens
 *    现跑,零写盘)。2026-10-31 实测:O 族「空闲 42 枚、无连续 10 号租约窗」,--apply 被
 *    live-doc-edit 以 NO_CONTIGUOUS_LEASE_WINDOW 拒发号,建单跳卡死;探针把这一维纳入后按
 *    D/B/A 顺序退到真发得出号的族并点名逐族成因。探针不含远端那一维(排序器不是担保,
 *    真落地仍由 live-doc-edit 每轮 CAS 现算)。
 *    `O65` 是自进化系列的总纲标题,live-doc-edit 的令牌族只吃 `[A-Za-z]+`(数字不可进族名),
 *    故落成 `{{NEXT_ID:O}}`。
 *  - 登记唯一入口 = `scripts/live-doc-edit.mjs` 子进程(LIVE_DOC / LIVE_BLOCK_FILE / LIVE_MSG),
 *    默认 dry-run 只打印行、不 spawn;`--apply` 才真登记,每轮最多 `--max-per-run` 条(默认 3);
 *  - 去重台账 `.ihui-agent/state/deploy-feedback-ledger.jsonl`:同身份(identityOf)24h 内结果
 *    `registered` 的不重复登记;逐条记 action/identity/result(skip|dry-run|registered|undetermined)/ts;
 *  - 取不到输入/契约未声明 deploy_outcome/取号不可行 ⇒ 打印「未判定」并 exit 2,绝不把读不到当"无发现";
 *    写盘失败(临时块/台账)⇒ exit 3。
 *
 * 用法:node scripts/deploy-feedback.mjs [--once] [--apply] [--in <jsonl>] [--minutes 1440]
 *        [--max-per-run 3] [--json] | --status | --self-test
 * 退出码:0 已判定 / 2 未判定 / 3 写盘失败。
 */
import { readUtf8File as readFileDefault } from './lib/script-utils.mjs'
import { spawnSync } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { intFlag, pathFlag } from './lib/flag-value.mjs'
import { gitBinary } from './lib/face-reader.mjs'
import { sanitizeHexRuns } from './lib/triage-doc-line.mjs'
import {
  clusterSignals,
  identityOf,
  loadContract,
  minCountForSource,
  sameIncidentIdentity,
  validateSignal,
} from './lib/incident-cluster.mjs'
import { keyOfRow, nextTaskIdLabel, usedIdsOfPrefix } from './lib/plan-task-index.mjs'
import { ticketKeyOf } from './lib/ticket-key.mjs'
import { localDayKey as ymd } from './lib/today.mjs'
// 取号族「可发性」判据与第一发号出口同一份(§0.6):auto-triage 已把它收口成
// `pickRegistrationFamily`(内部 = live-doc-edit.resolveIdTokens 现跑),本器只调用不复制。
// 为什么必须问它:现判据(usedIdsOfPrefix/nextTaskIdLabel)只说明"族在册且有余号",说明不了
// "发得出号"——O 族实测空闲 42 枚却无连续 10 号租约窗,live-doc-edit 当场拒发。
import { pickRegistrationFamily } from './auto-triage.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const DEPLOY_SOURCE = 'deploy_outcome'
const DEFAULT_INPUT = join(ROOT, '.ihui-agent', 'state', 'incident-signals.jsonl')
const LEDGER_PATH = join(ROOT, '.ihui-agent', 'state', 'deploy-feedback-ledger.jsonl')
export const PLAN_PATH = join(ROOT, 'PROJECT_PLAN.md')
const TMP_DIR = join(ROOT, '.ihui-agent', 'tmp', 'deploy-feedback')
const LIVE_DOC_EDIT = join(ROOT, 'scripts', 'live-doc-edit.mjs')
const LINE_MAX = 400
const TITLE_MAX = 120
const EVIDENCE_MAX = 220
const DEFAULT_MINUTES = 1440
const DEFAULT_MAX_PER_RUN = 3
const DEDUPE_MS = 24 * 3600_000
/** 候选族顺序:O65(自进化系列)⇒ D ⇒ B ⇒ A。族字母由 live-doc-edit 令牌正则 [A-Za-z]+ 决定。 */
const FAMILY_CANDIDATES = ['O65', 'D', 'B', 'A']
const RESULT_VALUES = new Set(['skip', 'dry-run', 'registered', 'undetermined'])
const KNOWN_FLAGS = new Set([
  '--once',
  '--apply',
  '--status',
  '--json',
  '--self-test',
  '--in',
  '--minutes',
  '--max-per-run',
])

class DeployFeedbackShapeError extends Error {}

/** 写盘失败(临时块/台账)单独成类 —— 调用方据此 exit 3,不与「未判定」混成一档。 */
class DeployFeedbackWriteError extends Error {}

const defaultSpawn = (...args) => spawnSync(...args)

/** CLI 解析:未知旗标 / 吞值 / 非正整数一律记 usage 错(调用方 exit 2)。 */
function parseArgs(argv = []) {
  const errors = []
  for (const t of argv) {
    if (typeof t === 'string' && t.startsWith('-') && !KNOWN_FLAGS.has(t))
      errors.push(`未知旗标 ${t}`)
  }
  return {
    once: argv.includes('--once'),
    apply: argv.includes('--apply'),
    status: argv.includes('--status'),
    json: argv.includes('--json'),
    selfTest: argv.includes('--self-test'),
    input: pathFlag(argv, '--in', errors),
    minutes: intFlag(argv, '--minutes', '窗口分钟数', DEFAULT_MINUTES, errors),
    maxPerRun: intFlag(argv, '--max-per-run', '每轮登记上限', DEFAULT_MAX_PER_RUN, errors),
    errors,
  }
}

/** 逐行解析 JSONL:坏行单列(带行号与原因),好行原样返回给来源过滤。 */
function parseSignalRows(text) {
  const rows = []
  const bad = []
  String(text ?? '')
    .split(/\r?\n/)
    .forEach((raw, i) => {
      const line = raw.trim()
      if (!line) return
      try {
        rows.push({ line: i + 1, object: JSON.parse(line) })
      } catch (e) {
        bad.push({ line: i + 1, reason: `JSON 解析失败:${e?.message ?? e}` })
      }
    })
  return { rows, bad }
}

/** 契约是否声明了 source=deploy_outcome(契约仍是 v1 时本器必须落未判定,不得猜字段)。 */
function contractSupportsDeployOutcome(contract) {
  return (
    Array.isArray(contract?.fields?.source?.enum) &&
    contract.fields.source.enum.includes(DEPLOY_SOURCE)
  )
}

/** 载入并断言契约;读不到/形状坏/未声明本来源 ⇒ 抛(调用方 exit 2)。 */
function loadDeployContract({ readFile = readFileDefault } = {}) {
  let contract
  try {
    contract = loadContract(readFile)
  } catch (e) {
    throw new DeployFeedbackShapeError(`契约读不到或非法:${e?.message ?? e}`)
  }
  return ensureDeployContract(contract)
}

function ensureDeployContract(contract) {
  if (!contractSupportsDeployOutcome(contract)) {
    const v = contract?.version ?? '?'
    throw new DeployFeedbackShapeError(
      `契约 v${v} 未声明 source=${DEPLOY_SOURCE}(等契约 v2 落地;本器不猜字段、不把读不到当无发现)`,
    )
  }
  return contract
}

/** 已校验信号的稳定身份(测试/台账共用同一出口,不另算)。 */
function identityOfSignal(raw, contract) {
  const v = validateSignal(raw, contract ?? loadDeployContract())
  if (!v.ok) throw new DeployFeedbackShapeError(`信号形状坏:${v.error}`)
  return identityOf(v.signal)
}

function clip(text, max) {
  const s = String(text ?? '')
  if (max <= 0) return ''
  if (s.length <= max) return s
  return s.slice(0, max - 1) + '…'
}

function textOfValue(v) {
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  try {
    return JSON.stringify(v)
  } catch {
    return ''
  }
}

/** 部署动作:优先显式 action/stage/operation 字段,再退稳定 route( deploy/<action> ),再退消息里的 action=,最后才退 kind。 */
function actionOf(raw, cluster) {
  for (const key of ['action', 'deployAction', 'stage', 'operation']) {
    const v = raw?.[key]
    if (typeof v === 'string' && v.trim() !== '') return clip(v.trim(), 48)
  }
  const route = String(cluster?.route ?? raw?.route ?? '')
  const routeMatch = /^\/?deploy\/([^/]+)$/.exec(route)
  if (routeMatch) return clip(routeMatch[1], 48)
  const msgMatch = /\baction=([A-Za-z0-9_.-]+)/.exec(String(raw?.message ?? cluster?.sample ?? ''))
  if (msgMatch) return clip(msgMatch[1], 48)
  return clip(String(cluster?.kind ?? DEPLOY_SOURCE), 48)
}

function dimsTextOf(raw) {
  for (const key of ['dims', 'dimensions']) {
    if (raw && key in raw) {
      const t = textOfValue(raw[key])
      if (t !== '') return clip(t, 80)
    }
  }
  const m = /\bdims=([^\s]+)/.exec(String(raw?.message ?? ''))
  if (m && m[1] !== '(none)') return clip(m[1], 80)
  return ''
}

/**
 * 从信号 message 的 `reason="…"` 里取**可定位的失败原因**(B87/B88/B91 立因,2026-11-02)。
 *
 * 旧证据只落 `sample=`(message 前 80 字):而 message 前 ~90 字恒为
 * `deploy_outcome action=<a> sha=<40hex> dims=… reason="…`,样本永远截在 sha 上,
 * 真实报错一个字都看不到 —— 票面能读到的只有"部署失败",查不出为什么。intake 已把
 * reason 放在 message 末尾(且已压空白/折短 sha),所以这里从 `reason="` 起整段取到结尾,
 * 优先切到「末次报错」之后(那一段才是 next build 的首条错误指纹),取不到再退回整段 reason。
 */
function causeTextOf(raw, max = 150) {
  const m = /\breason="([\s\S]*)$/.exec(String(raw?.message ?? ''))
  if (!m) return ''
  const reason = m[1].replace(/"\s*$/, '').trim()
  if (!reason) return ''
  const i = reason.search(/末次报错|末轮报错行不可读/)
  return clip(i >= 0 ? reason.slice(i) : reason, max)
}

/** 稳定定位面:归一 route 优先,其次错误码,最后才退归一消息首行(与 identityOf 同序)。 */
function locatorOf(cluster) {
  if (cluster?.route) return String(cluster.route)
  if (cluster?.code) return `错误码 ${cluster.code}`
  const first = String(cluster?.sample ?? '')
    .split(/\r?\n/)[0]
    .trim()
  return first ? `「${clip(first, 60)}」` : '(无可定位面)'
}

function buildTitle({ cluster, raw }) {
  const action = actionOf(raw, cluster)
  const title = `[${DEPLOY_SOURCE}/${cluster.kind}] ${action} ${locatorOf(cluster)} 部署异常 ⇒ 排查链路并修复`
  return clip(sanitizeHexRuns(title), TITLE_MAX)
}

/** 证据必须含 dims / action / 时间窗(窗口长度 + first/last),另带计数与样本。
 *  可诊断补充(B87/B88/B91):同族多码时落 `codes=`(逐码保留),`cause=` 取真实失败原因,
 *  取代此前恒被 message 前缀(sha)吃掉的 `sample=`。cause 按剩余预算裁剪,其余字段不挤掉。 */
function buildEvidence({ cluster, raw, minutes }) {
  const bits = []
  const dims = dimsTextOf(raw)
  bits.push(`dims=${dims || '(none)'}`)
  bits.push(`action=${actionOf(raw, cluster)}`)
  bits.push(`窗口=${minutes}min`)
  bits.push(`count=${cluster.count}`)
  bits.push(`first=${cluster.firstAt}`)
  bits.push(`last=${cluster.lastAt}`)
  if (cluster.route) bits.push(`route=${cluster.route}`)
  const codes = Array.isArray(cluster.codes) ? cluster.codes : []
  if (codes.length > 1) bits.push(`codes=${codes.join('+')}`)
  else if (cluster.code) bits.push(`code=${cluster.code}`)
  let text = bits.join(' ')
  const cause = causeTextOf(raw, 400)
  if (cause) {
    // 预留 ` cause="…"` 的 8 个字符;余量不足时给 cause 保底 20 字,不让它整个消失。
    const room = EVIDENCE_MAX - text.length - 8
    text += ` cause=${JSON.stringify(clip(cause, Math.max(20, room)))}`
  } else {
    const sample = String(cluster.sample ?? '').trim()
    if (sample) text += ` sample=${JSON.stringify(clip(sample, 80))}`
  }
  return clip(sanitizeHexRuns(text), EVIDENCE_MAX)
}

/**
 * 登记行(纯函数):`- [ ] {{NEXT_ID:族}} [deploy-feedback] 标题(登记@日期;来源;证据)`。
 * 标题/证据先过 sanitizeHexRuns(扩写只可能变短),再按剩余预算逐段收紧,最终保证 ≤400。
 */
function buildRegistrationLine({ token, title, evidence, date }) {
  const head = `- [ ] ${token} [deploy-feedback] `
  const tailOf = (ev) => `（登记@${date}/deploy-feedback;来源:${DEPLOY_SOURCE};证据:${ev}）`
  let t = clip(sanitizeHexRuns(title), TITLE_MAX)
  let e = clip(sanitizeHexRuns(evidence), EVIDENCE_MAX)
  let line = `${head}${t}${tailOf(e)}`
  if (line.length > LINE_MAX) {
    const overhead = `${head}${t}${tailOf('')}`.length
    e = clip(e, Math.max(0, LINE_MAX - overhead))
    line = `${head}${t}${tailOf(e)}`
  }
  if (line.length > LINE_MAX) {
    const overhead = `${head}${tailOf(e)}`.length
    t = clip(t, Math.max(0, LINE_MAX - overhead))
    line = `${head}${t}${tailOf(e)}`
  }
  return line.length > LINE_MAX ? line.slice(0, LINE_MAX) : line
}

/**
 * 候选族逐族的「现判据」读数(族在册 ∧ 有余号);不判可发性 —— 那一维归可发性探针。
 * 单列成函数是为了让 chooseIdFamily 的两档(不探 / 探)共用同一份现读,不重扫计划文本。
 */
function scanIdFamilies(content) {
  if (typeof content !== 'string' || content.trim() === '') {
    return {
      ok: false,
      why: 'PROJECT_PLAN.md 内容读不到 ⇒ 无法现读取号族',
      candidates: [],
      reasons: [],
    }
  }
  const candidates = []
  const reasons = []
  for (const requested of FAMILY_CANDIDATES) {
    const family = String(requested)
      .replace(/[^A-Za-z]/g, '')
      .toUpperCase()
    if (!family) continue
    const used = usedIdsOfPrefix(content, requested)
    if (!used) {
      reasons.push(`${requested} 族现读无登记行 ⇒ 取号不可行`)
      candidates.push({ ok: false, requested, family, why: 'no-rows' })
      continue
    }
    const nextLabel = nextTaskIdLabel(content, requested)
    if (!nextLabel) {
      reasons.push(`${requested} 族无空闲号`)
      candidates.push({
        ok: false,
        requested,
        family,
        why: 'no-free-id',
        usedMax: used.max,
        usedCount: used.used,
      })
      continue
    }
    const token = `{{NEXT_ID:${family}}}`
    const basis =
      `${requested}${requested !== family ? `(族字母 ${family}:live-doc-edit 令牌只吃 [A-Za-z]+)` : ''}` +
      ` 现读 max=${used.max} used=${used.used} 下一号=${nextLabel}`
    candidates.push({
      ok: true,
      requested,
      family,
      token,
      nextLabel,
      usedMax: used.max,
      usedCount: used.used,
      basis,
    })
  }
  return { ok: true, why: '', candidates, reasons }
}

/**
 * 取号族现读:先 O65(自进化系列),再 D/B/A。
 * `probe` 未给 ⇒ 只按现判据取第一个「族在册 + 有余号」的族(保留旧行为,供纯文本测试/离线读);
 * 给了 ⇒ 还必须过可发性探针,第一个「真发得出号」的族才返回。探针未判定 / 异常 / 无候选可发
 * ⇒ ok:false 并点名,绝不拿「预判可行」冒充「发得出号」(§0.3)。
 * `requested` 可带数字(如 O65),但 live-doc-edit 的令牌族只吃字母 ⇒ family/token 用剥数字后的族字母。
 */
function chooseIdFamily(content, { probe = null, root = ROOT } = {}) {
  // 现判据读数(工作区 PLAN 面):无探针档的唯一依据;有探针档只作参考读数附在返回值里。
  const scan = scanIdFamilies(content)
  if (typeof probe !== 'function') {
    if (!scan.ok) return { ok: false, why: scan.why, candidates: [], readings: [] }
    const first = scan.candidates.find((c) => c.ok) ?? null
    if (first)
      return { ...first, candidates: scan.candidates, readings: [], probeStatus: 'not-probed' }
    return {
      ok: false,
      why: `无可用取号族(${scan.reasons.join(';')})`,
      candidates: scan.candidates,
      readings: [],
      probeStatus: 'not-probed',
    }
  }
  const candidates = scan.candidates ?? []
  let pr
  try {
    pr = probe({ root })
  } catch (e) {
    return {
      ok: false,
      why: `取号族可发性探针异常:${e?.message ?? e}(不发号,不猜)`,
      candidates,
      readings: [],
    }
  }
  const readings = Array.isArray(pr?.readings) ? pr.readings : []
  // 读数裁剪:探针的 exhaustion.scanHits 可带整页片段(实测 --json 输出 128KB)⇒ 只留判据字段。
  const slimReadings = readings.map((r) => ({
    family: r?.family ?? null,
    ok: Boolean(r?.ok),
    status: r?.status ?? null,
    label: r?.label ?? null,
    reason: r?.reason ?? null,
    stage: r?.exhaustion?.stage ?? null,
  }))
  if (!pr || typeof pr.ok !== 'boolean' || pr.undetermined === true) {
    return {
      ok: false,
      why: `取号族可发性未判定:${pr?.why ?? '探针未给出结论'}`,
      candidates,
      readings: slimReadings,
      faceNotes: Array.isArray(pr?.faceNotes) ? pr.faceNotes : [],
    }
  }
  // 探针档的取证面 = HEAD ⊕ 归档件(与 live-doc-edit 同源),**不是**工作区 PLAN:候选族
  // 「在不在册」以 readings 为准。2026-10-31 实测 B 族只在归档面、工作区 PLAN 无行 ⇒ 若沿用
  // 工作区面会判 no-rows,把唯一真可发的族漏掉而继续在 O 族的租约窗上撞死。
  const byFamily = new Map(readings.map((r) => [String(r?.family ?? '').toUpperCase(), r]))
  const rejected = []
  for (const requested of FAMILY_CANDIDATES) {
    const family = String(requested)
      .replace(/[^A-Za-z]/g, '')
      .toUpperCase()
    if (!family) continue
    const r = byFamily.get(family)
    if (!r) {
      rejected.push(`${family}:探针无该族读数`)
      continue
    }
    if (!r.ok) {
      const stage = r?.exhaustion?.stage ? `/${r.exhaustion.stage}` : ''
      rejected.push(`${family}:${r.status ?? 'rejected'}${stage}`)
      continue
    }
    const label = r.label ?? null
    return {
      ok: true,
      requested,
      family,
      token: `{{NEXT_ID:${family}}}`,
      nextLabel: label ?? '(探针未给首号)',
      probeStatus: r.status ?? 'issuable',
      probeLabel: label,
      basis:
        `${requested}${requested !== family ? `(族字母 ${family}:live-doc-edit 令牌只吃 [A-Za-z]+)` : ''}` +
        ` 可发性探针现读可发${label ? ` 首号=${label}` : ''}(取证面=台账⊕归档⊕工作树⊕远端⊕让位⊕结清,与 live-doc-edit 同源)`,
      candidates,
      readings: slimReadings,
      faceNotes: Array.isArray(pr.faceNotes) ? pr.faceNotes : [],
    }
  }
  return {
    ok: false,
    why: `无候选族现读可发号(${rejected.join(';')};候选族 ${FAMILY_CANDIDATES.join('/')})`,
    candidates,
    readings: slimReadings,
    faceNotes: Array.isArray(pr.faceNotes) ? pr.faceNotes : [],
  }
}

/** 读本器台账(坏行跳过;文件不存在 = 空账,不是未判定)。 */
function readLedger(path = LEDGER_PATH, readFile = readFileDefault) {
  let text
  try {
    text = readFile(path)
  } catch {
    return []
  }
  return String(text)
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l)
      } catch {
        return null
      }
    })
    .filter(Boolean)
}

/** 追加一条台账(action/identity/result/ts);写盘失败抛 DeployFeedbackWriteError(调用方 exit 3)。 */
function appendLedger(entry, path = LEDGER_PATH) {
  if (!RESULT_VALUES.has(entry?.result)) {
    throw new DeployFeedbackShapeError(`台账 result 非法:${String(entry?.result)}`)
  }
  try {
    mkdirSync(dirname(path), { recursive: true })
    appendFileSync(path, JSON.stringify(entry) + '\n', 'utf8')
  } catch (e) {
    throw new DeployFeedbackWriteError(`台账写盘失败(${path}):${e?.message ?? e}`)
  }
}

/**
 * 同身份 24h 内已有 registered ⇒ 不重复登记(只认 registered;dry-run/skip 不拦)。
 * 身份比较走 `sameIncidentIdentity`:TS 码族/部署 route 改造前落账的旧键(带 `|code:TS2339`)
 * 必须与新键互认,否则改造当天旧台账认不出新键,同一件事立刻多登记一张票。
 */
function recentlyRegistered(ledger, identity, nowMs = Date.now()) {
  return (ledger ?? []).some((e) => {
    if (e?.result !== 'registered' || !sameIncidentIdentity(e?.identity, identity)) return false
    const ts = Date.parse(String(e.ts ?? ''))
    return Number.isFinite(ts) && nowMs - ts < DEDUPE_MS
  })
}

/**
 * 登记:构造块文件 → 子进程 live-doc-edit(唯一入口)→ 用完即删块文件。
 * 返回 {ok, line, why};临时块写失败抛 DeployFeedbackWriteError(调用方 exit 3)。
 */
function registerToPlan({
  token,
  title,
  evidence,
  identity = '',
  now = new Date(),
  spawn = defaultSpawn,
  tmpDir = TMP_DIR,
  readPlanHead = null,
}) {
  const line = buildRegistrationLine({ token, title, evidence, date: ymd(now) })
  const tag = createHash('sha256')
    .update(String(identity || `${title}|${evidence}`))
    .digest('hex')
    .slice(0, 16)
  let blockFile
  try {
    mkdirSync(tmpDir, { recursive: true })
    blockFile = join(tmpDir, `reg-${tag}.md`)
    writeFileSync(blockFile, line + '\n', 'utf8')
  } catch (e) {
    throw new DeployFeedbackWriteError(`临时登记块写盘失败(${tmpDir}):${e?.message ?? e}`)
  }
  let r
  try {
    r = spawn(process.execPath, [LIVE_DOC_EDIT], {
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: ROOT,
      windowsHide: true,
      timeout: 120_000,
      encoding: 'utf8',
      env: {
        ...process.env,
        LIVE_DOC: 'PROJECT_PLAN.md',
        LIVE_BLOCK_FILE: blockFile,
        LIVE_MSG: `docs(plan): deploy-feedback 自动登记(${DEPLOY_SOURCE};端到端反馈闭环第二切片,O65 自进化系列)`,
      },
    })
  } finally {
    try {
      unlinkSync(blockFile)
    } catch {
      /* 用完即删 */
    }
  }
  const okOut = /回读|已在位/.test(String(r?.stdout ?? ''))
  if (r?.status !== 0 && !okOut) {
    return {
      ok: false,
      line,
      why: `live-doc-edit rc=${r?.status ?? '?'}:${String(r?.stderr ?? r?.stdout ?? '')
        .trim()
        .slice(-160)}`,
    }
  }
  // —— 真实落账链路补环(2026-10-28,L28696「票→提交环」点名缺口之二)——
  // live-doc-edit 把 `{{NEXT_ID:O}}` 展开成真实号并只推进 HEAD(旁路落地不写工作树)⇒ 回读必须取 HEAD 面。
  // 读回的行文本随 ledger 条目落 `ticketLine`:feedback-loop-status 的 dispatched 对齐(face→extractTicketNo)
  // 与 auto-evolve 的 dispatch 行由此才可能接上;读不回不阻断登记(条目退回无键形态,status 判 undetermined 点名,§0.3)。
  let landed = null
  try {
    const read = typeof readPlanHead === 'function' ? readPlanHead : defaultReadPlanHead
    const text = read()
    if (typeof text === 'string' && text !== '') {
      landed = findLandedRegistrationLine(text, identity)
    }
  } catch {
    landed = null
  }
  return { ok: true, line, landed }
}

/** 从 HEAD 面台账文本里找回本枚刚落地的登记行:行首 `- [ ] ` + 行头标记 + (identity 带 route 时)route 串。
 *  route 取自 `deploy_outcome|kind|route:/deploy/x` 的第三段 ⇒ 行体内必有 `route=/deploy/x`(buildEvidence 原样落笔)。 */
function findLandedRegistrationLine(text, identity = '') {
  if (typeof text !== 'string') return null
  // identity 形如 `deploy_outcome|<kind>|route:<route>`;route 段可含空格与 `/`(如 `post /api/deploy/release`)。
  // 行体内 buildRegistrationLine 的证据带同款 `route=<原样值>`(同一 bits.push 出口,§0.6 不另立)。
  const segs = String(identity).split('|')
  const lastSeg = segs.length > 0 ? segs[segs.length - 1] : ''
  const routeVal = lastSeg.startsWith('route:') ? lastSeg.slice(6) : ''
  const routeNeedle = routeVal ? `route=${routeVal}` : null
  for (const l of text.split(/\r?\n/)) {
    if (!l.startsWith('- [ ] ')) continue
    if (!l.includes(' [deploy-feedback] ')) continue
    if (routeNeedle && !l.includes(routeNeedle)) continue
    return l
  }
  return null
}

function defaultReadPlanHead() {
  // git 可执行体走 face-reader 单源(§0.6);HEAD 面而非工作树——多会话共享工作区的工作树副本常年滞后,
  // 且 live-doc-edit 的旁路落地只推进 HEAD。stdio 显式接管(§12g)。
  const r = spawnSync(gitBinary(), ['show', 'HEAD:PROJECT_PLAN.md'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 60_000,
    windowsHide: true,
  })
  if (r?.status !== 0) throw new Error(`git show HEAD:PROJECT_PLAN.md rc=${r?.status ?? '?'}`)
  return String(r.stdout ?? '')
}

/** 取某身份簇里最新一条原始行(action/dims 只在原文里,validateSignal 后的 signal 不保留扩展字段)。 */
function latestRawOf(pairs) {
  let best = null
  let bestTs = -Infinity
  for (const p of pairs ?? []) {
    const ts = Date.parse(String(p?.signal?.at ?? ''))
    if (Number.isFinite(ts) && ts > bestTs) {
      best = p
      bestTs = ts
    }
  }
  return best
}

function candidateOf(cluster, pairs, minutes = DEFAULT_MINUTES) {
  const latest = latestRawOf(pairs)
  const raw = latest?.raw ?? {}
  const title = buildTitle({ cluster, raw })
  const evidence = buildEvidence({ cluster, raw, minutes })
  return {
    identity: cluster.clusterKey,
    action: actionOf(raw, cluster),
    title,
    evidence,
    line: '',
    count: cluster.count,
    firstAt: cluster.firstAt,
    lastAt: cluster.lastAt,
    route: cluster.route,
    code: cluster.code,
    codes: Array.isArray(cluster.codes) ? cluster.codes : [],
    kind: cluster.kind,
    severity: cluster.severity,
    dispatchable: cluster.dispatchable,
    why: cluster.why,
  }
}

/**
 * 一轮判定/登记(纯编排,IO 全可注入)。
 * 返回 {code,status,why,input,family,candidates,clusters,results,entries,ledgerPath}。
 * code:0 已判定 / 2 未判定 / 3 写盘失败。
 */
export function runRound({
  inputPath = DEFAULT_INPUT,
  minutes = DEFAULT_MINUTES,
  maxPerRun = DEFAULT_MAX_PER_RUN,
  apply = false,
  contract = null,
  now = new Date(),
  readFile = readFileDefault,
  ledgerPath = LEDGER_PATH,
  planPath = PLAN_PATH,
  planContent,
  spawn = defaultSpawn,
  tmpDir = TMP_DIR,
  readPlanHead = null,
  // 取号族可发性探针(默认 = auto-triage.pickRegistrationFamily,判据单源 = live-doc-edit.resolveIdTokens)。
  // 注入 planContent 的调用 = 测试/离线档(纯文本夹具),默认不探(退回"只看现判据");
  // 生产 CLI main() 不传 planContent ⇒ 默认真探针。显式传 null/false 亦可关闭。
  familyProbe = planContent === undefined ? pickRegistrationFamily : null,
  log = console.log,
  warn = (...a) => console.error(...a),
} = {}) {
  const out = {
    code: 0,
    status: 'undetermined',
    why: null,
    input: { path: inputPath, total: 0, deployRows: 0, badRows: 0, invalidRows: 0, agedRows: 0 },
    family: null,
    candidates: [],
    clusters: [],
    results: [],
    entries: [],
    ledgerPath,
  }

  let c
  let gate
  try {
    c = contract ? ensureDeployContract(contract) : loadDeployContract({ readFile })
    // 门槛只问契约(dispatch.minCountBySource.deploy_outcome):本器不自持「单次=1」的字面量。
    gate = minCountForSource(DEPLOY_SOURCE, c)
  } catch (e) {
    out.why = e?.message ?? String(e)
    warn(`未判定:${out.why}`)
    out.code = 2
    return out
  }

  let text
  try {
    text = readFile(inputPath)
  } catch (e) {
    out.why = `信号输入读不到(${inputPath}):${e?.message ?? e}`
    warn(`未判定:${out.why}`)
    out.code = 2
    return out
  }

  const parsed = parseSignalRows(text)
  out.input.total = parsed.rows.length + parsed.bad.length
  out.input.badRows = parsed.bad.length
  const deployRows = parsed.rows.filter((r) => r.object?.source === DEPLOY_SOURCE)
  out.input.deployRows = deployRows.length

  const valid = []
  const invalid = []
  for (const row of deployRows) {
    const v = validateSignal(row.object, c)
    if (v.ok) valid.push({ line: row.line, raw: row.object, signal: v.signal })
    else invalid.push({ line: row.line, reason: v.error })
  }
  out.input.invalidRows = invalid.length

  // 窗口外旧信号绝缘(B69,2026-11-02):`clusterSignals` 的窗口锚点是批次内最新时刻
  // (纯函数为离线复算而设),只含一条历史信号时它会永远自锚 ⇒ 24h 去重过期后同一枚旧证据
  // 每天重登记一次(实测 B53→B67→B69 三天三牌)。生产轮以真墙钟 `now` 先剔窗口外行:
  // 不改变纯函数语义,也不让旧证据复活成新票;新发生的同形信号(新 at)照常进窗。
  const windowStartMs = now.getTime() - minutes * 60_000
  const fresh = []
  const aged = []
  for (const x of valid) {
    const t = Date.parse(x.signal.at)
    if (t >= windowStartMs) fresh.push(x)
    else aged.push(x)
  }
  out.input.agedRows = aged.length
  if (aged.length > 0) {
    log(
      `ℹ 窗口外 ${aged.length} 条 ${DEPLOY_SOURCE} 信号早于 ${new Date(windowStartMs).toISOString()} ⇒ 不纳入本轮(旧证据不得复活成新票)`,
    )
  }

  log(
    `分诊轮:输入=${inputPath}(总行 ${out.input.total},deploy_outcome ${deployRows.length},坏行 ${parsed.bad.length},形状坏 ${invalid.length}) 窗口=${minutes}min 门槛=${gate.minCount}(${gate.basis})`,
  )
  for (const b of parsed.bad) warn(`BAD-LINE line=${b.line} ${b.reason}`)
  for (const b of invalid) warn(`BAD-SIGNAL line=${b.line} ${b.reason}`)

  if (fresh.length === 0) {
    if (deployRows.length === 0 && parsed.bad.length === 0) {
      out.status = 'judged'
      log(`✅ 判定:输入里没有 source=${DEPLOY_SOURCE} 的行 ⇒ 无可派单候选`)
      // 真异常不因「不是我的面」而隐身:输入里确有信号却都不是本源 ⇒ 点名条数与归属方,
      // 免得运维在真实事故上读到一句绿的「无可派单候选」就以为闭环无事(§0.3)。
      const outOfScope = parsed.rows.length - deployRows.length
      if (outOfScope > 0) {
        log(
          `ℹ 非本源 ${outOfScope} 条信号未纳入本器(建单/派单不归 deploy-feedback 面;归 monitor-signal-intake → triage-incidents 那条腿),本器不判其好坏`,
        )
      }
      return out
    }
    if (aged.length > 0 && invalid.length === 0 && parsed.bad.length === 0) {
      // 全是窗口外旧证据:这是「已判定、无可派单候选」,不是「读不懂」。
      out.status = 'judged'
      log(
        `✅ 判定:${aged.length} 条 ${DEPLOY_SOURCE} 信号均在 ${minutes}min 窗口外 ⇒ 无可派单候选(不重登记旧票)`,
      )
      return out
    }
    out.why = `没有一条通过契约校验的 ${DEPLOY_SOURCE} 信号(坏行 ${parsed.bad.length},形状坏 ${invalid.length},窗口外 ${aged.length})`
    warn(`未判定:${out.why}`)
    out.code = 2
    return out
  }

  let clusters
  try {
    clusters = clusterSignals(
      fresh.map((x) => x.signal),
      { windowMinutes: minutes, contract: c },
    )
  } catch (e) {
    out.why = `聚类未判定:${e?.message ?? e}`
    warn(`未判定:${out.why}`)
    out.code = 2
    return out
  }
  out.clusters = clusters

  const byIdentity = new Map()
  for (const x of fresh) {
    const id = identityOf(x.signal)
    const arr = byIdentity.get(id) ?? []
    arr.push(x)
    byIdentity.set(id, arr)
  }

  const dispatchable = clusters.filter((x) => x.dispatchable)
  for (const x of clusters.filter((y) => !y.dispatchable)) {
    log(`⚠ 观察类(${x.clusterKey}):${x.why}`)
  }
  if (dispatchable.length === 0) {
    out.status = 'judged'
    log(`✅ 判定:${clusters.length} 个簇均未达可派单口径 ⇒ 无可登记候选`)
    return out
  }

  let content = planContent
  if (typeof content !== 'string') {
    try {
      content = readFile(planPath)
    } catch (e) {
      out.why = `PROJECT_PLAN.md 读不到,取号不可行:${e?.message ?? e}`
      warn(`未判定:${out.why}`)
      out.code = 2
      return out
    }
  }
  const family = chooseIdFamily(content, { probe: familyProbe })
  out.family = family
  if (!family.ok) {
    out.why = `取号不可行:${family.why}`
    warn(`未判定:${out.why}`)
    for (const cluster of dispatchable) {
      const cand = candidateOf(cluster, byIdentity.get(cluster.clusterKey), minutes)
      const entry = {
        ts: now.toISOString(),
        action: cand.action,
        identity: cand.identity,
        result: 'undetermined',
        // 第 70 项:undetermined **必须带 why**。旧台账只写 result=undetermined,于是事后回看
        // 只能看到"这条腿连续 21 次没判定"却读不出"为什么没判定"(2026-11-21 实测:A12 因此
        // 长期停在 1 枚 unjudged,`--status` 也只能复述 result)。截 200 字符:够定位,不把台账撑爆。
        why: String(out.why ?? '').slice(0, 200),
      }
      try {
        appendLedger(entry, ledgerPath)
        out.entries.push(entry)
      } catch (e) {
        out.why = e?.message ?? String(e)
        out.code = 3
        return out
      }
    }
    out.code = 2
    return out
  }
  log(
    `取号族现读:${family.basis} 令牌=${family.token}` +
      (family.probeLabel ? ` 可发性探针首号=${family.probeLabel}` : ''),
  )

  const ledger = readLedger(ledgerPath, readFile)
  let attempts = 0
  for (const cluster of dispatchable) {
    const pairs = byIdentity.get(cluster.clusterKey)
    const cand = candidateOf(cluster, pairs, minutes)
    cand.line = buildRegistrationLine({
      token: family.token,
      title: cand.title,
      evidence: cand.evidence,
      date: ymd(now),
    })
    out.candidates.push(cand)

    const record = (result, extra = {}) => {
      const entry = {
        ts: now.toISOString(),
        action: cand.action,
        identity: cand.identity,
        result,
        ...extra,
      }
      try {
        appendLedger(entry, ledgerPath)
      } catch (e) {
        out.why = e?.message ?? String(e)
        out.code = 3
        warn(`❌ 写盘失败:${out.why}`)
        return false
      }
      ledger.push(entry)
      out.entries.push(entry)
      out.results.push({ identity: cand.identity, action: cand.action, result })
      return true
    }

    if (recentlyRegistered(ledger, cand.identity, now.getTime())) {
      log(`⏭ 同身份 24h 内已登记 ⇒ 跳过(${cand.identity})`)
      if (!record('skip', { reason: 'already-registered-24h' })) break
      continue
    }
    if (attempts >= maxPerRun) {
      log(`⏸ 每轮登记上限 ${maxPerRun} 条已达 ⇒ 留待下一轮(${cand.identity})`)
      if (!record('skip', { reason: 'per-run-cap' })) break
      continue
    }
    attempts += 1

    if (!apply) {
      log(`· dry-run 将登记(未落地):${cand.line}`)
      if (!record('dry-run')) break
      continue
    }

    let reg
    try {
      reg = registerToPlan({
        token: family.token,
        title: cand.title,
        evidence: cand.evidence,
        identity: cand.identity,
        now,
        spawn,
        tmpDir,
        readPlanHead,
      })
    } catch (e) {
      out.why = e?.message ?? String(e)
      out.code = 3
      warn(`❌ 写盘失败:${out.why}`)
      break
    }
    if (!reg.ok) {
      warn(`❌ 登记未判定:${reg.why}`)
      out.why = reg.why
      if (out.code === 0) out.code = 2
      // 第 70 项:同一条"undetermined 必须带 why"纪律,登记面这一支也照做。
      if (!record('undetermined', { why: String(reg.why ?? '').slice(0, 200) })) break
      continue
    }
    log(`✅ 已登记:${cand.title}`)
    // landed 读回才写对齐键;读不到 ⇒ 条目退回无键形态(status 判 undetermined 并点名),不伪造对齐键。
    // 对齐键两项都走单源:票号 = keyOfRow(编号主键唯一判据,与 plan-task-index 同把尺子;
    // 2026-10-31 实测取号族退位到 B 后,decision-chain-sources 的 ticketNoPatterns 只登记
    // G/D/P/W/O ⇒ 票号从 patterns 面取不到,此行把它按「登记行行首编号」记实);
    // 票键 = ticketKeyOf(与 auto-evolve 派单行同一份实现,同票跨台账才串得上)。
    const extra = {}
    if (reg.landed) {
      extra.ticketLine = reg.landed
      const no = keyOfRow(reg.landed)
      if (no) extra.ticketNo = no
      extra.ticketKey = ticketKeyOf(reg.landed)
    }
    if (!record('registered', extra)) break
  }

  if (out.code === 3) {
    out.status = 'undetermined'
    return out
  }
  out.status = out.code === 0 ? 'judged' : 'undetermined'
  if (out.code === 0) {
    const counts = { registered: 0, 'dry-run': 0, skip: 0, undetermined: 0 }
    for (const r of out.results) counts[r.result] = (counts[r.result] ?? 0) + 1
    log(
      `DEPLOY-FEEDBACK judged deploy_outcome=${deployRows.length} dispatchable=${dispatchable.length} ` +
        `registered=${counts.registered} dry-run=${counts['dry-run']} skip=${counts.skip} undetermined=${counts.undetermined}`,
    )
  } else {
    warn(`未判定:${out.why ?? '存在登记未判定/部分失败'}`)
  }
  return out
}

/** --status:只读汇总(契约/输入/取号族/台账最近 5 条),不 spawn、不写盘。 */
function statusReport({
  contract = null,
  inputPath = DEFAULT_INPUT,
  ledgerPath = LEDGER_PATH,
  planPath = PLAN_PATH,
  planContent,
  minutes = DEFAULT_MINUTES,
  now = new Date(),
  readFile = readFileDefault,
  // 只读探针(零写盘);注入 planContent 的测试/离线档默认不探,显式传 null 亦可关闭。
  familyProbe = planContent === undefined ? pickRegistrationFamily : null,
} = {}) {
  const lines = []
  const rep = {
    code: 0,
    status: 'judged',
    why: null,
    lines,
    contract: null,
    family: null,
    input: null,
    ledger: [],
  }

  try {
    rep.contract = contract ? ensureDeployContract(contract) : loadDeployContract({ readFile })
    lines.push(
      `契约: v${rep.contract.version} reviewBy=${rep.contract.reviewBy} source=${DEPLOY_SOURCE} 已声明`,
    )
  } catch (e) {
    rep.code = 2
    rep.why = e?.message ?? String(e)
    lines.push(`契约: 未判定(${rep.why})`)
  }

  let gate = null
  if (rep.contract) {
    try {
      gate = minCountForSource(DEPLOY_SOURCE, rep.contract)
    } catch (e) {
      rep.code = 2
      rep.why = rep.why ?? `门槛不可判定:${e?.message ?? e}`
      lines.push(`门槛: 未判定(${e?.message ?? e})`)
    }
  }

  try {
    const text = readFile(inputPath)
    const parsed = parseSignalRows(text)
    const deployRows = parsed.rows.filter((r) => r.object?.source === DEPLOY_SOURCE)
    rep.input = {
      path: inputPath,
      total: parsed.rows.length + parsed.bad.length,
      deployRows: deployRows.length,
      badRows: parsed.bad.length,
    }
    lines.push(
      `信号输入: ${inputPath} 可读,总行 ${rep.input.total} / deploy_outcome ${deployRows.length} / 坏行 ${parsed.bad.length}`,
    )
  } catch (e) {
    rep.code = 2
    rep.why = rep.why ?? `信号输入读不到(${inputPath})`
    rep.input = { path: inputPath, missing: true }
    lines.push(`信号输入: 未判定(${inputPath} 读不到:${e?.message ?? e})`)
  }

  let content = planContent
  if (typeof content !== 'string') {
    try {
      content = readFile(planPath)
    } catch (e) {
      lines.push(`取号族: 未判定(PROJECT_PLAN.md 读不到:${e?.message ?? e})`)
      rep.code = 2
      rep.why = rep.why ?? '取号不可行:PROJECT_PLAN.md 读不到'
      content = ''
    }
  }
  const family = chooseIdFamily(content, { probe: familyProbe })
  rep.family = family
  lines.push(
    `取号族: ${
      family.ok
        ? `${family.basis} 令牌=${family.token}${family.probeLabel ? ` 可发性探针首号=${family.probeLabel}` : ''}`
        : `未判定(${family.why})`
    }`,
  )
  if (!family.ok) {
    rep.code = 2
    rep.why = rep.why ?? `取号不可行:${family.why}`
  }

  const ledger = readLedger(ledgerPath, readFile)
  rep.ledger = ledger
  const dedupeWindow = ledger.filter((e) => {
    const ts = Date.parse(String(e?.ts ?? ''))
    return e?.result === 'registered' && Number.isFinite(ts) && now.getTime() - ts < DEDUPE_MS
  }).length
  lines.push(
    `窗口: ${minutes}min / 门槛 ${gate ? `${gate.minCount}(${gate.basis})` : '未判定'} / 同身份去重 ${DEDUPE_MS / 3600_000}h`,
  )
  lines.push(`台账: ${ledgerPath} 共 ${ledger.length} 行,24h 内 registered ${dedupeWindow} 条`)
  lines.push('台账最近 5 条:')
  for (const e of ledger.slice(-5)) {
    // 第 70 项:undetermined 行把 why 一并印出(旧台账没有这个键 ⇒ 印空,不伪造原因)
    lines.push(
      `  ${e.ts} action=${e.action} identity=${e.identity} result=${e.result}` +
        (e.why ? ` why=${e.why}` : '') +
        (e.reason ? ` reason=${e.reason}` : ''),
    )
  }

  rep.status = rep.code === 0 ? 'judged' : 'undetermined'
  return rep
}

/** --self-test:全部走生产判据 + scratch 台账(绝不碰真实 .ihui-agent/state/deploy-feedback-ledger.jsonl)。 */
async function runSelfTest({ log = console.log, readFile = readFileDefault } = {}) {
  let failed = 0
  const ok = (name, cond) => {
    if (cond) log(`  ✅ ${name}`)
    else {
      console.error(`  ❌ ${name}`)
      failed++
    }
  }
  /** 判据型用例:抛错即红,并把人读原因带进用例名(与 feedback-loop-status 的自检同形)。 */
  const t = (name, fn) => {
    try {
      fn()
      ok(name, true)
    } catch (e) {
      ok(`${name} — ${e?.message ?? e}`, false)
    }
  }
  const { mkScratch, rmScratch } = await import('./lib/scratch-dir.mjs')
  const dir = mkScratch('deploy-feedback-')
  try {
    const V2 = {
      version: 2,
      reviewBy: '2027-01-31',
      required: ['at', 'source', 'kind', 'severity', 'message'],
      fields: {
        source: { enum: ['api_logs', 'grafana_alert', 'user_feedback', DEPLOY_SOURCE] },
        kind: {
          enum: [
            'http_error',
            'runtime_error',
            'alert_firing',
            'user_report',
            'perf_degradation',
            'deploy_failure',
          ],
        },
        severity: { enum: ['debug', 'info', 'warn', 'error', 'critical'] },
        message: { maxLength: 2000 },
        traceId: { maxLength: 128 },
        route: { maxLength: 300 },
      },
      dispatch: { minSeverity: 'warn', minCount: 3, minCountBySource: { [DEPLOY_SOURCE]: 1 } },
      owners: {
        api_logs: '后端',
        grafana_alert: '运维',
        user_feedback: '产品',
        [DEPLOY_SOURCE]: '运维值班',
      },
    }
    const V1 = {
      ...V2,
      version: 1,
      fields: { ...V2.fields, source: { enum: ['api_logs', 'grafana_alert', 'user_feedback'] } },
      owners: { api_logs: '后端', grafana_alert: '运维', user_feedback: '产品' },
    }
    ok('契约 v2 声明 source=deploy_outcome ⇒ 可消费', contractSupportsDeployOutcome(V2) === true)
    ok('契约 v1 未声明 ⇒ 判未判定(不猜字段)', contractSupportsDeployOutcome(V1) === false)

    const now = new Date('2026-10-26T12:00:00Z')
    const at = (minAgo) => new Date(now.getTime() - minAgo * 60_000).toISOString()
    const signal = (over = {}) => ({
      at: at(60),
      source: DEPLOY_SOURCE,
      kind: 'deploy_failure',
      severity: 'error',
      message: 'deploy failed code=DEPLOY_FAIL',
      route: 'post /api/deploy/release',
      action: 'deploy',
      dims: { env: 'prod', service: 'api' },
      ...over,
    })

    const planText = ['- [ ] O88 假登记行', '- [ ] D16 另一族'].join('\n')
    // 可发性探针假体(密闭):self-test 绝不读真 HEAD/归档面;生产默认探针 = pickRegistrationFamily。
    const PROBE_O = () => ({
      ok: true,
      family: 'O',
      readings: [{ family: 'O', ok: true, status: 'issuable', label: 'O89' }],
      faceNotes: [],
    })
    const fam = chooseIdFamily(planText)
    ok(
      '取号族现读可行且不使用 G 族',
      fam.ok === true && fam.family !== 'G' && /^\{\{NEXT_ID:[A-Za-z]+\}\}$/.test(fam.token),
    )
    ok(
      'O65 系列落成字母族令牌、下一号现读',
      fam.token === '{{NEXT_ID:O}}' && fam.nextLabel === 'O89',
    )
    const intake = {
      message: 'deploy_outcome action=rollback dims=web+llm reason=canary failed',
      route: 'deploy/rollback',
    }
    ok(
      'intake 形态从 route/message 回读 action 与 dims',
      actionOf(intake, { kind: 'alert_firing', route: '/deploy/rollback' }) === 'rollback' &&
        dimsTextOf(intake) === 'web+llm',
    )

    const line = buildRegistrationLine({
      token: fam.token,
      title: 'deploy ' + 'x'.repeat(600),
      evidence: 'y'.repeat(600),
      date: '2026-10-26',
    })
    ok('登记行 ≤400 字', line.length <= LINE_MAX)
    ok('登记行是 - [ ] 令牌形态', line.startsWith(`- [ ] ${fam.token} [deploy-feedback] `))
    const dirty = buildRegistrationLine({
      token: fam.token,
      title: '部署 abc123def456 失败',
      evidence: 'id=deadbeefcafe',
      date: '2026-10-26',
    })
    ok(
      '7~64 位短 sha 被清洗',
      /\[hex:12\]/.test(dirty) &&
        !/(^|[^0-9a-zA-Z_])[0-9a-fA-F]{7,64}(?=$|[^0-9a-zA-Z_])/.test(dirty),
    )

    const inputPath = join(dir, 'signals.jsonl')
    writeFileSync(
      inputPath,
      [JSON.stringify(signal()), JSON.stringify(signal({ at: at(30) }))].join('\n') + '\n',
      'utf8',
    )
    const ledgerA = join(dir, 'ledger-a.jsonl')
    const tmpA = join(dir, 'tmp-a')

    let dryCalls = 0
    const dry = runRound({
      inputPath,
      contract: V2,
      now,
      ledgerPath: ledgerA,
      planContent: planText,
      tmpDir: tmpA,
      familyProbe: PROBE_O,
      spawn: () => {
        dryCalls++
        return { status: 0, stdout: '', stderr: '' }
      },
      log: () => {},
      warn: () => {},
    })
    ok('dry-run 判定完成且不 spawn', dry.code === 0 && dryCalls === 0)
    ok(
      'dry-run 只记台账 result=dry-run',
      dry.results.length === 1 &&
        dry.results[0].result === 'dry-run' &&
        readLedger(ledgerA)[0]?.result === 'dry-run',
    )
    ok(
      'dry-run 产出登记行样例(含 action 与 route)',
      dry.candidates.length === 1 &&
        /deploy/.test(dry.candidates[0].line) &&
        /\/api\/deploy\/release/i.test(dry.candidates[0].line),
    )

    const ledgerB = join(dir, 'ledger-b.jsonl')
    const tmpB = join(dir, 'tmp-b')
    const calls = []
    let block = ''
    const fakeSpawn = (_cmd, argv, opts) => {
      calls.push({ argv, opts })
      block = readFileSync(opts.env.LIVE_BLOCK_FILE, 'utf8')
      return { status: 0, stdout: '✅ 回读:本块每一条非空行都在 HEAD 里', stderr: '' }
    }
    const applied = runRound({
      inputPath,
      contract: V2,
      now,
      ledgerPath: ledgerB,
      planContent: planText,
      tmpDir: tmpB,
      apply: true,
      familyProbe: PROBE_O,
      spawn: fakeSpawn,
      // 密闭夹具:self-test 绝不触真 git;给一棵「已落地」假 HEAD 面,同时钉 ticketLine 带回链。
      readPlanHead: () =>
        `- [ ] O67 [deploy-feedback] [deploy_outcome/alert_firing] rollback POST /api/deploy/release 部署异常 ⇒ 排查链路并修复（登记@2026-10-26/deploy-feedback;来源:deploy_outcome;证据:dims=web action=rollback route=POST /api/deploy/release sample="x"）\n`,
      log: () => {},
      warn: () => {},
    })
    ok(
      '--apply 只调一次 live-doc-edit',
      applied.code === 0 && applied.results[0]?.result === 'registered' && calls.length === 1,
    )
    ok(
      'registered 条目带 ticketLine 回读(闭环对齐键)',
      (() => {
        const e = readLedger(ledgerB).find((x) => x.result === 'registered')
        return (
          Boolean(e?.ticketLine) &&
          e.ticketLine.includes('[deploy-feedback]') &&
          /^[O]\d+/.test(e.ticketLine.replace('- [ ] ', '').trim())
        )
      })(),
    )
    ok(
      'registered 条目带票号与票键(票号 = keyOfRow 单源,票键 = ticketKeyOf 单源)',
      (() => {
        const e = readLedger(ledgerB).find((x) => x.result === 'registered')
        return e?.ticketNo === 'O67' && /^[0-9a-f]{16}$/.test(String(e?.ticketKey ?? ''))
      })(),
    )
    ok(
      'live-doc-edit 调用参数(LIVE_DOC/LIVE_BLOCK_FILE/LIVE_MSG/令牌族)',
      String(calls[0]?.argv?.[0] ?? '').endsWith('live-doc-edit.mjs') &&
        calls[0]?.opts?.env?.LIVE_DOC === 'PROJECT_PLAN.md' &&
        String(calls[0]?.opts?.env?.LIVE_BLOCK_FILE ?? '').startsWith(tmpB) &&
        /deploy-feedback/.test(String(calls[0]?.opts?.env?.LIVE_MSG ?? '')) &&
        block.includes('{{NEXT_ID:O}}'),
    )
    ok(
      '登记块行宽 ≤400 且无裸短 sha',
      block.trim().length <= LINE_MAX &&
        !/(^|[^0-9a-zA-Z_])[0-9a-fA-F]{7,64}(?=$|[^0-9a-zA-Z_])/.test(block),
    )

    const identity = identityOfSignal(signal(), V2)
    const ledgerC = join(dir, 'ledger-c.jsonl')
    appendLedger(
      {
        ts: new Date(now.getTime() - 3600_000).toISOString(),
        action: 'deploy',
        identity,
        result: 'registered',
      },
      ledgerC,
    )
    let dedupCalls = 0
    const dedup = runRound({
      inputPath,
      contract: V2,
      now,
      ledgerPath: ledgerC,
      planContent: planText,
      apply: true,
      familyProbe: PROBE_O,
      spawn: () => {
        dedupCalls++
        return { status: 0, stdout: '✅ 回读', stderr: '' }
      },
      log: () => {},
      warn: () => {},
    })
    ok(
      '同身份 24h 内已登记 ⇒ 跳过不 spawn',
      dedup.code === 0 && dedup.results[0]?.result === 'skip' && dedupCalls === 0,
    )

    const missing = runRound({
      inputPath: join(dir, 'nope.jsonl'),
      contract: V2,
      now,
      ledgerPath: join(dir, 'ledger-d.jsonl'),
      familyProbe: PROBE_O,
      log: () => {},
      warn: () => {},
    })
    ok(
      '输入缺失 ⇒ exit 2 未判定',
      missing.code === 2 && missing.status === 'undetermined' && /读不到/.test(missing.why ?? ''),
    )

    // —— 门槛只问契约(2026-10-29 补):契约写 minCountBySource.deploy_outcome=1 才允许单条成单 ——
    ok(
      '门槛现读自契约(非字面量)',
      minCountForSource(DEPLOY_SOURCE, V2).basis === `dispatch.minCountBySource.${DEPLOY_SOURCE}` &&
        minCountForSource(DEPLOY_SOURCE, V2).minCount === 1,
    )
    const tightGate = {
      ...V2,
      dispatch: { ...V2.dispatch, minCountBySource: { [DEPLOY_SOURCE]: 2 } },
    }
    const singlePath = join(dir, 'single-signal.jsonl')
    writeFileSync(singlePath, JSON.stringify(signal()) + '\n', 'utf8')
    const tight = runRound({
      inputPath: singlePath,
      contract: tightGate,
      now,
      ledgerPath: join(dir, 'ledger-gate.jsonl'),
      planContent: planText,
      familyProbe: PROBE_O,
      log: () => {},
      warn: () => {},
    })
    ok(
      '契约把阈值提到 2 ⇒ 单条信号不再派单(不拿旧字面量蒙混)',
      tight.code === 0 && tight.candidates.length === 0,
    )
    const noGate = { ...V2, dispatch: { minSeverity: 'warn' } }
    const noGateRun = runRound({
      inputPath,
      contract: noGate,
      now,
      ledgerPath: join(dir, 'ledger-nogate.jsonl'),
      planContent: planText,
      familyProbe: PROBE_O,
      log: () => {},
      warn: () => {},
    })
    ok(
      '契约缺门槛 ⇒ 未判定(不猜阈值)',
      noGateRun.code === 2 && /门槛不可判定/.test(noGateRun.why ?? ''),
    )

    const ledgerE = join(dir, 'ledger-e.jsonl')
    const status = statusReport({
      contract: V2,
      inputPath,
      ledgerPath: ledgerE,
      planContent: planText,
      now,
      familyProbe: PROBE_O,
    })
    ok(
      '--status 只读:不创建台账/不 spawn',
      status.code === 0 && readLedger(ledgerE).length === 0 && !existsSync(ledgerE),
    )
    ok(
      '--status 末行含取号族与台账读数',
      status.lines.some((l) => l.startsWith('取号族:')) &&
        status.lines.some((l) => l.startsWith('台账:')),
    )

    // 真实计划的取号可行面(只读;读不到就以 fixture 的检查为准,不把夹具当真实读数)
    let realPlan = ''
    try {
      realPlan = readFile(PLAN_PATH)
    } catch {
      /* 读不到真实计划就只保留 fixture 检查 */
    }
    if (realPlan) {
      const realFam = chooseIdFamily(realPlan)
      ok('真实 PROJECT_PLAN.md 现读取号可行(非 G)', realFam.ok === true && realFam.family !== 'G')
      if (realFam.ok) log(`  取号族现读:${realFam.basis} 令牌=${realFam.token}`)
    }

    t('⑬ undetermined 必须带 why(第 70 项):取号不可行时台账逐条记原因', () => {
      const ledgerW = join(dir, 'ledger-why.jsonl')
      const inW = join(dir, 'in-why.jsonl')
      writeFileSync(
        inW,
        [JSON.stringify(signal()), JSON.stringify(signal({ at: at(30) }))].join('\n') + '\n',
        'utf8',
      )
      let spawned = 0
      const r = runRound({
        inputPath: inW,
        contract: V2,
        now,
        ledgerPath: ledgerW,
        planContent: '- [ ] O88 假登记行\n',
        tmpDir: join(dir, 'tmp-why'),
        familyProbe: () => ({
          ok: false,
          undetermined: true,
          why: '夹具:占用面判不出',
          readings: [],
        }),
        spawn: () => {
          spawned++
          return { status: 0, stdout: '', stderr: '' }
        },
        log: () => {},
        warn: () => {},
      })
      if (r.code !== 2) throw new Error(`取号不可行应 exit 2,实得 ${r.code}`)
      if (spawned !== 0) throw new Error('取号不可行时不得 spawn 写盘器')
      const rows = readLedger(ledgerW).filter((e) => e.result === 'undetermined')
      if (!rows.length) throw new Error('取号不可行必须逐条落 undetermined 台账')
      const bad = rows.filter((e) => typeof e.why !== 'string' || !e.why.trim())
      if (bad.length) throw new Error(`undetermined 行缺 why:${JSON.stringify(bad[0])}`)
      if (!rows.every((e) => /夹具|未判定/.test(e.why)))
        throw new Error(`why 必须是真原因,实得 ${JSON.stringify(rows.map((e) => e.why))}`)
    })
    t('⑪ 可发性探针:O 族租约窗拒发 ⇒ 按 D/B/A 退到真发得出号的族', () => {
      const plan3 = ['- [ ] O88 假登记行', '- [ ] D16 另一族', '- [ ] B66 第三族'].join('\n')
      const probe = () => ({
        ok: true,
        family: 'B',
        readings: [
          {
            family: 'O',
            ok: false,
            status: 'exhausted',
            exhaustion: { stage: 'NO_CONTIGUOUS_LEASE_WINDOW' },
          },
          { family: 'D', ok: false, status: 'exhausted', exhaustion: { stage: 'POOL_FULL' } },
          { family: 'B', ok: true, status: 'issuable', label: 'B67' },
        ],
      })
      const got = chooseIdFamily(plan3, { probe })
      if (
        !got.ok ||
        got.family !== 'B' ||
        got.token !== '{{NEXT_ID:B}}' ||
        got.nextLabel !== 'B67'
      ) {
        throw new Error(
          `应退到 B 族(令牌 {{NEXT_ID:B}}/下一号 B67),实得 ${JSON.stringify({ ok: got.ok, family: got.family, token: got.token, next: got.nextLabel, why: got.why })}`,
        )
      }
      if (got.probeLabel !== 'B67') throw new Error(`probeLabel 应回 B67,实得 ${got.probeLabel}`)
      if (!/NO_CONTIGUOUS_LEASE_WINDOW|POOL_FULL/.test(JSON.stringify(got.readings)))
        throw new Error('读数未保留逐族成因')
    })
    t('⑫ 探针未判定/异常/全拒 ⇒ 不拿「预判可行」冒充可发(§0.3)', () => {
      const plan2 = '- [ ] O88 假登记行'
      const und = chooseIdFamily(plan2, {
        probe: () => ({ ok: false, undetermined: true, why: '占用面判不出', readings: [] }),
      })
      if (und.ok || !/未判定/.test(und.why || ''))
        throw new Error(`未判定探针应拒绝发号,实得 ok=${und.ok} why=${und.why}`)
      const boom = chooseIdFamily(plan2, {
        probe: () => {
          throw new Error('git 不可用')
        },
      })
      if (boom.ok || !/异常/.test(boom.why || ''))
        throw new Error(`探针异常应拒绝发号,实得 ok=${boom.ok} why=${boom.why}`)
      const none = chooseIdFamily(plan2, {
        probe: () => ({
          ok: false,
          readings: [
            {
              family: 'O',
              ok: false,
              status: 'exhausted',
              exhaustion: { stage: 'NO_CONTIGUOUS_LEASE_WINDOW' },
            },
          ],
        }),
      })
      if (none.ok || !/无候选族现读可发号/.test(none.why || '')) {
        throw new Error(`全拒应点名逐族成因,实得 ok=${none.ok} why=${none.why}`)
      }
    })
  } finally {
    try {
      rmScratch(dir)
    } catch {
      /* 清理失败不改写用例结论 */
    }
  }
  if (failed > 0) {
    console.error(`self-test: ${failed} 例红`)
    return false
  }
  log('self-test: 全绿')
  return true
}

async function main(argv) {
  const args = parseArgs(argv)
  if (args.selfTest) return (await runSelfTest()) ? 0 : 1
  if (args.errors.length > 0) {
    for (const e of args.errors) console.error(`❌ ${e}`)
    console.error('未判定:参数错误,未产生任何登记')
    return 2
  }

  if (args.status) {
    const rep = statusReport({ inputPath: args.input ?? DEFAULT_INPUT, minutes: args.minutes })
    if (args.json) {
      console.log(
        JSON.stringify({
          code: rep.code,
          status: rep.status,
          why: rep.why,
          lines: rep.lines,
          family: rep.family,
          input: rep.input,
        }),
      )
    } else {
      for (const l of rep.lines) console.log(l)
      if (rep.code === 2) console.error(`未判定:${rep.why ?? '状态读不全'}`)
    }
    return rep.code
  }

  const quiet = args.json ? () => {} : console.log
  const quietWarn = args.json ? () => {} : (...a) => console.error(...a)
  const res = runRound({
    inputPath: args.input ?? DEFAULT_INPUT,
    minutes: args.minutes,
    maxPerRun: args.maxPerRun,
    apply: args.apply,
    now: new Date(),
    log: quiet,
    warn: quietWarn,
  })
  if (args.json) {
    console.log(
      JSON.stringify({
        code: res.code,
        status: res.status,
        why: res.why,
        input: res.input,
        family: res.family,
        candidates: res.candidates,
        results: res.results,
        entries: res.entries,
        ledgerPath: res.ledgerPath,
      }),
    )
  }
  return res.code
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code
    })
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exitCode = 2
    })
}

export const __test__ = {
  parseArgs,
  parseSignalRows,
  contractSupportsDeployOutcome,
  loadDeployContract,
  ensureDeployContract,
  identityOfSignal,
  actionOf,
  dimsTextOf,
  causeTextOf,
  locatorOf,
  buildTitle,
  buildEvidence,
  buildRegistrationLine,
  scanIdFamilies,
  chooseIdFamily,
  readLedger,
  appendLedger,
  recentlyRegistered,
  registerToPlan,
  findLandedRegistrationLine,
  defaultReadPlanHead,
  runRound,
  statusReport,
  runSelfTest,
  DEPLOY_SOURCE,
  DEFAULT_INPUT,
  LEDGER_PATH,
  PLAN_PATH,
  TMP_DIR,
  LIVE_DOC_EDIT,
  LINE_MAX,
  TITLE_MAX,
  EVIDENCE_MAX,
  DEFAULT_MINUTES,
  DEFAULT_MAX_PER_RUN,
  FAMILY_CANDIDATES,
  DeployFeedbackShapeError,
  DeployFeedbackWriteError,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
