#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 告警与跳门总量量算仪(**只读**,不修任何东西)。
 *
 * 为什么缺这一格(2026-09-27 实测,AGENTS §12f):
 *   一天之内三道 blocking 检查红在**已入库**代码上,后果不是"少一项检查",而是每次提交都被迫
 *   `--no-verify`,链上约 180 道检查对每次提交全部作废 —— 而账面全绿。发现手段只有"自己的提交被挡了",
 *   所以**修好三道也只是修好恰好被看到的那三道**。邮件侧同一台机当天出现"凌晨 4 点一小时寄 16 封"
 *   的风暴(根因:去重签名里嵌了每轮自增的计数),但**没有任何一处能回答"这周到底寄了多少封、都是谁寄的"**。
 *   缺的就是这台总量量算仪。
 *
 * 它刻意**不是**守门:文件名不以 `check|scan|guard` 开头,守门 89 / 118 结构上看不见它(这是预期 ——
 * 它是人读的体检报告,不进提交链,在提交链上它是零调度器)。它的不变量由自己那把尺子钉:
 *   - `--self-test`(临时夹具,成对正反例)
 *   - 镜像测试 `scripts/tests/alert-volume-report.test.mjs`(§22c:只 import 判据,**不复制实现**)
 * 先例:`scripts/c-disk-breakdown.mjs`(同为"量算仪 + 自带尺子",都不做任何删除/写入)。
 *
 * 三条不可动摇的口径:
 *   1. **量不到必须喊"未判定"并给原因,绝不静默算 0**(参照 `check-c-drive-pollution.mjs` 的
 *      registered/unregistered/undetermined 三态、`c-disk-breakdown.mjs` 的"量不到不得伪装成结论")。
 *      文件不存在 / 注册表取不到 / 日志被尾部截断 / JSON 解不出 —— 每一支都有独立计数并报名。
 *   2. **绝不解码中文**。`deploy/win/deploy-loop.log` 当次实测**整档是合法 UTF-8** —— 坏的不是解码器,
 *      而是写入侧(子进程管道)已把非 ASCII 字节换成 `U+FFFD` 并落盘(2026-09-24→09-28 段共 47.5 万个,
 *      原字节不可回收);真正"UTF-8→GBK 混合"的是 `pg-backup-scheduler.log`(自 09-09 起,全仓无机读方)。
 *      所以用中文模式串 grep 会在那一段"零命中"并让人判成
 *      "一封没寄"(2026-09-27 真发生过一次假零)。判据一律只用 **ASCII 关键字 + 时间戳前缀**。
 *   3. **不打印邮件正文里的任何内容**:风暴点名只给时间戳 + ASCII 关键字 + 签名短哈希;签名索引里的
 *      片段是逐字符筛出的**纯 ASCII**(中文整段丢弃),邮箱本地段已掩码。
 *
 * 用法:node scripts/alert-volume-report.mjs [--json] [--self-test] [--hours N] [--days N] [--staged]
 *   --staged 只影响"门号→脚本"反查取哪一面的注册表(索引优先),默认取 HEAD。
 * 退出码:0 = 报告已产出(有风暴也是 0 —— 它是量算仪,不是判据,不阻断任何东西);
 *         1 = `--self-test` 有失败例;2 = 脚本自身异常(取数层抛出,不是业务结论)。
 * **本脚本不写盘、不发消息、不重启服务、不跑构建。**(唯一的写路径在 `selfTest()` 里,经
 * `scripts/lib/scratch-dir.mjs` 落仓库外临时区;镜像测试有源码锁钉住这一点。)
 */
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { Undetermined, catBatch } from './lib/face-reader.mjs'
import { requireFlagValue } from './lib/flag-value.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')

/** 发信面之一:各生产者投递后落的机读台账(ASCII 键 + ISO 时刻,不经散文解码)。 */
const SRC = {
  deployLog: join(ROOT, 'deploy', 'win', 'deploy-loop.log'),
  alertState: join(ROOT, 'deploy', 'win', '.alert-notify-state.json'),
  dedupeState: join(ROOT, '.ihui-agent', 'state', 'notify-dedupe-state.json'),
  attest: join(ROOT, '.ihui-agent', 'state', 'safe-commit-attestation.jsonl'),
  mailLedger: join(ROOT, '.ihui-agent', 'state', 'mail-send-ledger.jsonl'),
  runner: 'scripts/guardian-runner.mjs', // 注册表按"被审面"取,不读滞后的工作树副本
}

/** 尾部读取上限:真仓日志现读约 21 MB,给足余量;超了就只读尾部并如实报"前面没看见"。 */
const MAX_LOG_BYTES = 64 * 1024 * 1024
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/** 风暴判据:同一件事(签名归一后同键)在此窗口内 ≥2 封。 */
const STORM_WINDOW_MS = HOUR
const STORM_MIN = 2

const HOUR_KEY = (ms) => new Date(ms).toISOString().slice(0, 13)
const DAY_KEY = (ms) => new Date(ms).toISOString().slice(0, 10)

/** `[2026-09-27 04:46:07 +00:00]` —— 只认这一种形状;解不出的行落"无时间戳"计数,不参与判据。 */
const TS_RE = /^\[(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\s*([+-]\d{2}):?(\d{2}))?\]/
/**
 * 剥掉所有 `[...]` 前缀后的第一个全大写 ASCII 词 = 关键字(MAIL / ALERT / BLOCKED-WIP / SKIP / …)。
 * `^\s*` 不是洁癖:真行形如 `[ts] [deploy] [ts] MAIL  …`,时间戳右括号到 `[deploy]` 之间**必有一个空格**,
 * 不认这个空格会让本判据对**整个日志**失明( mails 恒 0)—— 自检 S2 就是抓这一手的。
 */
const KW_RE = /^\s*(?:\[[^\]]*\]\s*)*([A-Z][A-Z0-9_-]{1,24})(?=\s|$)/

/** 纯 ASCII 片段:非 ASCII 字符**连同 mojibake 一起**丢弃,只留可打印 ASCII;邮箱本地段掩码。 */
export function asciiFragment(raw, max = 60) {
  const only = String(raw).replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim()
  return maskLocalPart(only).slice(0, max)
}

/** `abc@dom` → `***@dom`:收件地址的本地段不参与"是哪件事"的识别,更不得整份进报告。 */
export function maskLocalPart(s) {
  return String(s).replace(/[\w.+-]+(?=@[\w.-]+\.\w+)/g, '***')
}

/**
 * 签名的归一形态 —— **数字(含小数/千分位)一律折成单个 `#`**。
 * 为什么必须有这一步:2026-09-27 那台风暴的根因就是"去重签名里嵌了每轮自增的计数",于是同一件事
 * 在账面上长成 N 个不同签名,去重与统计同时失效。量算仪若按原文分组,就是**用同一条错误口径去量
 * 那个错误**,必然报出"没有风暴"。折掉数字后才谈得上"同一件事"。
 */
export function normalizeSig(rest) {
  return String(rest)
    .replace(/\s+/g, ' ')
    .replace(/\d+(?:[.,]\d+)*/g, '#')
    .trim()
}

/** 短哈希当签名 ID:报告里只出现它,原文不外泄。 */
export function sigId(sig) {
  return createHash('sha1').update(sig, 'latin1').digest('hex').slice(0, 10)
}

/**
 * 无偏移时间戳的归属区**只能来自声明表** `config/host-timezone.json`(见 declaredNaiveOffset)。
 * 旧写法把 tz-less 一律当 `+00:00` 硬编码,而 `ihui-monitor.ps1` / 备份调度器写的是**主机本地无偏移**串
 * —— 本机时区 2026-09-04 被悄悄改成 UTC、25 天无人发现(2026-09-30 才靠事件日志指认)。"没写偏移"不是
 * 一个事实,是一个需要有人回答的问题;默认成 UTC 的后果不是少一维信息,而是东八区主机上每条新事件被
 * 算成**未来 8 小时**,窗口比较静默少算而账面全绿。
 */
let naiveOffsetCache
function declaredNaiveOffset() {
  if (naiveOffsetCache !== undefined) return naiveOffsetCache
  try {
    const cfg = JSON.parse(readFileSync(join(ROOT, 'config', 'host-timezone.json'), 'utf8'))
    const v = cfg && cfg.logStampConsumers && cfg.logStampConsumers.naiveStampDefault
    naiveOffsetCache = typeof v === 'string' && /^[+-]\d{2}:\d{2}$/.test(v) ? v : null
  } catch {
    naiveOffsetCache = null
  }
  return naiveOffsetCache
}

/** 测试用:清声明表缓存(判据自己不得顺手清)。 */
export function resetDeclaredNaiveOffsetCache() {
  naiveOffsetCache = undefined
}

/** 一行日志 → `{ms, keyword, rest}` | null。无偏移且无声明 ⇒ null(不猜,也不冒充看过)。 */
export function parseLogLine(line, opts = {}) {
  const m = TS_RE.exec(line)
  if (!m) return null
  const [, d, hh, mm, ss, tzH, tzM] = m
  const declared = opts.naiveOffset === undefined ? declaredNaiveOffset() : opts.naiveOffset
  if (tzH === undefined && !declared) return null
  const tz = tzH === undefined ? declared : `${tzH}:${tzM || '00'}`
  const ms = Date.parse(`${d}T${hh}:${mm}:${ss}${tz}`)
  if (!Number.isFinite(ms)) return null
  const rest = line.slice(m[0].length)
  const k = KW_RE.exec(rest)
  return { ms, keyword: k ? k[1] : null, rest: k ? rest.slice(k[0].length) : rest }
}

/**
 * 让 `24h` / `7d` 两桶**恒在**,与调用方请求的 `--hours` / `--days` 无关。
 * 立因(2026-09-27 值守实测):summary 的字段名写死 `mailTotal24h`,取值却是 `windows[`${hours}h`]`;
 * 而值守巡检口径就是 `--hours 4`,那次账面报 `mailTotal24h=2` 而当天真实是 28 ——
 * 字段名会替读报告的人做出"一天只寄了 2 封"的判断,而那其实是 4 小时的数。
 * 名字承诺哪个跨度就必须量哪个跨度。
 * @param {Record<string, unknown>} map 已按请求窗口算好的桶
 * @param {(label: '24h' | '7d') => unknown} build 缺哪桶补哪桶(已有同名桶一律复用,不重算)
 */
export function ensureFixedWindows(map, build) {
  const out = { ...map }
  for (const label of ['24h', '7d']) if (out[label] === undefined) out[label] = build(label)
  return out
}

/**
 * 发信面量算。**返回三态**:判到了什么 / 没判到什么 + 原因。
 * @param {string} text latin1 解出的日志尾部(字节保真;中文不解码)
 */
export function scanMailLog(text, { nowMs, hours = 24, days = 7 }) {
  const lines = text.split(/\r?\n/)
  const mails = []
  const alerts = []
  let timestamped = 0
  let untimestamped = 0
  let keywordless = 0
  const keywordCounts = {}
  let lastTsMs = null
  for (const line of lines) {
    if (!line) continue
    const p = parseLogLine(line)
    if (!p) {
      untimestamped++
      continue
    }
    timestamped++
    if (lastTsMs === null || p.ms > lastTsMs) lastTsMs = p.ms
    if (!p.keyword) {
      keywordless++
      continue
    }
    keywordCounts[p.keyword] = (keywordCounts[p.keyword] || 0) + 1
    if (p.keyword === 'MAIL') {
      const sig = normalizeSig(p.rest)
      mails.push({ ms: p.ms, sig, id: sigId(sig), ascii: asciiFragment(p.rest) })
    } else if (p.keyword === 'ALERT') {
      alerts.push({ ms: p.ms })
    }
  }
  const windows = ensureFixedWindows(
    { [`${hours}h`]: windowStats(mails, alerts, nowMs - hours * HOUR, nowMs, 'hourly'), [`${days}d`]: windowStats(mails, alerts, nowMs - days * DAY, nowMs, 'daily') },
    (label) => windowStats(mails, alerts, nowMs - (label === '24h' ? 24 * HOUR : 7 * DAY), nowMs, label === '24h' ? 'hourly' : 'daily'),
  )
  return {
    mails,
    alerts,
    totals: { lines: lines.length, timestamped, untimestamped, keywordless, mail: mails.length, alertSkipped: alerts.length },
    keywordCounts,
    windows,
    lastTsMs,
  }
}

/**
 * 发信面之二:`.ihui-agent/state/mail-send-ledger.jsonl`(生产者投递后自己落的机读账)。
 *
 * 为什么必须有第二面(2026-10-18 现读):本工具的判据是"ASCII 关键字 + 时间戳,中文一律不解码",
 * 而 git-guardian 这一层的人到留痕是中文散文行 —— 当天这台机寄出 **28 封**,本工具账面上
 * `MAIL=0 封 / 0 个签名`。最大的发信面在量算仪里是隐形的,风暴判据结构上打不到它,
 * 于是"同一件事一天 18 封"这种失效**没有任何器物会喊**。台账用 ASCII 键名,量得到的同时
 * 也不破坏"不解码中文正文"这条既有纪律(邮件正文/告警名一律不进输出,只留 producer+fp)。
 *
 * 三态纪律:坏行单独计数,既不并入总数也不读成"没寄过";`delivered:false` 的行是**欠账**
 * (§5e 失败必须响),与成功分桶报数,不混进风暴。
 */
export function scanSendLedger(text, { nowMs, hours = 24, days = 7 } = {}) {
  const lines = String(text || '').split(/\r?\n/)
  const mails = []
  const bad = []
  let deliveredRows = 0
  let suppressedRows = 0
  let failed = 0
  let lastTsMs = null
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim()) continue
    let row
    try {
      row = JSON.parse(line)
    } catch {
      bad.push(i + 1)
      continue
    }
    const ms = Date.parse(String(row.at || ''))
    if (!Number.isFinite(ms)) {
      bad.push(i + 1)
      continue
    }
    if (lastTsMs === null || ms > lastTsMs) lastTsMs = ms
    // schema 2 = 唯一出口 `notify-deploy-failure.ts` 记的账(所有生产者都会经过它,所以这一档
    // 天生没有"漏某个面"的问题);schema 1 = 2026-10-18 当天生产者侧留下的旧行,读法保留。
    const isExitRow = Number(row.schema) === 2
    let delivered
    let suppressed = false
    if (isExitRow) {
      delivered = row.disposition === 'delivered' || row.disposition === 'probe'
      suppressed = row.disposition === 'suppressed'
      if (suppressed) suppressedRows++
    } else {
      delivered = Boolean(row.delivered)
      if (!delivered) failed++
    }
    if (isExitRow && !delivered && !suppressed) failed++
    if (!delivered) continue
    deliveredRows++
    const src = String(row.source || row.producer || '?')
    // 身份优先级:出口的 --alert-id → schema1 生产者的 fp → 折过数字的 subject/name。
    // fp 不能丢:它是旧行里唯一"同一件事"的稳定标识,丢了就把 18 个不同身份并成 1 个,
    // 反向对照(多样 ≠ 重复)当场失效。
    const idPart = String(row.alertId || '').trim() || String(row.fp || '').trim() || normalizeSig(String(row.subject || row.name || '?'))
    const sig = `${src} ${idPart}`
    mails.push({ ms, sig, id: sigId(sig), ascii: asciiFragment(sig) })
  }
  const inWin = (fromMs) => mails.filter((e) => e.ms >= fromMs && e.ms <= nowMs)
  const w24 = inWin(nowMs - 24 * HOUR)
  const byFp = new Map()
  for (const e of w24) byFp.set(e.id, (byFp.get(e.id) || 0) + 1)
  const top = [...byFp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ id, n }))
  return {
    mails,
    totals: {
      rows: deliveredRows + suppressedRows + failed + bad.length,
      delivered: deliveredRows,
      suppressed: suppressedRows,
      failed,
      badLines: bad.length,
      badLineNos: bad.slice(0, 10),
    },
    windows: {
      [`${hours}h`]: windowStats(mails, [], nowMs - hours * HOUR, nowMs, 'hourly'),
      '24h': windowStats(w24, [], nowMs - 24 * HOUR, nowMs, 'hourly'),
      [`${days}d`]: windowStats(mails, [], nowMs - days * DAY, nowMs, 'daily'),
    },
    top24h: top,
    lastTsMs,
  }
}

function windowStats(mails, alerts, fromMs, toMs, bucketKind) {
  const inWin = mails.filter((e) => e.ms >= fromMs && e.ms <= toMs)
  const alertSkipped = alerts.filter((e) => e.ms >= fromMs && e.ms <= toMs).length
  const bySig = new Map()
  const buckets = new Map()
  for (const e of inWin) {
    bySig.set(e.id, (bySig.get(e.id) || 0) + 1)
    const key = bucketKind === 'hourly' ? HOUR_KEY(e.ms) : DAY_KEY(e.ms)
    buckets.set(key, (buckets.get(key) || 0) + 1)
  }
  const asciiOf = new Map(inWin.map((e) => [e.id, e.ascii]))
  return {
    fromMs,
    toMs,
    mailCount: inWin.length,
    alertSkipped,
    distinctSignatures: bySig.size,
    bySignature: [...bySig.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .map(([id, n]) => ({ id, n, ascii: asciiOf.get(id) ?? '' })),
    ...(bucketKind === 'hourly' ? { hourly: [...buckets.entries()].sort(byKey) } : { daily: [...buckets.entries()].sort(byKey) }),
    storms: findStorms(inWin),
  }
}

const byKey = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)

/**
 * 风暴判据:同一签名在 `windowMs` 内 ≥ `min` 封。
 * 滑窗取**极大簇**(簇内成员不再参与下一簇),免得 16 封产出一堆重叠报告。
 */
export function findStorms(entries, { windowMs = STORM_WINDOW_MS, min = STORM_MIN } = {}) {
  const bySig = new Map()
  for (const e of entries) {
    if (!bySig.has(e.id)) bySig.set(e.id, [])
    bySig.get(e.id).push(e)
  }
  const out = []
  for (const [id, list] of bySig) {
    const sorted = [...list].sort((a, b) => a.ms - b.ms)
    let i = 0
    while (i < sorted.length) {
      let j = i
      while (j + 1 < sorted.length && sorted[j + 1].ms - sorted[i].ms < windowMs) j++
      const n = j - i + 1
      if (n >= min) {
        out.push({
          id,
          count: n,
          ascii: sorted[i].ascii,
          spanMs: sorted[j].ms - sorted[i].ms,
          // 只给时间戳与关键字:不得打印邮件正文里的任何内容
          lines: sorted.slice(i, j + 1).map((e) => ({ ts: new Date(e.ms).toISOString(), keyword: 'MAIL' })),
        })
        i = j + 1
      } else i++
    }
  }
  return out.sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : 1))
}

/**
 * 跳门面:`.ihui-agent/state/safe-commit-attestation.jsonl` 是跳门次数的**唯一真值来源**(AGENTS §12f)。
 * 坏行单独计数并报行号 —— 解不出的行**不得**被算成"没有跳过",也不得混进总数。
 */
export function parseAttestation(text, { nowMs, hours = 24, days = 7 }) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '')
  const entries = []
  const badLines = []
  lines.forEach((l, i) => {
    let o
    try {
      o = JSON.parse(l)
    } catch (e) {
      badLines.push({ n: i + 1, err: String((e && e.message) || e).slice(0, 80) })
      return
    }
    if (o === null || typeof o !== 'object' || Array.isArray(o)) {
      badLines.push({ n: i + 1, err: `顶层不是对象(实得 ${Array.isArray(o) ? 'array' : String(o).slice(0, 20)})` })
      return
    }
    const ms = Date.parse(String(o.ts ?? ''))
    entries.push({
      ms: Number.isFinite(ms) ? ms : null,
      kind: typeof o.kind === 'string' ? o.kind : '(缺 kind)',
      // 三态(2026-10-19 修):**缺席 ≠ false**。`gates-then-commit` 那一族按设计就不持这两维
      // (它的正/反证在 `gatesRan` + `hookSkipped`,见 lib/commit-attestation.mjs 头注),
      // 旧写法 `o.ranFullBatch === true` 把"没记"折成 false,于是 109 条里 22 条货真价实的正证
      // 被报成"一批检查全没跑就跳了,比跳门更严重"—— 与本仓"没判不写成判过"同一条禁令。
      // 缺席走 `null`,由 ranFullBatchMissing / failedGatesMissing 如实报名,不进 noBatch 计数。
      ranFullBatch: typeof o.ranFullBatch === 'boolean' ? o.ranFullBatch : null,
      ranFullBatchMissing: typeof o.ranFullBatch !== 'boolean',
      failedGates: Array.isArray(o.failedGates) ? o.failedGates.map(String) : null,
      failedGatesMissing: !Array.isArray(o.failedGates),
      declaredFiles: Array.isArray(o.declaredFiles) ? o.declaredFiles : [],
    })
  })
  const aggregate = (list) => {
    const kinds = {}
    const byGate = new Map()
    let noBatch = 0
    let noBatchUnknown = 0
    for (const e of list) {
      kinds[e.kind] = (kinds[e.kind] || 0) + 1
      // 只认"明写 false";缺席单列 unknown(宁可多问一句,也不把"没记"当"没跑")
      if (e.ranFullBatch === false) noBatch++
      else if (e.ranFullBatch === null) noBatchUnknown++
      for (const g of e.failedGates || []) byGate.set(g, (byGate.get(g) || 0) + 1)
    }
    return {
      skips: list.length,
      kinds,
      noBatchCount: noBatch,
      noBatchUnknown,
      gates: [...byGate.entries()]
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
        .map(([id, n]) => ({ id, n })),
    }
  }
  const dated = entries.filter((e) => e.ms !== null)
  const inWin = (spanMs) => dated.filter((e) => e.ms >= nowMs - spanMs && e.ms <= nowMs)
  return {
    entries,
    totals: {
      lines: lines.length,
      parsed: entries.length,
      badLines: badLines.length,
      undated: entries.length - dated.length,
      ranFullBatchFieldMissing: entries.filter((e) => e.ranFullBatchMissing).length,
      failedGatesFieldMissing: entries.filter((e) => e.failedGatesMissing).length,
    },
    badLines,
    tsRange: dated.length ? [Math.min(...dated.map((e) => e.ms)), Math.max(...dated.map((e) => e.ms))] : null,
    all: aggregate(entries),
    windows: ensureFixedWindows(
      { [`${hours}h`]: aggregate(inWin(hours * HOUR)), [`${days}d`]: aggregate(inWin(days * DAY)) },
      (label) => aggregate(inWin(label === '24h' ? 24 * HOUR : 7 * DAY)),
    ),
  }
}

/**
 * 注册表 id → script 反查。**本文件不硬编码门号清单**(豁免/编号清单必然腐烂,本仓反复记过)。
 * 逐条目扫:`id:` 开一条,其后第一个 `script:` 归它;没有 script 的条目记 null ——
 * 而不是位置错位认领邻门(那等于把别人的门说成我的,反查结论直接错)。
 * 两种引号形态都要认:双引号 id 对一切按单引号解析注册表的判据隐身(本仓真踩过)。
 * 两种**行形态**也都要认(2026-10-19 实测):注册表里既有
 *   { id: '105',\n    script: 'x.mjs',\n  },
 * 也有**单行**形态 `{ id: '207', label: '…', script: 'check-agents-doc-size.mjs', … }`。
 * 旧正则按 `^[ \t]{4}` 锚定,单行条目行首只有 2 空格且第 3 字符是 `{` ⇒ 结构上永远看不见
 * (现读盲区 3 枚:207 / 212 / 217)⇒ 台账里的门号被报成「未判定:不在注册面」,人以为门被摘线。
 * 锚定放宽为 `行首 或 { / , 之后`(单行条目里 `script:` 不在行首);两个字段同行时按出现先后
 * 配对,顺序语义不变。撞号与"script 读到 null"都如实报出,不静默认领邻门。
 */
/**
 * 剥 JS 注释(行注释 `//` 与块注释 `/* … *\/`),字符串原样保留。
 *
 * 立因(2026-12-06 实测):`guardian-runner.mjs` 的**块注释**里留着一条历史示例
 * (`id: '329p'` 与它的说明),旁路正则把它当真条目认了出来 —— 但该注释块里没有 `script`,
 * 于是 `329p` 恒以 null 落在 map 里 ⇒ 真仓面出现"认出 id 却反查不到脚本"的假盲区(T15 红)。
 * 只剥注释、不改条目语法本身;偏移用空格补齐,出错时仍能按原文定位。
 */
export function stripComments(text) {
  const t = String(text ?? '')
  let out = ''
  let i = 0
  while (i < t.length) {
    const c = t[i]
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1
      while (j < t.length) {
        if (t[j] === '\\') {
          j += 2
          continue
        }
        if (t[j] === c) {
          j += 1
          break
        }
        j += 1
      }
      out += t.slice(i, j)
      i = j
      continue
    }
    if (c === '/' && t[i + 1] === '/') {
      const nl = t.indexOf('\n', i)
      const end = nl < 0 ? t.length : nl
      out += ' '.repeat(end - i)
      i = end
      continue
    }
    if (c === '/' && t[i + 1] === '*') {
      const close = t.indexOf('*/', i + 2)
      const end = close < 0 ? t.length : close + 2
      out += t.slice(i, end).replace(/[^\n]/g, ' ')
      i = end
      continue
    }
    out += c
    i += 1
  }
  return out
}

export function parseRegistry(text) {
  const src = stripComments(text)
  const re = /(?:^[ \t]*|[,{][ \t]*)(id|script):\s*(['"])([^'"]*)\2/gm
  const map = new Map()
  const dupIds = []
  let cur = null
  const close = () => {
    if (cur !== null && !map.has(cur)) map.set(cur, null)
  }
  let m
  while ((m = re.exec(src))) {
    const field = m[1]
    const val = m[3]
    if (field === 'id') {
      close()
      if (map.has(val)) dupIds.push(val)
      cur = val
    } else if (field === 'script' && cur !== null && !map.has(cur)) {
      map.set(cur, val)
      cur = null // 本条已闭合;后面再出现 script 说明解析走偏,宁可留 null 也不错位认领
    }
  }
  close()
  return { map, entries: map.size, dupIds: [...new Set(dupIds)] }
}

/**
 * 注册表面:默认读 **HEAD**,`--staged` 读**索引**;一条规格取不到才退到另一面,并在结论里报名。
 * 为什么不能读工作树:`guardian-runner.mjs` 的磁盘副本常年滞后 HEAD(2026-09-26 实测少 3 道门),
 * 按磁盘反查会把"刚注册的门"报成"找不到 id"——那是尺子坏了,不是世界缺门。
 */
export function loadRegistry(root, face = 'head') {
  const specs = face === 'staged' ? [`:${SRC.runner}`, `HEAD:${SRC.runner}`] : [`HEAD:${SRC.runner}`, `:${SRC.runner}`]
  let blobs
  try {
    blobs = catBatch(root, specs)
  } catch (e) {
    const reason = e instanceof Undetermined ? e.message : String((e && e.message) || e)
    return { ok: false, reason: `注册表 git 取材失败(${face}): ${reason.slice(0, 160)}` }
  }
  for (const spec of specs) {
    const text = blobs.get(spec)
    if (!text) continue
    const usedFace = spec.startsWith('HEAD') ? 'HEAD' : '索引'
    const r = parseRegistry(text)
    if (r.entries === 0)
      return { ok: false, reason: `注册表(${usedFace} 面)解析到 0 条 id/script 对 ⇒ 判"尺子失效",不得据此说"没有门"` }
    return { ok: true, face: usedFace, ...r }
  }
  return { ok: false, reason: `注册表在 ${specs.join(' / ')} 两个面都取不到` }
}

/** 部署环同签名状态(repeatNo 现值)。签名含中文 ⇒ 只出短哈希与 ASCII 片段。 */
export function interpretAlertState(raw) {
  if (raw === null)
    return { state: 'absent', reason: '同签名状态文件不存在(该链尚未跑过,或生产者未落盘)⇒ repeatNo 未判定,不得读成"0 次重复"' }
  if (raw.bad) return { state: 'unparseable', reason: raw.bad }
  const o = raw.value
  if (o === null || typeof o !== 'object') return { state: 'unparseable', reason: `形态不是对象(实得 ${typeof o})` }
  const sig = typeof o.sig === 'string' ? normalizeSig(o.sig) : ''
  return {
    state: 'ok',
    repeatNo: Number.isFinite(Number(o.repeatNo)) ? Number(o.repeatNo) : null,
    sigTs: o.sigTs ?? null,
    sigFirstTs: o.sigFirstTs ?? null,
    sigId: sig ? sigId(sig) : '(无 sig 字段)',
    sigAscii: sig ? asciiFragment(o.sig, 60) : '',
  }
}

/** 发信出口按标识去重台账:**不存在 ≠ 零发信**。 */
export function interpretDedupe(raw, { nowMs }) {
  if (raw === null)
    return {
      state: 'absent',
      reason: '台账文件不存在 ⇒ 尚未有人用 --alert-id 寄出过(未启用)。这一格未判定:不得读成"零发信",也不得读成"去重没生效"',
    }
  if (raw.bad) return { state: 'unparseable', reason: raw.bad }
  const o = raw.value
  if (o === null || typeof o !== 'object' || Array.isArray(o))
    return { state: 'unparseable', reason: `台账形态不是对象(实得 ${Array.isArray(o) ? 'array' : typeof o})` }
  const ids = Object.keys(o)
  const fresh = ids.filter((k) => {
    const ts = Number(o[k] && o[k].ts)
    return Number.isFinite(ts) && nowMs - ts <= 4 * HOUR
  })
  const noTs = ids.filter((k) => !Number.isFinite(o[k] && Number(o[k].ts)))
  return { state: 'ok', entries: ids.length, within4h: fresh.length, malformedTs: noTs.length, ids: ids.slice(0, 20) }
}

/** 读文本尾部(latin1:字节保真,中文不解码)。截断必须回报,否则"7d 计数 0"会被读成事实。 */
export function readTextTail(path, maxBytes = MAX_LOG_BYTES) {
  if (!existsSync(path)) return { ok: false, reason: `不存在:${path}` }
  let size
  try {
    size = statSync(path).size
  } catch (e) {
    return { ok: false, reason: `stat 失败:${e.message}` }
  }
  const len = Math.min(size, maxBytes)
  const skip = size - len
  const buf = Buffer.alloc(len)
  let fd
  let got = 0
  try {
    fd = openSync(path, 'r')
    while (got < len) {
      const n = readSync(fd, buf, got, len - got, skip + got)
      if (n <= 0) break
      got += n
    }
  } catch (e) {
    return { ok: false, reason: `读失败:${e.message}` }
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd)
      } catch {
        /* 关闭失败不改结论 */
      }
    }
  }
  let text = buf.slice(0, got).toString('latin1')
  let droppedHead = 0
  if (skip > 0) {
    const nl = text.indexOf('\n')
    droppedHead = nl < 0 ? text.length : nl + 1
    text = text.slice(droppedHead) // 尾部切片头一条必是半行,丢掉而不是判成"无时间戳行"
  }
  const headBytesLost = skip + droppedHead
  return { ok: true, text, sizeBytes: size, scannedBytes: got, truncated: headBytesLost > 0, headBytesLost }
}

function readJsonFile(path) {
  if (!existsSync(path)) return null
  let raw
  try {
    raw = readFileSync(path, 'latin1')
  } catch (e) {
    return { bad: `读取失败:${e.message}` }
  }
  try {
    return { value: JSON.parse(raw) }
  } catch (e) {
    return { bad: `JSON 解不出:${String((e && e.message) || e).slice(0, 120)}` }
  }
}

function rel(p) {
  const r = String(p).split('\\').join('/')
  const root = ROOT.split('\\').join('/')
  return r.startsWith(root + '/') ? r.slice(root.length + 1) : r
}

// ─────────────────────────────────────────────────────────────
// 汇总(两档输出共用这一份结论)
// ─────────────────────────────────────────────────────────────

function buildReport(o) {
  const { nowMs, hours, days } = o
  const coverage = []

  const mail = o.mailRead.ok ? scanMailLog(o.mailRead.text, { nowMs, hours, days }) : null
  coverage.push(
    o.mailRead.ok
      ? {
          source: `发信日志 ${rel(o.mailPath)}`,
          state: o.mailRead.truncated ? 'partial' : 'covered',
          note: o.mailRead.truncated
            ? `只读了尾部 ${o.mailRead.scannedBytes} B(前面 ${o.mailRead.headBytesLost} B 未看)⇒ 更早的窗口若为 0 属未判定`
            : `全文 ${o.mailRead.sizeBytes} B 已读`,
        }
      : { source: `发信日志 ${rel(o.mailPath)}`, state: 'undetermined', note: o.mailRead.reason },
  )

  const ledger = o.ledgerRead && o.ledgerRead.ok ? scanSendLedger(o.ledgerRead.text, { nowMs, hours, days }) : null
  coverage.push(
    o.ledgerRead && o.ledgerRead.ok
      ? {
          source: `发信台账 ${rel(o.ledgerPath)}`,
          state: 'covered',
          note: `${ledger.totals.rows} 行 / 送达 ${ledger.totals.delivered} / 未送达 ${ledger.totals.failed}(§5e 欠账,不计入风暴)/ 坏行 ${ledger.totals.badLines}`,
        }
      : { source: `发信台账 ${rel(o.ledgerPath || SRC.mailLedger)}`, state: 'undetermined', note: (o.ledgerRead && o.ledgerRead.reason) || '(未报原因)' },
  )

  const att = o.attRead.ok ? parseAttestation(o.attRead.text, { nowMs, hours, days }) : null
  coverage.push(
    o.attRead.ok
      ? {
          source: `跳门台账 ${rel(o.attPath)}`,
          state: 'covered',
          note: `${att.totals.parsed} 条已解析 / 坏行 ${att.totals.badLines} / 无有效 ts ${att.totals.undated}(坏行与无 ts 都不计入任何计数,也不等于"没跳过")`,
        }
      : { source: `跳门台账 ${rel(o.attPath)}`, state: 'undetermined', note: o.attRead.reason },
  )

  // 门号 → 复现命令(注册表现读,无硬编码清单)
  const gateRows = []
  const unresolvedGates = []
  if (att) {
    for (const g of att.all.gates) {
      const script = o.registryOk ? o.registryMap.get(g.id) : undefined
      if (script) gateRows.push({ ...g, script, repro: `node scripts/${script} --staged` })
      else {
        gateRows.push({ ...g, script: null, repro: null })
        unresolvedGates.push(g.id)
      }
    }
  }
  coverage.push(
    o.registryOk
      ? {
          source: `门注册表 ${SRC.runner}(${o.registryFace} 面)`,
          state: 'covered',
          note:
            `${o.registryEntries} 条 id→script 现读` +
            (o.registryDup.length ? `;重复 id:${o.registryDup.join(',')}(只报名,定级属守门 89)` : '') +
            (unresolvedGates.length ? `;台账里这些 id 在该面找不到:${unresolvedGates.join(',')}` : ''),
        }
      : { source: `门注册表 ${SRC.runner}`, state: 'undetermined', note: o.registryReason },
  )

  const st = interpretAlertState(o.alertRaw)
  coverage.push(
    st.state === 'ok'
      ? { source: `同签名状态 ${rel(o.alertPath)}`, state: 'covered', note: `repeatNo=${st.repeatNo}` }
      : { source: `同签名状态 ${rel(o.alertPath)}`, state: 'undetermined', note: st.reason },
  )
  const dd = interpretDedupe(o.dedupeRaw, { nowMs })
  coverage.push(
    dd.state === 'ok'
      ? { source: `去重台账 ${rel(o.dedupePath)}`, state: 'covered', note: `${dd.entries} 个标识` }
      : { source: `去重台账 ${rel(o.dedupePath)}`, state: 'undetermined', note: dd.reason },
  )

  const undetermined = coverage.filter((c) => c.state === 'undetermined')
  const hKey = `${hours}h`
  // 字段名与跨度必须同形:`*Window` = 本次请求的窗口,`*24h` / `*7d` = 恒定的那个跨度。
  // 只留 `*24h` 而让它跟随 `--hours` 漂移,等于给读数的人一个会骗人的标签(成因见 ensureFixedWindows)。
  const summary = {
    windowHours: hours,
    windowDays: days,
    mailTotalWindow: mail ? mail.windows[hKey].mailCount : null,
    mailTotal24h: mail ? mail.windows['24h'].mailCount : null,
    mailTotal7d: mail ? mail.windows['7d'].mailCount : null,
    alertSkippedTotal: mail ? mail.totals.alertSkipped : null,
    skipTotalAllTime: att ? att.all.skips : null,
    skipTotalWindow: att ? att.windows[hKey].skips : null,
    skipTotal24h: att ? att.windows['24h'].skips : null,
    skipTotal7d: att ? att.windows['7d'].skips : null,
    noBatchTotal: att ? att.all.noBatchCount : null,
    // 缺席条数单列一格:它是"没记",不是"没跑"。混进 noBatchTotal 就是本仓明令禁止的"没判写成判过"。
    noBatchUnknownTotal: att ? att.all.noBatchUnknown : null,
    stormClustersWindow: mail ? mail.windows[hKey].storms.length : null,
    stormClusters24h: mail ? mail.windows['24h'].storms.length : null,
    // 台账面(发信面之二)同一条纪律:取不到 ⇒ null,不得用 0 冒充"没寄过"(S6 用例逐键钉住)
    ledgerTotalWindow: ledger ? ledger.windows[hKey].mailCount : null,
    ledgerTotal24h: ledger ? ledger.windows['24h'].mailCount : null,
    ledgerTotal7d: ledger ? ledger.windows['7d'].mailCount : null,
    ledgerUndelivered: ledger ? ledger.totals.failed : null,
    // 被去重压住的轮数:它是"去重正在起作用"的正向证据,与"寄了几封"是两个数,不得并成一格
    ledgerSuppressed: ledger ? ledger.totals.suppressed : null,
    ledgerStorms24h: ledger ? ledger.windows['24h'].storms.length : null,
    sourcesCovered: coverage.filter((c) => c.state === 'covered').length,
    sourcesUndetermined: undetermined.length,
  }
  return { nowMs, hours, days, mail, ledger, att, st, dd, gateRows, coverage, summary, unreadable: undetermined.map((c) => `${c.source}: ${c.note}`) }
}

// ─────────────────────────────────────────────────────────────
// 人读档
// ─────────────────────────────────────────────────────────────

function renderHuman(rep) {
  const L = []
  const p = (s = '') => L.push(s)
  const hKey = `${rep.hours}h`
  const dKey = `${rep.days}d`
  // 请求窗口之外补列 24h / 7d 的紧凑读数:`--hours 4` 时报告原本只有"近 4h"和"近 7d"两节,
  // 而结论行却写着 mailTotal24h ⇒ 读的人只能拿 4h 的数当一天用。
  const extraKeys = ['24h', '7d'].filter((k) => k !== hKey && k !== dKey)

  p(`告警与跳门总量量算仪(只读)—— 现读 ${new Date(rep.nowMs).toISOString()}`)
  p()
  p('① 发信面 —— 判据 = ASCII 关键字 + 时间戳;中文一律不解码(log 实测 GBK/UTF-8 混合)')
  if (!rep.mail) {
    p('  未判定:发信日志取不到 ⇒ 下面所有计数都是 null,不是"一封没寄"。')
  } else {
    for (const key of [hKey, dKey]) {
      const w = rep.mail.windows[key]
      p(`  [近 ${key}] MAIL=${w.mailCount} 封 / ${w.distinctSignatures} 个签名 / ALERT(同签名被去重跳过)=${w.alertSkipped} 行`)
      for (const r of w.bySignature) {
        p(`      ${String(r.n).padStart(4)} 封  sig=${r.id}  ${r.ascii ? `ascii='${r.ascii}'` : '(无 ASCII 片段可打印)'}`)
      }
      const buckets = w.hourly || w.daily || []
      if (buckets.length) {
        const rows = buckets.slice(-14).map(([k, v]) => `${k}=${v}`)
        p(`      ${w.hourly ? '按小时' : '按日'}分布(尾 ${rows.length} 段):${rows.join(' ')}`)
      }
      if (w.storms.length) {
        const total = w.storms.reduce((s, x) => s + x.count, 0)
        p(`      ⚠️ 疑似告警风暴 ${w.storms.length} 簇 / 合计 ${total} 封(判据:同一签名 60 分钟内 ≥2 封;签名已折数字 ⇒ "同一件事")`)
        p('        处置:查该告警的去重签名里是否嵌了会自增的量(2026-09-27 同型根因);禁止用"加发信上限"消音(§5e)')
      }
      for (const s of w.storms.slice(0, 6)) {
        p(`      · sig=${s.id} ${s.count} 封 / 跨 ${(s.spanMs / MINUTE).toFixed(0)} 分钟`)
        for (const ln of s.lines.slice(0, 8)) p(`          ${ln.ts}  ${ln.keyword}`)
        if (s.lines.length > 8) p(`          …另 ${s.lines.length - 8} 封(计数已含,不再逐条列)`)
      }
      if (w.storms.length > 6) p(`      …另 ${w.storms.length - 6} 簇(计数与合计已含,列前面 6 簇)`)
    }
    // 固定窗口只报数,不再抄一遍逐签名明细(同一份清单打两次,读的人反而分不清哪份是准的)
    for (const key of extraKeys) {
      const w = rep.mail.windows[key]
      p(`  [近 ${key}] MAIL=${w.mailCount} 封 / ${w.distinctSignatures} 个签名 / ALERT(同签名被去重跳过)=${w.alertSkipped} 行 / 疑似风暴=${w.storms.length} 簇(只报数;逐签名明细按请求窗口列)`)
    }
    const kw = Object.entries(rep.mail.keywordCounts).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    if (kw.length) p(`  关键字计数(本次读到的全部行):${kw.map(([k, v]) => `${k}=${v}`).join(' ')}`)
    const t = rep.mail.totals
    p(`  行账:${t.lines} 行 = 带时间戳 ${t.timestamped}(其中无关键字 ${t.keywordless})+ 无时间戳 ${t.untimestamped}`)
    if (t.timestamped === 0) p('  ⚠️ 一行带时间戳的都没解出 ⇒ 要么日志为空,要么时间戳形状变了;此时 0 封不是事实,是尺子失效')
    if (rep.mail.lastTsMs) {
      const ageH = (rep.nowMs - rep.mail.lastTsMs) / HOUR
      p(`  最后一条带时间戳的行距今 ${ageH.toFixed(1)}h${ageH > 6 ? ' ⇒ 生产者可能停摆:窗口内 0 不等于无告警' : ''}`)
    }
  }
  const st = rep.st
  p(st.state === 'ok' ? `  部署环同签名状态:repeatNo=${st.repeatNo} sig=${st.sigId} sigTs=${st.sigTs}` : `  部署环同签名状态:未判定 —— ${st.reason}`)
  const dd = rep.dd
  p(dd.state === 'ok' ? `  发信出口去重台账:${dd.entries} 个标识(4h 内活跃 ${dd.within4h},ts 不可解 ${dd.malformedTs})` : `  发信出口去重台账:未判定 —— ${dd.reason}`)

  p('')
  p('①b 发信面之二 —— 机读投递台账 `.ihui-agent/state/mail-send-ledger.jsonl`(2026-10-18 立)')
  if (!rep.ledger) {
    p('  未判定:台账取不到 ⇒ "这个面寄了几封"给不出结论(不得读成 0 封;git-guardian 那一层的每一封都会在这里留一行)。')
  } else {
    const L = rep.ledger
    p(`  [近 24h] 送达=${L.windows['24h'].mailCount} 封 / 全窗=${L.totals.delivered} 封 / 去重压住=${L.totals.suppressed} 轮 / 未送达欠账=${L.totals.failed} 条 / 坏行=${L.totals.badLines}`)
    if (L.top24h.length) {
      p('  同一身份(来源 + 身份键:出口 --alert-id → 旧档 fp → 折过数字的标题)24h 内寄了几封 —— 重复发信的直接读数,不依赖散文解码:')
      for (const r of L.top24h) p(`      ${String(r.n).padStart(4)} 封  sig=${r.id}`)
    }
    const ls = L.windows['24h'].storms
    if (ls.length) {
      p(`  ⚠️ 风暴 ${ls.length} 簇(同身份 60 分钟内 ≥2 封)—— 去重身份里嵌了会自增的量,处置见 check-alert-identity-volatility.mjs 的判据`)
      for (const s of ls.slice(0, 3)) p(`      sig=${s.id} ${s.count} 封 / 跨 ${(s.spanMs / MINUTE).toFixed(0)} 分钟`)
    }
    if (L.totals.badLines) p(`  ⚠️ 坏行不并入任何计数(行号尾 10:${L.totals.badLineNos.join(',')}),也不等于"没寄过"`)
  }

  p('')
  p('② 跳门面 —— `.ihui-agent/state/safe-commit-attestation.jsonl`(跳门次数的唯一真值来源)')
  if (!rep.att) {
    p('  未判定:台账取不到 ⇒ "0 次跳门"这个结论今天给不出。')
  } else {
    const a = rep.att
    p(`  全量:${a.all.skips} 次;其中 ranFullBatch=false(一批检查**全没跑**就跳了,比跳门更严重)= ${a.all.noBatchCount} 次`)
    p(`  另:字段缺席(该族按设计不记这一维)= ${a.all.noBatchUnknown} 次 —— 是"没记"不是"没跑",不并入上一格`)
    // 同键只列一次:默认档 --hours 24 时请求窗口就是 24h,列两遍会被读成两个不同的数。
    const attKeys = [...new Set([hKey, '24h', dKey, '7d'])]
    p(`  跳门次数:${attKeys.map((k) => `近 ${k} ${a.windows[k].skips} 次`).join(' / ')}`)
    p(`  kind 分布(全量):${fmtKinds(a.all.kinds)}`)
    if (a.totals.badLines || a.totals.undated)
      p(`  ⚠️ 坏行 ${a.totals.badLines} 条 / 无有效 ts ${a.totals.undated} 条 —— 都不进任何计数(把没判写成判过是本仓最高频失效型)`)
    if (a.totals.ranFullBatchFieldMissing || a.totals.failedGatesFieldMissing)
      p(`  ⚠️ 字段缺席:ranFullBatch ${a.totals.ranFullBatchFieldMissing} 条 / failedGates ${a.totals.failedGatesFieldMissing} 条 —— 缺席是"该族按设计不记这一维",既不算"跑过"也不算"没跑",单独计数`)
    if (a.all.noBatchCount) {
      for (const e of a.entries.filter((x) => x.ranFullBatch === false && x.ms !== null).slice(-5))
        p(`    ranFullBatch=false @ ${new Date(e.ms).toISOString()} kind=${e.kind} gates=[${(e.failedGates || []).join(',')}]`)
    }
    p(rep.gateRows.length ? '  按门聚合(门号→脚本现读注册表,不硬编码清单):' : '  按门聚合:台账里没有任何 failedGates 记录(这是读数,不得读成"没有门红过")')
    for (const g of rep.gateRows)
      p(
        `    ${String(g.id).padEnd(8)} × ${String(g.n).padStart(3)}  ${g.repro ?? '未判定:注册表本次不可读或该 id 不在注册面(门可能被摘线/挪号)'}`,
      )
  }

  p('')
  p('③ 覆盖总结 —— 读了哪些 / 哪些没读到(未判定一律报名并给原因)')
  for (const c of rep.coverage) p(`  [${stateCn(c.state)}] ${c.source} —— ${c.note}`)
  p('  未覆盖清单(射程边界,不是待办遗漏):')
  for (const u of NOT_COVERED) p(`    - ${u}`)
  p(
    `  结论计数:windowHours=${rep.summary.windowHours} windowDays=${rep.summary.windowDays} (字段名里的 24h/7d 是恒定跨度,不随 --hours/--days 变)` +
      `mailTotalWindow=${rep.summary.mailTotalWindow} mailTotal24h=${rep.summary.mailTotal24h} mailTotal7d=${rep.summary.mailTotal7d} ` +
      `alertSkippedTotal=${rep.summary.alertSkippedTotal} skipTotalAllTime=${rep.summary.skipTotalAllTime} ` +
      `skipTotalWindow=${rep.summary.skipTotalWindow} skipTotal24h=${rep.summary.skipTotal24h} skipTotal7d=${rep.summary.skipTotal7d} ` +
      `noBatchTotal=${rep.summary.noBatchTotal} noBatchUnknownTotal=${rep.summary.noBatchUnknownTotal} stormClustersWindow=${rep.summary.stormClustersWindow} stormClusters24h=${rep.summary.stormClusters24h} ` +
      `ledgerTotalWindow=${rep.summary.ledgerTotalWindow} ledgerTotal24h=${rep.summary.ledgerTotal24h} ledgerTotal7d=${rep.summary.ledgerTotal7d} ` +
      `ledgerUndelivered=${rep.summary.ledgerUndelivered} ledgerSuppressed=${rep.summary.ledgerSuppressed} ledgerStorms24h=${rep.summary.ledgerStorms24h} ` +
      `sourcesCovered=${rep.summary.sourcesCovered} sourcesUndetermined=${rep.summary.sourcesUndetermined}`,
  )
  p('')
  p('(本工具只读:未写文件、未发消息、未重启服务、未跑构建。修复动作在各"处置"行,不由它代做。)')
  return L.join('\n')
}

const stateCn = (s) => (s === 'covered' ? '已覆盖' : s === 'partial' ? '部分覆盖' : '未判定')

function fmtKinds(kinds) {
  const e = Object.entries(kinds)
  return e.length ? e.map(([k, v]) => `${k}=${v}`).join(' ') : '(无)'
}

/** 射程边界必须**报名**,不得只报数(本仓"报数不报名"记过多次:守门 70/76/81 同族)。 */
const NOT_COVERED = [
  '发信面覆盖到"本机这一路"已闭合(2026-10-18/19 收口):投递台账记在**唯一出口** `apps/api/scripts/notify-deploy-failure.ts`,alert-bridge / IHUI-MONITOR / 部署环 ps1 / ai-service 都经它发 ⇒ 真寄一封就有账,不再依赖"每个生产者记得写"。三条硬边界:① **CI 在本机无账** —— 出口把行写在它自己那份 checkout 的 .ihui-agent/state/ 下,临时 runner 随 run 销毁;② 各生产者**自己窗口压住**的轮次走不到出口,不进"压住"桶(那一桶只量出口 --alert-id 窗口);③ 不经出口的自拼 SMTP 写手(守门 81 拦;今天抓到一支 `alert-notification-service.ts` 自建 transport,已登记进 alert-mail-faces.json 并标 inScope:false)',
  '被轮转/被删/被清空的旧日志:窗口内计数只反映文件现存部分',
  '手工 `git commit --no-verify`(不经 safe-commit 就不写台账 ⇒ 账面一次都没跳,现实可能跳了)',
  '邮件是否真的到达:只有日志侧留痕,SMTP/Resend 的回执不在这个面内',
  'MAIL 行的"已送达 vs 发送失败":中文正文不解码,ASCII 判据分不开这两型(所以 MAIL 计的是"发信动作留痕")',
  '不经这两把状态文件的发信写手(例如自拼 Send-MailMessage 的脚本;通道卫生属守门 81 那一维)',
  '风暴的"同一件事"按签名归一后判定,跨签名但语义同一的重复(换了措辞的同一条告警)看不见',
]

// ─────────────────────────────────────────────────────────────
// 装配(真实取数;所有入参可注入,--self-test 因此是纯 hermetic 的)
// ─────────────────────────────────────────────────────────────

function collect(opts = {}) {
  const root = opts.root ?? ROOT
  const mailPath = opts.mailPath ?? SRC.deployLog
  const attPath = opts.attPath ?? SRC.attest
  const alertPath = opts.alertPath ?? SRC.alertState
  const dedupePath = opts.dedupePath ?? SRC.dedupeState
  let registry = opts.registry
  if (!registry) {
    const face = Array.isArray(opts.argv) ? (opts.argv.includes('--staged') ? 'staged' : 'head') : process.argv.includes('--staged') ? 'staged' : 'head'
    registry = loadRegistry(root, face)
  }
  return buildReport({
    nowMs: opts.nowMs ?? Date.now(),
    hours: opts.hours ?? 24,
    days: opts.days ?? 7,
    mailRead: opts.mailRead ?? readTextTail(mailPath),
    mailPath,
    attRead: opts.attRead ?? readTextTail(attPath),
    attPath,
    alertRaw: 'alertRaw' in opts ? opts.alertRaw : readJsonFile(alertPath),
    alertPath,
    ledgerPath: opts.ledgerPath ?? SRC.mailLedger,
    ledgerRead: opts.ledgerRead ?? readTextTail(opts.ledgerPath ?? SRC.mailLedger),
    dedupeRaw: 'dedupeRaw' in opts ? opts.dedupeRaw : readJsonFile(dedupePath),
    dedupePath,
    registryOk: registry.ok === true,
    registryMap: registry.map || new Map(),
    registryFace: registry.face,
    registryEntries: registry.entries || 0,
    registryDup: registry.dupIds || [],
    registryReason: registry.reason || '(未报原因)',
  })
}

// ─────────────────────────────────────────────────────────────
// --self-test:成对正反例。写盘只发生在本函数内,且只落 scratch 出口。
// ─────────────────────────────────────────────────────────────

async function selfTest() {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { mkScratch, rmScratch } = await import('./lib/scratch-dir.mjs')
  const { TextDecoder } = await import('node:util')
  let pass = 0
  let fail = 0
  const t = (name, fn) => {
    try {
      fn()
      pass++
      console.log(`  ✅ ${name}`)
    } catch (e) {
      fail++
      console.log(`  ❌ ${name} —— ${String((e && e.message) || e).slice(0, 220)}`)
    }
  }
  const box = mkScratch('avr-')
  const write = (relp, content) => {
    const f = join(box, relp)
    mkdirSync(dirname(f), { recursive: true })
    writeFileSync(f, content)
    return f
  }
  const okRead = (text) => ({ ok: true, text, sizeBytes: text.length, scannedBytes: text.length, truncated: false, headBytesLost: 0 })

  try {
    // 真 GBK 字节:现采自 [System.Text.Encoding]::GetEncoding(936).GetBytes(...)
    //   d3cabcfe b8e6beaf d2d1b7a2 bcfdd6c1 = 邮件告警已发送至 ; c0f7c5c6 c4a3d0cd = 品牌模型
    const gbkLine = Buffer.concat([
      Buffer.from('[2026-09-27 04:00:00 +00:00] [deploy] [04:00:00 +00:00] MAIL  ', 'latin1'),
      Buffer.from('d3cabcfeb8e6beafd2d1b7a2bcfdd6c1', 'hex'),
      Buffer.from(' x@y.example.com (', 'latin1'),
      Buffer.from('c0f7c5c6c4a3d0cd', 'hex'),
      Buffer.from(')', 'latin1'),
    ])
    const gbkText = gbkLine.toString('latin1')

    t('S1 中文模式串在真 GBK 日志上必得**假零**,而 ASCII 判据看得见', () => {
      const asGbk = new TextDecoder('gbk').decode(gbkLine)
      // 断言"这批字节确实解成了成串汉字",不断言具体字形:WHATWG 的 GBK 索引表与代码页 936 在个别
      // 码位上本就不同(实测 0xD6C1 在 Node 里解成「箭」而非「送」)。拿字形当断言 = 把测试环境写进判据。
      const body = asGbk.slice(asGbk.indexOf('MAIL  ') + 6, asGbk.indexOf('x@y')).trim()
      const cjk = [...body].filter((c) => c >= '一' && c <= '鿿')
      if (cjk.length < 6) throw new Error(`夹具没解出成串汉字(实得 ${cjk.length} 个)⇒ 阳性对照失效`)
      if (gbkText.includes(body)) throw new Error('latin1 下竟能中文命中,夹具无效')
      const r = scanMailLog(gbkText, { nowMs: Date.parse('2026-09-27T05:00:00Z') })
      if (r.mails.length !== 1) throw new Error(`ASCII 判据应量到 1 封,实得 ${r.mails.length}`)
      if (/[\u0080-\uffff]/.test(r.mails[0].ascii)) throw new Error('ASCII 片段里出现了非 ASCII(= 中文/乱码)')
    })

    t('S2 风暴判据有牙:同一件事 1 小时内 ≥2 封必点名', () => {
      const log = [
        '[2026-09-27 04:02:22 +00:00] [deploy] [04:02:22 +00:00] MAIL  same alert x@y.com (tag)',
        '[2026-09-27 04:03:45 +00:00] [deploy] [04:03:45 +00:00] MAIL  same alert x@y.com (tag)',
        '[2026-09-27 04:40:42 +00:00] [deploy] [04:40:42 +00:00] MAIL  same alert x@y.com (tag)',
      ].join('\n')
      const r = scanMailLog(log, { nowMs: Date.parse('2026-09-27T05:00:00Z') })
      const storms = r.windows['24h'].storms
      if (storms.length !== 1) throw new Error(`应 1 个风暴簇,实得 ${storms.length}`)
      if (storms[0].count !== 3) throw new Error(`簇内应 3 封,实得 ${storms[0].count}`)
      for (const ln of storms[0].lines) if (ln.keyword !== 'MAIL' || !ln.ts) throw new Error('点名行必须带时间戳与关键字')
    })

    t('S3 反向对照:同件事但每小时一封不得被喊成风暴', () => {
      const log = [0, 1, 2, 3]
        .map((i) => `[2026-09-27 0${i}:00:00 +00:00] [deploy] [0${i}:00:00 +00:00] MAIL  same alert x@y.com (tag)`)
        .join('\n')
      const r = scanMailLog(log, { nowMs: Date.parse('2026-09-27T05:00:00Z') })
      if (r.windows['24h'].mailCount !== 4) throw new Error(`MAIL 行数不对,实得 ${r.windows['24h'].mailCount}`)
      if (r.windows['24h'].storms.length !== 0) throw new Error('把常态节奏喊成风暴 = 报告失去可信度')
    })

    t('S12 台账面必须量得出"同一身份一天寄了几封"(2026-10-18 那 18 封就是这一格看不见)', () => {
      const nowMs = Date.parse('2026-10-18T10:00:00Z')
      const row = (i, fp) => JSON.stringify({ at: new Date(nowMs - i * 16 * MINUTE).toISOString(), producer: 'git-guardian', name: '部署停摆(线上构建 vs origin/main)', fp, severity: 'critical', to: '5***@qq.com', delivered: true })
      const same = Array.from({ length: 18 }, (_, i) => row(i, 'aaaaaaaaaaaa')).join('\n') + '\n'
      const rep = collect({
        nowMs,
        mailRead: okRead(''),
        mailPath: join(box, 'l.log'),
        ledgerRead: okRead(same),
        ledgerPath: join(box, 'same.jsonl'),
        attRead: okRead(''),
        attPath: join(box, 'l.jsonl'),
        alertRaw: null,
        dedupeRaw: null,
        registry: { ok: false, reason: '夹具不提供' },
      })
      if (rep.summary.ledgerTotal24h !== 18) throw new Error(`24h 应 18 封,实得 ${rep.summary.ledgerTotal24h}`)
      if (!rep.summary.ledgerStorms24h) throw new Error('同身份 18 封/24h 没被读成风暴 ⇒ 这一面的判据是死的')
      if (rep.ledger.top24h[0].n !== 18) throw new Error(`身份计数应 18,实得 ${rep.ledger.top24h[0].n}`)
      if (renderHuman(rep).includes('MAIL=0 封') && !renderHuman(rep).includes('送达=18')) throw new Error('人读档只报旧面的 0,不报台账面的 18')
      // 反向对照:18 封分属 18 个身份 ⇒ 总数照报,风暴必须为 0(不能把"多样"读成"重复")
      const many = Array.from({ length: 18 }, (_, i) => row(i, `bbbbbbbbbb${String(i).padStart(2, '0')}`)).join('\n') + '\n'
      const rep2 = collect({
        nowMs,
        mailRead: okRead(''),
        mailPath: join(box, 'l2.log'),
        ledgerRead: okRead(many),
        ledgerPath: join(box, 'many.jsonl'),
        attRead: okRead(''),
        attPath: join(box, 'l2.jsonl'),
        alertRaw: null,
        dedupeRaw: null,
        registry: { ok: false, reason: '夹具不提供' },
      })
      if (rep2.summary.ledgerTotal24h !== 18) throw new Error('反向对照总数不对')
      if (rep2.summary.ledgerStorms24h !== 0) throw new Error('18 个不同身份被并成一簇 = 把量错了的东西拿去报警')
      // 未送达是欠账,不是发信;坏行不并入任何计数
      const mixed = okRead(
        [row(0, 'cccccccccccc'), JSON.stringify({ at: new Date(nowMs - MINUTE).toISOString(), producer: 'git-guardian', name: 'x', fp: 'dddddddddddd', delivered: false, why: 'smtp 拒收' }), '{坏行'].join('\n') + '\n',
      )
      const rep3 = collect({
        nowMs,
        mailRead: okRead(''),
        mailPath: join(box, 'l3.log'),
        ledgerRead: mixed,
        ledgerPath: join(box, 'mix.jsonl'),
        attRead: okRead(''),
        attPath: join(box, 'l3.jsonl'),
        alertRaw: null,
        dedupeRaw: null,
        registry: { ok: false, reason: '夹具不提供' },
      })
      if (rep3.summary.ledgerUndelivered !== 1) throw new Error('未送达欠账没单独报(§5e:失败必须响,但它不是一封已送达的信)')
      if (rep3.summary.ledgerTotal24h !== 1) throw new Error('坏行或未送达行被并进了发信数')
    })

    t('S12b schema2(唯一出口记的账):送达/压住/欠账三桶分得开,身份优先用 --alert-id、没有才退到折过数字的 subject', () => {
      const nowMs = Date.parse('2026-10-18T15:00:00Z')
      const row2 = (o) => JSON.stringify({ at: new Date(nowMs - (o.min ?? 0) * MINUTE).toISOString(), schema: 2, source: o.source ?? 'git-guardian', subject: o.subject ?? 'x', alertId: o.alertId ?? '', disposition: o.disposition, channel: o.channel ?? null, to: '5***@qq.com', strict: true })
      const mix = [
        row2({ disposition: 'delivered', alertId: 'stall;class=no-marker;held=lt6h', subject: '【git-guardian】部署停摆' }),
        row2({ disposition: 'delivered', alertId: 'stall;class=no-marker;held=lt6h', subject: '【git-guardian】部署停摆', min: 5 }),
        row2({ disposition: 'suppressed', alertId: 'stall;class=no-marker;held=lt6h', min: 6 }),
        row2({ disposition: 'failed', min: 7 }),
        // 无 --alert-id 的生产者(如 ps1):身份退到 subject,而数字必须被折掉 —— 否则
        // "元运维巡检红(2 格)"和"(3 格)"会被当成两个身份,风暴就数不出来
        row2({ disposition: 'delivered', subject: '【git-guardian】元运维巡检红(2 格)', source: 'ihui-monitor' }),
        row2({ disposition: 'delivered', subject: '【git-guardian】元运维巡检红(13 格)', source: 'ihui-monitor', min: 3 }),
      ].join('\n') + '\n'
      const rep = collect({
        nowMs,
        mailRead: okRead(''),
        mailPath: join(box, 's2.log'),
        ledgerRead: okRead(mix),
        ledgerPath: join(box, 's2.jsonl'),
        attRead: okRead(''),
        attPath: join(box, 's2b.jsonl'),
        alertRaw: null,
        dedupeRaw: null,
        registry: { ok: false, reason: '夹具不提供' },
      })
      if (rep.summary.ledgerTotal24h !== 4) throw new Error(`已送达应 4 封(压住与失败不算),实得 ${rep.summary.ledgerTotal24h}`)
      if (rep.summary.ledgerSuppressed !== 1) throw new Error('压住的轮数没单独成桶 —— 它是"去重起作用"的正向证据,和寄了几封是两个数')
      if (rep.summary.ledgerUndelivered !== 1) throw new Error('schema2 的 failed 没进欠账桶')
      if (rep.summary.ledgerStorms24h !== 2) throw new Error(`应有 2 簇(同 alert-id 两封 + 同折数字 subject 两封),实得 ${rep.summary.ledgerStorms24h}`)
    })

    t('S4 签名归一必须折掉自增计数(否则量风暴就用的是酿成风暴的那把错尺子)', () => {
      const log = [
        '[2026-09-27 04:10:00 +00:00] [deploy] [04:10:00 +00:00] MAIL  sent 0.7h ago total 3 x@y.com',
        '[2026-09-27 04:20:00 +00:00] [deploy] [04:20:00 +00:00] MAIL  sent 1h ago total 9 x@y.com',
      ].join('\n')
      const r = scanMailLog(log, { nowMs: Date.parse('2026-09-27T05:00:00Z') })
      if (r.windows['24h'].distinctSignatures !== 1) throw new Error(`数字未归一 ⇒ 同一件事裂成 ${r.windows['24h'].distinctSignatures} 个签名`)
      if (r.windows['24h'].storms.length !== 1) throw new Error('归一后应识别为风暴')
      const n = normalizeSig('sent 1,024 B 0.7h ago')
      if (n !== 'sent # B #h ago') throw new Error(`归一形态不对:${n}`)
    })

    t('S5 ranFullBatch=false 必须单独计数(比跳门更严重,不得只并进 skip 总数)', () => {
      const text = [
        JSON.stringify({ ts: '2026-09-27T01:00:00.000Z', kind: 'not-ours', ranFullBatch: true, failedGates: ['104'], declaredFiles: ['a.ts'] }),
        JSON.stringify({ ts: '2026-09-27T02:00:00.000Z', kind: 'unattributed', ranFullBatch: false, failedGates: [], declaredFiles: ['b.ts'] }),
      ].join('\n')
      const a = parseAttestation(text, { nowMs: Date.parse('2026-09-27T03:00:00Z') })
      if (a.all.skips !== 2) throw new Error(`总跳门应 2,实得 ${a.all.skips}`)
      if (a.all.noBatchCount !== 1) throw new Error(`ranFullBatch=false 应 1,实得 ${a.all.noBatchCount}`)
      if (a.windows['24h'].noBatchCount !== 1) throw new Error('窗口档没算这一维')
    })

    t('S6 三个源都取不到时必须报 null/未判定,而不是 0', () => {
      const miss = readTextTail(join(box, 'nope', 'absent.jsonl'))
      if (miss.ok) throw new Error('不存在的路径却报 ok ⇒ 它下面的 0 会被读成"没跳过"')
      if (!/不存在/.test(miss.reason)) throw new Error(`未判定理由不明确:${miss.reason}`)
      const rep = collect({
        nowMs: Date.parse('2026-09-27T03:00:00Z'),
        mailRead: miss,
        mailPath: join(box, 'nope', 'absent.log'),
        ledgerRead: miss,
        ledgerPath: join(box, 'nope', 'absent-ledger.jsonl'),
        attRead: miss,
        attPath: join(box, 'nope', 'absent.jsonl'),
        alertRaw: null,
        dedupeRaw: null,
        registry: { ok: false, reason: '夹具不提供注册表' },
      })
      if (rep.summary.skipTotalAllTime !== null) throw new Error('台账取不到却报出了跳门数')
      for (const k of ['mailTotalWindow', 'mailTotal24h', 'mailTotal7d', 'stormClustersWindow', 'stormClusters24h', 'ledgerTotalWindow', 'ledgerTotal24h', 'ledgerTotal7d', 'ledgerUndelivered', 'ledgerSuppressed', 'ledgerStorms24h'])
        if (rep.summary[k] !== null) throw new Error(`${k} 取不到却报出了读数 ⇒ 新增计数字段必须一起进"取不到即为 null"这张清单,漏一个就能伪装成结论`)
      for (const k of ['skipTotalWindow', 'skipTotal24h', 'skipTotal7d'])
        if (rep.summary[k] !== null) throw new Error(`跳门台账取不到却报出了 ${k}`)
      if (rep.summary.sourcesUndetermined < 6) throw new Error(`六个源都没读到,却只报 ${rep.summary.sourcesUndetermined} 条未判定`)
      const human = renderHuman(rep)
      if (!/未判定/.test(human)) throw new Error('人读档没喊未判定')
    })

    t('S7 去重台账不存在 = "尚未启用",不是"零发信"', () => {
      const d = interpretDedupe(null, { nowMs: Date.parse('2026-09-27T03:00:00Z') })
      if (d.state !== 'absent') throw new Error('形态不对')
      if (!/不得读成"零发信"/.test(d.reason)) throw new Error(`理由没写清失效方向:${d.reason}`)
      if (interpretDedupe({ bad: 'JSON 解不出:x' }, { nowMs: 1 }).state !== 'unparseable') throw new Error('坏 JSON 不得被当 absent')
      const ok = interpretDedupe({ value: { 'a|b': { ts: Date.parse('2026-09-27T02:00:00Z') }, bad: {} } }, { nowMs: Date.parse('2026-09-27T03:00:00Z') })
      if (ok.state !== 'ok' || ok.entries !== 2 || ok.within4h !== 1 || ok.malformedTs !== 1) throw new Error(`台账读数不对:${JSON.stringify(ok)}`)
    })

    t('S8 注册表反查:认两种引号;无 script 的条目记 null 而不是错位认领邻门', () => {
      const text = [
        'const checks = [',
        "  {\n    id: '104',\n    script: 'check-prod-bundle-shadow.mjs',\n    mode: 'blocking',",
        "  {\n    id: \"35\",\n    mode: 'blocking',",
        "  {\n    id: '36',\n    script: 'check-miniapp-tokens-sync.mjs',",
        '  }\n]\n',
      ].join('\n')
      const r = parseRegistry(text)
      if (r.map.get('104') !== 'check-prod-bundle-shadow.mjs') throw new Error('单引号 id 没解析到')
      if (r.map.get('35') !== null) throw new Error(`无 script 的条目必须 null,实得 ${r.map.get('35')} —— 错位认领=把别人的门说成我的`)
      if (r.map.get('36') !== 'check-miniapp-tokens-sync.mjs') throw new Error('双引号 id 之后那条被吃掉 ⇒ 反查漏一格')
    })

    t('S9 注册面解出 0 条必须判"尺子失效",不得报"没有门"', () => {
      if (parseRegistry('const checks = []\n').entries !== 0) throw new Error('夹具不对')
      const rep = collect({
        nowMs: Date.parse('2026-09-27T03:00:00Z'),
        mailRead: okRead(''),
        mailPath: join(box, 'empty.log'),
        ledgerRead: okRead(''),
        ledgerPath: join(box, 'ledger-empty.jsonl'),
        attRead: okRead(JSON.stringify({ ts: '2026-09-27T01:00:00.000Z', kind: 'mine', ranFullBatch: true, failedGates: ['777'] }) + '\n'),
        attPath: join(box, 'a.jsonl'),
        alertRaw: null,
        dedupeRaw: null,
        registry: { ok: false, reason: '解析到 0 条 ⇒ 尺子失效' },
      })
      const row = rep.gateRows.find((g) => g.id === '777')
      if (!row || row.repro !== null) throw new Error('注册表坏了却给出了复现命令')
      if (!rep.unreadable.some((u) => /注册表/.test(u))) throw new Error('注册表坏了必须点名')
    })

    t('S10 台账坏行/无 ts 单独计数,不得算进跳门数也不得静默丢弃', () => {
      const text = '{oops\n' + JSON.stringify({ kind: 'mine', ranFullBatch: true, failedGates: [] }) + '\n' + JSON.stringify({ ts: '2026-09-27T01:00:00.000Z', kind: 'mine', ranFullBatch: true, failedGates: [] }) + '\n'
      const a = parseAttestation(text, { nowMs: Date.parse('2026-09-27T03:00:00Z') })
      if (a.totals.badLines !== 1) throw new Error(`坏行应 1,实得 ${a.totals.badLines}`)
      if (a.badLines[0].n !== 1) throw new Error('坏行没报名(行号)')
      if (a.totals.undated !== 1) throw new Error(`无 ts 应 1,实得 ${a.totals.undated}`)
      if (a.windows['24h'].skips !== 1) throw new Error('无 ts 的行被算进了窗口计数')
      if (a.all.skips !== 2) throw new Error('全量档应含无 ts 行')
    })

    t('S11 两档同形:--json 可 parse,且人读档必须原样带出每个结论计数', () => {
      const rep = collect({
        nowMs: Date.parse('2026-09-27T05:00:00Z'),
        mailRead: okRead([gbkText, '[2026-09-27 04:30:00 +00:00] [deploy] [04:30:00 +00:00] ALERT dup skipped'].join('\n')),
        mailPath: join(box, 'gbk.log'),
        ledgerRead: okRead(''),
        ledgerPath: join(box, 'ledger-gbk.jsonl'),
        attRead: okRead(JSON.stringify({ ts: '2026-09-27T01:00:00.000Z', kind: 'not-ours', ranFullBatch: true, failedGates: ['104'] }) + '\n'),
        attPath: join(box, 'a.jsonl'),
        alertRaw: { value: { sig: 'git merge 失败 3 次', repeatNo: 7, sigTs: '2026-09-27T04:00:00Z' } },
        alertPath: join(box, 'st.json'),
        dedupeRaw: null,
        dedupePath: join(box, 'dd.json'),
        registry: { ok: true, face: '夹具', map: new Map([['104', 'check-prod-bundle-shadow.mjs']]), entries: 1, dupIds: [] },
      })
      const back = JSON.parse(JSON.stringify(rep))
      const human = renderHuman(rep)
      if (back.summary.mailTotal24h !== 1) throw new Error('json 档 MAIL 计数错')
      if (back.summary.skipTotalAllTime !== 1) throw new Error('json 档跳门计数错')
      if (back.summary.alertSkippedTotal !== 1) throw new Error('json 档 ALERT 去重计数错')
      for (const [k, v] of Object.entries(back.summary)) {
        if (!human.includes(`${k}=${v}`)) throw new Error(`人读档缺 ${k}=${v} ⇒ 两档可以各说各话`)
      }
      if (!/sig=[0-9a-f]{10}/.test(human)) throw new Error('签名短哈希点名缺失')
      if (/(git merge 失败|品牌模型|邮件告警)/.test(human)) throw new Error('报告泄出了中文原文(签名/告警名),违反只打时间戳+关键字')
      if (/[\w.+-]+@/.test(human.replace(/\*\*\*@/g, ''))) throw new Error('邮箱本地段未掩码')
      if (!human.includes('node scripts/check-prod-bundle-shadow.mjs --staged')) throw new Error('复现命令没给到 ⇒ 报告读完不知道该跑什么')
    })

    t('S11b 字段名与跨度必须同形:--hours 4 时 *24h 不得装 4 小时的数(值守口径实测踩过的坑)', () => {
      // 正例:请求窗口 4h 内 1 封、24h 内 2 封 ⇒ 两个字段各报各的。
      // 反向锁:实现若退回"24h 读请求窗口",两个字段会同为 1 ⇒ 本条当场变红(已用变异取证)。
      const nowMs = Date.parse('2026-09-27T05:00:00Z')
      const rep = collect({
        nowMs,
        hours: 4,
        days: 7,
        mailRead: okRead(
          [
            '[2026-09-27 04:30:00 +00:00] [deploy] [04:30:00 +00:00] MAIL  delivered a x@y.com',
            '[2026-09-27 00:30:00 +00:00] [deploy] [00:30:00 +00:00] MAIL  delivered b x@y.com',
          ].join('\n'),
        ),
        mailPath: join(box, 'w.log'),
        ledgerRead: okRead(''),
        ledgerPath: join(box, 'ledger-w.jsonl'),
        attRead: okRead(
          [
            JSON.stringify({ ts: '2026-09-27T04:00:00.000Z', kind: 'mine', ranFullBatch: true, failedGates: ['44'] }),
            JSON.stringify({ ts: '2026-09-26T23:00:00.000Z', kind: 'not-ours', ranFullBatch: true, failedGates: ['29'] }),
          ].join('\n') + '\n',
        ),
        attPath: join(box, 'w.jsonl'),
        alertRaw: null,
        dedupeRaw: null,
        registry: { ok: true, face: '夹具', map: new Map([['44', 'check-root-dir-clean.mjs'], ['29', 'check-push-sync.mjs']]), entries: 2, dupIds: [] },
      })
      if (rep.summary.mailTotalWindow !== 1) throw new Error(`请求窗口应 1 封,实得 ${rep.summary.mailTotalWindow}`)
      if (rep.summary.mailTotal24h !== 2) throw new Error(`*24h 应 2 封(恒定跨度),实得 ${rep.summary.mailTotal24h} ⇒ 字段又在装请求窗口的数`)
      if (rep.summary.mailTotal7d !== 2) throw new Error(`*7d 应 2 封,实得 ${rep.summary.mailTotal7d}`)
      if (rep.summary.skipTotalWindow !== 1) throw new Error(`跳门请求窗口应 1 次,实得 ${rep.summary.skipTotalWindow}`)
      if (rep.summary.skipTotal24h !== 2) throw new Error(`跳门 *24h 应 2 次,实得 ${rep.summary.skipTotal24h}`)
      const human = renderHuman(rep)
      if (!human.includes('mailTotalWindow=1')) throw new Error('人读档没带出请求窗口读数')
      if (!human.includes('mailTotal24h=2')) throw new Error('人读档的 24h 字段没报真正的 24h')
      if (!human.includes('[近 24h]')) throw new Error('紧凑补节缺失 ⇒ 读报告的人拿不到"一天"这一行,只能拿 4h 当 24h')
    })

    t('S12 时间戳形状:无 tz 按声明表偏移(不得默认 UTC);无声明落 null;非法日期落 null;半行不得冒充"无时间戳行"', () => {
      const ok = parseLogLine('[2026-09-27 04:00:00] [deploy] MAIL  x')
      // 配对:无偏移串必须由**声明表**定区,不得默认成 UTC(本机时区被改 25 天无人发现那一型的另一半)。
      const naive = parseLogLine('[2026-09-27 04:00:00] [deploy] MAIL  x', { naiveOffset: '+08:00' })
      if (naive && naive.ms !== Date.parse('2026-09-26T20:00:00Z')) throw new Error('无偏移串未按声明的 +08:00 归属')
      if (parseLogLine('[2026-09-27 04:00:00] MAIL x', { naiveOffset: null }) !== null) throw new Error('无偏移且无声明 ⇒ 必须落 null,不得猜成 UTC')
      if (ok === null) throw new Error('带声明时正常行不得被丢掉')
      if (!ok || ok.keyword !== 'MAIL') throw new Error('无 tz 形态没解析')
      if (ok.ms !== Date.parse('2026-09-26T20:00:00Z')) throw new Error('无 tz 串必须按 config/host-timezone.json 声明的偏移归属(现声明 +08:00 ⇒ 04:00 北京 = 前一日 20:00Z);拿 UTC 当默认就是本次判据变更要消灭的那一型')
      if (parseLogLine('no timestamp here MAIL x')) throw new Error('无时间戳行不得算成判据输入')
      if (parseLogLine('[2026-13-45 99:99:99 +00:00] MAIL  x')) throw new Error('非法时间必须落 null,否则 NaN 会污染窗口比较')
      const r = readTextTail(write('tail.log', 'zzz'))
      if (!r.ok || r.truncated) throw new Error('小文件不该被判截断')
    })

    t('S13 夹具落点在仓库外(§26:仓库内 git 夹具会向上逃逸到真仓;os.tmpdir 可能钉在 C 盘)', () => {
      const rootS = ROOT.split('\\').join('/')
      if (box.split('\\').join('/').startsWith(rootS + '/')) throw new Error('夹具落进了仓库树')
      if (!process.env.IHUI_SCRATCH_DIR && !/DevEnv/.test(box)) throw new Error(`夹具没走 scratch-dir 出口:${box}`)
    })

    t('S14 真实夹具文件可读回,且字节保真(取数层用路径而不是内存样本;顺带钉住"写 Buffer ≠ 写字符串")', () => {
      // 这里刻意传 Buffer 而不是 gbkText:writeFileSync(串) 会按 UTF-8 重编码,GBK 字节当场变成另一种东西。
      const f = write('real/deploy-loop.log', gbkLine)
      const r = readTextTail(f)
      if (!r.ok) throw new Error(`取数层报未判定:${r.reason}`)
      if (r.text.length !== gbkLine.length) throw new Error(`字节没保真:${r.text.length} vs ${gbkLine.length}`)
      if (r.truncated) throw new Error('小文件被判成截断 ⇒ 真实报告里的 0 会被错标成未判定')
    })
  } finally {
    rmScratch(box)
  }
  console.log(`\nself-test:${pass} 通过 / ${fail} 失败 / 共 ${pass + fail} 例`)
  if (fail > 0) process.exitCode = 1
  return { pass, fail }
}

// ─────────────────────────────────────────────────────────────
// §22d 双形态入口守卫(import 本模块不得触发取数与打印)
// ─────────────────────────────────────────────────────────────
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    selfTest().catch((e) => {
      console.error(`self-test 异常:${(e && e.stack) || e}`)
      process.exit(2)
    })
  } else {
    try {
      // G-322(本器两支数值旗标):旧写法 `Number(argv[indexOf+1])` 得 NaN 后由 `Number.isFinite` 折回**默认档**,
      // 于是 `--hours --json` 出一份"近 24 小时"的报表,而调用方以为自己要的是别的窗口 —— 报表本身看起来完全
      // 自洽(这正是记忆记过的 NaN 型:判据静默变空/失效)。现:给了旗标就要有合法数值,否则点名后未判定。
      const flagNum = (name, dflt) => {
        const f = requireFlagValue(argv, `--${name}`, { noun: '正数' })
        if (f.error) {
          console.error(`❌ ${f.error}`)
          process.exit(2)
        }
        if (f.value === null) return dflt
        const v = Number(f.value)
        if (!Number.isFinite(v) || v <= 0) {
          console.error(`❌ --${name} 需要正数,实得:${JSON.stringify(f.value)}(不得静默退回默认 ${dflt})`)
          process.exit(2)
        }
        return v
      }
      const rep = collect({ argv, hours: flagNum('hours', 24), days: flagNum('days', 7) })
      if (argv.includes('--json')) console.log(JSON.stringify(rep, null, 2))
      else console.log(renderHuman(rep))
    } catch (e) {
      console.error(`脚本自身异常(取数层抛错,不是业务结论):${(e && e.stack) || e}`)
      process.exit(2)
    }
  }
}

export const __test__ = {
  parseLogLine,
  scanMailLog,
  ensureFixedWindows,
  findStorms,
  parseAttestation,
  parseRegistry,
  stripComments,
  loadRegistry,
  interpretAlertState,
  interpretDedupe,
  readTextTail,
  asciiFragment,
  maskLocalPart,
  normalizeSig,
  sigId,
  buildReport,
  collect,
  renderHuman,
  selfTest,
  NOT_COVERED,
  SRC,
  ROOT,
  STORM_WINDOW_MS,
  MAX_LOG_BYTES,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
