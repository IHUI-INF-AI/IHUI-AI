// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三方 hooks 配置的互操作层（第五十八轮）。
 *
 * 立因（真实对标，有官方文档为证）：
 *   · Cursor 官方文档 `cursor.com/docs/reference/third-party-hooks` 明写它能加载
 *     Claude Code 的 `.claude/settings.json`，并给了 8 条名称映射；
 *   · 同页对比表又明写 Claude Code **不加载** Cursor 的 hooks —「Does not load Cursor hooks」。
 *
 * 也就是说两家都是**单向往对方兼容**：Cursor 吃 Claude，Claude 不吃 Cursor。
 * 谁做双向兼容，谁的生态就更大。这一层就是那条双向兼容。
 *
 * 还有一件两家都没解决的问题：Cursor 文档自己承认「a machine with both configured
 * can deliver the same logical event twice」——同一台机器同时配 Cursor 与 Claude 时，
 * 同一个逻辑事件会跑两遍。这一层按 (事件, 命令, 工具谓词) 的内容哈希去重，两条都留第一条。
 *
 * 三条纪律：
 *   ① **认不出的事件要报，不能丢**。静默丢弃最坏：用户以为钩子生效了，实际没跑。
 *   ② **降级要写明理由**。Cursor 有 `beforeShellExecution`，我方没有 shell 专用前置事件，
 *      只能落到 `preToolCall` + `matchTool='Bash'`——这是降级，得让用户看见。
 *   ③ **单位不许拍脑袋**。Cursor / Claude 的 `timeout` 是**秒**，我方 `HookEntry.timeout`
 *      是**毫秒**（默认 10000）。这里只做换算，不改语义。
 */

import type { HookEntry, HooksConfig } from './index.js'

/** 配置来源形状 */
export type HooksConfigSource = 'cursor' | 'claude' | 'native' | 'unknown'

export interface DegradeNote {
  /** 原始事件名 */
  from: string
  /** 落到的本仓事件名（可能是 null=完全无法承载） */
  to: string | null
  /** 为什么降级 / 为什么不支持 */
  reason: string
  /**
   * 想拿到完整语义时应该配到哪个本仓事件（第五十九轮补）。
   * 例如 Cursor 的 `beforeShellExecution` 支持 allow|deny|**ask** 三态，而本仓
   * `preToolCall` 只有「阻断/放行」二态；`ask` 由 `permissionRequest` 承载
   * （`runPermissionRequest` 解析 deny/allow/ask/modify 四形状，多钩子取最保守者，
   * 调用点在 `tools/index.ts` 的工具执行前）。
   */
  suggestEvent?: string
  /** 本仓该事件能表达哪些裁决（如实写，不给用户假的期待） */
  expressible?: readonly string[]
  /**
   * 想拿到保真三态时该开的开关（第六十轮把它从"只有一句建议"落成可选路径）。
   * 有值 = 这一格存在一条更完整的落点，但要显式开；空 = 没有可选路径。
   */
  switchHint?: string
}

export interface NormalizeResult {
  config: HooksConfig
  source: HooksConfigSource
  /** 无法承载、被如实记录的事件（不静默丢弃） */
  unknownEvents: string[]
  /** 降级承载的事件（跑是跑了，但语义不完全等价） */
  degraded: DegradeNote[]
  /** 去重去掉的条目数 */
  duplicateRemoved: number
  /** 被判为不支持、跳过执行的条目数（如 type=prompt） */
  unsupportedEntries: number
}

interface RawHookEntry {
  command?: unknown
  type?: unknown
  timeout?: unknown
  matcher?: unknown
  failClosed?: unknown
  hooks?: unknown
}

const CLAUDE_TO_OURS: Record<string, string> = {
  PreToolUse: 'preToolCall',
  PostToolUse: 'postToolCall',
  UserPromptSubmit: 'userPromptSubmit',
  Stop: 'stop',
  SubagentStop: 'subagentStop',
  SessionStart: 'sessionStart',
  SessionEnd: 'sessionEnd',
  PreCompact: 'preCompact',
  Notification: 'notification',
  PermissionRequest: 'permissionRequest',
  Setup: 'setup',
  ConfigChange: 'configChange',
  FileChanged: 'fileChanged',
  CwdChanged: 'cwdChanged',
  InstructionsLoaded: 'instructionsLoaded',
  TeammateIdle: 'teammateIdle',
  Elicitation: 'elicitation',
  ElicitationResult: 'elicitationResult',
}

/** Cursor 原生事件名里，与本仓同名可直接承载的 */
const CURSOR_TO_OURS: Record<string, string> = {
  sessionStart: 'sessionStart',
  sessionEnd: 'sessionEnd',
  preToolUse: 'preToolCall',
  postToolUse: 'postToolCall',
  postToolUseFailure: 'postToolUseFailure',
  subagentStart: 'subagentStart',
  subagentStop: 'subagentStop',
  beforeSubmitPrompt: 'userPromptSubmit',
  preCompact: 'preCompact',
  stop: 'stop',
}

/** Cursor 有、本仓无专用事件 → 降级承载（带理由） */
const CURSOR_DEGRADE: Record<
  string,
  {
    to: string | null
    /** 显式开启保真三态时的落点（第六十轮）：比 `to` 表达更完整，但覆盖面更窄 */
    tripleStateTo?: string
    reason: string
    tripleReason?: string
    suggestEvent?: string
    expressible?: readonly string[]
    switchHint?: string
  }
> = {
  beforeShellExecution: {
    to: 'preToolCall',
    tripleStateTo: 'permissionRequest',
    reason:
      '本仓无 shell 专用前置事件，落到 preToolCall + matchTool=Bash；但 preToolCall 只有「阻断/放行」二态，Cursor 的三态 ask 在这一格表达不出来',
    tripleReason:
      '已选路到 permissionRequest：三态 allow/deny/ask 完整表达（其应答协议 permission 与 decision 双向兼容）。代价是覆盖面收窄——permissionRequest 只在确认窗前触发，被自动放行的调用不经过它',
    suggestEvent: 'permissionRequest',
    expressible: ['allow', 'deny'],
    switchHint: 'IHUI_HOOKS_CURSOR_TRIPLE=1',
  },
  afterShellExecution: {
    to: 'postToolCall',
    reason: '本仓无 shell 专用后置事件，落到 postToolCall + matchTool=Bash（后置只观察，无裁决）',
    expressible: ['observe'],
  },
  beforeMCPExecution: {
    to: 'preToolCall',
    tripleStateTo: 'permissionRequest',
    reason:
      '本仓无 MCP 专用前置事件，落到 preToolCall + matchTool=mcp:*；三态 ask 同样表达不出来',
    tripleReason:
      '已选路到 permissionRequest：三态 allow/deny/ask 完整表达（其应答协议 permission 与 decision 双向兼容）。代价同上——只在确认窗前触发',
    suggestEvent: 'permissionRequest',
    expressible: ['allow', 'deny'],
    switchHint: 'IHUI_HOOKS_CURSOR_TRIPLE=1',
  },
  afterMCPExecution: {
    to: 'postToolCall',
    reason: '本仓无 MCP 专用后置事件，落到 postToolCall + matchTool=mcp:*（后置只观察，无裁决）',
    expressible: ['observe'],
  },
  beforeReadFile: {
    to: 'preToolCall',
    reason: '本仓无读文件前置事件，落到 preToolCall + matchTool=Read（allow/deny 二态够用）',
    expressible: ['allow', 'deny'],
  },
  afterFileEdit: {
    to: 'postToolCall',
    reason: '本仓无编辑后置事件，落到 postToolCall + matchTool=Edit（后置只观察，无裁决）',
    expressible: ['observe'],
  },
  afterAgentResponse: {
    to: 'turnEnd',
    reason: '本仓按轮收口，落到 turnEnd；语义是"一轮结束"而非"一次回复"，粒度更粗',
    expressible: ['observe'],
  },
  afterAgentThought: {
    to: null,
    reason: '本仓无"思考流"事件，且 turnStart 在思考开始时就触发，语义不等价',
  },
  beforeTabFileRead: { to: null, reason: '本仓无 Tab 内联补全场景' },
  afterTabFileEdit: { to: null, reason: '本仓无 Tab 内联补全场景' },
  workspaceOpen: { to: null, reason: '本仓无工作区打开事件（sessionStart 语义是会话不是工作区）' },
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** 从形状判来源：Claude 用 PascalCase 事件名、Cursor 用 camelCase 且顶层有 version */
export function detectSource(raw: unknown): HooksConfigSource {
  if (!isObject(raw)) return 'unknown'
  const hooks = raw.hooks
  if (!isObject(hooks)) return 'unknown'
  const keys = Object.keys(hooks)
  if (keys.length === 0) return 'unknown'
  if ('version' in raw) return 'cursor'
  const pascal = keys.filter((k) => /^[A-Z]/.test(k))
  if (pascal.length > 0 && pascal.length >= keys.length / 2) return 'claude'
  return 'native'
}

/** 统一成我方 HookEntry；timeout 由秒换算成毫秒 */
function toEntry(def: RawHookEntry, fallbackName: string, matchTool?: string): HookEntry | null {
  const type = typeof def.type === 'string' ? def.type : 'command'
  if (type !== 'command') return null // prompt / http / mcp 等形态本仓不执行，按不支持计入
  const command = typeof def.command === 'string' ? def.command.trim() : ''
  if (!command) return null
  const entry: HookEntry = { name: fallbackName, command }
  if (typeof def.timeout === 'number' && def.timeout > 0) {
    // Cursor / Claude 的 timeout 是秒；本仓是毫秒
    entry.timeout = Math.round(def.timeout * 1000)
  }
  if (typeof def.failClosed === 'boolean' && def.failClosed) entry.blockOnError = true
  if (matchTool) entry.matchTool = matchTool
  return entry
}

/** 展开一个事件下的原始条目（兼容 {command}/{hooks:[...]} 两种写法） */
function expandDefs(raw: unknown): RawHookEntry[] {
  if (!Array.isArray(raw)) return []
  const out: RawHookEntry[] = []
  for (const item of raw) {
    if (!isObject(item)) continue
    if (Array.isArray(item.hooks)) {
      for (const inner of item.hooks) if (isObject(inner)) out.push(inner as RawHookEntry)
    } else if (typeof item.command === 'string') {
      out.push(item as RawHookEntry)
    }
  }
  return out
}

/** 每条钩子的内容指纹（去重键）：事件 + 命令 + 工具谓词 */
function fingerprint(event: string, entry: HookEntry): string {
  return `${event}\u0000${entry.command ?? ''}\u0000${entry.matchTool ?? ''}`
}

export interface NormalizeOptions {
  /**
   * 把 Cursor 的三态前置事件（`beforeShellExecution` / `beforeMCPExecution`）落到
   * `permissionRequest`，换取 allow/deny/ask 完整表达（第六十轮）。
   *
   * **默认关，不是懒**：这两个事件的覆盖面不一样——`preToolCall` 在**每次**工具调用前
   * 触发，`permissionRequest` 只在**确认窗**前触发。默默换落点会让"被自动放行"的那部分
   * 调用不再经过钩子，等于用一个看不见的漏覆盖换一个看得见的三态。要开必须显式声明。
   */
  cursorTripleState?: boolean
}

/**
 * 把任意来源的 hooks 配置归一到本仓 `HooksConfig`。
 * 纯函数：不改入参、不碰磁盘、可重放。
 */
export function normalizeHooksConfig(
  raw: unknown,
  sourceHint?: HooksConfigSource,
  options?: NormalizeOptions,
): NormalizeResult {
  const result: NormalizeResult = {
    config: {},
    source: sourceHint ?? detectSource(raw),
    unknownEvents: [],
    degraded: [],
    duplicateRemoved: 0,
    unsupportedEntries: 0,
  }
  if (!isObject(raw)) return result
  const hooks = isObject(raw.hooks) ? raw.hooks : raw

  const seen = new Set<string>()
  for (const [rawEvent, rawDefs] of Object.entries(hooks)) {
    if (!Array.isArray(rawDefs)) continue
    let target: string | null = null
    let degradeReason: string | null = null
    let degradeMeta: { suggestEvent?: string; expressible?: readonly string[]; switchHint?: string } | null = null
    let forcedMatch: string | undefined

    if (CLAUDE_TO_OURS[rawEvent]) {
      target = CLAUDE_TO_OURS[rawEvent] as string
    } else if (CURSOR_TO_OURS[rawEvent]) {
      target = CURSOR_TO_OURS[rawEvent] as string
    } else if (CURSOR_DEGRADE[rawEvent]) {
      const d = CURSOR_DEGRADE[rawEvent] as {
        to: string | null
        tripleStateTo?: string
        reason: string
        tripleReason?: string
        suggestEvent?: string
        expressible?: readonly string[]
        switchHint?: string
      }
      const useTriple = options?.cursorTripleState === true && typeof d.tripleStateTo === 'string'
      target = useTriple ? (d.tripleStateTo as string) : d.to
      degradeReason = useTriple ? (d.tripleReason ?? d.reason) : d.reason
      degradeMeta = {
        suggestEvent: d.suggestEvent,
        expressible: d.expressible,
        switchHint: d.switchHint,
      }
      if (rawEvent === 'beforeShellExecution' || rawEvent === 'afterShellExecution') forcedMatch = 'Bash'
      if (rawEvent === 'beforeMCPExecution' || rawEvent === 'afterMCPExecution') forcedMatch = 'mcp:*'
      if (rawEvent === 'beforeReadFile') forcedMatch = 'Read'
      if (rawEvent === 'afterFileEdit') forcedMatch = 'Edit'
    } else if ((raw as Record<string, unknown>).version !== undefined) {
      // 带 version 说明是 Cursor 形状，未知事件如实记
      target = null
    } else {
      target = null
    }

    if (target === null) {
      result.unknownEvents.push(rawEvent)
      continue
    }
    if (degradeReason) {
      result.degraded.push({
        from: rawEvent,
        to: target,
        reason: degradeReason,
        ...(degradeMeta?.suggestEvent ? { suggestEvent: degradeMeta.suggestEvent } : {}),
        ...(degradeMeta?.expressible ? { expressible: degradeMeta.expressible } : {}),
        ...(degradeMeta?.switchHint && !options?.cursorTripleState ? { switchHint: degradeMeta.switchHint } : {}),
      })
    }

    const defs = expandDefs(rawDefs)
    for (const def of defs) {
      const entry = toEntry(def, `${rawEvent}→${target}`, forcedMatch)
      if (!entry) {
        result.unsupportedEntries += 1
        continue
      }
      const key = fingerprint(target, entry)
      if (seen.has(key)) {
        result.duplicateRemoved += 1
        continue
      }
      seen.add(key)
      const bucket = (result.config as Record<string, HookEntry[]>)[target]
      if (bucket) bucket.push(entry)
      else (result.config as Record<string, HookEntry[]>)[target] = [entry]
    }
  }
  return result
}

/** 合并多份归一结果（用于 Cursor + Claude 同机场景），按键拼接、按内容去重 */
export function mergeNormalized(parts: NormalizeResult[]): NormalizeResult {
  const merged: NormalizeResult = {
    config: {},
    source: 'native',
    unknownEvents: [],
    degraded: [],
    duplicateRemoved: 0,
    unsupportedEntries: 0,
  }
  const seen = new Set<string>()
  for (const part of parts) {
    merged.duplicateRemoved += part.duplicateRemoved
    merged.unsupportedEntries += part.unsupportedEntries
    for (const u of part.unknownEvents) if (!merged.unknownEvents.includes(u)) merged.unknownEvents.push(u)
    for (const d of part.degraded) {
      if (!merged.degraded.some((x) => x.from === d.from && x.to === d.to)) merged.degraded.push(d)
    }
    for (const [event, entries] of Object.entries(part.config)) {
      for (const entry of entries ?? []) {
        const key = fingerprint(event, entry)
        if (seen.has(key)) {
          merged.duplicateRemoved += 1
          continue
        }
        seen.add(key)
        const bucket = (merged.config as Record<string, HookEntry[]>)[event]
        if (bucket) bucket.push(entry)
        else (merged.config as Record<string, HookEntry[]>)[event] = [entry]
      }
    }
  }
  return merged
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
