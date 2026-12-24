/**
 * /mcp/magpie/sessions — 本机会话 MCP（2026-12-22 第 264 批）。
 *
 * 对标 Magpie internal/gateway/sessions_mcp.go：
 * - 两个工具与 Magpie 同名：search_sessions / read_session；
 * - 数据来自本机 Coding Agent 会话文件，经 relay-magpie-session-content 解析与检索；
 * - 只读，不写盘、不外发；仅本机回环与完整权限网关 Key 可调用（复用统一来源门禁）。
 */
import {
  formatSessionSearchText,
  normalizeSessionAgent,
  readLocalSession,
  searchLocalSessions,
} from './relay-magpie-session-content.js'
import {
  isMcpRecord,
  negotiateMcpProtocolVersion,
  type StreamableMcpDispatchConfig,
  type StreamableMcpToolCallResult,
  type StreamableMcpToolDefinition,
} from '../utils/mcp-streamable.js'

export const MAGPIE_SESSIONS_SERVER_NAME = 'ihui-magpie-sessions'
export const MAGPIE_SESSIONS_SERVER_TITLE = 'IHUI AI 会话 MCP'
export const MAGPIE_SESSIONS_ENDPOINT = '/mcp/magpie/sessions'
const SERVER_VERSION = '1.0.0'
const SEARCH_MOST = 50
const READ_CHARS_DEFAULT = 32_000
const READ_CHARS_MOST = 200_000

function objectSchema(
  properties: Record<string, unknown>,
  required?: string[],
): Record<string, unknown> {
  return {
    type: 'object',
    properties,
    ...(required && required.length > 0 ? { required } : {}),
    additionalProperties: false,
  }
}

const READ_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

export const MAGPIE_SESSIONS_MCP_TOOLS: readonly StreamableMcpToolDefinition[] = [
  {
    name: 'search_sessions',
    title: '搜索本机会话',
    description:
      '搜索本机所有 Coding Agent（Claude Code、Codex、Pi、Oh My Pi、Gemini CLI、OpenCode、Cline、Qoder / Qoder CN、Droid（Factory）、Devin CLI、MiniMax Code（桌面端与 CLI）、ZCode（智谱）、Kiro Crew、Step Code、Alma、Cindy（含 Pi 子代理会话）、CatPaw（美团 CatPaw IDE）、LiveAgent、OpenMausBot、Hermes Agent（含 profiles 多档案与压缩摘要）、Antigravity CLI（agy）与 Antigravity 桌面端（stable / Insiders）、Dim alpha（dimcode.sqlite）、DeepSeek Harness（dsh，含旧版 JSONL、多帧 zstd 与 fork/seed）、Raft（raft，slock agents 内嵌 Pi 会话）、Grok Build（CLI 与桌面端，桌面端含原 Cursor 的代理宿主、IDE 与 CLI 会话）、Kimi Code、WorkBuddy / WorkBuddy AI / CodeBuddy Code）的历史会话：用户提问、Agent 回复以及工具调用与输出。用来找回之前的对话、决定或修复记录。一条消息或工具调用同时包含全部关键词才算命中；引号内短语必须连续出现。最新的会话排在前面，可用 read_session 读取完整会话。',
    inputSchema: objectSchema(
      {
        query: {
          type: 'string',
          description:
            '要查找的词；每个词都必须出现在同一条消息或工具调用里，用英文双引号包住短语表示连续匹配',
        },
        agent: {
          type: 'string',
          description:
            '只搜这个 Agent 的会话（id 或常用名：claude-code / claude、codex、pi、oh-my-pi / omp、raft / raft-computer、gemini-cli / gemini、opencode、cline、qoder / qoder-cli / qoder-cn、droid / factory、devin / devin-cli、minimax-code / minimax / minimax-cli、zcode / z-code / zcode-cli、kirocrew / kiro / kirocrew-cli、stepcode / step / step-code、alma / alma-chat、cindy / cindy-desktop、catpaw / catpaw-ide、liveagent / k-brain / liveagent-cli、openmausbot / mausbot、hermes / hermes-agent / hermes-cli、agy / antigravity-cli / antigravity、antigravity / antigravity-app / antigravity-ide、dim / dim-alpha / dim-code / dimcode、dsh / dsh-cli / deepseek-harness、grok / grok-cli、grok-build / grok-desktop / cursor / cursor-cli、kimi / kimi-code、workbuddy / workbuddy-ai / codebuddy）',
        },
        days: {
          type: 'integer',
          minimum: 1,
          description: '只搜最近这么多天内使用过的会话',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: SEARCH_MOST,
          default: 10,
          description: `最多返回多少个会话（1–${SEARCH_MOST}，默认 10）`,
        },
      },
      ['query'],
    ),
    annotations: READ_ANNOTATIONS,
  },
  {
    name: 'read_session',
    title: '读取会话',
    description:
      '把一条会话按文本读出来：用户提问、Agent 回复和工具调用（过长会截断）。用 from 从指定消息开始（0 是第一条）；不传 from 时用 find 定位到包含这些词的第一条消息并向前多带几条；full=true 时每条消息完整显示，否则单条超过 8000 字会截断。',
    inputSchema: objectSchema(
      {
        session: {
          type: 'string',
          description: '会话标识，格式为 search_sessions 返回的 agent:id',
        },
        find: {
          type: 'string',
          description: '可选：定位到包含这些词的第一条消息，并显示它前面几条',
        },
        from: {
          type: 'integer',
          minimum: 0,
          description: '可选：从第几条消息开始读取（0 是第一条）',
        },
        max_chars: {
          type: 'integer',
          minimum: 1000,
          maximum: READ_CHARS_MOST,
          default: READ_CHARS_DEFAULT,
          description: `本次最多返回多少字符（1000–${READ_CHARS_MOST}，默认 ${READ_CHARS_DEFAULT}）`,
        },
        full: {
          type: 'boolean',
          default: false,
          description: '是否完整显示每条消息（不按 8000 字截断）',
        },
      },
      ['session'],
    ),
    annotations: READ_ANNOTATIONS,
  },
]

export interface MagpieSessionsToolOutput {
  text: string
  data?: Record<string, unknown>
}

function argString(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function argInteger(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value)
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim())
  return undefined
}

function argBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  if (typeof value === 'string') {
    return ['true', '1', 'yes'].includes(value.trim().toLowerCase())
  }
  return false
}

export function runMagpieSessionsTool(
  name: string,
  args: Record<string, unknown>,
): MagpieSessionsToolOutput {
  switch (name) {
    case 'search_sessions': {
      const query = argString(args.query, 2000)
      const agentArg = argString(args.agent, 100)
      if (agentArg) normalizeSessionAgent(agentArg)
      const result = searchLocalSessions({
        query,
        ...(agentArg ? { agent: agentArg } : {}),
        ...(argInteger(args.days) !== undefined ? { days: argInteger(args.days) } : {}),
        ...(argInteger(args.limit) !== undefined ? { limit: argInteger(args.limit) } : {}),
      })
      const text = formatSessionSearchText(result)
      return {
        text,
        data: {
          query: result.query,
          terms: result.terms,
          ...(result.agent ? { agent: result.agent } : {}),
          hits: result.hits,
          total: result.total,
          scanned: result.scanned,
          truncated: result.truncated,
        },
      }
    }
    case 'read_session': {
      const session = argString(args.session, 1000)
      const find = argString(args.find, 2000)
      const from = argInteger(args.from)
      const maxChars = argInteger(args.max_chars)
      const full = argBoolean(args.full)
      const result = readLocalSession({
        session,
        ...(find ? { find } : {}),
        ...(from !== undefined ? { from } : {}),
        ...(maxChars !== undefined ? { maxChars } : {}),
        ...(full ? { full } : {}),
      })
      const { text, ...data } = result
      return { text, data: rawRecord(data) }
    }
    default:
      throw new Error(`未知工具：${name}`)
  }
}

function rawRecord(value: unknown): Record<string, unknown> {
  return isMcpRecord(value) ? value : {}
}

export function buildMagpieSessionsMcpDispatchConfig(): StreamableMcpDispatchConfig {
  return {
    tools: MAGPIE_SESSIONS_MCP_TOOLS,
    buildInitializeResult: (params) => {
      const p = isMcpRecord(params) ? params : {}
      return {
        protocolVersion: negotiateMcpProtocolVersion(p.protocolVersion),
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: MAGPIE_SESSIONS_SERVER_NAME,
          title: MAGPIE_SESSIONS_SERVER_TITLE,
          version: SERVER_VERSION,
        },
        instructions:
          '本机上所有 Coding Agent 的历史会话。可以用 search_sessions 找回之前的对话、决定或修复（不分 Agent），再用 read_session 读取命中的会话。只读，不会修改任何会话文件。',
      }
    },
    runTool: async (name, args): Promise<StreamableMcpToolCallResult> => {
      const out = runMagpieSessionsTool(name, args)
      return {
        content: [{ type: 'text', text: out.text }],
        ...(out.data ? { structuredContent: out.data } : {}),
      }
    },
  }
}

export function buildMagpieSessionsMcpServerCard(): Record<string, unknown> {
  return {
    name: MAGPIE_SESSIONS_SERVER_NAME,
    title: MAGPIE_SESSIONS_SERVER_TITLE,
    version: SERVER_VERSION,
    description:
      'IHUI AI 会话 MCP：只读检索本机 Coding Agent 的历史会话正文（search_sessions / read_session），支持 Claude Code、Codex、Pi、Oh My Pi、Gemini CLI、OpenCode、Cline、Qoder / Qoder CN、Droid（Factory）、Devin CLI、MiniMax Code（桌面端与 CLI）、ZCode（智谱）、Kiro Crew、Step Code、Alma、Cindy（含 Pi 子代理会话）、CatPaw（美团 CatPaw IDE）、LiveAgent、OpenMausBot、Hermes Agent（含 profiles 多档案与压缩摘要）、Antigravity CLI（agy）与 Antigravity 桌面端（stable / Insiders）、Dim alpha（dimcode.sqlite）、DeepSeek Harness（dsh，含旧版 JSONL、多帧 zstd 与 fork/seed）、Raft（raft，slock agents 内嵌 Pi 会话）、Grok Build（CLI 与桌面端，桌面端含原 Cursor 的代理宿主、IDE 与 CLI 会话）、Kimi Code、WorkBuddy（含 WorkBuddy AI 与 CodeBuddy Code）。',
    protocol: 'MCP Streamable HTTP（JSON-RPC 2.0，单响应 application/json）',
    transport: { type: 'streamable-http', method: 'POST', endpoint: MAGPIE_SESSIONS_ENDPOINT },
    auth: '仅本机回环请求；Authorization: Bearer <完整权限网关 API Key> + X-Api-Secret',
    tools: MAGPIE_SESSIONS_MCP_TOOLS.map((t) => ({
      name: t.name,
      title: t.title,
      description: t.description,
    })),
  }
}
