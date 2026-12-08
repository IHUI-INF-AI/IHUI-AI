// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具结果的时效契约（第四十轮）。
 *
 * 要解决的问题：上下文里躺着的每一条工具结果，都被模型当成"现在的事实"。它可能是
 * 十轮前读的文件，中间被外部改过、被别的工具重写过、被 `git checkout` 换过版本。
 * 模型据此构造 `old_string` / 报行号 / 断言"文件不存在"，然后浪费一次调用去撞墙——
 * 更糟的是它不撞墙，直接把过期认知写进回答。
 *
 * 对标产品在这里基本只做两件事：读缓存短路（"文件没变就别重读"）和写前校验
 * （"old_string 找不到就报错"）。两件都是**事后**的——撞上才知道。没有人把
 * "你手里这条读数已经不是现在的东西了"**事前**告诉模型。
 *
 * 这层干的正是这件事：工具执行完立刻记下对象指纹（一次 stat / 一次 readdir），
 * 下一轮组装上下文时复查一次，变了就把结论推进提醒里，连"哪变了"一起说清楚。
 *
 * 判据要能分清"一定变了"和"可能变了"，这两件事不能混：
 *
 *   - **size 变了 / inode 换了 / 目录条目集合变了** ⇒ `stale`，一定变了，别辩解。
 *   - **只有 mtime 变了、size 没变** ⇒ `suspect`。`touch`、`git checkout`、格式化工具
 *     都可能只动 mtime。这时候说"一定变了"是撒谎，说"没变"是赌博，只能让模型自己
 *     重读确认——所以措辞是"不能排除内容被改过"。
 *   - **指纹全等** ⇒ `fresh`，不进提醒（每轮刷一句"都新鲜"等于白烧上下文）。
 *
 * 成本：一次观察 = 1 次 syscall；一次复查 = 1 次 syscall。只复查窗口内最近 24 条、
 * 且同一对象只查一次（模型一个回合里会反复读同一个文件）。
 */

import * as fs from 'node:fs'
import * as path from 'node:path'
import { createHash } from 'node:crypto'

import type { ParsedToolCall, ToolResult } from './index.js'

/** 登记对象指纹的最小 stat 面（测试可注入，不依赖真实磁盘） */
export interface StatLike {
  size: number
  mtimeMs: number
  ctimeMs: number
  ino: number
}

/** 文件系统探针（生产用 node:fs，测试注入假实现） */
export interface FreshnessProbe {
  stat(absPath: string): StatLike | null
  readdirNames(absPath: string): string[] | null
}

export function nodeFreshnessProbe(): FreshnessProbe {
  return {
    stat(absPath) {
      try {
        const s = fs.statSync(absPath)
        return { size: s.size, mtimeMs: s.mtimeMs, ctimeMs: s.ctimeMs, ino: Number(s.ino) }
      } catch {
        return null
      }
    },
    readdirNames(absPath) {
      try {
        return fs.readdirSync(absPath).sort()
      } catch {
        return null
      }
    },
  }
}

/** 观察对象的指纹 */
export interface Fingerprint {
  sizeBytes?: number
  mtimeMs?: number
  ctimeMs?: number
  ino?: number
  /** 目录：条目名排序后的短哈希 */
  dirSignature?: string
  entryCount?: number
}

/** 一条"模型看见过什么、看见的时候它长什么样"的记录 */
export interface Observation {
  id: number
  toolName: string
  kind: 'file' | 'dir'
  /** 给模型看的路径（模型当时写的那个，原样保留） */
  displayPath: string
  absolutePath: string
  /** range view：模型只看了这一窗，不是全貌 */
  view?: { offset?: number; limit?: number }
  turn: number
  observedAt: number
  fingerprint: Fingerprint
  /** 第三十九轮：这条结果是幂等账本复用的旧快照，观察时刻是快照的，不是本次的 */
  reusedAt?: number
  reusedBy?: 'id' | 'args'
}

export interface FreshnessLedger {
  observations: Observation[]
  nextId: number
  limit: number
}

export type FreshnessVerdict = 'fresh' | 'suspect' | 'stale' | 'missing'

export type FreshnessReason =
  | 'size-changed'
  | 'inode-replaced'
  | 'entries-changed'
  | 'mtime-only'
  | 'gone'
  | 'aged'
  | 'reused'
  | 'narrow-view'

export interface RecheckFinding {
  observation: Observation
  /**
   * `fresh` 只会出现在"指纹没变、但有别的话要说"的条目里（复用快照 / 隔了很久 /
   * 只看了窄窗）。纯 fresh 不进 findings —— 那是噪音。
   */
  verdict: FreshnessVerdict
  reasons: FreshnessReason[]
  /** 一句人话，直接进提醒 */
  detail: string
}

/** 只登记"模型真的看过某个具体对象"的工具 */
const FILE_TOOLS = new Set(['read_file', 'edit_file', 'write_file'])
const DIR_TOOLS = new Set(['list_dir'])

/** 默认窗口：最近 24 条观察 */
export const DEFAULT_OBSERVATION_LIMIT = 24

/** 超过这个时长没复查过，附加 'aged'（不代表变了，只代表"很久没核对"） */
export const DEFAULT_AGED_MS = 30 * 60 * 1000

export function createFreshnessLedger(limit = DEFAULT_OBSERVATION_LIMIT): FreshnessLedger {
  return { observations: [], nextId: 1, limit }
}

/** 环境开关：IHUI_RESULT_FRESHNESS=0 时逐字节回到旧行为 */
export function freshnessEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env.IHUI_RESULT_FRESHNESS
  return raw !== '0' && raw !== 'false'
}

function objectPathOf(call: ParsedToolCall): string | null {
  const args = call.arguments as Record<string, unknown>
  const raw = args.path ?? args.file_path ?? args.filePath
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null
}

function resolveAgainst(workspacePath: string | undefined, target: string): string {
  if (path.isAbsolute(target)) return target
  return workspacePath ? path.resolve(workspacePath, target) : path.resolve(target)
}

function dirSignatureOf(names: string[]): string {
  return createHash('sha1').update(names.join('\u0000')).digest('hex').slice(0, 12)
}

function fileFingerprint(stat: StatLike): Fingerprint {
  return {
    sizeBytes: stat.size,
    mtimeMs: Math.floor(stat.mtimeMs),
    ctimeMs: Math.floor(stat.ctimeMs),
    ino: stat.ino,
  }
}

function dirFingerprint(names: string[]): Fingerprint {
  return { dirSignature: dirSignatureOf(names), entryCount: names.length }
}

export interface RecordInput {
  call: ParsedToolCall
  result: ToolResult
  workspacePath?: string
  turn: number
  probe: FreshnessProbe
  now?: number
}

/**
 * 工具执行完后登记一次观察。返回 null = 这条结果不值得登记：
 * 失败、无对象（run_command 之类）、对象已经不在（读成功但文件被立刻删了）。
 *
 * **复用结果（`replayed`）照样登记**，但把观察时刻记成快照的产时刻——这正是模型
 * 需要知道的事："你手里这条不是现在的读数"。
 */
export function recordToolObservation(ledger: FreshnessLedger, input: RecordInput): Observation | null {
  const { call, result, probe, workspacePath } = input
  if (!result.success) return null
  const kind: 'file' | 'dir' | null = FILE_TOOLS.has(call.name)
    ? 'file'
    : DIR_TOOLS.has(call.name)
      ? 'dir'
      : null
  if (!kind) return null
  const rel = objectPathOf(call)
  if (!rel) return null
  const absolutePath = resolveAgainst(workspacePath, rel)

  let fingerprint: Fingerprint | null = null
  if (kind === 'file') {
    const stat = probe.stat(absolutePath)
    if (!stat) return null
    fingerprint = fileFingerprint(stat)
  } else {
    const names = probe.readdirNames(absolutePath)
    if (!names) return null
    fingerprint = dirFingerprint(names)
  }

  const args = call.arguments as Record<string, unknown>
  const view =
    kind === 'file' && (typeof args.offset === 'number' || typeof args.limit === 'number')
      ? {
          ...(typeof args.offset === 'number' ? { offset: args.offset } : {}),
          ...(typeof args.limit === 'number' ? { limit: args.limit } : {}),
        }
      : undefined

  const now = input.now ?? Date.now()
  const observation: Observation = {
    id: ledger.nextId++,
    toolName: call.name,
    kind,
    displayPath: rel,
    absolutePath,
    ...(view ? { view } : {}),
    turn: input.turn,
    observedAt: result.replayed?.at ?? now,
    fingerprint,
    ...(result.replayed ? { reusedAt: result.replayed.at, reusedBy: result.replayed.by } : {}),
  }
  ledger.observations.push(observation)
  // FIFO：窗口只留最近的 N 条（同一对象以最新那条为准，旧的清掉省复查）
  const sameObject = ledger.observations.filter((o) => o.absolutePath === absolutePath)
  if (sameObject.length > 1) {
    const newest = sameObject[sameObject.length - 1]!
    ledger.observations = ledger.observations.filter((o) => o === newest || o.absolutePath !== absolutePath)
  }
  if (ledger.observations.length > ledger.limit) {
    ledger.observations.splice(0, ledger.observations.length - ledger.limit)
  }
  return observation
}

export interface RecheckOptions {
  probe: FreshnessProbe
  now?: number
  agedMs?: number
  /** 只要这些对象（缺省 = 全窗口） */
  onlyPaths?: ReadonlySet<string>
}

function describeSize(from: number | undefined, to: number): string {
  return from === undefined ? `现 ${to} 字节` : `${from} → ${to} 字节`
}

/** 单条观察对当前世界的判定（纯函数，四个分支各自可断言） */
export function classifyObservation(
  observation: Observation,
  current: Fingerprint | null,
): { verdict: FreshnessVerdict; reasons: FreshnessReason[]; detail: string } {
  if (!current) {
    return {
      verdict: 'missing',
      reasons: ['gone'],
      detail: observation.kind === 'file' ? '文件已不存在' : '目录已不存在',
    }
  }

  if (observation.kind === 'dir') {
    const before = observation.fingerprint.dirSignature
    const after = current.dirSignature
    if (before !== undefined && after !== undefined && before !== after) {
      const from = observation.fingerprint.entryCount
      const to = current.entryCount
      return {
        verdict: 'stale',
        reasons: ['entries-changed'],
        detail: `目录条目已变化（当时 ${from ?? '?'} 项，现 ${to ?? '?'} 项）`,
      }
    }
    return { verdict: 'fresh', reasons: [], detail: '' }
  }

  // size 不同 = 内容一定变过（这是硬判据，不辩解）
  if (
    observation.fingerprint.sizeBytes !== undefined &&
    current.sizeBytes !== undefined &&
    observation.fingerprint.sizeBytes !== current.sizeBytes
  ) {
    return {
      verdict: 'stale',
      reasons: ['size-changed'],
      detail: `内容已变（大小 ${describeSize(observation.fingerprint.sizeBytes, current.sizeBytes)}）`,
    }
  }

  // inode 换了 + ctime 换了 = 文件被替换/重建（两把证据同向才算数）。
  // **单看 ino 不行**：Windows/NTFS 的文件 ID 会被复用，同一次 rename 在不同机器上
  // 可能变、也可能不变（第四十轮基准实测到了两种结果）。只凭 ino 抖动报"一定变了"
  // 就是拿平台噪声当证据 —— 那是误报，会让模型白读一遍。
  const inoChanged =
    observation.fingerprint.ino !== undefined &&
    current.ino !== undefined &&
    observation.fingerprint.ino > 0 &&
    current.ino > 0 &&
    observation.fingerprint.ino !== current.ino
  const ctimeChanged =
    observation.fingerprint.ctimeMs !== undefined &&
    current.ctimeMs !== undefined &&
    current.ctimeMs > 0 &&
    observation.fingerprint.ctimeMs !== current.ctimeMs
  if (inoChanged && ctimeChanged) {
    return { verdict: 'stale', reasons: ['inode-replaced'], detail: '文件已被替换（inode 与 ctime 同时变了）' }
  }

  if (
    observation.fingerprint.mtimeMs !== undefined &&
    current.mtimeMs !== undefined &&
    observation.fingerprint.mtimeMs !== current.mtimeMs
  ) {
    return {
      verdict: 'suspect',
      reasons: ['mtime-only'],
      detail: '修改时间变了但大小未变，不能排除内容被改过',
    }
  }

  return { verdict: 'fresh', reasons: [], detail: '' }
}

/**
 * 复查窗口里的观察。只返回**需要模型知道**的条目（fresh 不进提醒）。
 *
 * 同一对象只查一次：模型一个回合可能读了同一份文件三次，三次都 stat 是浪费。
 * 取最新那条观察判定（最旧的早已被同一对象合并掉）。
 */
export function recheckLedger(ledger: FreshnessLedger, opts: RecheckOptions): RecheckFinding[] {
  const now = opts.now ?? Date.now()
  const agedMs = opts.agedMs ?? DEFAULT_AGED_MS
  const findings: RecheckFinding[] = []

  for (const observation of ledger.observations) {
    if (opts.onlyPaths && !opts.onlyPaths.has(observation.absolutePath)) continue

    // aged / reused 是"指纹之外还想说的事"；narrow-view 只在**已经变了**的条目上
    // 追加说明（"你当时还只看了一窗"）—— 单独为"读了 100-150 行"刷提醒是噪音。
    const extra: FreshnessReason[] = []
    const aged = now - observation.observedAt > agedMs
    if (aged) extra.push('aged')
    if (observation.reusedAt !== undefined) extra.push('reused')

    let current: Fingerprint | null
    if (observation.kind === 'file') {
      const stat = opts.probe.stat(observation.absolutePath)
      current = stat ? fileFingerprint(stat) : null
    } else {
      const names = opts.probe.readdirNames(observation.absolutePath)
      current = names ? dirFingerprint(names) : null
    }

    const judged = classifyObservation(observation, current)
    if (judged.verdict === 'fresh') {
      if (extra.length === 0) continue
      findings.push({
        observation,
        verdict: 'fresh',
        reasons: extra,
        detail:
          observation.reusedAt !== undefined
            ? '这条结果是幂等账本复用的旧快照，不是本次执行的产出'
            : '很久没核对过（不代表变了）',
      })
      continue
    }
    if (observation.view) extra.push('narrow-view')
    findings.push({
      observation,
      verdict: judged.verdict,
      reasons: [...judged.reasons, ...extra],
      detail: observation.view ? `${judged.detail}（而且你当时只看了其中一窗）` : judged.detail,
    })
  }
  return findings
}

function roundLabel(observation: Observation, currentTurn: number): string {
  const delta = currentTurn - observation.turn
  if (delta <= 0) return '本轮'
  return `第 ${observation.turn} 轮，${delta} 轮前`
}

const TEXT = {
  header:
    '[结果时效] 你之前看过的对象，和当时不一样了。基于旧读数做的断言（行号、内容细节、"文件不存在"）可能已经失效：',
  footer:
    '处理方式：涉及上述对象的编辑，先重新读一次再改；不要拿旧行号/旧内容直接构造 old_string。',
  more: (n: number) => `（另有 ${n} 项同类，未逐条列出）`,
}

/**
 * 生成注入提醒。没有需要说的就返回 null —— **不许每轮都刷"都新鲜"**：
 * 那样每一轮都在烧上下文，换来的信息量为零。
 */
export function formatFreshnessNotice(
  findings: RecheckFinding[],
  currentTurn: number,
  opts: { max?: number } = {},
): string | null {
  if (findings.length === 0) return null
  const max = opts.max ?? 6
  const ordered = [...findings].sort((a, b) => b.observation.observedAt - a.observation.observedAt)
  const shown = ordered.slice(0, max)

  const lines = shown.map((finding) => {
    const obs = finding.observation
    const tag = obs.kind === 'dir' ? '目录' : '文件'
    return `- ${obs.displayPath}（${obs.toolName}，${roundLabel(obs, currentTurn)}，${tag}）：${finding.detail}`
  })
  if (ordered.length > shown.length) lines.push(TEXT.more(ordered.length - shown.length))

  return [`<system-reminder>`, TEXT.header, ...lines, TEXT.footer, `</system-reminder>`].join('\n')
}

/** 测试与基准用：直接从文件系统造一条观察（不走工具调用） */
export function observePath(
  ledger: FreshnessLedger,
  input: { kind: 'file' | 'dir'; displayPath: string; absolutePath: string; turn?: number; probe: FreshnessProbe; now?: number },
): Observation | null {
  let fingerprint: Fingerprint | null = null
  if (input.kind === 'file') {
    const stat = input.probe.stat(input.absolutePath)
    if (!stat) return null
    fingerprint = fileFingerprint(stat)
  } else {
    const names = input.probe.readdirNames(input.absolutePath)
    if (!names) return null
    fingerprint = dirFingerprint(names)
  }
  const observation: Observation = {
    id: ledger.nextId++,
    toolName: input.kind === 'file' ? 'read_file' : 'list_dir',
    kind: input.kind,
    displayPath: input.displayPath,
    absolutePath: input.absolutePath,
    turn: input.turn ?? 1,
    observedAt: input.now ?? Date.now(),
    fingerprint,
  }
  ledger.observations.push(observation)
  if (ledger.observations.length > ledger.limit) {
    ledger.observations.splice(0, ledger.observations.length - ledger.limit)
  }
  return observation
}

/** 给宿主的读数（可观测面）：窗口里各判定的条数 */
export function freshnessStats(findings: RecheckFinding[]): {
  stale: number
  suspect: number
  missing: number
  fresh: number
  total: number
} {
  const stats = { stale: 0, suspect: 0, missing: 0, fresh: 0, total: findings.length }
  for (const finding of findings) {
    stats[finding.verdict] += 1
  }
  return stats
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
