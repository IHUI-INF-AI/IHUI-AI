// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * `ihui mcp magpie-memory`：把本机 IHUI 网关的 Magpie 跨 Agent 记忆 MCP
 * （POST /mcp/magpie/memory）桥接成标准输入/输出（stdio）MCP 服务。
 *
 * 用途：只支持 stdio 的 Coding Agent（Codex、Cursor 等）无需各自实现 HTTP 传输，
 * 启动本命令即可把 JSON-RPC 消息逐条转发给已有记忆 MCP；复用现有路由与鉴权，
 * 不新建第二套记忆服务、不复制协议工具定义。
 */
import type { Command } from 'commander'
import { Buffer } from 'node:buffer'
import { stdin as processStdin, stdout as processStdout } from 'node:process'
import {
  createStdioFrameDecoder,
  encodeContentLength,
  encodeNdjson,
} from '../tools/mcp-stdio-framing.js'
import { resolveApiKeyAsync, resolveBaseUrl } from './http-utils.js'

type Framing = 'ndjson' | 'content-length'

export interface MemoryBridgeOptions {
  endpoint: string
  apiKey: string
  client: string
  cwd: string
  projectKey?: string
  projectName?: string
  projectRoot?: string
  framing?: Framing
}

/** 组装转发给记忆 MCP 路由的请求头；只带桥接需要的标识，不伪造浏览器来源。 */
export function memoryBridgeHeaders(
  options: MemoryBridgeOptions,
  sessionId?: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    authorization: `Bearer ${options.apiKey}`,
    'x-magpie-mcp-client': options.client,
    'x-magpie-cwd': options.cwd,
  }
  if (options.projectKey) headers['x-magpie-memory-project-key'] = options.projectKey
  if (options.projectName) headers['x-magpie-memory-project-name'] = options.projectName
  if (options.projectRoot) headers['x-magpie-memory-project-root'] = options.projectRoot
  if (sessionId) headers['mcp-session-id'] = sessionId
  return headers
}

/** 解析网关响应：支持普通 JSON 与 SSE（取 data: 行），空响应返回 null。 */
export function parseMemoryBridgeResponse(text: string, contentType: string): unknown {
  const trimmed = text.trim()
  if (!trimmed) return null
  if (contentType.toLowerCase().includes('text/event-stream')) {
    const payloads: string[] = []
    for (const line of trimmed.split(/\r?\n/)) {
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (data) payloads.push(data)
    }
    if (payloads.length === 0) return null
    if (payloads.length === 1) {
      try {
        return JSON.parse(payloads[0]!) as unknown
      } catch {
        return null
      }
    }
    return payloads.flatMap((data) => {
      try {
        return [JSON.parse(data) as unknown]
      } catch {
        return []
      }
    })
  }
  try {
    return JSON.parse(trimmed) as unknown
  } catch {
    return null
  }
}

function messageIdOf(message: unknown): unknown {
  if (Array.isArray(message)) {
    const first = message.find(
      (m): m is { id: unknown } =>
        Boolean(m) && typeof m === 'object' && 'id' in (m as Record<string, unknown>),
    )
    return first?.id
  }
  if (message && typeof message === 'object' && 'id' in message) {
    return (message as { id: unknown }).id
  }
  return undefined
}

function errorResponse(id: unknown, code: number, message: string): Record<string, unknown> {
  return {
    jsonrpc: '2.0',
    ...(id !== undefined ? { id } : { id: null }),
    error: { code, message },
  }
}

function frameFor(value: unknown, framing: Framing): string {
  return framing === 'content-length' ? encodeContentLength(value) : encodeNdjson(value)
}

async function forwardOne(
  message: unknown,
  options: MemoryBridgeOptions,
  fetchImpl: typeof fetch,
  session: { id?: string },
): Promise<unknown> {
  const id = messageIdOf(message)
  let response: Response
  try {
    response = await fetchImpl(options.endpoint, {
      method: 'POST',
      headers: memoryBridgeHeaders(options, session.id),
      body: JSON.stringify(message),
    })
  } catch (err) {
    return errorResponse(
      id,
      -32000,
      `magpie memory MCP unreachable: ${err instanceof Error ? err.message : String(err)}`,
    )
  }
  const sessionHeader = response.headers.get('mcp-session-id')
  if (sessionHeader) session.id = sessionHeader
  if (response.status === 202 || response.status === 204) return null
  const text = await response.text()
  if (!response.ok) {
    return errorResponse(
      id,
      -32000,
      `magpie memory MCP HTTP ${response.status}${text.trim() ? `: ${text.trim().slice(0, 500)}` : ''}`,
    )
  }
  return parseMemoryBridgeResponse(text, response.headers.get('content-type') || '')
}

export function createMemoryBridge(
  options: MemoryBridgeOptions,
  fetchImpl: typeof fetch = fetch,
): { handleMessage: (message: unknown) => Promise<string | null> } {
  const session: { id?: string } = {}
  const framing = options.framing ?? 'ndjson'
  return {
    async handleMessage(message: unknown): Promise<string | null> {
      if (Array.isArray(message)) {
        const responses: unknown[] = []
        for (const item of message) {
          const response = await forwardOne(item, options, fetchImpl, session)
          if (response !== null) responses.push(response)
        }
        return responses.length > 0 ? frameFor(responses, framing) : null
      }
      const response = await forwardOne(message, options, fetchImpl, session)
      return response === null ? null : frameFor(response, framing)
    },
  }
}

/** 读取标准输入分帧、逐条转发、把响应写回标准输出；直到输入结束。 */
export async function runMemoryStdioBridge(
  options: MemoryBridgeOptions,
  streams: {
    input: NodeJS.ReadableStream
    output: NodeJS.WritableStream
    fetchImpl?: typeof fetch
  } = {
    input: processStdin,
    output: processStdout,
  },
): Promise<void> {
  const bridge = createMemoryBridge(options, streams.fetchImpl ?? fetch)
  const decoder = createStdioFrameDecoder()
  // 按到达顺序串行转发：initialize 响应里的 mcp-session-id 必须先落袋，
  // 后续 tools/list、tools/call 才能带上会话头；客户端通常也是一问一答。
  let chain: Promise<void> = Promise.resolve()
  const onMessage = (message: unknown): void => {
    chain = chain.then(async () => {
      try {
        const frame = await bridge.handleMessage(message)
        if (frame) streams.output.write(frame)
      } catch (err) {
        const id = messageIdOf(message)
        streams.output.write(
          frameFor(
            errorResponse(id, -32603, err instanceof Error ? err.message : String(err)),
            options.framing ?? 'ndjson',
          ),
        )
      }
    })
  }
  await new Promise<void>((resolve) => {
    const finish = (): void => resolve()
    streams.input.on('data', (chunk: Buffer | string) => {
      let messages: unknown[]
      try {
        messages = decoder.push(chunk)
      } catch (err) {
        streams.output.write(
          frameFor(
            errorResponse(undefined, -32700, err instanceof Error ? err.message : String(err)),
            options.framing ?? 'ndjson',
          ),
        )
        return
      }
      for (const message of messages) onMessage(message)
    })
    streams.input.on('end', finish)
    streams.input.on('error', finish)
  })
  await chain
}

export async function resolveMemoryBridgeOptions(args: {
  url?: string
  apiKey?: string
  client?: string
  projectKey?: string
  projectName?: string
  projectRoot?: string
  framing?: string
  env?: NodeJS.ProcessEnv
  cwd?: string
}): Promise<MemoryBridgeOptions> {
  const env = args.env ?? process.env
  const baseUrl = resolveBaseUrl(undefined)
  const endpoint =
    (args.url ?? env.IHUI_MAGPIE_MEMORY_URL ?? '').trim() || `${baseUrl}/mcp/magpie/memory`
  const framing: Framing = args.framing === 'content-length' ? 'content-length' : 'ndjson'
  const explicitKey = (args.apiKey ?? env.IHUI_MAGPIE_API_KEY ?? env.MAGPIE_API_KEY ?? '').trim()
  const apiKey = explicitKey || (await resolveApiKeyAsync(undefined, baseUrl)) || ''
  return {
    endpoint,
    apiKey,
    client: (args.client ?? env.IHUI_MAGPIE_MCP_CLIENT ?? 'ihui-cli').trim() || 'ihui-cli',
    cwd: (args.cwd ?? process.cwd()).trim(),
    projectKey: (args.projectKey ?? env.IHUI_MAGPIE_MEMORY_PROJECT_KEY ?? '').trim() || undefined,
    projectName:
      (args.projectName ?? env.IHUI_MAGPIE_MEMORY_PROJECT_NAME ?? '').trim() || undefined,
    projectRoot:
      (args.projectRoot ?? env.IHUI_MAGPIE_MEMORY_PROJECT_ROOT ?? '').trim() || undefined,
    framing,
  }
}

export function registerMagpieMemoryBridgeCommand(parent: Command): Command {
  return parent
    .command('magpie-memory')
    .description(
      '把 IHUI 的跨 Agent 记忆 MCP 桥接为本地 stdio 服务（供只支持 stdio 的 Coding Agent 使用）',
    )
    .option(
      '--url <url>',
      '记忆 MCP 地址，默认读取 IHUI_MAGPIE_MEMORY_URL 或本机网关 /mcp/magpie/memory',
    )
    .option(
      '--api-key <key>',
      '网关 Key，默认读取 IHUI_MAGPIE_API_KEY / MAGPIE_API_KEY 或已登录令牌',
    )
    .option('--client <name>', '调用方 Agent 名称（通信给记忆路由），默认 ihui-cli')
    .option('--project-key <key>', '跨机项目标识，传给 X-Magpie-Memory-Project-Key')
    .option('--project-name <name>', '跨机项目名')
    .option('--project-root <dir>', '跨机项目根目录')
    .option('--framing <mode>', 'stdio 分帧：ndjson（默认）或 content-length', 'ndjson')
    .action(async (options: Record<string, string | undefined>) => {
      const resolved = await resolveMemoryBridgeOptions({
        url: options.url,
        apiKey: options.apiKey,
        client: options.client,
        projectKey: options.projectKey,
        projectName: options.projectName,
        projectRoot: options.projectRoot,
        framing: options.framing,
      })
      if (!resolved.apiKey) {
        process.stderr.write('缺少网关 Key：请传 --api-key 或设置 IHUI_MAGPIE_API_KEY\n')
        process.exitCode = 1
        return
      }
      await runMemoryStdioBridge(resolved)
    })
}
