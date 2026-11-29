// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 判据面不可变护栏的**纯函数层**（2026-10-25 立）。
 *
 * 为什么要有这一层：护栏的判据至少有两处消费者 —— 提交侧尺子
 * `scripts/check-immutable-guard.mjs` 与镜像测试 `scripts/tests/check-immutable-guard.test.mjs`。
 * 两处各抄一份"什么算受保护面 / 什么算合法声明"必漂移（AGENTS §22c），所以判据只住这里，
 * 两边都 `import`（测试从 `__test__` 取的就是本文件的函数）。
 *
 * 设计方向（票面原文，独立实现一次防走样）：
 *   护栏**不禁止**改判据面，而是让每次改动都必须**显式声明理由**
 *   （§0.10：失效方向 = 多要一次定向说明，绝不是多放一次跳门）。
 * ⇒ 本层只做四件事：
 *   ① 清单校验（`parseGuardList`）：形状坏 ⇒ 抛出/收集 problems，调用方折成 exit 2「未判定」，
 *      既不冒红也不记绿（§0.3 / §5c 的"台账形状坏 ⇒ 拒绝判定"同一条判序）；
 *   ② 面匹配（`matchProtected`）：精确 / 目录前缀（path 以 `/` 结尾）/ 段内 glob（含 `*`）；
 *   ③ trailer 解析（`parseExemptTrailer`）：`immutable-exempt: <≥10 字理由>`，逐行生效；
 *   ④ 判定（`judgeChanges` / `decide`）：触及 ∧ 无有效声明 ⇒ 红；清单到期 ⇒ 红；取不到输入 ⇒ 未判定。
 *
 * 本层零 IO、零 git、零 process：行为只能靠构造面证明（§22c），所以镜像测试不必赌本机状态。
 */

import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

/** 受保护面清单的唯一路径（清单自身也在受保护面里，见清单 why）。 */
export const GUARD_DATA_REL = 'scripts/data/immutable-guard.json'

/** 合法改法的唯一声明形态。trailer 名只有一份，测试与门体都从这里取。 */
export const EXEMPT_TRAILER = 'immutable-exempt:'

/** 理由最小长度（字符数，不是字节）：中文按字算，`[...s].length`。 */
export const MIN_REASON_CHARS = 10

/**
 * 签名声明的唯一形态（2026-11-04 立，第二 trailer 行）：
 *
 *     immutable-exempt:     <≥10 字理由>
 *     immutable-exempt-sig: v1:<HMAC-SHA256 hex>
 *
 * 签名串覆盖 `{subject, hits, reason}`（见 `exemptPayload`）——它**不是**理由的复述，
 * 而是把这枚豁免钉在「这条提交标题 + 这批被改的受保护路径 + 这条理由」上：
 * 把别的提交的签名抄过来、或改一处路径后复用同一签名，都会验不过。
 * 算法与密钥来源：HMAC-SHA256（复用 node:crypto，不自创原语）；密钥由 CI/机主经
 * 环境变量或仓外路径注入（见 `check-immutable-guard.mjs` 的 `resolveSigningKey`）。
 */
export const SIG_TRAILER = 'immutable-exempt-sig:'

/**
 * 签名串版本前缀（换算法时必须换版本，验签侧按版本判，不静默降级）。
 *  `v1`（2026-11-04 初版）：载荷 `{subject, paths, reason}`，路径集取自**相对取数那一刻 HEAD
 *       的差异集**——HEAD 被别席推进后差异集漂移，合法提交会被判 `sig-invalid`（本单要治的那支）。
 *       仍保留**只作历史兼容**（已入库的老签名不能倒过来变红），新签发一律 `v2`。
 *  `v2`（2026-11-04 本单）：载荷 `{subject, base, files:[{path,blob}], reason}`，`base` 是签发时
 *       钉住的 HEAD，`blob` 是每条**受保护命中路径的内容号**。验签按 `base` 重放差异集，HEAD 前移
 *       不再改变取数面；内容被换而路径不变也会验不过。
 */
export const SIG_VERSION = 'v1'
export const SIG_VERSION_V2 = 'v2'
/** 新签发用的版本（输出层只说这一个）。 */
export const SIG_VERSION_CURRENT = SIG_VERSION_V2

/** `v1:<64hex>` 或 `v2:<40hex base>:<64hex>`。形状坏 ⇒ 不进 `sigs`，进 `problems` 点名。 */
export const SIG_HEX_RE = /^(?:v1:[a-f0-9]{64}|v2:[a-f0-9]{40}:[a-f0-9]{64})$/i

/** v2 的分帧：`v2:<base40>:<hmac64>`。 */
export const SIG_V2_RE = /^v2:([a-f0-9]{40}):([a-f0-9]{64})$/i

/** 密钥最短长度（字符）。短于此按「密钥不存在」处理 ⇒ fail-closed 未豁免。 */
export const MIN_KEY_CHARS = 32

/** 清单里的迁移窗口开关名：该日期**当天起**必须有验得过的签名。 */
export const SIGNATURE_REQUIRED_KEY = 'signatureRequiredFrom'

/** 「无签名豁免」绕过台账（迁移窗口内仅文字理由时**必须**留痕，现状是完全静默）。 */
export const UNSIGNED_LEDGER_REL = '.ihui-agent/state/immutable-guard-unsigned-ledger.jsonl'

/** 受保护面的四类。kind 是分类不是匹配模式（匹配模式由 path 形态决定）。 */
/**
 * 受保护面的分类闭集(2026-11-05 增 autonomy-* 两枚)。
 * 补类目的不是省事:自主环的执行体与熔断账本既不是门体也不是判据库,而实测**环自己派出的会话
 * 会去改执行体**(两枚残骸),旧枚举里没有"环自身"这一类 ⇒ 要么谎称 gate-body、要么根本不登记。
 * 新增类必须同样带 why + reviewBy(到期回队列),分类扩张本身受本面保护。
 */
export const PROTECTED_KINDS = Object.freeze([
  'gate-body',
  'rule-doc',
  'judgement-lib',
  'gate-registry',
  'autonomy-executor',
  'autonomy-cost',
])

/** 结论码 → 人话。输出层只查这一张表，不逐处拼字符串。 */
export const CODE_LABEL = Object.freeze({
  pass: '通过：本次改动未触及受保护面',
  declared: '通过：触及受保护面且提交信息带验签通过的 immutable-exempt-sig 签名',
  'declared-unsigned':
    '通过（迁移窗口内）：触及受保护面，仅文字理由、无有效签名 ⇒ 已记「无签名豁免」绕过台账',
  undeclared: '判红：触及受保护面但提交信息里没有可用的 immutable-exempt: 声明',
  'retro-declared':
    '通过（事后追认）：提交当时**没有**声明，由持钥方在台账里逐枚具名补了签名说明 ⇒ 读数必须打「追认@ackedBy」，不得当"当时就声明了"',
  'declared-attested':
    '通过（事后具名追认）：提交当时没有有效声明，持钥方在 attestations 台账里逐枚按实际触发路径签了说明 ⇒ 读数必须打「已追认@reviewer」，不得读成当时就合规',
  'detached-valid':
    '通过（分离签名台账）：该枚在 immutable-guard-detached-signatures.jsonl 里按「40 位 sha + 该枚实际路径全集 + 理由 + signedAt」签过且验签通过 ⇒ 读数必须打「分离签名@signedAt」，不得读成提交当时就签了',
  'detached-paths-mismatch':
    '判红：分离签名台账里这一枚的 paths 与该枚实际路径全集不逐条精确相等（多一条 / 少一条 / 改写一条都算）',
  'detached-sig-invalid':
    '判红：分离签名台账里这一枚的 sig 验不过（内容被改 / 参照别处 / 不是那把追认钥签的）',
  'detached-duplicate':
    '判红：分离签名台账里同一 sha 出现两条及以上（不许重复签发、也不取"最后一行覆盖"）',
  'detached-key-unavailable':
    '未判定：分离签名台账里有这一枚，但独立追认钥取不到 ⇒ 无法验签（fail-closed：exit 2，不放行）',
  'undeclared-unsigned':
    '判红：触及受保护面且有文字理由，但缺少/验不过 immutable-exempt-sig（签名豁免未生效）',
  expired: '判红：受保护面清单里有 reviewBy 已到期的条目（清单腐烂，§0.7）',
  'list-bad': '未判定：受保护面清单形状坏（坏行/重复/非法 kind/reviewBy 不合法）',
  'list-empty': '未判定：受保护面清单枚举到 0 条（枚举到 0 个候选判死不记绿，§0.3）',
  'list-missing': '未判定：受保护面清单在被审面上不存在或取不到',
  'message-missing': '未判定：本次触及受保护面，但拿不到提交信息（结构上无法判"有没有声明"）',
  'face-missing': '未判定：被审面取不到改动清单（git 派生失败/父提交不存在）',
})

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** 路径归一：反斜杠转正斜杠、去 `./` 前缀。**不**做大小写折叠（git 路径大小写敏感）。 */
export function normalizeRel(p) {
  if (typeof p !== 'string') return ''
  let s = p.replaceAll('\\', '/')
  while (s.startsWith('./')) s = s.slice(2)
  return s
}

/** `YYYY-MM-DD` 且是真实存在的日历日。 */
export function isValidDateStr(s) {
  if (typeof s !== 'string') return false
  const m = DATE_RE.exec(s)
  if (!m) return false
  const [, y, mo, d] = m
  const dt = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)))
  return (
    dt.getUTCFullYear() === Number(y) &&
    dt.getUTCMonth() === Number(mo) - 1 &&
    dt.getUTCDate() === Number(d)
  )
}

/** 本地日期（不是 UTC）：reviewBy 是给人看的日历日，跟着本机时区走。 */
export function todayStr(now = new Date()) {
  const y = now.getFullYear()
  const mo = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${mo}-${d}`
}

/** 到期 = reviewBy 严格早于今天（当天仍有效，避免"到期日当天全红"）。 */
export function isExpired(reviewBy, today = todayStr()) {
  return isValidDateStr(reviewBy) && isValidDateStr(today) && reviewBy < today
}

/** 段内 glob：只认 `*`（不跨 `/`），其余正则元字符一律转义。 */
export function globToRegExp(pattern) {
  const src = normalizeRel(pattern)
  let out = '^'
  for (const ch of src) {
    if (ch === '*') out += '[^/]*'
    else if ('\\^$+.()|{}[]?'.includes(ch)) out += `\\${ch}`
    else out += ch
  }
  return new RegExp(`${out}$`)
}

function pathProblem(p) {
  if (typeof p !== 'string' || p.length === 0) return 'path 不是非空字符串'
  if (p !== p.trim()) return 'path 首尾带空白'
  if (normalizeRel(p) !== p) return 'path 必须是正斜杠相对路径（反斜杠/./ 前缀一律不收）'
  if (p.startsWith('/') || /^[A-Za-z]:/.test(p)) return 'path 必须是仓库相对路径（绝对路径不收）'
  if (p.split('/').includes('..')) return 'path 不得含 `..`'
  if (p.includes('**')) return 'path 不支持 `**`（递归前缀请用目录形态，如 `scripts/lib/`）'
  if (p.includes('*') && p.endsWith('/')) return 'path 不能同时是前缀目录与 glob'
  return null
}

/**
 * 清单校验。**形状坏不猜**：坏行逐条收集进 `problems`，调用方折成 exit 2。
 *
 * 支持两种顶层形态（2026-11-04 起）：
 *   旧形态：`[ {path,kind,why,reviewBy}, … ]`（无迁移窗口 ⇒ 按 fail-closed **立即**要求签名）；
 *   新形态：`{ "signatureRequiredFrom": "YYYY-MM-DD", "entries": [ … ] }`。
 * 缺 `signatureRequiredFrom` ⇒ 返回 `null` = 立即要求签名（绝不"没写开关就默认放行"）。
 * @param {string} text 清单 JSON 正文
 * @returns {{entries: Array<object>, problems: Array<{code:string,message:string}>, expired: Array<object>, signatureRequiredFrom: string|null}}
 */
export function parseGuardList(text, { today = todayStr() } = {}) {
  const problems = []
  let raw
  try {
    raw = JSON.parse(String(text ?? ''))
  } catch (e) {
    return {
      entries: [],
      problems: [{ code: 'json-parse', message: `清单不是合法 JSON：${e.message}` }],
      expired: [],
      signatureRequiredFrom: null,
    }
  }
  let rows
  let signatureRequiredFrom = null
  if (Array.isArray(raw)) {
    rows = raw
  } else if (raw && typeof raw === 'object') {
    rows = raw.entries
    if (!Array.isArray(rows)) {
      return {
        entries: [],
        problems: [{ code: 'entries-not-array', message: '清单对象的 entries 必须是数组' }],
        expired: [],
        signatureRequiredFrom: null,
      }
    }
    if (raw.signatureRequiredFrom !== undefined && raw.signatureRequiredFrom !== null) {
      if (!isValidDateStr(raw.signatureRequiredFrom)) {
        return {
          entries: [],
          problems: [
            {
              code: 'bad-signature-required-from',
              message: `signatureRequiredFrom 必须是合法 YYYY-MM-DD，收到：${JSON.stringify(raw.signatureRequiredFrom)}`,
            },
          ],
          expired: [],
          signatureRequiredFrom: null,
        }
      }
      signatureRequiredFrom = raw.signatureRequiredFrom
    }
  } else {
    return {
      entries: [],
      problems: [
        { code: 'not-array', message: '清单顶层必须是数组或 {entries:[…], signatureRequiredFrom}' },
      ],
      expired: [],
      signatureRequiredFrom: null,
    }
  }
  const entries = []
  const seen = new Set()
  rows.forEach((row, i) => {
    const at = `第 ${i + 1} 行`
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      problems.push({ code: 'bad-entry', message: `${at} 不是对象` })
      return
    }
    const pathProblemText = pathProblem(row.path)
    if (pathProblemText) {
      problems.push({ code: 'bad-path', message: `${at} ${pathProblemText}` })
      return
    }
    if (seen.has(row.path)) {
      problems.push({ code: 'duplicate-path', message: `${at} path 重复登记：${row.path}` })
      return
    }
    if (!PROTECTED_KINDS.includes(row.kind)) {
      problems.push({
        code: 'bad-kind',
        message: `${at} kind=${JSON.stringify(row.kind)} 不在枚举内（${PROTECTED_KINDS.join(' / ')}）`,
      })
      return
    }
    if (typeof row.why !== 'string' || row.why.trim().length === 0) {
      problems.push({ code: 'bad-why', message: `${at} why 必须是非空说明（为什么受保护）` })
      return
    }
    if (!isValidDateStr(row.reviewBy)) {
      problems.push({ code: 'bad-review-by', message: `${at} reviewBy 必须是合法 YYYY-MM-DD` })
      return
    }
    seen.add(row.path)
    entries.push({
      path: row.path,
      kind: row.kind,
      why: row.why.trim(),
      reviewBy: row.reviewBy,
    })
  })
  const expired = entries.filter((e) => isExpired(e.reviewBy, today))
  return { entries, problems, expired, signatureRequiredFrom }
}

/**
 * 面匹配。三种形态按 path 自身判：目录前缀（尾 `/`）、glob（含 `*`）、精确。
 * 命中按清单顺序返回**第一条**（清单顺序即优先级；同时命中多条时调用方仍能看到全部，
 * 因为 `judgeChanges` 逐路径只取首条 —— 这是刻意的：报告里一条路径一行，不刷屏）。
 * @returns {object|null}
 */
export function matchProtected(relPath, entries) {
  const rel = normalizeRel(relPath)
  if (!rel || !Array.isArray(entries)) return null
  for (const entry of entries) {
    if (!entry || typeof entry.path !== 'string') continue
    const pat = normalizeRel(entry.path)
    let hit = false
    if (pat.endsWith('/')) hit = rel === pat.slice(0, -1) || rel.startsWith(pat)
    else if (pat.includes('*')) hit = globToRegExp(pat).test(rel)
    else hit = rel === pat
    if (hit) return entry
  }
  return null
}

/**
 * 解析提交信息里的 `immutable-exempt:` 声明。逐行生效、大小写不敏感（trailer 名本身）。
 * 有效理由 = trim 后 `[...reason].length >= MIN_REASON_CHARS`；不足的进 `problems` 点名，
 * **不**算有效声明 —— 但一条过短不会抹掉同提交里另一条合格声明（作者确实给了理由）。
 * @returns {{present:boolean, reasons:Array<{reason:string,chars:number}>, problems:Array<object>}}
 */
export function parseExemptTrailer(message) {
  const reasons = []
  const problems = []
  const re = new RegExp(`^\\s*${EXEMPT_TRAILER.replace(':', '\\s*:\\s*')}(.*)$`, 'i')
  for (const line of String(message ?? '').split(/\r?\n/)) {
    const m = re.exec(line)
    if (!m) continue
    const reason = m[1].trim()
    const chars = [...reason].length
    if (chars >= MIN_REASON_CHARS) reasons.push({ reason, chars })
    else {
      problems.push({
        code: 'reason-too-short',
        message: `immutable-exempt: 理由只有 ${chars} 个字符（要求 ≥${MIN_REASON_CHARS}）：「${reason}」`,
      })
    }
  }
  return { present: reasons.length + problems.length > 0, reasons, problems }
}

/**
 * 解析 `immutable-exempt-sig:` 行。逐行生效、trailer 名大小写不敏感、空值/坏形状进 `problems`。
 * @returns {{present:boolean, sigs:Array<string>, problems:Array<object>}}
 */
export function parseSigTrailer(message) {
  const sigs = []
  const problems = []
  const re = /^\s*immutable-exempt-sig\s*:\s*(.*)$/i
  for (const line of String(message ?? '').split(/\r?\n/)) {
    const m = re.exec(line)
    if (!m) continue
    const raw = m[1].trim()
    if (raw.length === 0) {
      problems.push({ code: 'sig-empty', message: 'immutable-exempt-sig: 后面没有签名串' })
      continue
    }
    if (!SIG_HEX_RE.test(raw)) {
      problems.push({
        code: 'sig-bad-format',
        message: `immutable-exempt-sig 形状必须为 ${SIG_VERSION}:<64 位 hex>，收到：「${raw.slice(0, 80)}」`,
      })
      continue
    }
    sigs.push(raw.toLowerCase())
  }
  return { present: sigs.length + problems.length > 0, sigs, problems }
}

/** 提交标题：第一行非空且非 `#` 注释行（COMMIT_EDITMSG 里的注释行不算标题）。 */
export function subjectOf(message) {
  for (const line of String(message ?? '').split(/\r?\n/)) {
    const t = line.trim()
    if (t && !t.startsWith('#') && !t.startsWith(';')) return t
  }
  return ''
}

/**
 * 签名覆盖的规范串。绑定三样、缺一不可：
 *   ① 提交标题 —— 换个标题就复用不了签名；
 *   ② 本次命中的受保护路径（排序去重）—— 改一处路径就复用不了签名；
 *   ③ 理由原文 —— 换个理由（哪怕同长度）也复用不了签名。
 * 用 JSON 序列化而非分隔符拼接：路径里出现任何字符都不会造成歧义。
 */
export function exemptPayload({ subject, hits, reason }) {
  const paths = [
    ...new Set((Array.isArray(hits) ? hits : []).map((h) => normalizeRel(h?.path ?? h ?? ''))),
  ]
    .filter(Boolean)
    .sort()
  return JSON.stringify({
    v: SIG_VERSION,
    subject: String(subject ?? '').trim(),
    paths,
    reason: String(reason ?? '').trim(),
  })
}

/** 签发：`v1:<hex>`。只有持钥方（CI / 机主注入的环境变量或仓外路径）能算得出来。 */
export function signExemption({ subject, hits, reason, key }) {
  const k = String(key ?? '')
  if (k.length < MIN_KEY_CHARS)
    throw new Error(`签名密钥长度不足 ${MIN_KEY_CHARS} 字符（按无效密钥处理）`)
  const mac = createHmac('sha256', k).update(exemptPayload({ subject, hits, reason })).digest('hex')
  return `${SIG_VERSION}:${mac}`
}

/**
 * v2 规范串：`{v:'v2', subject, base, files:[{path,blob}], reason}`。
 *
 * 与 v1 的差别是**取数面被钉住**：
 *   - `base` 是签发那一刻的 HEAD（40 位）。验签时按这个 base 重放 `diff --cached <base>`，
 *     所以「签发之后 HEAD 被别席推进」不再让路径集漂移（v1 的 `sig-invalid` 假红正出在这里）；
 *   - `files` 逐条带 **blob 内容号**：路径集不变而内容被换（同一路径改别的内容）也验不过，
 *     v1 只看路径名，这一格是它没覆盖的。
 * 键集与 v1 不同形 ⇒ 两个版本的签名互不可挪用。
 */
export function exemptPayloadV2({ subject, hits, blobs = {}, reason, base }) {
  const paths = [
    ...new Set((Array.isArray(hits) ? hits : []).map((h) => normalizeRel(h?.path ?? h ?? ''))),
  ]
    .filter(Boolean)
    .sort()
  const files = paths.map((p) => ({ path: p, blob: String((blobs && blobs[p]) ?? '') }))
  return JSON.stringify({
    v: SIG_VERSION_V2,
    subject: String(subject ?? '').trim(),
    base: String(base ?? '')
      .trim()
      .toLowerCase(),
    files,
    reason: String(reason ?? '').trim(),
  })
}

/**
 * v2 签发：`v2:<base40>:<hex>`。`base` 必须是 40 位全量 sha（短写/空值一律拒签，
 * 签一个钉不住的 base 等于把取数面留回漂移）。
 */
export function signExemptionV2({ subject, hits, blobs = {}, reason, key, base }) {
  const k = String(key ?? '')
  if (k.length < MIN_KEY_CHARS)
    throw new Error(`签名密钥长度不足 ${MIN_KEY_CHARS} 字符（按无效密钥处理）`)
  const b = String(base ?? '')
    .trim()
    .toLowerCase()
  if (!/^[a-f0-9]{40}$/.test(b))
    throw new Error(`v2 签名的 base 必须是 40 位全量 sha，收到：${String(base ?? '').slice(0, 20)}`)
  const mac = createHmac('sha256', k)
    .update(exemptPayloadV2({ subject, hits, blobs, reason, base: b }))
    .digest('hex')
  return `${SIG_VERSION_V2}:${b}:${mac}`
}

/** v2 签名串里的 base；不是 v2 ⇒ null（v1 走旧语义，不猜 base）。 */
export function sigBaseOf(sig) {
  const m = SIG_V2_RE.exec(String(sig ?? ''))
  return m ? m[1].toLowerCase() : null
}

function hmacEqual(expectedHex, actualHex) {
  const a = Buffer.from(expectedHex, 'hex')
  const b = Buffer.from(actualHex, 'hex')
  if (a.length !== b.length || a.length === 0) return false
  return timingSafeEqual(a, b)
}

/**
 * 验签（纯函数，不做 IO）。结论码：
 *   sig-verified   至少一条签名与某条理由对得上 ⇒ ok
 *   sig-missing    消息里没有 sig 行（迁移窗口内按旧语义放行并留痕，窗口后判红）
 *   sig-malformed  有 sig 行但形状坏
 *   key-unavailable 需要验签但密钥不存在（**fail-closed**，绝不"没钥匙就放行"）
 *   sig-invalid    形状对但验不过（密钥不对 / 内容被改 / 抄了别的提交的签名）
 *
 * `hitsByBase`（v2 专用，可选）：`{ <base40>: hits }` —— 调用方按签名自己钉住的 base
 * 重放出来的命中面。v2 先按 base 重放面验，再按当前面验；v1 只用当前面（旧语义，一字不改）。
 * 这样「签发后 HEAD 前移」不再判 `sig-invalid`，而 v1 的历史签名行为保持原样（可作对照基线）。
 *
 * `blobs`（v2 专用）：`{ <path>: <blob> }`，取数与判定同面同轮（staged 取索引，head 取 `${rev}:path`）。
 * @returns {{present:boolean, ok:boolean, code:string, reasons:Array<object>, problems:Array<object>}}
 */
export function verifyExemption({ message, hits, key, hitsByBase = null, blobs = {} }) {
  const reasonRes = parseExemptTrailer(message)
  const sigRes = parseSigTrailer(message)
  const problems = [...reasonRes.problems, ...sigRes.problems]
  const envelope = { present: sigRes.present, ok: false, reasons: reasonRes.reasons, problems }
  if (!sigRes.sigs.length)
    return { ...envelope, code: sigRes.present ? 'sig-malformed' : 'sig-missing' }
  const k = String(key ?? '')
  if (k.length < MIN_KEY_CHARS) return { ...envelope, code: 'key-unavailable' }
  const subject = subjectOf(message)
  const current = Array.isArray(hits) ? hits : []
  for (const sig of sigRes.sigs) {
    const base = sigBaseOf(sig)
    if (base) {
      // v2：先按钉住的 base 重放面，再按当前面（两条都是"合法落点"：前者=索引建于旧 HEAD，
      // 后者=索引已在新 HEAD 上重建，例如 isolated-git 的重试轮）。
      const actual = sig.split(':')[2]
      const alt =
        hitsByBase && Object.prototype.hasOwnProperty.call(hitsByBase, base)
          ? hitsByBase[base]
          : null
      const sets = []
      if (Array.isArray(alt)) sets.push(alt)
      if (!Array.isArray(alt) || alt !== current) sets.push(current)
      for (const set of sets) {
        // 逐条理由分别算（保持"同一提交里多条理由逐行生效"的旧语义）。
        for (const r of reasonRes.reasons) {
          const want = createHmac('sha256', k)
            .update(exemptPayloadV2({ subject, hits: set, blobs, reason: r.reason, base }))
            .digest('hex')
          if (hmacEqual(want, actual)) {
            return {
              ...envelope,
              ok: true,
              code: 'sig-verified',
              sigVersion: SIG_VERSION_V2,
              matchedBase: base,
              hitsUsed: set,
            }
          }
        }
      }
      continue
    }
    // v1（历史兼容）：载荷与取数面完全按旧语义，绝不借 v2 的 base/blob 放宽。
    const actual = sig.slice(SIG_VERSION.length + 1)
    for (const r of reasonRes.reasons) {
      const expected = createHmac('sha256', k)
        .update(exemptPayload({ subject, hits: current, reason: r.reason }))
        .digest('hex')
      if (hmacEqual(expected, actual)) {
        return {
          ...envelope,
          ok: true,
          code: 'sig-verified',
          sigVersion: SIG_VERSION,
          hitsUsed: current,
        }
      }
    }
  }
  return { ...envelope, code: 'sig-invalid' }
}

/**
 * 逐改动判命中。改名/复制（R/C）**两侧都判**：把受保护面搬走也是改判据面。
 * @param {{changes:Array<{status:string,path:string,oldPath?:string}>, entries:Array<object>, message?:string, today?:string}} input
 */
export function judgeChanges({ changes, entries, message = '', today = todayStr() }) {
  const hits = []
  const untouched = []
  for (const c of Array.isArray(changes) ? changes : []) {
    if (!c || typeof c.path !== 'string') continue
    const paths =
      c.status === 'R' || c.status === 'C' ? [c.oldPath, c.path].filter(Boolean) : [c.path]
    const local = []
    for (const p of paths) {
      const entry = matchProtected(p, entries)
      if (entry) local.push({ path: normalizeRel(p), status: c.status, entry })
    }
    if (local.length) hits.push(...local)
    else untouched.push(normalizeRel(c.path))
  }
  const exempt = parseExemptTrailer(message)
  const expired = (Array.isArray(entries) ? entries : []).filter(
    (e) => e && typeof e.reviewBy === 'string' && isExpired(e.reviewBy, today),
  )
  return { hits, untouched, exempt, expired }
}

/**
 * 三态判定（0 通过 / 1 判红 / 2 未判定）。顺序即语义：
 *   清单坏 ⇒ 2；清单空 ⇒ 2；清单到期 ⇒ 1（确定的腐烂，不依赖本次改动）；
 *   未触及 ⇒ 0；触及但拿不到消息 ⇒ 2；触及无理由 ⇒ 1；
 *   触及有理由 ∧ **分离签名台账命中且有效** ⇒ 0（detached-valid，先于 trailer 判；见下）；
 *   触及有理由 ∧ 签名验过 ⇒ 0（declared）；
 *   触及有理由 ∧ **有签名行但验不过** ⇒ 1（undeclared-unsigned，无窗口例外：声称签过却验不过 =
 *     篡改/钥匙不对，绝不降级成"没签名"再借窗口放行）；
 *   触及有理由 ∧ **没有签名行** ∧ 迁移窗口内 ⇒ 0（declared-unsigned，**必须留痕**）；
 *   触及有理由 ∧ **没有签名行** ∧ 迁移窗口已到 ⇒ 1（undeclared-unsigned）。
 *
 * `signatureRequiredFrom === null`（清单里没写开关 / 旧形态清单）= **旧语义**（开关尚未引入）：
 *   无签名按旧语义放行并留痕。这不是"没写开关就默认放行"的漏洞 —— 开关一旦随策略落在
 *   origin/main，push 门按**区间基点**取策略，被审者在自己提交里删掉/推后开关也放不了行；
 *   而"密钥不存在"永远按 `key-unavailable` fail-closed，与开关有无无关。
 * `key === null`（密钥不存在）⇒ 需要验签时按 `key-unavailable` 处理，绝不默认放行。
 * `message === null` 表示"结构上拿不到消息"（pre-commit 阶段的索引面），与"消息为空"不同。
 *
 * 分离签名台账（`detachedRows`，2026-11-07 立）在找提交信息里的 `sig` trailer **之前**先查：
 *   提交信息是 sha 的一部分、已发布历史改不动 ⇒ 已落库的"只有文字理由"的枚结构上补不了签名。
 *   该通道把签名放到**仓外控制点能改的台账**里，但按「40 位 sha + 该枚 rev^..rev 差异集的
 *   全路径集（去重升序）+ 理由 + signedAt」绑定，并以独立追认钥验签：
 *     · 命中且验过、paths 逐条精确相等 ⇒ `detached-valid`（exit 0，**不并进 declared**）；
 *     · 命中但重复 / paths 不一致 / 验不过 ⇒ 各自成因码判红（exit 1）；
 *     · 命中但钥取不到 ⇒ `detached-key-unavailable`（exit 2 未判定）；
 *     · **没命中 ⇒ 回落原判序**（绝不静默放行：无签名 + 窗口已过仍是判红）。
 */
export function decide({
  listProblems = [],
  entries = [],
  changes = [],
  message = null,
  today = todayStr(),
  key = null,
  signatureRequiredFrom = null,
  ackRows = [],
  sha = null,
  hitsByBase = null,
  blobs = {},
  ackKey = null,
  legacyA1 = false,
  attestRows = [],
  detachedRows = [],
  commitDate = null,
}) {
  const envelope = {
    hits: [],
    untouched: [],
    exempt: { present: false, reasons: [], problems: [] },
    expired: [],
    signature: { present: false, ok: false, code: 'sig-missing', reasons: [], problems: [] },
    signatureRequiredFrom,
  }
  if (listProblems.length) return { ...envelope, exit: 2, code: 'list-bad', listProblems }
  if (!entries.length) return { ...envelope, exit: 2, code: 'list-empty', listProblems }
  const judged = judgeChanges({ changes, entries, message: message ?? '', today })
  const signature = verifyExemption({
    message: message ?? '',
    hits: judged.hits,
    key,
    hitsByBase,
    blobs,
  })
  // v2 若按签名自己钉住的 base 命中，被判定的"本次声明面"应以**签名面**为准；
  // 当前面里多出来的受保护路径是别席提交借 HEAD 前移入镜的（记数，不当作本次改动）。
  const signedHits =
    signature.ok && Array.isArray(signature.hitsUsed) ? signature.hitsUsed : judged.hits
  const signedPaths = new Set(signedHits.map((h) => normalizeRel(h?.path ?? '')))
  const foreignHits = judged.hits
    .map((h) => normalizeRel(h?.path ?? ''))
    .filter((p) => p && !signedPaths.has(p))
  const out = {
    ...judged,
    hits: signedHits,
    foreignHits,
    signature,
    signatureRequiredFrom,
    listProblems,
  }
  if (judged.expired.length) return { ...out, exit: 1, code: 'expired' }
  if (!judged.hits.length) return { ...out, exit: 0, code: 'pass' }
  if (message === null) return { ...out, exit: 2, code: 'message-missing' }
  // ── 分离签名台账（2026-11-07）：**在找提交信息的 sig trailer 之前**先查它。
  // 路径取该枚 `rev^..rev` 差异集的**全路径集**（rename 的旧+新都算），去重升序；
  // 台账里这一枚的 paths 必须与它逐条精确相等（多一条/少一条/改写都判红），不做"包含即可"。
  // 命中即按台账定档，绝不静默并进 declared；没命中才回落下面的 trailer/窗口/追认原判序。
  const detachedRowList = Array.isArray(detachedRows) ? detachedRows : []
  const changePaths = [
    ...new Set(
      (Array.isArray(changes) ? changes : [])
        .flatMap((c) => [c?.path, c?.oldPath])
        .map((p) => normalizeRel(p ?? ''))
        .filter(Boolean),
    ),
  ].sort()
  const detached =
    sha && detachedRowList.length > 0
      ? lookupDetached({ rows: detachedRowList, sha, paths: changePaths, ackKey })
      : { state: 'none', why: '' }
  if (detached.state === 'valid') return { ...out, exit: 0, code: 'detached-valid', detached }
  if (detached.state === 'invalid') return { ...out, exit: 1, code: detached.code, detached }
  if (detached.state === 'unavailable')
    return { ...out, exit: 2, code: 'detached-key-unavailable', detached }
  // 追认台账只在"这一枚当下被判红"时才问;命中面交给 lookupAck,paths 未覆盖即不算点名到位。
  const rows = Array.isArray(ackRows) ? ackRows : []
  const ack =
    sha && rows.length > 0
      ? lookupAck({ rows, sha, hits: judged.hits, today, key, ackKey, legacyA1 })
      : { state: 'none', why: '' }
  // 具名追认台账（2026-11-07）：与 ack 同档，只在判红时兜底；命中面按**实际触发路径**逐个比。
  // 它先于 ack 生效：attestations 是持钥方按"实际触发路径全集"逐枚签的，比旧 a1/a2 更贴着这一枚。
  const attestRowList = Array.isArray(attestRows) ? attestRows : []
  const attest =
    sha && attestRowList.length > 0
      ? lookupAttestation({
          rows: attestRowList,
          sha,
          hits: judged.hits,
          commitDate,
          ackKey,
          submitKey: key,
        })
      : { state: 'none', why: '' }
  const ackOr = (substitutedFor, redCode) => {
    if (attest.state === 'valid')
      return {
        ...out,
        exit: 0,
        code: 'declared-attested',
        attest: { ...attest, substitutedFor },
      }
    if (ack.state === 'valid')
      return { ...out, exit: 0, code: 'retro-declared', ack: { ...ack, substitutedFor } }
    // 独立追认钥取不到 ⇒ 本档**判未判定**（exit 2）：既不冒充"验过"，也不静默放行。
    // 若同枚另有验得过的 ack（另一条独立通道），上面的 valid 分支已经放行，不受此影响。
    if (attest.state === 'unavailable')
      return {
        ...out,
        exit: 2,
        code: 'attest-undetermined',
        attest: { ...attest, substitutedFor },
        ack: ack.state === 'invalid' ? ack : null,
      }
    return {
      ...out,
      exit: 1,
      code: redCode,
      ack: ack.state === 'invalid' ? ack : null,
      attest: attest.state === 'invalid' ? attest : null,
    }
  }
  if (!judged.exempt.reasons.length) return ackOr('无 trailer 声明', 'undeclared')
  if (signature.ok) return { ...out, exit: 0, code: 'declared' }
  // 有签名行却验不过（含密钥取不到）⇒ 一律判红：它是对"已签名"的**正向声明**，
  // 不能因为窗口还开着就当成"没签名"放行（否则伪造签名 = 比不签更划算）。
  // 唯一可替代它的仍然是**持钥方的追认**（控制点是那把钥匙，不是正文里的字）；
  // 追认生效时读数会带 substitutedFor=sig 验不过，绝不与"当时就签对了"混成同一句。
  if (signature.present) return ackOr('自带签名验不过', 'undeclared-unsigned')
  // 开关缺席 = 旧语义（窗未引入/历史提交）⇒ 窗口视为开；非法日期在 parseGuardList 已按 list-bad 拦下。
  // 开关一旦存在，日期到期即 windowOpen=false ⇒ 判红（到期自动收紧，无需再改代码）。
  const windowOpen =
    signatureRequiredFrom === null ||
    (isValidDateStr(String(signatureRequiredFrom)) && today < signatureRequiredFrom)
  if (!windowOpen) return ackOr('窗口已过而只有文字理由', 'undeclared-unsigned')
  return { ...out, exit: 0, code: 'declared-unsigned' }
}

/**
 * 把 CLI 形态的 `--name-status -z` 输出解析成 changes。
 * 格式：`M\0path\0`；改名/复制：`R100\0old\0new\0`。状态首字母即字母（R100 → R）。
 */
export function parseNameStatusZ(stdout) {
  const parts = String(stdout ?? '').split('\u0000')
  const changes = []
  let i = 0
  while (i < parts.length) {
    const status = parts[i]
    if (!status) {
      i += 1
      continue
    }
    const letter = status[0]
    if (letter === 'R' || letter === 'C') {
      const oldPath = parts[i + 1]
      const newPath = parts[i + 2]
      if (newPath === undefined) break
      changes.push({ status: letter, oldPath, path: newPath })
      i += 3
    } else {
      const p = parts[i + 1]
      if (p === undefined) break
      changes.push({ status: letter, path: p })
      i += 2
    }
  }
  return changes
}

/**
 * 清单里每一项都必须能被匹配函数认出（反向牙的判据本体）：为本层与测试共用的自证。
 * 前缀项 → 造一个子路径；glob 项 → 把 `*` 换成 `probe`；精确项 → 原路径。
 * 匹配不上返回 `{entry, probe, ok:false}`，调用方据此判清单腐烂。
 */
export function probeEntry(entry) {
  const pat = normalizeRel(entry?.path ?? '')
  if (!pat) return { entry, probe: '', ok: false }
  let probe
  if (pat.endsWith('/')) probe = `${pat}__probe__.mjs`
  else if (pat.includes('*')) probe = pat.replaceAll('*', '__probe__')
  else probe = pat
  return { entry, probe, ok: matchProtected(probe, [entry]) !== null }
}

/**
 * ── 追认台账（retro-declaration，2026-11-04 立）────────────────────────────
 *
 * 要解决的问题是护栏自己造出来的一格死区：`--range origin/main..HEAD` 逐枚判"本次要推的每一枚"，
 * 而**已落在区间里的未声明提交**只有一个合法出路——重写提交信息（会改 sha）。本仓 `.husky/pre-rebase`
 * 硬拦 rebase（2026-10-24 事故根治），共享工作树里也没人能动别人已经落账的历史 ⇒ 前向无解。
 * 后果不是"那一枚红"，而是**每一次推送都被它顶住**（包括自治环落账腿与部署环），按 §12e 就是恒红门：
 * 红的原因与被拦的人无关，而他又没有任何合规手段把它消掉。
 *
 * 出口方向必须是"多要一次定向说明"，绝不能是"多放一次跳门"（§0.10）。所以本档不是开关、不是豁免名单，
 * 而是一条**逐枚、具名、签名、会到期**的事后声明：
 *   - 一行一条 JSON，键固定为 sha/paths/reason/ackedBy/ackedAt/expires/sig；
 *   - `sha` 必须 40 位全量（短 sha 在本仓的腐烂率实测 30.2%，证据指针禁用缩写）；
 *   - `paths` 必须逐条列出被追认那枚**实际改动到的文件路径**（= 判定输出里 `hits[].path` 那个形态，
 *     不是清单里的 `scripts/lib/` 这类匹配模式）——写"整批都追认"或拿模式凑数都不算点名；
 *   - `reason` ≥ `MIN_REASON_CHARS`，与提交内 trailer 同一量纲；
 *   - `expires` 必填且会到期：到期后该枚回到红（"追认"不是终身赦免，长期无人复核=判据腐烂，§0.7）；
 *   - `sig` 由持钥方签发，签名串覆盖 `{v:'a1', sha, paths, reason}`，与提交内 `v1:` 的载荷不同形
 *     ⇒ 提交签名与追认签名互不可挪用（把别的 sha 的签名抄过来必然验不过）。
 * 台账本身落在受保护面上（清单已登记 `scripts/data/immutable-guard-acks.jsonl`）：往里面塞一行
 * 就等于给某枚已入库提交补发豁免，所以**改台账这件事本身也要显式声明**——这才是"多要一次说明"。
 *
 * 判定顺序仍只在 `decide()` 一处：未声明时先问有没有效追认，有效 ⇒ `retro-declared`（exit 0，
 * 输出层必须打 `追认@ackedBy`，绝不允许读成"当时就声明了"）；形状坏/到期/验不过/理由不足 ⇒
 * 一律保持 `undeclared`，并把失败原因带在 `ack` 里点名（§0.3：拿不准就拦，不冒绿）。
 */
export const ACK_LEDGER_REL = 'scripts/data/immutable-guard-acks.jsonl'

/**
 * 追认签名版本前缀。与提交内 `v1:` 载荷不同形，互不可挪用。
 *  `a1`（历史）：载荷 `{v,sha,paths,reason}`，**不含 ackedBy**，由提交签名密钥签发；
 *        ⇒ 2026-11-04 实测出的洞：作者自己的钥就能给自己补一条，`ackedBy` 只是自由文本。
 *        只对 **origin/main 已入库枚**保留（那些枚改不动历史、也不会再进推送区间），本地枚一律拒。
 *  `a2`（本单）：载荷 `{v,sha,paths,reason,ackedBy}`，由**独立追认密钥**签发（与提交签名密钥不同）；
 *        密钥相同 ⇒ `ack-self-key` 直接拒（自认不算他方追认），密钥缺失 ⇒ `ack-key-unavailable`。
 */
export const ACK_SIG_VERSION_LEGACY = 'a1'
export const ACK_SIG_VERSION = ACK_SIG_VERSION_LEGACY
export const ACK_SIG_VERSION_CURRENT = 'a2'

/** 证据指针的形态闸：40 位全量 sha，短写一律不收。 */
export const FULL_SHA_RE = /^[0-9a-f]{40}$/

/** 追认签名串形状 `a1:<64 hex>` / `a2:<64 hex>`（复用长度规则，只换版本前缀）。 */
export const ACK_SIG_RE = /^a[12]:[a-f0-9]{64}$/i

/** 追认签名载荷（a1 legacy）：`{v,sha,paths,reason}`，paths 去重排序，与 `exemptPayload` 不同键集。 */
export function ackPayload({ sha, paths, reason }) {
  const uniq = [...new Set((Array.isArray(paths) ? paths : []).map((p) => normalizeRel(p ?? '')))]
    .filter(Boolean)
    .sort()
  return JSON.stringify({
    v: ACK_SIG_VERSION_LEGACY,
    sha: String(sha ?? '')
      .trim()
      .toLowerCase(),
    paths: uniq,
    reason: String(reason ?? '').trim(),
  })
}

/** 追认签名载荷（a2）：多绑一格 `ackedBy`，签名后改不动署名（否则"谁补的"仍是一句自由文本）。 */
export function ackPayloadV2({ sha, paths, reason, ackedBy }) {
  const uniq = [...new Set((Array.isArray(paths) ? paths : []).map((p) => normalizeRel(p ?? '')))]
    .filter(Boolean)
    .sort()
  return JSON.stringify({
    v: ACK_SIG_VERSION_CURRENT,
    sha: String(sha ?? '')
      .trim()
      .toLowerCase(),
    paths: uniq,
    reason: String(reason ?? '').trim(),
    ackedBy: String(ackedBy ?? '').trim(),
  })
}

/** 签发追认行（a2，只有独立追认密钥的持有方能算出来）。密钥/署名不足 ⇒ 抛，不静默产出可用假签名。 */
export function signAck({ sha, paths, reason, ackedBy, key }) {
  const k = String(key ?? '')
  if (k.length < MIN_KEY_CHARS)
    throw new Error(`签名密钥长度不足 ${MIN_KEY_CHARS} 字符（按无效密钥处理）`)
  const by = String(ackedBy ?? '').trim()
  if (!by) throw new Error('ackedBy 必填（a2 追认必须把"谁补的"签进载荷）')
  return `${ACK_SIG_VERSION_CURRENT}:${createHmac('sha256', k)
    .update(ackPayloadV2({ sha, paths, reason, ackedBy: by }))
    .digest('hex')}`
}

/** 追认签名串的版本（`a1` / `a2`）。形状已由 ACK_SIG_RE 闸过。 */
export function ackVersionOf(sig) {
  return String(sig ?? '')
    .slice(0, 2)
    .toLowerCase() === ACK_SIG_VERSION_LEGACY
    ? ACK_SIG_VERSION_LEGACY
    : ACK_SIG_VERSION_CURRENT
}

/** 密钥指纹（只用于判"两把钥匙是不是同一把"，不回传密钥本身）。 */
function keyFingerprint(k) {
  return createHash('sha256')
    .update(String(k ?? ''))
    .digest('hex')
}

/**
 * 逐行解析台账。返回 `{rows, problems}`：
 *  - 空行跳过（JSONL 文件尾换行是形态，不是内容）；
 *  - 坏行/缺键/短 sha/理由过短 ⇒ 进 `problems` 并**带行号点名**，不进 `rows`；
 *  - 到期行仍进 `rows`（由 `lookupAck` 判 `expired`，输出层要能分清"没这条"与"这条过期了"）。
 */
export function parseAckLedger(text) {
  const rows = []
  const problems = []
  const lines = String(text ?? '').split(/\r?\n/)
  lines.forEach((line, i) => {
    if (!line.trim()) return
    let o
    try {
      o = JSON.parse(line)
    } catch (e) {
      problems.push({ line: i + 1, why: `不是合法 JSON：${e.message}` })
      return
    }
    if (!o || typeof o !== 'object' || Array.isArray(o)) {
      problems.push({ line: i + 1, why: '一行必须是对象' })
      return
    }
    const missing = ['sha', 'paths', 'reason', 'ackedBy', 'expires', 'sig'].filter(
      (k) => o[k] === undefined || o[k] === null || o[k] === '',
    )
    if (missing.length) {
      problems.push({ line: i + 1, why: `缺必填键：${missing.join(',')}` })
      return
    }
    if (!FULL_SHA_RE.test(String(o.sha))) {
      problems.push({
        line: i + 1,
        why: `sha 必须 40 位全量（证据指针禁短写）：${String(o.sha).slice(0, 20)}`,
      })
      return
    }
    if (!Array.isArray(o.paths) || o.paths.length === 0) {
      problems.push({
        line: i + 1,
        why: 'paths 必须逐条列出被追认的受保护面（空数组=模糊范围，不算说明）',
      })
      return
    }
    if ([...String(o.reason).trim()].length < MIN_REASON_CHARS) {
      problems.push({ line: i + 1, why: `理由不足 ${MIN_REASON_CHARS} 字` })
      return
    }
    if (!isValidDateStr(String(o.expires))) {
      problems.push({
        line: i + 1,
        why: `expires 必须是 YYYY-MM-DD：${String(o.expires).slice(0, 20)}`,
      })
      return
    }
    if (!ACK_SIG_RE.test(String(o.sig))) {
      problems.push({
        line: i + 1,
        why: `sig 形状坏（应为 a1:<64hex>）：${String(o.sig).slice(0, 8)}`,
      })
      return
    }
    rows.push({ ...o, sha: String(o.sha).toLowerCase(), line: i + 1 })
  })
  return { rows, problems }
}

/**
 * 取该 sha 的追认并验签。四档绝不并桶：
 *  - `none`     台账里没有这一枚（⇒ 判定不变，仍按未声明）；
 *  - `valid`    形状齐、未到期、签名对得上 ⇒ `decide` 走 retro-declared；
 *  - `invalid`  有这一枚但过期/验不过/paths 不含实际命中面 ⇒ 保持红，并把 why 带出去点名；
 *  - `duplicate-…` 同 sha 多行：取**最后一行**为准（台账可追加更正），其余行只报数不静默。
 * `hits` 传被审提交实际改动的**文件路径**（判定输出里的 `hits[].path`，不是清单匹配模式）：
 * 追认的 paths 必须覆盖它们——"追认整枚但漏掉一个改过的文件"不算说明到位。
 */
export function lookupAck({
  rows,
  sha,
  hits = [],
  today = todayStr(),
  key = null,
  ackKey = null,
  legacyA1 = false,
}) {
  const target = String(sha ?? '').toLowerCase()
  if (!target) return { state: 'none', why: '无 sha 可查' }
  const mine = (Array.isArray(rows) ? rows : []).filter((r) => r.sha === target)
  if (mine.length === 0) return { state: 'none', why: '' }
  const row = mine[mine.length - 1]
  const extra = mine.length > 1 ? { superseded: mine.length - 1 } : {}
  if (String(row.expires) <= today)
    return {
      state: 'invalid',
      code: 'ack-expired',
      row,
      why: `追认已到期（${row.expires}）`,
      ...extra,
    }
  const hitPaths = [
    ...new Set((Array.isArray(hits) ? hits : []).map((h) => normalizeRel(h?.path ?? h ?? ''))),
  ]
  const ackPaths = [...new Set((row.paths || []).map((p) => normalizeRel(p)))]
  const uncovered = hitPaths.filter((p) => !ackPaths.includes(p))
  if (uncovered.length)
    return {
      state: 'invalid',
      code: 'ack-paths-incomplete',
      row,
      why: `追认未列出：${uncovered.join(',')}`,
      ...extra,
    }
  const version = ackVersionOf(row.sig)
  if (version === ACK_SIG_VERSION_LEGACY) {
    // a1 只作历史兼容：本地枚（未进 origin/main）一律拒，否则"作者拿提交签名密钥自签一行"
    // 仍能洗白一枚本地红 —— 那个洞正是本单要关的。
    if (!legacyA1) {
      return {
        state: 'invalid',
        code: 'ack-legacy-retired',
        row,
        why: 'a1 追认只对 origin/main 已入库枚保留；本地枚须 a2 独立追认',
        ...extra,
      }
    }
    const k = String(key ?? '')
    if (k.length < MIN_KEY_CHARS)
      return {
        state: 'invalid',
        code: 'ack-key-unavailable',
        row,
        why: '密钥不可得 ⇒ 无法验签（fail-closed）',
        ...extra,
      }
    const expected = createHmac('sha256', k)
      .update(ackPayload({ sha: row.sha, paths: row.paths, reason: row.reason }))
      .digest('hex')
    if (!hmacEqual(expected, String(row.sig).slice(ACK_SIG_VERSION_LEGACY.length + 1))) {
      return {
        state: 'invalid',
        code: 'ack-sig-invalid',
        row,
        why: '追认签名验不过（内容被改 / 参照别处）',
        ...extra,
      }
    }
    return { state: 'valid', code: 'ack-verified', row, why: '', ...extra }
  }
  // a2：独立追认密钥。缺钥 ⇒ fail-closed；与提交签名密钥同一把 ⇒ 自认，不算他方追认。
  const ackK = String(ackKey ?? '')
  if (ackK.length < MIN_KEY_CHARS) {
    return {
      state: 'invalid',
      code: 'ack-key-unavailable',
      row,
      why: '独立追认密钥不可得 ⇒ fail-closed（不拿提交签名密钥顶替）',
      ...extra,
    }
  }
  const submitK = String(key ?? '')
  if (submitK.length >= MIN_KEY_CHARS && keyFingerprint(ackK) === keyFingerprint(submitK)) {
    return {
      state: 'invalid',
      code: 'ack-self-key',
      row,
      why: '追认密钥与提交签名密钥同一把 ⇒ 作者自认，不算他方追认',
      ...extra,
    }
  }
  if (!String(row.ackedBy ?? '').trim()) {
    return {
      state: 'invalid',
      code: 'ack-ackedby-missing',
      row,
      why: 'a2 追认必须署名（ackedBy 为空）',
      ...extra,
    }
  }
  const expected = createHmac('sha256', ackK)
    .update(
      ackPayloadV2({ sha: row.sha, paths: row.paths, reason: row.reason, ackedBy: row.ackedBy }),
    )
    .digest('hex')
  if (!hmacEqual(expected, String(row.sig).slice(ACK_SIG_VERSION_CURRENT.length + 1))) {
    return {
      state: 'invalid',
      code: 'ack-sig-invalid',
      row,
      why: '追认签名验不过（内容被改 / 参照别处 / 换了署名）',
      ...extra,
    }
  }
  return { state: 'valid', code: 'ack-verified', row, why: '', ...extra }
}

/**
 * ── 具名追认台账（attestations，2026-11-07 立）──────────────────────────────
 *
 * 与上面的 `immutable-guard-acks.jsonl`（a1/a2）是**两条不同通道**，不要混用：
 *   - acks 是 2026-11-04 立的旧通道，带 `expires`（到期回到红），a1 只对 origin/main 已入库枚保留，
 *     a2 要求"与提交签名钥不同的独立追认钥"；
 *   - attestations 是本单立的通道：一行一条，`sha/paths/reason/reviewer/attestedAt/sig`，
 *     **不带 expires**（是否续期由人工复核决定，不在本档自动收紧），签名钥 = 提交签名钥
 *     （`ihui.immutableGuardKeyPath`，即"持钥方"这一控制点）。
 *
 * 判据红线（写死在这里，不靠调用方自觉）：
 *  1. `paths` 必须与该枚**实际触发路径集合**逐元素相等（多一条 / 少一条 / 改写路径 ⇒ 判红）；
 *  2. `sig` 必须验得过（载荷逐字节覆盖 sha/paths/reason/reviewer/attestedAt，改一处即失效）；
 *  3. `reason` ≥ 40 字、`reviewer` 非空（空理由/空署名不算说明）；
 *  4. 同一 sha 出现两条及以上 ⇒ 判红（不许重复追认，"最后一行覆盖"在追认语境下等于静默改写）；
 *  5. `attestedAt` 必须 ≥ 该 sha 的提交日期（不许拿"未来的追认"给已落账的枚背书）。
 * 台账本身登记在受保护面上（见 `immutable-guard.json` 的 `ATTEST_LEDGER_REL` 条目）：
 * 往里加一行等于补发豁免，所以**改台账这件事本身也要显式声明**。
 *
 * 签名算法（与 `sign-immutable-attestations.mjs` 逐字一致，改动即两边同时改）：
 *   payload = JSON.stringify({sha, paths, reason, reviewer, attestedAt})
 *   键序固定为 sha → paths → reason → reviewer → attestedAt；paths 去重后按字典序升序；
 *   sig      = HMAC-SHA256(key, payload) 的 64 位小写 hex（不带版本前缀，与 v1/v2/a1/a2 不同形）。
 */
export const ATTEST_LEDGER_REL = 'scripts/data/immutable-guard-attestations.jsonl'

/** 追认理由最小长度：比 trailer 的 10 字更严——事后追认要交代"当时为什么没声明"，40 字是下限。 */
export const ATTEST_MIN_REASON_CHARS = 40

/** 追认签名形状：裸 64 hex（无版本前缀）。 */
export const ATTEST_SIG_RE = /^[0-9a-f]{64}$/

/**
 * 追认签名载荷。**键序与 paths 排序是签名的一部分**：任何一处变化都会让已签行验不过。
 * reason/reviewer/attestedAt 取原始字符串（调用方负责先 trim 再落盘），验签侧不再做二次归一，
 * 这样"改一个空格"也会失效，而不是被归一化悄悄吃掉。
 */
export function attestPayload({ sha, paths, reason, reviewer, attestedAt }) {
  const uniq = [...new Set((Array.isArray(paths) ? paths : []).map((p) => normalizeRel(p ?? '')))]
    .filter(Boolean)
    .sort()
  return JSON.stringify({
    sha: String(sha ?? '')
      .trim()
      .toLowerCase(),
    paths: uniq,
    reason: String(reason ?? ''),
    reviewer: String(reviewer ?? ''),
    attestedAt: String(attestedAt ?? ''),
  })
}

/** 签发一条追认（只有持钥方能算出来）。形状/理由/署名不达标 ⇒ 抛，绝不产出"看起来能用"的假签名。 */
export function signAttestation({ sha, paths, reason, reviewer, attestedAt, key }) {
  const k = String(key ?? '')
  if (k.length < MIN_KEY_CHARS)
    throw new Error(`签名密钥长度不足 ${MIN_KEY_CHARS} 字符（按无效密钥处理）`)
  if (
    !FULL_SHA_RE.test(
      String(sha ?? '')
        .trim()
        .toLowerCase(),
    )
  )
    throw new Error(`sha 必须 40 位全量（收到 ${String(sha ?? '').slice(0, 20)}）`)
  const list = Array.isArray(paths) ? paths.filter((p) => String(p ?? '').trim()) : []
  if (!list.length) throw new Error('paths 必须逐条列出该枚实际触发的受保护路径（空数组不算说明）')
  if ([...String(reason ?? '')].length < ATTEST_MIN_REASON_CHARS)
    throw new Error(`reason 不足 ${ATTEST_MIN_REASON_CHARS} 字（追认必须交代当时为什么没声明）`)
  if (!String(reviewer ?? '').trim()) throw new Error('reviewer 必填（谁追认的必须可追溯）')
  if (!isValidDateStr(String(attestedAt ?? '')))
    throw new Error(`attestedAt 必须是 YYYY-MM-DD：${String(attestedAt ?? '').slice(0, 20)}`)
  return createHmac('sha256', k)
    .update(attestPayload({ sha, paths, reason, reviewer, attestedAt }))
    .digest('hex')
}

/**
 * 逐行解析 attestations 台账。返回 `{rows, problems}`：
 *  - 形状坏（非 JSON / 非对象 / 缺键 / sha 非 40 位 / paths 非非空字符串数组 / 日期非法 / sig 非 64hex）
 *    ⇒ 进 `problems` 并带行号点名，**不进 rows**（这些行连"查得到"都不成立）；
 *  - 语义问题（路径不齐 / 签名不对 / 理由过短 / 署名空 / 倒填日期 / 同 sha 重复）**保留在 rows**，
 *    由 `lookupAttestation` 判 invalid 并点名成因——不能让它们静默变成"没有这条"。
 */
export function parseAttestLedger(text) {
  const rows = []
  const problems = []
  const lines = String(text ?? '').split(/\r?\n/)
  lines.forEach((line, i) => {
    if (!line.trim()) return
    let o
    try {
      o = JSON.parse(line)
    } catch (e) {
      problems.push({ line: i + 1, why: `不是合法 JSON：${e.message}` })
      return
    }
    if (!o || typeof o !== 'object' || Array.isArray(o)) {
      problems.push({ line: i + 1, why: '一行必须是对象' })
      return
    }
    const missing = ['sha', 'paths', 'reason', 'reviewer', 'attestedAt', 'sig'].filter(
      (k) => o[k] === undefined || o[k] === null || o[k] === '',
    )
    if (missing.length) {
      problems.push({ line: i + 1, why: `缺必填键：${missing.join(',')}` })
      return
    }
    if (!FULL_SHA_RE.test(String(o.sha))) {
      problems.push({
        line: i + 1,
        why: `sha 必须 40 位全量（证据指针禁短写）：${String(o.sha).slice(0, 20)}`,
      })
      return
    }
    if (
      !Array.isArray(o.paths) ||
      o.paths.length === 0 ||
      o.paths.some((p) => typeof p !== 'string' || !p.trim())
    ) {
      problems.push({
        line: i + 1,
        why: 'paths 必须是非空的路径字符串数组（空数组=模糊范围，不算说明）',
      })
      return
    }
    if (!isValidDateStr(String(o.attestedAt))) {
      problems.push({
        line: i + 1,
        why: `attestedAt 必须是 YYYY-MM-DD：${String(o.attestedAt).slice(0, 20)}`,
      })
      return
    }
    if (!ATTEST_SIG_RE.test(String(o.sig))) {
      problems.push({
        line: i + 1,
        why: `sig 形状坏（应为 64 位小写 hex）：${String(o.sig).slice(0, 8)}`,
      })
      return
    }
    rows.push({ ...o, sha: String(o.sha).toLowerCase(), line: i + 1 })
  })
  return { rows, problems }
}

/**
 * 取该 sha 的追认并验签。五档：
 *  - `none`     台账里没有这一枚（判定不变）；
 *  - `valid`    路径集逐元素相等、签名验过、理由/署名/日期达标 ⇒ `declared-attested`；
 *  - `invalid`  有这一枚但任一红线不满足 ⇒ 保持红，并把成因带出去点名；
 *  - `unavailable` 独立追认钥取不到 ⇒ 本档判**未判定**（exit 2），不静默放行；
 *  - 重复行     同 sha ≥2 行 ⇒ 直接 invalid（不取"最后一行"，见台账红线 4）。
 * 验签**只用独立追认钥**（`ackKey`）：`submitKey` 只参与"两把是不是同一把"的拒签检查，
 * 不做双钥同时接受（2026-11-07 钥分离）。
 * `hits` 传该枚**实际触发路径**（判定输出的 `hits[].path`）；`commitDate` 是该枚提交日期（YYYY-MM-DD）。
 */
export function lookupAttestation({
  rows,
  sha,
  hits = [],
  commitDate = null,
  ackKey = null,
  submitKey = null,
}) {
  const target = String(sha ?? '').toLowerCase()
  if (!target) return { state: 'none', why: '无 sha 可查' }
  const mine = (Array.isArray(rows) ? rows : []).filter((r) => r.sha === target)
  if (mine.length === 0) return { state: 'none', why: '' }
  if (mine.length > 1)
    return {
      state: 'invalid',
      code: 'attest-duplicate',
      row: mine[mine.length - 1],
      count: mine.length,
      why: `同一 sha 有 ${mine.length} 条追认台账记录（不许重复追认）`,
    }
  const row = mine[0]
  const hitPaths = [
    ...new Set((Array.isArray(hits) ? hits : []).map((h) => normalizeRel(h?.path ?? h ?? ''))),
  ]
    .filter(Boolean)
    .sort()
  const rowPaths = [...new Set((row.paths || []).map((p) => normalizeRel(p)))]
    .filter(Boolean)
    .sort()
  const extra = rowPaths.filter((p) => !hitPaths.includes(p))
  const missing = hitPaths.filter((p) => !rowPaths.includes(p))
  if (extra.length || missing.length)
    return {
      state: 'invalid',
      code: 'attest-paths-mismatch',
      row,
      why: `paths 与该枚实际触发路径集不一致（多出：${extra.join('、') || '无'}；缺少：${missing.join('、') || '无'}）`,
    }
  if ([...String(row.reason ?? '')].length < ATTEST_MIN_REASON_CHARS)
    return {
      state: 'invalid',
      code: 'attest-reason-short',
      row,
      why: `追认理由不足 ${ATTEST_MIN_REASON_CHARS} 字`,
    }
  if (!String(row.reviewer ?? '').trim())
    return { state: 'invalid', code: 'attest-reviewer-empty', row, why: '追认人署名为空' }
  if (!isValidDateStr(String(row.attestedAt)))
    return {
      state: 'invalid',
      code: 'attest-date-bad',
      row,
      why: `attestedAt 非法：${String(row.attestedAt ?? '').slice(0, 20)}`,
    }
  if (!isValidDateStr(String(commitDate ?? '')))
    return {
      state: 'invalid',
      code: 'attest-commit-date-unknown',
      row,
      why: '取不到该枚提交日期 ⇒ 无法判"追认早于提交"（fail-closed）',
    }
  if (String(row.attestedAt) < String(commitDate))
    return {
      state: 'invalid',
      code: 'attest-backdated',
      row,
      why: `追认日期 ${row.attestedAt} 早于该枚提交日期 ${commitDate}`,
    }
  const k = String(ackKey ?? '')
  if (k.length < MIN_KEY_CHARS)
    return {
      state: 'unavailable',
      code: 'attest-key-unavailable',
      row,
      why: '独立追认钥不可得 ⇒ 无法验签（fail-closed：判未判定，不放行）',
    }
  // 钥分离（2026-11-07）：追认台账只认独立追认钥。两把钥同一把 = 又退回"自己签、自己追认"，
  // 与 ack 的 ack-self-key 同档直接拒；**不做双钥同时接受**（那等于两套判据并存）。
  if (submitKey && k === String(submitKey))
    return {
      state: 'invalid',
      code: 'attest-self-key',
      row,
      why: '独立追认钥与提交签名钥是同一把 ⇒ 追认退化为作者自认，拒',
    }
  const expected = createHmac('sha256', k)
    .update(
      attestPayload({
        sha: row.sha,
        paths: row.paths,
        reason: row.reason,
        reviewer: row.reviewer,
        attestedAt: row.attestedAt,
      }),
    )
    .digest('hex')
  if (!hmacEqual(expected, String(row.sig)))
    return {
      state: 'invalid',
      code: 'attest-sig-invalid',
      row,
      why: '追认签名验不过（内容被改 / 参照别处 / 路径集不符 / 不是这把追认钥签的）',
    }
  return { state: 'valid', code: 'attest-verified', row, why: '' }
}

/**
 * ── 分离签名台账（detached-signatures，2026-11-07 立）────────────────────────
 *
 * 要解决的问题：签名槽位只存在于**提交信息**里，而提交信息是 sha 的一部分、已落库的历史改不动
 * （本仓 `.husky/pre-rebase` 硬拦 rebase）⇒ 已发布、提交时只写了文字理由的那批枚，结构上永远
 * 补不了 `immutable-exempt-sig`。到 `signatureRequiredFrom` 那天它们会集体从「窗口内放行」翻成判红，
 * 而它们自己没有任何合规出路。
 *
 * 通道形态（**不是豁免名单**，是逐枚、具名、可验、删一条就回到红的声明）：
 *   - 一行一条 JSON，键固定为 `sha/paths/reason/signedAt/sig`；
 *   - `sha` 40 位全量（短 sha 在本仓腐烂率实测 30.2%，证据指针禁用缩写）；
 *   - `paths` 必须列出该枚 `rev^..rev` 差异集的**全路径集**（含 rename 的旧+新），去重升序；
 *     判定侧逐条**精确相等**地比，多一条 / 少一条 / 改写一条都判红（不做"包含即可"）；
 *   - `reason` 与提交信息里 `immutable-exempt:` 同量纲（≥ `MIN_REASON_CHARS`）；
 *   - `signedAt` 是签发日（YYYY-MM-DD，形状校验；不含"续期"语义）；
 *   - `sig` 由**独立追认钥**签发（`ihui.immutableGuardAckKeyPath`，与提交签名钥不是同一把）。
 *
 * 为什么它不是豁免：
 *   ① 它绑死 40 位 sha —— 换一枚就查不到，抄给别枚必判红；
 *   ② 它绑死该枚实际路径全集 —— 多/少/改写一条都判红；
 *   ③ 它绑死理由与 `signedAt` —— 改一个字节就验不过；
 *   ④ 钥取不到 ⇒ exit 2 未判定，绝不静默放行；同一 sha 重复 ⇒ 判红。
 * 台账被删一条 ⇒ 那一枚立刻回到「无签名 + 窗口已过 ⇒ 判红」——这就是通道的自证。
 *
 * 签名算法（与 `scripts/sign-immutable-guard-detached.mjs` 逐字一致，改动即两边同时改）：
 *   payload = JSON.stringify({sha, paths, reason, signedAt})
 *   键序固定 sha → paths → reason → signedAt；paths 去重后字典序升序；
 *   sig = HMAC-SHA256(key, payload) 的 64 位小写 hex（裸 hex，不带版本前缀）。
 */
export const DETACHED_LEDGER_REL = 'scripts/data/immutable-guard-detached-signatures.jsonl'

/** 分离签名形状：裸 64 hex（与 attestations 同形；载荷键集不同 ⇒ 两通道互不可挪用）。 */
export const DETACHED_SIG_RE = /^[0-9a-f]{64}$/

/** 分离签名载荷。键序与 paths 排序是签名的一部分：任一处变化都让已签行验不过。 */
export function detachedPayload({ sha, paths, reason, signedAt }) {
  const uniq = [...new Set((Array.isArray(paths) ? paths : []).map((p) => normalizeRel(p ?? '')))]
    .filter(Boolean)
    .sort()
  return JSON.stringify({
    sha: String(sha ?? '')
      .trim()
      .toLowerCase(),
    paths: uniq,
    reason: String(reason ?? ''),
    signedAt: String(signedAt ?? ''),
  })
}

/** 签发一条分离签名（只有持钥方能算出来）。形状/理由/日期不达标 ⇒ 抛，绝不产出"看起来能用"的假签名。 */
export function signDetached({ sha, paths, reason, signedAt, key }) {
  const k = String(key ?? '')
  if (k.length < MIN_KEY_CHARS)
    throw new Error(`签名密钥长度不足 ${MIN_KEY_CHARS} 字符（按无效密钥处理）`)
  if (
    !FULL_SHA_RE.test(
      String(sha ?? '')
        .trim()
        .toLowerCase(),
    )
  )
    throw new Error(`sha 必须 40 位全量（收到 ${String(sha ?? '').slice(0, 20)}）`)
  const list = Array.isArray(paths) ? paths.filter((p) => String(p ?? '').trim()) : []
  if (!list.length) throw new Error('paths 必须逐条列出该枚实际路径全集（空数组不算说明）')
  if ([...String(reason ?? '')].length < MIN_REASON_CHARS)
    throw new Error(`reason 不足 ${MIN_REASON_CHARS} 字（与提交内 immutable-exempt 同量纲）`)
  if (!isValidDateStr(String(signedAt ?? '')))
    throw new Error(`signedAt 必须是 YYYY-MM-DD：${String(signedAt ?? '').slice(0, 20)}`)
  return createHmac('sha256', k)
    .update(detachedPayload({ sha, paths, reason, signedAt }))
    .digest('hex')
}

/**
 * 逐行解析分离签名台账。返回 `{rows, problems}`：
 *  - 形状坏（非 JSON / 非对象 / 缺键 / sha 非 40 位 / paths 非非空字符串数组 / 理由过短 /
 *    signedAt 非法 / sig 非 64hex）⇒ 进 `problems` 并带行号点名，**不进 rows**；
 *  - 语义问题（paths 不齐 / 签名不对 / 同 sha 重复）**保留在 rows**，由 `lookupDetached`
 *    判 invalid 并点名成因 —— 不能让它们静默变成"没有这条"（那就等于静默放行）。
 */
export function parseDetachedLedger(text) {
  const rows = []
  const problems = []
  const lines = String(text ?? '').split(/\r?\n/)
  lines.forEach((line, i) => {
    if (!line.trim()) return
    let o
    try {
      o = JSON.parse(line)
    } catch (e) {
      problems.push({ line: i + 1, why: `不是合法 JSON：${e.message}` })
      return
    }
    if (!o || typeof o !== 'object' || Array.isArray(o)) {
      problems.push({ line: i + 1, why: '一行必须是对象' })
      return
    }
    const missing = ['sha', 'paths', 'reason', 'signedAt', 'sig'].filter(
      (k) => o[k] === undefined || o[k] === null || o[k] === '',
    )
    if (missing.length) {
      problems.push({ line: i + 1, why: `缺必填键：${missing.join(',')}` })
      return
    }
    if (!FULL_SHA_RE.test(String(o.sha))) {
      problems.push({
        line: i + 1,
        why: `sha 必须 40 位全量（证据指针禁短写）：${String(o.sha).slice(0, 20)}`,
      })
      return
    }
    if (
      !Array.isArray(o.paths) ||
      o.paths.length === 0 ||
      o.paths.some((p) => typeof p !== 'string' || !p.trim())
    ) {
      problems.push({ line: i + 1, why: 'paths 必须是非空的路径字符串数组（空数组=模糊范围）' })
      return
    }
    if ([...String(o.reason).trim()].length < MIN_REASON_CHARS) {
      problems.push({ line: i + 1, why: `理由不足 ${MIN_REASON_CHARS} 字` })
      return
    }
    if (!isValidDateStr(String(o.signedAt))) {
      problems.push({
        line: i + 1,
        why: `signedAt 必须是 YYYY-MM-DD：${String(o.signedAt).slice(0, 20)}`,
      })
      return
    }
    if (!DETACHED_SIG_RE.test(String(o.sig))) {
      problems.push({
        line: i + 1,
        why: `sig 形状坏（应为 64 位小写 hex）：${String(o.sig).slice(0, 8)}`,
      })
      return
    }
    rows.push({ ...o, sha: String(o.sha).toLowerCase(), line: i + 1 })
  })
  return { rows, problems }
}

/**
 * 取该 sha 的分离签名并验签。四档（绝不并桶）：
 *  - `none`        台账里没有这一枚 ⇒ 判定**回落原判序**（不是"放行"，也不是"没这回事"）；
 *  - `valid`       paths 逐条精确相等 + 签名验过 ⇒ `detached-valid`；
 *  - `invalid`     重复 / paths 不齐 / 验不过 ⇒ 各自成因码判红；
 *  - `unavailable` 独立追认钥取不到 ⇒ `detached-key-unavailable`（exit 2 未判定）。
 * `paths` 传该枚 `rev^..rev` 差异集的**全路径集**（不是清单匹配模式，也不是只算受保护命中）。
 */
export function lookupDetached({ rows, sha, paths = [], ackKey = null }) {
  const target = String(sha ?? '').toLowerCase()
  if (!target) return { state: 'none', why: '无 sha 可查' }
  const mine = (Array.isArray(rows) ? rows : []).filter((r) => r.sha === target)
  if (mine.length === 0) return { state: 'none', why: '' }
  if (mine.length > 1)
    return {
      state: 'invalid',
      code: 'detached-duplicate',
      row: mine[mine.length - 1],
      count: mine.length,
      why: `同一 sha 有 ${mine.length} 条分离签名台账记录（不许重复签发/覆盖）`,
    }
  const row = mine[0]
  const actual = [...new Set((Array.isArray(paths) ? paths : []).map((p) => normalizeRel(p ?? '')))]
    .filter(Boolean)
    .sort()
  const rowPaths = [...new Set((row.paths || []).map((p) => normalizeRel(p)))]
    .filter(Boolean)
    .sort()
  const extra = rowPaths.filter((p) => !actual.includes(p))
  const missing = actual.filter((p) => !rowPaths.includes(p))
  if (extra.length || missing.length || rowPaths.length !== actual.length)
    return {
      state: 'invalid',
      code: 'detached-paths-mismatch',
      row,
      why: `paths 与该枚实际路径全集不一致（多出：${extra.join('、') || '无'}；缺少：${missing.join('、') || '无'}）`,
    }
  const k = String(ackKey ?? '')
  if (k.length < MIN_KEY_CHARS)
    return {
      state: 'unavailable',
      code: 'detached-key-unavailable',
      row,
      why: '独立追认钥不可得 ⇒ 无法验证分离签名（fail-closed：判未判定，不放行）',
    }
  const expected = createHmac('sha256', k)
    .update(
      detachedPayload({
        sha: row.sha,
        paths: row.paths,
        reason: row.reason,
        signedAt: row.signedAt,
      }),
    )
    .digest('hex')
  if (!hmacEqual(expected, String(row.sig)))
    return {
      state: 'invalid',
      code: 'detached-sig-invalid',
      row,
      why: '分离签名验不过（内容被改 / 参照别处 / 路径集不符 / 不是那把追认钥签的）',
    }
  return { state: 'valid', code: 'detached-verified', row, why: '' }
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
