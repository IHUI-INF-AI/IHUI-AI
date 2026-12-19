// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具调用的幂等与断点续跑（第三十九轮）。
 *
 * 要解决的问题：agent 回合是"至少一次"的。流断了客户端重连、上游超时重试、
 * 模型自己把同一条调用发两遍 —— 三种都会让同一次 `write_file` / `edit_file` /
 * `git push` 真的执行第二遍。对标产品到这里基本都是整轮重来，副作用跟着重放。
 *
 * 判据分两层，正是 `ParsedToolCall.id` 注释里说的"幂等双键"：
 *
 *   ① **调用 id**：`tool_call id` 是上游给的、跨重试不变的那把钥匙。同 id 同回合
 *      再来一次，必须是同一次调用 —— 有结果就复用，还在跑就等同一个 promise。
 *   ② **参数指纹**：正则解析出的旧式调用没有 id，跨回合重连时上游也会给新 id。
 *      此时用"回合 + 工具名 + 归一化参数 SHA"兜底。归一化只压键序/空白，
 *      不动任何值 —— 值不同就是不同调用，绝不按相似度猜。
 *
 * 三条硬边界（缺一条就会变成"静默吞掉一次真实操作"）：
 *
 *   - **只对写类工具做参数指纹复用**。读工具重跑一次比读一份过期缓存便宜，也不会
 *     掩盖世界已经变了这件事。
 *   - **危险工具只认 id，且只复用"已完成"的结果**。带 id 的记录卡在 running
 *     （进程死在执行中途）时，副作用状态不可知 —— 返回 `SIDE_EFFECT_UNCERTAIN`
 *     交给宿主决定，不替它猜。
 *   - **失败不复用**。失败是"这次没成"，重试是用户/模型的合法意图。
 *
 * 落盘是 best-effort：账本读写失败一律不改执行结果（把幂等层变成新的故障源，
 * 比没有幂等更坏）。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { createHash, randomUUID } from 'node:crypto'
import * as fs from 'node:fs'
import * as path from 'node:path'

import type { ToolResult } from './index.js'
import { getTool } from './index.js'
import type { ParsedToolCall, ToolContext } from './index.js'
import type { ToolExecutor } from './tool-executor.js'

export type ToolDanger = 'read' | 'write' | 'dangerous'

/** 账本里的一格。key 是主键；两条钥匙指向同一格靠 `keys` 数组。 */
export interface ReplayLedgerEntry {
  key: string
  tool: string
  danger: ToolDanger
  /** 参数的稳定摘要：跨 id 复用靠它，不靠从 key 里切字符串 */
  fingerprint: string
  /** 会话身份。参数指纹复用只在同一个会话内成立 —— 不同会话的同名同参调用是两件事 */
  scope: string
  status: 'running' | 'done'
  startAt: number
  finishAt?: number
  /** 进程身份：同进程在飞可以等 promise，跨进程只能看盘上的 running */
  pid: string
  /** 结果快照；只对 done 有效 */
  result?: StoredResult
}

interface StoredResult {
  success: boolean
  output: string
  error?: string
  errorType?: string
  /** 输出被截断到上限时为 true —— 复用方必须知道这不是完整结果 */
  truncated?: boolean
}

export interface ReplayReuse {
  key: string
  tool: string
  /** 命中的是哪把钥匙：id 还是参数指纹 */
  by: 'id' | 'args'
  /** 原结果的完成时间 */
  at: number
  truncated: boolean
}

export interface ReplayOptions {
  /** 账本目录；缺省 `<workspace>/.ihui-agent/state` */
  stateDir?: string
  /** 复用窗口（毫秒）。过期记录不再复用，但也不立刻删 */
  ttlMs?: number
  /**
   * 参数指纹复用的独立窗口（毫秒），缺省 2 分钟。
   * 比 id 复用的窗口短得多：id 是"同一次调用重试"，参数指纹是"跨回合重连"，
   * 后者窗口开太大等于把其间任何外部改动当成没发生。
   */
  argsTtlMs?: number
  /** 账本最多保留多少格（超出按 startAt 淘汰最旧） */
  maxEntries?: number
  /** 单条输出快照上限（字符），超出记 truncated */
  maxStoredOutput?: number
  /** 关掉参数指纹复用，只留 id 复用（排查用） */
  argsDedupe?: boolean
  /** 注入时钟，测试用 */
  now?: () => number
  /** 注入危险级别解析（测试不想拉整张工具注册表时用） */
  resolveDanger?: (tool: string) => ToolDanger | undefined
}

const DEFAULT_TTL_MS = 10 * 60 * 1000
const DEFAULT_ARGS_TTL_MS = 2 * 60 * 1000
const DEFAULT_MAX_ENTRIES = 200
const DEFAULT_MAX_OUTPUT = 64 * 1024

/**
 * 归一化参数：递归按键名排序，数组保持顺序（顺序是语义的一部分）。
 * 只压"同一次调用的不同写法"，不压值本身。
 */
export function canonicalizeToolArgs(value: unknown): string {
  const canon = (v: unknown): unknown => {
    if (v === null || typeof v !== 'object') return v
    if (Array.isArray(v)) return v.map(canon)
    const src = v as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const k of Object.keys(src).sort()) out[k] = canon(src[k])
    return out
  }
  return JSON.stringify(canon(value ?? {}))
}

/** 参数指纹：调用参数的稳定摘要（约定 16 位十六进制）。 */
export function fingerprintToolArgs(args: unknown): string {
  return createHash('sha256').update(canonicalizeToolArgs(args)).digest('hex').slice(0, 16)
}

/**
 * 主键。`scope` 是回合/会话身份 —— 不同回合的同名同参调用是两次真实意图，
 * 不能跨回合按参数指纹合并（那一层由调用方按 TTL 决定，不在这里）。
 */
export function toolCallKey(input: {
  scope: string
  tool: string
  toolCallId?: string
  args: unknown
}): { key: string; by: 'id' | 'args' } {
  const fingerprint = fingerprintToolArgs(input.args)
  if (input.toolCallId && input.toolCallId.length > 0) {
    // id 也带指纹：同一个 id 换了参数就是另一件事（模型改一个参数重发是常态），
    // 不能拿上一次的结果回它。
    return { key: `id:${input.scope}:${input.toolCallId}:${fingerprint}`, by: 'id' }
  }
  return { key: `args:${input.scope}:${input.tool}:${fingerprint}`, by: 'args' }
}

function isDanger(v: string | undefined): ToolDanger {
  if (v === 'read' || v === 'write' || v === 'dangerous') return v
  return 'write'
}

/** 账本：内存 + best-effort 落盘。落盘失败不影响执行。 */
class ReplayLedger {
  private readonly file: string
  private readonly ttlMs: number
  private readonly argsTtlMs: number
  private readonly maxEntries: number
  private readonly maxOutput: number
  private readonly nowMs: () => number
  private entries = new Map<string, ReplayLedgerEntry>()
  private loaded = false

  constructor(opts: ReplayOptions = {}) {
    const dir = opts.stateDir ?? path.join(process.cwd(), '.ihui-agent', 'state')
    this.file = path.join(dir, 'tool-replay.json')
    this.ttlMs = opts.ttlMs ?? DEFAULT_TTL_MS
    this.argsTtlMs = opts.argsTtlMs ?? DEFAULT_ARGS_TTL_MS
    this.maxEntries = opts.maxEntries ?? DEFAULT_MAX_ENTRIES
    this.maxOutput = opts.maxStoredOutput ?? DEFAULT_MAX_OUTPUT
    this.nowMs = opts.now ?? (() => Date.now())
  }

  private load(): void {
    if (this.loaded) return
    this.loaded = true
    try {
      const raw = fs.readFileSync(this.file, 'utf8')
      const parsed: unknown = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object') return
      const list = (parsed as { entries?: unknown }).entries
      if (!Array.isArray(list)) return
      for (const item of list) {
        if (!item || typeof item !== 'object') continue
        const e = item as ReplayLedgerEntry
        if (typeof e.key !== 'string' || typeof e.tool !== 'string') continue
        if (e.status !== 'running' && e.status !== 'done') continue
        this.entries.set(e.key, e)
      }
    } catch {
      // 账本不存在/坏掉/无权限：按空账本走，执行不受影响
    }
  }

  private persist(): void {
    try {
      const dir = path.dirname(this.file)
      fs.mkdirSync(dir, { recursive: true })
      const tmp = `${this.file}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, entries: [...this.entries.values()] }), 'utf8')
      fs.renameSync(tmp, this.file)
    } catch {
      // best-effort：落盘失败不改变任何执行语义
    }
  }

  get(key: string): ReplayLedgerEntry | undefined {
    this.load()
    return this.entries.get(key)
  }

  /** 同工具 + 同参数指纹的既有成功记录（跨回合重连用） */
  findReusableByArgs(
    tool: string,
    fingerprint: string,
    danger: ToolDanger,
    scope: string,
  ): ReplayLedgerEntry | undefined {
    this.load()
    const now = this.nowMs()
    let best: ReplayLedgerEntry | undefined
    for (const e of this.entries.values()) {
      if (e.tool !== tool || e.danger !== danger || e.status !== 'done' || !e.result?.success) continue
      if (e.fingerprint !== fingerprint) continue
      if (e.scope !== scope) continue
      if (now - (e.finishAt ?? e.startAt) > this.argsTtlMs) continue
      if (!best || (e.finishAt ?? e.startAt) > (best.finishAt ?? best.startAt)) best = e
    }
    return best
  }

  markRunning(key: string, tool: string, danger: ToolDanger, fingerprint: string, scope: string): void {
    this.load()
    this.entries.set(key, {
      key,
      tool,
      danger,
      fingerprint,
      scope,
      status: 'running',
      startAt: this.nowMs(),
      pid: `${process.pid}`,
    })
    this.evict()
    this.persist()
  }

  markDone(
    key: string,
    tool: string,
    danger: ToolDanger,
    fingerprint: string,
    scope: string,
    result: ToolResult,
    startedAt: number,
  ): void {
    this.load()
    const stored: StoredResult = {
      success: result.success,
      output: result.output.slice(0, this.maxOutput),
      ...(result.error === undefined ? {} : { error: result.error }),
      ...(result.errorType === undefined ? {} : { errorType: result.errorType }),
      ...(result.output.length > this.maxOutput ? { truncated: true } : {}),
    }
    this.entries.set(key, {
      key,
      tool,
      danger,
      fingerprint,
      scope,
      status: 'done',
      startAt: startedAt,
      finishAt: this.nowMs(),
      pid: `${process.pid}`,
      result: stored,
    })
    this.evict()
    this.persist()
  }

  /** 过期读数：只用于"这条记录还能不能复用"，不删数据 */
  isFresh(entry: ReplayLedgerEntry): boolean {
    return this.nowMs() - (entry.finishAt ?? entry.startAt) <= this.ttlMs
  }

  private evict(): void {
    if (this.entries.size <= this.maxEntries) return
    const sorted = [...this.entries.values()].sort((a, b) => a.startAt - b.startAt)
    const drop = sorted.slice(0, this.entries.size - this.maxEntries)
    for (const e of drop) this.entries.delete(e.key)
  }
}

/** 同进程在飞：同 id 的第二条调用等同一个 promise，不重复执行。 */
const inflight = new Map<string, Promise<ToolResult>>()

function toReplayResult(entry: ReplayLedgerEntry, reuse: ReplayReuse): ToolResult {
  const stored = entry.result
  return {
    success: stored?.success ?? true,
    output: stored?.output ?? '',
    ...(stored?.error === undefined ? {} : { error: stored.error }),
    ...(stored?.errorType === undefined ? {} : { errorType: stored.errorType }),
    replayed: reuse,
  }
}

/**
 * 把执行器包一层幂等/续跑。只换"这条调用要不要真的执行"，
 * 其余（权限、超时、钩子、审计）仍走内层，逐字不变。
 */
export function createReplayToolExecutor(inner: ToolExecutor, options: ReplayOptions = {}): ToolExecutor {
  const ledger = new ReplayLedger(options)
  const argsDedupe = options.argsDedupe ?? true

  return {
    kind: inner.kind,
    async execute(call: ParsedToolCall, ctx: ToolContext): Promise<ToolResult> {
      const tool = getTool(call.name)
      const danger: ToolDanger =
        options.resolveDanger === undefined
          ? isDanger(tool?.dangerLevel)
          : options.resolveDanger(call.name) ?? 'write'
      // 能力模式白名单在别处是硬闸；这里不替它放行 —— 想复用也必须先合规。
      if (ctx.allowedToolNames) {
        const canonical = tool?.name ?? call.name
        if (!ctx.allowedToolNames.has(canonical)) return inner.execute(call, ctx)
      }
      const sessionScope = ctx.readFileStateKey
      const scope = ctx.turnId ?? sessionScope ?? `pid:${process.pid}`
      const primary = toolCallKey({ scope, tool: call.name, toolCallId: call.id, args: call.arguments })
      const fingerprint = fingerprintToolArgs(call.arguments)
      // 读工具一律重跑：读一份过期缓存比再读一次更危险，也省不下什么。
      if (danger === 'read') return inner.execute(call, ctx)

      // ① 同 id：先看盘上有没有已完成的结果
      const existing = ledger.get(primary.key)
      if (existing && existing.status === 'done' && existing.result?.success && ledger.isFresh(existing)) {
        return toReplayResult(existing, {
          key: existing.key,
          tool: existing.tool,
          by: primary.by,
          at: existing.finishAt ?? existing.startAt,
          truncated: existing.result.truncated === true,
        })
      }
      // ② 同 id 正在飞
      const running = inflight.get(primary.key)
      if (running) {
        const result = await running
        return { ...result, replayed: { key: primary.key, tool: call.name, by: primary.by, at: Date.now(), truncated: false } }
      }
      // ③ 盘上 running 但本进程没在飞 ⇒ 上一次进程死在执行中途
      if (existing && existing.status === 'running' && existing.pid !== `${process.pid}`) {
        if (danger === 'dangerous') {
          return {
            success: false,
            output: '',
            error:
              `工具 ${call.name} 上一次执行在进程中断时尚未落定（key=${primary.key}），` +
              `副作用状态不可知。本条没有再次执行；如需重试请显式发起新调用。`,
            errorType: 'SIDE_EFFECT_UNCERTAIN',
          }
        }
        // 写类工具本身幂等（原子写/改名），重放一次比停在这里安全
      }
      // ④ 参数指纹跨回合复用：只对写类工具，只认成功结果，且**只在本会话内**成立。
      //    没有会话身份（嵌入式调用/一次性 run）不做这一层 —— 那种场景下同名同参
      //    很可能就是两次真实意图，按指纹合并等于替用户省掉一次写。
      if (argsDedupe && danger === 'write' && sessionScope !== undefined && sessionScope.length > 0) {
        const hit = ledger.findReusableByArgs(call.name, fingerprint, danger, sessionScope)
        if (hit?.result?.success && hit.key !== primary.key) {
          return toReplayResult(hit, {
            key: hit.key,
            tool: hit.tool,
            by: 'args',
            at: hit.finishAt ?? hit.startAt,
            truncated: hit.result.truncated === true,
          })
        }
      }

      const startedAt = Date.now()
      ledger.markRunning(primary.key, call.name, danger, fingerprint, sessionScope ?? '')
      const task = (async () => {
        try {
          const result = await inner.execute(call, ctx)
          ledger.markDone(primary.key, call.name, danger, fingerprint, sessionScope ?? '', result, startedAt)
          return result
        } catch (error) {
          // 抛错也是"这次没成"，落一格失败记录，绝不被任何后续调用复用
          ledger.markDone(
            primary.key,
            call.name,
            danger,
            fingerprint,
            sessionScope ?? '',
            {
              success: false,
              output: '',
              error: errorMessage(error),
              errorType: 'exception',
            },
            startedAt,
          )
          throw error
        }
      })()
      inflight.set(primary.key, task)
      try {
        return await task
      } finally {
        inflight.delete(primary.key)
      }
    },
    ...(inner.dispose === undefined ? {} : { dispose: () => inner.dispose!() }),
  }
}

export interface ReplayReceipt {
  key: string
  tool: string
  status: 'running' | 'done'
  at: number
  success?: boolean
}

/** 读账本（宿主展示"这一轮哪些调用是复用的"用）。 */
export function readReplayReceipts(stateDir: string, limit = 20): ReplayReceipt[] {
  try {
    const raw = fs.readFileSync(path.join(stateDir, 'tool-replay.json'), 'utf8')
    const parsed = JSON.parse(raw) as { entries?: ReplayLedgerEntry[] }
    const list = Array.isArray(parsed.entries) ? parsed.entries : []
    return list
      .slice()
      .sort((a, b) => b.startAt - a.startAt)
      .slice(0, limit)
      .map((e) => ({
        key: e.key,
        tool: e.tool,
        status: e.status,
        at: e.finishAt ?? e.startAt,
        ...(e.result === undefined ? {} : { success: e.result.success }),
      }))
  } catch {
    return []
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
