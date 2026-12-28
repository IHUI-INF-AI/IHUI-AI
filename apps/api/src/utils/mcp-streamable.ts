// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * MCP Streamable HTTP 协议分发单一实现（2026-12-20 立）。
 *
 * 从情报 MCP（news-mcp.ts）原样抽出，供公开情报 MCP 与网关 Magpie 工具 MCP 共用：
 * 支持 initialize / notifications/initialized / ping / tools/list / tools/call 与批量请求，
 * 单请求返回 application/json，仅通知返回 202 空体。
 * 工具目录与参数校验由调用方注入，本层不绑定具体工具。
 */

const MCP_STREAMABLE_PROTOCOL_VERSIONS = ['2024-11-05', '2025-03-26', '2025-06-18'] as const
const MCP_STREAMABLE_LATEST_PROTOCOL_VERSION = '2025-06-18'

export interface StreamableMcpToolDefinition {
  name: string
  title?: string
  description: string
  inputSchema: Record<string, unknown>
  outputSchema?: Record<string, unknown>
  annotations?: Record<string, unknown>
}

export interface StreamableMcpToolCallResult {
  content: Array<Record<string, unknown>>
  structuredContent?: Record<string, unknown>
  isError?: boolean
}

interface StreamableMcpJsonRpcError {
  code: number
  message: string
  data?: unknown
}

export interface StreamableMcpJsonRpcResponse {
  jsonrpc: '2.0'
  id: string | number | null
  result?: unknown
  error?: StreamableMcpJsonRpcError
}

export type StreamableMcpToolRunner = (
  name: string,
  args: Record<string, unknown>,
) => Promise<StreamableMcpToolCallResult>

export class McpInvalidParamsError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'McpInvalidParamsError'
  }
}

export class McpToolExecutionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'McpToolExecutionError'
  }
}

export interface StreamableMcpDispatchConfig {
  tools: readonly StreamableMcpToolDefinition[]
  buildInitializeResult: (params: unknown) => unknown
  runTool: StreamableMcpToolRunner
  /** 参数级校验：非法参数请抛 McpInvalidParamsError（→ JSON-RPC -32602） */
  validateCall?: (name: string, args: Record<string, unknown>) => void
}

export function isMcpRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function negotiateMcpProtocolVersion(requested: unknown): string {
  return typeof requested === 'string' &&
    (MCP_STREAMABLE_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
    ? requested
    : MCP_STREAMABLE_LATEST_PROTOCOL_VERSION
}

function normalizeRpcId(raw: unknown): { ok: true; id: string | number | null } | { ok: false } {
  if (raw === null || typeof raw === 'string' || typeof raw === 'number') {
    return { ok: true, id: raw }
  }
  return { ok: false }
}

function errorResponse(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown,
): StreamableMcpJsonRpcResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: { code, message, ...(data === undefined ? {} : { data }) },
  }
}

function resultResponse(id: string | number | null, result: unknown): StreamableMcpJsonRpcResponse {
  return { jsonrpc: '2.0', id, result }
}

function normalizeToolResult(result: StreamableMcpToolCallResult): StreamableMcpToolCallResult {
  if (!isMcpRecord(result) || !Array.isArray(result.content)) {
    throw new McpToolExecutionError('工具返回结构不正确')
  }
  return result
}

export async function dispatchMcpMessage(
  raw: unknown,
  cfg: StreamableMcpDispatchConfig,
): Promise<StreamableMcpJsonRpcResponse | null> {
  if (!isMcpRecord(raw)) return errorResponse(null, -32600, '无效的 JSON-RPC 请求')
  const hasId = Object.prototype.hasOwnProperty.call(raw, 'id') && raw.id !== undefined
  if (raw.jsonrpc !== '2.0' || typeof raw.method !== 'string') {
    if (!hasId) return null
    const normalized = normalizeRpcId(raw.id)
    return errorResponse(normalized.ok ? normalized.id : null, -32600, '无效的 JSON-RPC 请求')
  }
  if (!hasId) return null
  const normalizedId = normalizeRpcId(raw.id)
  if (!normalizedId.ok) return errorResponse(null, -32600, '无效的 JSON-RPC 请求 id')
  const id = normalizedId.id
  const params = raw.params

  switch (raw.method) {
    case 'initialize':
      return resultResponse(id, cfg.buildInitializeResult(params))
    case 'ping':
      return resultResponse(id, {})
    case 'tools/list':
      return resultResponse(id, { tools: cfg.tools })
    case 'tools/call': {
      if (
        !isMcpRecord(params) ||
        typeof params.name !== 'string' ||
        params.name.trim().length === 0
      ) {
        return errorResponse(id, -32602, 'tools/call 需要提供工具名称 name')
      }
      const toolName = params.name.trim()
      const known = new Set(cfg.tools.map((t) => t.name))
      if (!known.has(toolName)) return errorResponse(id, -32602, `未知工具: ${toolName}`)
      const rawArgs = params.arguments
      if (rawArgs !== undefined && rawArgs !== null && !isMcpRecord(rawArgs)) {
        return errorResponse(id, -32602, '工具 arguments 必须是对象')
      }
      const args = isMcpRecord(rawArgs) ? rawArgs : {}
      try {
        cfg.validateCall?.(toolName, args)
        const toolResult = await cfg.runTool(toolName, args)
        return resultResponse(id, normalizeToolResult(toolResult))
      } catch (err) {
        if (err instanceof McpInvalidParamsError) return errorResponse(id, -32602, err.message)
        const message = err instanceof Error ? err.message : '工具执行失败'
        return resultResponse(id, {
          content: [{ type: 'text', text: message }],
          isError: true,
        })
      }
    }
    default:
      return errorResponse(id, -32601, `不支持的方法: ${raw.method}`)
  }
}

export async function dispatchMcpPayload(
  payload: unknown,
  cfg: StreamableMcpDispatchConfig,
): Promise<{ status: number; body: unknown }> {
  if (Array.isArray(payload)) {
    if (payload.length === 0)
      return { status: 200, body: errorResponse(null, -32600, '空的批量请求') }
    const responses: StreamableMcpJsonRpcResponse[] = []
    for (const item of payload) {
      const response = await dispatchMcpMessage(item, cfg)
      if (response) responses.push(response)
    }
    return responses.length === 0 ? { status: 202, body: null } : { status: 200, body: responses }
  }
  const response = await dispatchMcpMessage(payload, cfg)
  return response ? { status: 200, body: response } : { status: 202, body: null }
}
