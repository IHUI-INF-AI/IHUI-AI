/**
 * /mcp/magpie/mailbox — 本机 Agent 信箱 MCP（2026-12-23 第 299 批）。
 *
 * 对标 Magpie internal/gateway/mailbox_mcp.go：
 * - 四个工具同名：list_channels / post / read / wait；
 * - 频道存储与分页复用 relay-magpie-mailbox，不复制第二套存储；
 * - 只回应本机回环 Agent，要求完整权限网关 Key（路由层负责门禁）。
 */
import {
  isMcpRecord,
  negotiateMcpProtocolVersion,
  type StreamableMcpDispatchConfig,
  type StreamableMcpToolCallResult,
  type StreamableMcpToolDefinition,
} from '../utils/mcp-streamable.js'
import {
  listMailboxChannels,
  mailboxFrom,
  postMailboxMessage,
  readMailboxChannel,
  waitMailboxChannel,
  type MailboxChannel,
  type MailboxMessage,
  type MailboxPage,
} from './relay-magpie-mailbox.js'

export const MAGPIE_MAILBOX_ENDPOINT = '/mcp/magpie/mailbox'
export const MAGPIE_MAILBOX_SERVER_NAME = 'ihui-magpie-mailbox'
export const MAGPIE_MAILBOX_SERVER_TITLE = 'IHUI AI 本机 Agent 信箱'
const SERVER_VERSION = '1.0.0'

export interface MailboxCaller {
  agent?: string
  folder?: string
}

const channelSchema = {
  type: 'string',
  description: '频道名：小写字母、数字、- 和 _（如 "build"、"release-1-2"）',
}
const cursorSchema = {
  type: 'integer',
  minimum: 0,
  description: 'read 或 wait 返回的 next 游标：只读取该游标之后的消息',
}
const limitSchema = { type: 'integer', minimum: 1, maximum: 200, default: 50 }

export const MAGPIE_MAILBOX_MCP_TOOLS: readonly StreamableMcpToolDefinition[] = [
  {
    name: 'list_channels',
    title: '列出频道',
    description:
      '列出本机 Agent 信箱的全部频道（Claude Code、Codex、OpenCode 等任意 Agent 共用）：每个频道的名称、保留消息数、最后一条消息的 id/时间/发送者。最近有发言的频道排在最前。',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'post',
    title: '发消息到频道',
    description:
      '向信箱频道发一条消息，供其他协作 Agent 读取：你接手了什么、完成了什么、提问或回答。第一次发帖会创建频道。消息会记录发送者的 Agent、工作目录与时间；可选 as 给自己起角色名。返回消息 id，可用于 reply_to。正文上限 16KB，更长请写文件后发路径。',
    inputSchema: {
      type: 'object',
      properties: {
        channel: channelSchema,
        text: { type: 'string', description: '消息正文' },
        reply_to: { type: 'integer', minimum: 1, description: '本频道中要回复的消息 id' },
        as: { type: 'string', description: '本次工作中的角色名，如 "planner"、"reviewer"' },
      },
      required: ['channel', 'text'],
    },
  },
  {
    name: 'read',
    title: '读取频道',
    description:
      '按从旧到新顺序读取频道消息：传 since 时读取该游标之后的消息，不传时读取最近若干条。返回 next（下次作为 since 的游标）以及是否还有更多。发帖前请先读频道了解其他人说过什么。',
    inputSchema: {
      type: 'object',
      properties: { channel: channelSchema, since: cursorSchema, limit: limitSchema },
      required: ['channel'],
    },
  },
  {
    name: 'wait',
    title: '等待新消息',
    description:
      '等待频道中 since 之后的新消息，有消息时立即返回（格式同 read）；不传 since 时等待下一条新帖。超时秒数默认 30、最大 300，超时无消息时返回 next 供再次等待。',
    inputSchema: {
      type: 'object',
      properties: {
        channel: channelSchema,
        since: cursorSchema,
        timeout: {
          type: 'integer',
          minimum: 1,
          maximum: 300,
          default: 30,
          description: '等待秒数（默认 30，最大 300）',
        },
        limit: limitSchema,
      },
      required: ['channel'],
    },
  },
]

function flexInt(value: unknown, label: string): number | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value)
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim())
  throw new Error(`${label} must be an integer`)
}

function argString(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new Error(`${label} must be a string`)
  return value
}

function formatChannels(cs: MailboxChannel[]): string {
  if (cs.length === 0) return 'No channels yet: a post to one begins it.'
  return cs
    .map(
      (c) =>
        `${c.name}: ${c.messages} messages, last ${c.last_id}${c.last ? ` by ${c.last_from} at ${c.last}` : ''}`,
    )
    .join('\n')
}

function formatPage(channel: string, p: MailboxPage, waited: boolean): string {
  const lines: string[] = []
  if (p.restarted) {
    lines.push(
      `The cursor was past ${channel}'s last message: the channel was begun again, and is read from its start.`,
    )
  }
  if (p.dropped) {
    lines.push(
      `${p.dropped} messages after the cursor were let go before they were read: a channel keeps its last 500.`,
    )
  }
  if (p.messages.length === 0) {
    lines.push(
      waited
        ? `No new message in ${channel} yet. Wait again from since ${p.next}.`
        : `No messages in ${channel} after ${p.next}.`,
    )
    return lines.join('\n')
  }
  for (const m of p.messages) {
    let head = `[${m.id}] ${mailboxFrom(m)}, ${m.at}`
    if (m.folder) head += `, in ${m.folder.split(/[\\/]/).filter(Boolean).pop() ?? m.folder}`
    if (m.reply_to) head += `, replying to [${m.reply_to}]`
    lines.push(`${head}:\n${m.text}`)
  }
  lines.push((p.more ? 'More are there already: ' : 'Then: ') + `read on from since ${p.next}.`)
  return lines.join('\n\n')
}

function fail(text: string): StreamableMcpToolCallResult {
  return { content: [{ type: 'text', text }], isError: true }
}

function ok(text: string, data: Record<string, unknown>): StreamableMcpToolCallResult {
  return { content: [{ type: 'text', text }], structuredContent: data }
}

export async function runMagpieMailboxTool(
  name: string,
  args: Record<string, unknown>,
  caller: MailboxCaller = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<StreamableMcpToolCallResult> {
  try {
    if (name === 'list_channels') {
      const channels = await listMailboxChannels(env)
      return ok(formatChannels(channels), { channels })
    }
    if (name === 'post') {
      const channel = argString(args.channel, 'channel')
      const text = argString(args.text, 'text')
      const as = args.as === undefined ? undefined : argString(args.as, 'as')
      const replyTo = flexInt(args.reply_to, 'reply_to')
      const msg: MailboxMessage = await postMailboxMessage(
        { channel, text, as, replyTo, agent: caller.agent, folder: caller.folder },
        env,
      )
      const chName = channel.trim().replace(/^#/, '').toLowerCase()
      return ok(
        `Posted to ${chName} as ${mailboxFrom(msg)}: message ${msg.id}. Read on, or wait for an answer, from since ${msg.id}.`,
        { channel: chName, message: msg },
      )
    }
    if (name === 'read' || name === 'wait') {
      const channel = argString(args.channel, 'channel')
      const since = flexInt(args.since, 'since') ?? -1
      const limit = flexInt(args.limit, 'limit')
      let res: { name: string; page: MailboxPage }
      if (name === 'read') {
        res = await readMailboxChannel(channel, since, limit, env)
      } else {
        const timeout = flexInt(args.timeout, 'timeout')
        res = await waitMailboxChannel(channel, since, limit, timeout, env)
      }
      return ok(formatPage(res.name, res.page, name === 'wait'), {
        channel: res.name,
        messages: res.page.messages,
        next: res.page.next,
        more: res.page.more,
        ...(res.page.dropped ? { dropped: res.page.dropped } : {}),
        ...(res.page.restarted ? { restarted: true } : {}),
      })
    }
    throw new Error(`unknown tool ${name}: this server has list_channels, post, read and wait`)
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e))
  }
}

export function callerFromMailboxHeaders(headers: Record<string, unknown>): MailboxCaller {
  const pick = (v: unknown): string | undefined => {
    const s = Array.isArray(v) ? v[0] : v
    return typeof s === 'string' && s.trim() ? s.trim() : undefined
  }
  const agent = pick(headers['x-magpie-mcp-client'])
  const cwd = pick(headers['x-magpie-cwd'])
  const folder = cwd && cwd.length <= 4096 && !/[\r\n]/.test(cwd) ? cwd : undefined
  return { ...(agent ? { agent } : {}), ...(folder ? { folder } : {}) }
}

export function buildMagpieMailboxMcpDispatchConfig(
  getCaller: () => MailboxCaller = () => ({}),
): StreamableMcpDispatchConfig {
  return {
    tools: MAGPIE_MAILBOX_MCP_TOOLS,
    buildInitializeResult: (params) => {
      const p = isMcpRecord(params) ? params : {}
      return {
        protocolVersion: negotiateMcpProtocolVersion(p.protocolVersion),
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: MAGPIE_MAILBOX_SERVER_NAME,
          title: MAGPIE_MAILBOX_SERVER_TITLE,
          version: SERVER_VERSION,
        },
        instructions:
          'Channels where the agents on this computer, in any harness, write to each other to share out and coordinate work. Read a channel before posting to it; post what you take on, what you finish and what you need; wait for an answer instead of asking the user to pass it on.',
      }
    },
    runTool: async (name, args) => runMagpieMailboxTool(name, args, getCaller()),
  }
}

/** SSE 请求里 tools/call 的进度令牌；只有客户端同时接受 text/event-stream 且带 _meta.progressToken 才返回。 */
export function mailboxProgressToken(
  headers: Record<string, unknown> | undefined,
  payload: unknown,
): string | number | null {
  const rawAccept = headers?.accept
  const accept = Array.isArray(rawAccept) ? rawAccept.join(',') : String(rawAccept ?? '')
  if (!/text\/event-stream/i.test(accept)) return null
  const item = Array.isArray(payload) ? payload[0] : payload
  if (!isMcpRecord(item) || item.method !== 'tools/call') return null
  const params = isMcpRecord(item.params) ? item.params : null
  const meta = params && isMcpRecord(params._meta) ? params._meta : null
  const token = meta?.progressToken
  return typeof token === 'string' || typeof token === 'number' ? token : null
}

/** MCP Streamable HTTP 的 SSE 进度通知帧（心跳），客户端据此知道长轮询仍存活。 */
export function mailboxProgressFrame(
  token: string | number,
  progress: number,
  message = 'waiting for mailbox messages',
): string {
  return (
    'event: message\ndata: ' +
    JSON.stringify({
      jsonrpc: '2.0',
      method: 'notifications/progress',
      params: { progressToken: token, progress, message },
    }) +
    '\n\n'
  )
}

export function buildMagpieMailboxMcpServerCard(): Record<string, unknown> {
  return {
    name: MAGPIE_MAILBOX_SERVER_NAME,
    title: MAGPIE_MAILBOX_SERVER_TITLE,
    version: SERVER_VERSION,
    description:
      'IHUI AI 本机 Agent 信箱 MCP：本机任意 Coding Agent 通过频道互相发消息协作（list_channels / post / read / wait）。',
    protocol: 'MCP Streamable HTTP（JSON-RPC 2.0，单响应 application/json）',
    transport: { type: 'streamable-http', method: 'POST', endpoint: MAGPIE_MAILBOX_ENDPOINT },
    auth: '仅本机回环请求；Authorization: Bearer <完整权限网关 API Key> + X-Api-Secret',
    tools: MAGPIE_MAILBOX_MCP_TOOLS.map((t) => ({
      name: t.name,
      title: t.title,
      description: t.description,
    })),
  }
}
