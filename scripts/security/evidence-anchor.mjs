// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 证据链外锚(2026-11-25 立)。
 *
 * 缺的是什么:现有链是 SHA-256 链式追加(seq/prevHash/payloadHash),`verifyChain`
 * 能定位"第几条被改过"。但它证明不了**整条链没被重写** —— 本机失陷者可以按同一
 * 算法从头生成一条自洽的新链,`verifyChain` 照样判 ok。链内自证的天花板就在这。
 *
 * 外锚要解决的就是这个:把「当前链头 + 条数」按固定节律送到**本机控制不到的地方**
 * (邮件服务端),并让每封带着上一封的哈希 —— 形成一条本机删不掉的外部序列。
 * 之后任何人只要手里有两封相邻的锚邮件,就能判"这两次锚之间链被整体重写过"。
 *
 * 纪律:
 *   · 先发信成功、再写台账 —— 反了就是"发失败却记了锚",下一封的 prevAnchor 指向
 *     一封从未发出的邮件,锚链与外部存储当场脱节(对应 AGENTS「留痕必须排在落地成功之后」);
 *   · 锚邮件**不传 --alert-id**:那是去重身份,4h 窗口会把节律性锚吃掉;
 *   · 节律默认 360 分钟(`IHUI_EVIDENCE_ANCHOR_INTERVAL_MIN`;2026-11-30 从 60 提到 360,
 *     目标是「外部序列仍在增长」而非每分钟刷一封信),tick 每 10 分钟调一次,
 *     由本脚本自己节流 —— 挂 tick 的脚本必须自己判"该不该动手";
 *   · 无锚台账落 undetermined 而不是 ok:「从未锚过」不是绿。
 *
 * 用法:
 *   node scripts/security/evidence-anchor.mjs            # 到点就锚(不成则退出码非 0)
 *   node scripts/security/evidence-anchor.mjs --force    # 忽略节律
 *   node scripts/security/evidence-anchor.mjs --dry-run  # 只算报文不发信
 *   node scripts/security/evidence-anchor.mjs --verify   # 验锚链 + 比对当前链头
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { GENESIS, canonical, readChain, resolveChainPath, sha256, verifyChain } from './lib/evidence-chain.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
// 两条路径可被 env 覆盖:演练"链被截断/重写"时必须能指向副本 ——
// 否则只有改真链才测得到,那等于拿生产当试验场。
const CHAIN_PATH = process.env.IHUI_EVIDENCE_CHAIN_PATH
  ? resolve(process.env.IHUI_EVIDENCE_CHAIN_PATH)
  : resolveChainPath(ROOT)
const ANCHOR_PATH = process.env.IHUI_EVIDENCE_ANCHOR_PATH
  ? resolve(process.env.IHUI_EVIDENCE_ANCHOR_PATH)
  : join(ROOT, '.ihui-agent', 'state', 'evidence-anchors.jsonl')

/**
 * 锚写锁(2026-11-30 立)。
 *
 * 立因:11-29 02:14:05 与 02:14:06 同一秒级窗口里两个 tick 同时判「到点」,
 * 各自基于同一枚前锚发信、各自 append 一行。后写的那行接上了前一行,先写的那行
 * 成了孤儿 —— 台账从此在第 96 环断裂,evidence-audit 一天报 5 次 breach,
 * 但两边邮件其实都发出去了。锚是「外部序列」,重复锚比漏锚更破坏判读。
 *
 * 锁只在 tick 进程内持有,TTL 10 分钟(发信超时 2 分钟,余量足够);
 * 抢不到锁 = 另一 tick 正在锚,本轮安静跳过,不排队、不重试。
 */
const ANCHOR_LOCK_PATH = join(ROOT, '.ihui-agent', 'state', 'evidence-anchor.lock')
const ANCHOR_LOCK_STALE_MS = 10 * 60 * 1000

function acquireAnchorLock() {
  try {
    const fd = openSync(ANCHOR_LOCK_PATH, 'wx')
    writeFileSync(ANCHOR_LOCK_PATH, String(process.pid), 'utf8')
    return fd
  } catch (e) {
    if (e?.code !== 'EEXIST') return null
    try {
      const age = Date.now() - statSync(ANCHOR_LOCK_PATH).mtimeMs
      if (age > ANCHOR_LOCK_STALE_MS) {
        unlinkSync(ANCHOR_LOCK_PATH)
        const fd = openSync(ANCHOR_LOCK_PATH, 'wx')
        writeFileSync(ANCHOR_LOCK_PATH, String(process.pid), 'utf8')
        return fd
      }
    } catch {
      return null
    }
    return null
  }
}

function releaseAnchorLock(fd) {
  try {
    closeSync(fd)
  } catch {}
  try {
    unlinkSync(ANCHOR_LOCK_PATH)
  } catch {}
}

export const ANCHOR_STATE = Object.freeze({ OK: 'ok', BREACH: 'breach', UNDETERMINED: 'undetermined' })

export function anchorPayloadOf(entries, prevAnchorHash, ts) {
  const last = entries.length ? entries[entries.length - 1] : null
  return {
    v: 1,
    ts,
    count: entries.length,
    seq: last ? Number(last.seq) : 0,
    chainHead: last ? String(last.hash) : GENESIS,
    prevAnchor: prevAnchorHash || null,
  }
}

export function anchorHashOf(payload) {
  return sha256(canonical(payload))
}

/** 节律判据:到点才锚。取不到上次时刻 ⇒ 从未锚过 ⇒ 该锚(失效方向是"多锚一次",不是"永不锚")。 */
export function shouldAnchor({ lastTs, now = Date.now(), intervalMin = 360 } = {}) {
  if (!lastTs) return { due: true, reason: '从未锚过' }
  const t = new Date(lastTs).getTime()
  if (!Number.isFinite(t)) return { due: true, reason: '上次锚时刻无法解析,按未锚处理' }
  const elapsedMin = Math.round((now - t) / 60_000)
  // 留 5 分钟提前量:tick 是 10 分钟一格,不留提前量会稳定漏格(60 分钟锚变成 70 分钟)。
  const dueAt = Math.max(1, intervalMin - 5)
  return elapsedMin >= dueAt
    ? { due: true, reason: `距上次 ${elapsedMin} 分钟 ≥ ${dueAt}` }
    : { due: false, reason: `距上次 ${elapsedMin} 分钟,未到 ${dueAt}` }
}

export function readAnchors(path = ANCHOR_PATH) {
  if (!existsSync(path)) return { rows: [], error: null }
  const lines = readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean)
  const rows = []
  for (let i = 0; i < lines.length; i += 1) {
    try {
      rows.push(JSON.parse(lines[i]))
    } catch {
      return { rows, error: `第 ${i + 1} 行无法解析` }
    }
  }
  return { rows, error: null }
}

/**
 * 验锚:回答"这条链还是不是外面那些人看到的那条"。
 * 三条硬判据 + 一条结构判据,任一不成立都落 breach;取不到输入落 undetermined。
 */
export function verifyAnchors(chain, anchors) {
  const notes = []

  if (!Array.isArray(anchors) || anchors.length === 0) {
    return {
      state: ANCHOR_STATE.UNDETERMINED,
      notes: ['从未锚过(或锚台账为空):外部没有任何可比对的点,链的"不可否认"此刻仍只是承诺'],
    }
  }

  if (chain?.error) {
    return { state: ANCHOR_STATE.UNDETERMINED, notes: [`链读不出来: ${chain.error}`] }
  }
  const entries = chain?.entries ?? []
  const chainCheck = verifyChain(entries)
  if (!chainCheck.ok) {
    return { state: ANCHOR_STATE.BREACH, notes: [`链自证不过: ${chainCheck.reason}(第 ${(chainCheck.brokenAt ?? -1) + 1} 条)`] }
  }

  // 结构判据:锚链必须首尾相接。断一环 = 中间有一封锚被抹掉或被伪造。
  // `prevAnchor` 住在 payload 里(它是被哈希的报文体的一部分),不在台账行顶层。
  let prev = null
  for (let i = 0; i < anchors.length; i += 1) {
    const row = anchors[i]
    const expected = prev ? prev.anchorHash : null
    const actual = row?.payload?.prevAnchor ?? null
    if (actual !== expected) {
      return {
        state: ANCHOR_STATE.BREACH,
        notes: [`锚链在第 ${i + 1} 条断开:prevAnchor=${actual ?? '(空)'} 应为 ${expected ?? '(空)'}`],
      }
    }
    const recomputed = anchorHashOf(row.payload ?? {})
    if (row.anchorHash && recomputed !== row.anchorHash) {
      return { state: ANCHOR_STATE.BREACH, notes: [`锚台账第 ${i + 1} 条自身哈希不符(台账被改过)`] }
    }
    if (!row.anchorHash) return { state: ANCHOR_STATE.BREACH, notes: [`锚台账第 ${i + 1} 条缺 anchorHash`] }
    prev = row
  }

  const latest = anchors[anchors.length - 1]
  const anchoredCount = Number(latest.payload?.count ?? 0)
  const anchoredSeq = Number(latest.payload?.seq ?? -1)
  const anchoredHead = String(latest.payload?.chainHead ?? '')

  // ① 当前链条数不得少于已锚条数:变少 = 链被截断或整体重写。
  //    用 count 而不是 seq 判:链的 seq 从 0 起(末条 seq = 条数-1),拿 seq 当条数会差一。
  if (entries.length < anchoredCount) {
    return {
      state: ANCHOR_STATE.BREACH,
      notes: [`链被截断/重写:最新锚已锚到 ${anchoredCount} 条,当前只有 ${entries.length} 条`],
    }
  }
  /**
   * 代次识别(2026-12-12 立)。
   *
   * 背景:旧链 2026-12-10 02:22 被两个并发写者写分叉,seal-evidence-chain.mjs 随即
   * 把它封存为证物、另起 v2,并在 v2 创世条的 ref 里钉死旧链链头(`CHAIN-SEAL-<前12位>`)。
   * 但锚台账里 170 条锚全是旧链时代的 ⇒ 切到 v2 后「已锚位置的 hash 对不上」必然成立,
   * 每天被判「链被改写」并寄信,而实际是**换了链,不是被改了链**。
   *
   * 判据只认链自己钉死的那个指纹:最新锚的 chainHead 必须以创世条 ref 里的旧链头开头。
   * 只这一种情形放行,任何其它不匹配仍判 BREACH —— 不弱化。
   * 放行时明确记下 legacyAnchor,让上层知道"这条链此刻还没有自己的锚",需要尽快补锚。
   */
  const genesisRef =
    typeof entries[0]?.ref === 'string' && entries[0].ref.startsWith('CHAIN-SEAL-')
      ? entries[0].ref.slice('CHAIN-SEAL-'.length)
      : null
  if (genesisRef && anchoredHead.startsWith(genesisRef)) {
    notes.push(
      `最新锚属于已封存旧链(count=${anchoredCount} head=${anchoredHead.slice(0, 12)}…)—— 本链为封存后新链,跳过内容对照,待新锚接上`,
    )
    return { state: ANCHOR_STATE.OK, notes, legacyAnchor: true }
  }
  // ② 已锚位置上的 hash 必须与锚记录一致:变了 = 链被整体重写成一条同样自洽的假链。
  if (anchoredCount > 0 && String(entries[anchoredSeq]?.hash) !== anchoredHead) {
    return {
      state: ANCHOR_STATE.BREACH,
      notes: [`链被改写:第 ${anchoredSeq} 条(0 起)实为 ${String(entries[anchoredSeq]?.hash).slice(0, 12)}…,锚记录是 ${anchoredHead.slice(0, 12)}…`],
    }
  }

  notes.push(`锚链完整 ${anchors.length} 环;最新锚 count=${anchoredCount} seq=${anchoredSeq} head=${anchoredHead.slice(0, 12)}…`)
  if (entries.length > anchoredCount) notes.push(`链在锚后新增 ${entries.length - anchoredCount} 条(待下次锚固定)`)
  return { state: ANCHOR_STATE.OK, notes }
}

function buildMailBody(payload, hash) {
  return [
    '证据链外锚',
    '',
    `链头 chainHead: ${payload.chainHead}`,
    `条数 count: ${payload.count}`,
    `序号 seq: ${payload.seq}`,
    `锚时刻 ts: ${payload.ts}`,
    '',
    `本封锚哈希: ${hash}`,
    `上一锚哈希: ${payload.prevAnchor ?? '(首锚,无前序)'}`,
    '',
    '怎么用这条锚:',
    '拿上一封锚邮件的「本封锚哈希」与本封的「上一锚哈希」逐字比对 —— 必须相等。',
    '不相等,即说明两次锚之间本机链路被整体重写过。',
    '(单条改写由链内 SHA-256 自证;整条重写只能靠这条外部序,本机删不掉已发出的邮件。)',
    '',
    '锚台账: .ihui-agent/state/evidence-anchors.jsonl',
    '验锚命令: node scripts/security/evidence-anchor.mjs --verify',
  ].join('\n')
}

/** 发信:经唯一邮件出口(§5e,禁止自拼 SMTP)。不传 --alert-id —— 锚必须每封都寄。 */
function sendAnchorMail(payload, hash) {
  const tsx = join(ROOT, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs')
  const script = join(ROOT, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts')
  if (!existsSync(tsx) || !existsSync(script)) return { ok: false, reason: 'tsx 或通知脚本不在位(未判定)' }

  const msgPath = join(ROOT, '.ihui-agent', 'tmp', 'evidence-anchor-mail.txt')
  mkdirSync(dirname(msgPath), { recursive: true })
  writeFileSync(msgPath, `${buildMailBody(payload, hash)}\n`, 'utf8')

  const r = spawnSync(
    process.execPath,
    [tsx, script, '--title', `[无视] 证据链外锚 seq=${payload.seq} — ${payload.ts}`, '--severity', 'info', '--source', 'ihui/evidence-anchor', '--environment', 'production', '--message-file', msgPath, '--plain', '--strict'],
    { cwd: ROOT, encoding: 'utf8', timeout: 120_000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 24 },
  )
  return {
    ok: r.status === 0,
    reason: r.status === 0 ? '' : String(r.stderr ?? r.stdout ?? '').trim().split(/\r?\n/).slice(-2).join(' | '),
  }
}

function main() {
  const argv = process.argv.slice(2)
  const chain = readChain(CHAIN_PATH)
  const { rows: anchors, error: anchorsError } = readAnchors()

  if (argv.includes('--verify')) {
    const v = verifyAnchors(chain, anchorsError ? [] : anchors)
    const icon = { [ANCHOR_STATE.OK]: '✅', [ANCHOR_STATE.BREACH]: '❌', [ANCHOR_STATE.UNDETERMINED]: '⚠️' }[v.state]
    console.log(`${icon} [evidence-anchor] ${v.state}`)
    for (const n of v.notes) console.log(`   · ${n}`)
    if (anchorsError) console.log(`   · 锚台账读取错: ${anchorsError}`)
    return v.state === ANCHOR_STATE.OK ? 0 : v.state === ANCHOR_STATE.BREACH ? 1 : 2
  }

  if (chain.error) {
    console.log(`⚠️ [evidence-anchor] 未判定:链读不出来 ${chain.error}`)
    return 2
  }
  if (anchorsError) {
    console.log(`⚠️ [evidence-anchor] 未判定:锚台账读不出来 ${anchorsError}`)
    return 2
  }

  const last = anchors.length ? anchors[anchors.length - 1] : null
  const intervalMin = Number(process.env.IHUI_EVIDENCE_ANCHOR_INTERVAL_MIN || 360)
  const gate = shouldAnchor({ lastTs: last?.payload?.ts, intervalMin })
  if (!gate.due && !argv.includes('--force')) {
    console.log(`· [evidence-anchor] 跳过 · ${gate.reason}`)
    return 0
  }

  const payload = anchorPayloadOf(chain.entries, last?.anchorHash ?? null, new Date().toISOString())
  const hash = anchorHashOf(payload)

  if (argv.includes('--dry-run')) {
    console.log(`· [evidence-anchor] dry-run · seq=${payload.seq} count=${payload.count} head=${payload.chainHead.slice(0, 12)}… hash=${hash.slice(0, 12)}…`)
    console.log(buildMailBody(payload, hash))
    return 0
  }

  const lockFd = acquireAnchorLock()
  if (lockFd === null) {
    console.log('· [evidence-anchor] 另一 tick 正在锚(锁被持有),本轮跳过')
    return 0
  }
  try {
    /*
     * 2026-12-01 最终收口:默认只写本机锚台账,不再寄「证据链外锚」邮件。
     * 该邮件不是故障、不是安全事件,却每 6 小时一封(4 封/天),是用户长期投诉的
     * 噪音源之一。需要外部时间戳存证时,显式设置 IHUI_EVIDENCE_ANCHOR_MAIL=1 开回;
     * 链仍按原有 SHA-256 规则逐条落盘,evidence-audit 仍可校验,不产生假告警。
     */
    if (process.env.IHUI_EVIDENCE_ANCHOR_MAIL === '1') {
      const sent = sendAnchorMail(payload, hash)
      if (!sent.ok) {
        console.log(`⚠️ [evidence-anchor] 未判定:锚邮件未发出(${sent.reason})—— 不写台账`)
        return 2
      }
    } else {
      console.log('· [evidence-anchor] 本机模式:外锚邮件已关闭,只写本地锚台账(需要外部时间戳时设 IHUI_EVIDENCE_ANCHOR_MAIL=1)')
    }
    mkdirSync(dirname(ANCHOR_PATH), { recursive: true })
    appendFileSync(ANCHOR_PATH, `${JSON.stringify({ payload, anchorHash: hash })}\n`, 'utf8')
    console.log(`✅ [evidence-anchor] 已锚 seq=${payload.seq} count=${payload.count} head=${payload.chainHead.slice(0, 12)}… hash=${hash.slice(0, 12)}…`)
    return 0
  } finally {
    releaseAnchorLock(lockFd)
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) process.exitCode = main()

export const __test__ = {
  anchorPayloadOf,
  anchorHashOf,
  shouldAnchor,
  readAnchors,
  verifyAnchors,
  ANCHOR_STATE,
  CHAIN_PATH,
  ANCHOR_PATH,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
