// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 对齐的插件 tool 钩子运行时（2026-12-21 立）。
 * 扫描已启用插件里的 `tool` 地图，注册为 MCP 工具（名称 `<插件短名>_<工具名>`），
 * 供 /mcp/magpie/tools 以 Streamable HTTP 提供给任意智能体调用。
 */
import { toJSONSchema } from 'zod'
import { listPluginModuleEntries, importPluginRawModule } from './relay-plugin-loader.js'
import { resolvePluginDir } from './relay-plugin-state.js'
import { errorText, isPlainObject } from './relay-plugin-types.js'
import {
  McpToolExecutionError,
  type StreamableMcpDispatchConfig,
  type StreamableMcpToolCallResult,
  type StreamableMcpToolDefinition,
} from '../utils/mcp-streamable.js'

interface PluginToolContext {
  callID?: string
  agent?: string
  sessionID?: string
  abort: AbortSignal
  directory?: string
  worktree?: string
  metadata?: (meta: Record<string, unknown>) => void
}

type PluginToolExecute = (args: Record<string, unknown>, ctx: PluginToolContext) => unknown

interface RawToolDefinition {
  description?: unknown
  args?: unknown
  parameters?: unknown
  execute?: unknown
  run?: unknown
}

interface PluginToolRuntime {
  name: string
  plugin: string
  shortName: string
  toolName: string
  description: string
  inputSchema: Record<string, unknown>
  zodValidator?: {
    safeParse: (value: unknown) => {
      success: boolean
      error?: { issues?: Array<{ path?: unknown[]; message?: string }> }
    }
  }
  execute: PluginToolExecute
  options: Record<string, unknown>
}

export interface PluginToolListResult {
  tools: StreamableMcpToolDefinition[]
  runtimes: Map<string, PluginToolRuntime>
  plugins: Array<{ plugin: string; shortName: string; tools: string[] }>
}

const MAX_TOOL_TIMEOUT_MS = 10 * 60 * 1000

function sanitizeToolSegment(raw: string): string {
  const s = raw.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '')
  return s || 'tool'
}

/** 从插件名/目录名取短名：去 scope、去 magpie-plugin-/opencode-plugin- 前缀。 */
export function pluginShortName(pluginName: string, fallbackName: string): string {
  const source = (pluginName || fallbackName || 'plugin').trim()
  const base = source.includes('/') ? source.slice(source.lastIndexOf('/') + 1) : source
  const stripped = base.replace(/^(?:magpie-plugin-|opencode-plugin-)/i, '')
  return sanitizeToolSegment(stripped).slice(0, 24)
}

function zodToSchema(schema: unknown): Record<string, unknown> | null {
  if (!schema || typeof schema !== 'object') return null
  try {
    const out = toJSONSchema(schema as never) as unknown
    return isPlainObject(out) ? (out as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** 规范化 args：支持 JSON Schema 对象、zod 对象、字段表（值可为 JSON Schema 或 zod）。 */
export function normalizeToolArgs(args: unknown): {
  inputSchema: Record<string, unknown>
  zodValidator?: PluginToolRuntime['zodValidator']
} {
  if (args === undefined || args === null) {
    return { inputSchema: { type: 'object', properties: {}, additionalProperties: true } }
  }
  if (
    typeof args === 'object' &&
    typeof (args as { safeParse?: unknown }).safeParse === 'function'
  ) {
    const converted = zodToSchema(args)
    return {
      inputSchema: converted ?? { type: 'object', properties: {}, additionalProperties: true },
      zodValidator: args as PluginToolRuntime['zodValidator'],
    }
  }
  if (!isPlainObject(args)) {
    return { inputSchema: { type: 'object', properties: {}, additionalProperties: true } }
  }
  if (typeof args['type'] === 'string' && args['type'] === 'object') {
    const props = isPlainObject(args['properties']) ? args['properties'] : {}
    return {
      inputSchema: {
        type: 'object',
        properties: props,
        ...(Array.isArray(args['required']) ? { required: args['required'] } : {}),
        ...(args['additionalProperties'] === undefined ? { additionalProperties: false } : {}),
      },
    }
  }
  const properties: Record<string, unknown> = {}
  for (const [key, raw] of Object.entries(args)) {
    const converted = zodToSchema(raw)
    if (converted) {
      properties[key] = converted
      continue
    }
    if (isPlainObject(raw) && (typeof raw['type'] === 'string' || raw['enum'] || raw['anyOf'])) {
      properties[key] = raw
      continue
    }
    properties[key] = { type: 'string' }
  }
  return { inputSchema: { type: 'object', properties, additionalProperties: false } }
}

interface PluginRuntimeObject {
  name?: string
  tool?: Record<string, RawToolDefinition>
}

async function collectToolsFromValue(
  value: unknown,
  _fallbackName: string,
  dir: string,
  _options: Record<string, unknown>,
): Promise<PluginRuntimeObject | null> {
  if (typeof value === 'function') {
    try {
      const produced = await (value as (input: unknown) => unknown)({
        directory: dir,
        worktree: dir,
        project: dir,
      })
      return isPlainObject(produced) ? (produced as PluginRuntimeObject) : null
    } catch {
      return null
    }
  }
  return isPlainObject(value) ? (value as PluginRuntimeObject) : null
}

function makeRuntime(
  pluginName: string,
  fallbackName: string,
  toolName: string,
  raw: RawToolDefinition,
  options: Record<string, unknown>,
): PluginToolRuntime | null {
  const execute =
    typeof raw.execute === 'function' ? raw.execute : typeof raw.run === 'function' ? raw.run : null
  if (!execute) return null
  const shortName = pluginShortName(pluginName, fallbackName)
  const sanitizedTool = sanitizeToolSegment(toolName)
  const name = `${shortName}_${sanitizedTool}`.slice(0, 64)
  const { inputSchema, zodValidator } = normalizeToolArgs(raw.args ?? raw.parameters)
  return {
    name,
    plugin: pluginName || fallbackName,
    shortName,
    toolName: sanitizedTool,
    description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 2000) : '',
    inputSchema,
    ...(zodValidator ? { zodValidator } : {}),
    execute: (args, ctx) => (execute as PluginToolExecute)(args, ctx),
    options,
  }
}

/** 参数校验：按 zod（若提供）或 JSON Schema 子集逐参数报出字段名。 */
function validatePluginToolArgs(
  runtime: PluginToolRuntime,
  args: Record<string, unknown>,
): void {
  if (runtime.zodValidator) {
    const parsed = runtime.zodValidator.safeParse(args)
    if (!parsed.success) {
      const issue = parsed.error?.issues?.[0]
      const path = Array.isArray(issue?.path) ? issue.path.join('.') : ''
      throw new McpToolExecutionError(
        `参数错误${path ? `（${path}）` : ''}：${issue?.message ?? '不符合工具参数结构'}`,
      )
    }
    return
  }
  validateSchema(runtime.inputSchema, args, '')
}

function schemaTypes(schema: Record<string, unknown>): string[] {
  if (typeof schema['type'] === 'string') return [schema['type']]
  if (Array.isArray(schema['type']))
    return schema['type'].filter((x): x is string => typeof x === 'string')
  return []
}

function validateSchema(schema: Record<string, unknown>, value: unknown, path: string): void {
  const types = schemaTypes(schema)
  if (types.length > 0) {
    const ok = types.some((t) => {
      if (t === 'string') return typeof value === 'string'
      if (t === 'number') return typeof value === 'number' && Number.isFinite(value)
      if (t === 'integer') return typeof value === 'number' && Number.isInteger(value)
      if (t === 'boolean') return typeof value === 'boolean'
      if (t === 'array') return Array.isArray(value)
      if (t === 'object') return isPlainObject(value)
      if (t === 'null') return value === null
      return true
    })
    if (!ok)
      throw new McpToolExecutionError(`参数错误（${path || 'args'}）：类型应为 ${types.join('|')}`)
  }
  if (Array.isArray(schema['enum']) && !schema['enum'].includes(value)) {
    throw new McpToolExecutionError(`参数错误（${path || 'args'}）：取值不在允许范围`)
  }
  if (typeof value === 'number') {
    if (typeof schema['minimum'] === 'number' && value < schema['minimum']) {
      throw new McpToolExecutionError(
        `参数错误（${path || 'args'}）：不能小于 ${schema['minimum']}`,
      )
    }
    if (typeof schema['maximum'] === 'number' && value > schema['maximum']) {
      throw new McpToolExecutionError(
        `参数错误（${path || 'args'}）：不能大于 ${schema['maximum']}`,
      )
    }
  }
  if (Array.isArray(value)) {
    if (typeof schema['minItems'] === 'number' && value.length < schema['minItems']) {
      throw new McpToolExecutionError(
        `参数错误（${path || 'args'}）：至少 ${schema['minItems']} 项`,
      )
    }
    if (typeof schema['maxItems'] === 'number' && value.length > schema['maxItems']) {
      throw new McpToolExecutionError(
        `参数错误（${path || 'args'}）：最多 ${schema['maxItems']} 项`,
      )
    }
    if (isPlainObject(schema['items'])) {
      value.forEach((item, i) =>
        validateSchema(schema['items'] as Record<string, unknown>, item, `${path}[${i}]`),
      )
    }
    return
  }
  if (isPlainObject(value)) {
    const props = isPlainObject(schema['properties'])
      ? (schema['properties'] as Record<string, unknown>)
      : {}
    const required = Array.isArray(schema['required']) ? schema['required'] : []
    for (const key of required) {
      if (typeof key === 'string' && value[key] === undefined) {
        throw new McpToolExecutionError(
          `参数错误（${path ? `${path}.${key}` : key}）：缺少必填参数`,
        )
      }
    }
    for (const [key, val] of Object.entries(value)) {
      const sub = props[key]
      if (isPlainObject(sub)) {
        validateSchema(sub, val, path ? `${path}.${key}` : key)
      } else if (schema['additionalProperties'] === false) {
        throw new McpToolExecutionError(`参数错误（${path ? `${path}.${key}` : key}）：未知参数`)
      }
    }
  }
}

/** 列出已启用插件的工具（每次现读插件目录，尊重 plugins.json 启停）。 */
export async function listPluginTools(opts: { dir?: string } = {}): Promise<PluginToolListResult> {
  const dir = opts.dir ?? resolvePluginDir()
  if (!dir) return { tools: [], runtimes: new Map(), plugins: [] }
  const byName = new Map<string, PluginToolRuntime>()
  const plugins: PluginToolListResult['plugins'] = []
  for (const item of listPluginModuleEntries(dir)) {
    let mod: Record<string, unknown>
    try {
      mod = await importPluginRawModule(item.file)
    } catch {
      continue
    }
    const candidates: unknown[] = []
    if ('default' in mod) candidates.push(mod['default'])
    if (typeof mod['server'] === 'object') candidates.push(mod['server'])
    for (const [key, value] of Object.entries(mod)) {
      if (key === 'default' || key === 'server' || key === 'events') continue
      if (typeof value === 'function' || (isPlainObject(value) && isPlainObject(value['tool']))) {
        candidates.push(value)
      }
    }
    for (const candidate of candidates) {
      const runtimeObj = await collectToolsFromValue(candidate, item.fallbackName, dir, {})
      if (!runtimeObj || !isPlainObject(runtimeObj.tool)) continue
      const pluginName =
        typeof runtimeObj.name === 'string' && runtimeObj.name.trim()
          ? runtimeObj.name.trim()
          : item.fallbackName
      const shortName = pluginShortName(pluginName, item.fallbackName)
      const toolNames: string[] = []
      for (const [toolKey, raw] of Object.entries(runtimeObj.tool)) {
        if (!isPlainObject(raw)) continue
        const runtime = makeRuntime(
          pluginName,
          item.fallbackName,
          toolKey,
          raw as RawToolDefinition,
          {},
        )
        if (!runtime || byName.has(runtime.name)) continue
        byName.set(runtime.name, runtime)
        toolNames.push(runtime.name)
      }
      if (toolNames.length > 0) plugins.push({ plugin: pluginName, shortName, tools: toolNames })
    }
  }
  const tools: StreamableMcpToolDefinition[] = [...byName.values()].map((t) => ({
    name: t.name,
    title: t.name,
    description: t.description || `插件 ${t.plugin} 提供的工具 ${t.toolName}`,
    inputSchema: t.inputSchema,
  }))
  return { tools, runtimes: byName, plugins }
}

function normalizeToolResult(raw: unknown): StreamableMcpToolCallResult {
  if (typeof raw === 'string') {
    return { content: [{ type: 'text', text: raw.slice(0, 200_000) }] }
  }
  if (isPlainObject(raw) && Array.isArray(raw['content'])) {
    const content: Array<Record<string, unknown>> = []
    for (const block of raw['content']) {
      if (!isPlainObject(block)) continue
      if (
        block['type'] === 'image' &&
        typeof block['data'] === 'string' &&
        typeof block['mimeType'] === 'string'
      ) {
        content.push({ type: 'image', data: block['data'], mimeType: block['mimeType'] })
      } else if (block['type'] === 'text' && typeof block['text'] === 'string') {
        content.push({ type: 'text', text: block['text'].slice(0, 200_000) })
      }
    }
    if (content.length > 0) {
      return {
        content,
        ...(raw['output'] !== undefined
          ? {
              structuredContent: isPlainObject(raw['output'])
                ? raw['output']
                : { output: raw['output'] },
            }
          : {}),
      }
    }
  }
  if (Array.isArray(raw)) {
    const content: Array<Record<string, unknown>> = []
    for (const attachment of raw) {
      if (!isPlainObject(attachment)) continue
      const dataUrl = attachment['dataUrl'] ?? attachment['url']
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
        const m = /^data:([^;,]+)(?:;base64)?,(.*)$/s.exec(dataUrl)
        if (m) {
          content.push({ type: 'image', data: m[2] ?? '', mimeType: m[1] ?? 'image/png' })
          continue
        }
      }
      content.push({ type: 'text', text: JSON.stringify(attachment).slice(0, 200_000) })
    }
    if (content.length > 0) return { content, structuredContent: { attachments: raw } }
  }
  let text: string
  try {
    text = typeof raw === 'undefined' ? '工具已完成（无返回内容）' : JSON.stringify(raw)
  } catch {
    text = String(raw)
  }
  return {
    content: [{ type: 'text', text: text.slice(0, 200_000) }],
    ...(isPlainObject(raw)
      ? { structuredContent: raw }
      : { structuredContent: { result: raw ?? null } }),
  }
}

/** 运行指定插件工具：校验参数、按 Magpie 规则最多运行 10 分钟并传 abort。 */
export async function runPluginTool(
  runtime: PluginToolRuntime,
  args: Record<string, unknown>,
  ctx: Partial<PluginToolContext> = {},
): Promise<StreamableMcpToolCallResult> {
  const controller = new AbortController()
  const timeoutMs = Number(process.env['RELAY_PLUGIN_TOOL_TIMEOUT_MS'] ?? MAX_TOOL_TIMEOUT_MS)
  const effectiveTimeout =
    Number.isFinite(timeoutMs) && timeoutMs > 0
      ? Math.min(timeoutMs, MAX_TOOL_TIMEOUT_MS)
      : MAX_TOOL_TIMEOUT_MS
  const timer = setTimeout(() => controller.abort(new Error('工具运行超时')), effectiveTimeout)
  try {
    validatePluginToolArgs(runtime, args)
    const result = await Promise.race([
      Promise.resolve().then(() =>
        runtime.execute(args, {
          ...ctx,
          abort: controller.signal,
          metadata: ctx.metadata ?? (() => {}),
        }),
      ),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('工具运行超时')), {
          once: true,
        })
      }),
    ])
    return normalizeToolResult(result)
  } catch (e) {
    return {
      content: [{ type: 'text', text: `工具执行失败：${errorText(e).slice(0, 2000)}` }],
      isError: true,
    }
  } finally {
    clearTimeout(timer)
  }
}

const TOOLS_SERVER_META = {
  name: 'ihui-magpie-tools',
  title: 'IHUI AI 插件工具 MCP',
  endpoint: '/mcp/magpie/tools',
  version: '1.0.0',
}

/** 组装 /mcp/magpie/tools 的 Streamable HTTP 协议配置（工具为空时明确说明已关闭）。 */
export function buildPluginToolsMcpConfig(list: PluginToolListResult): StreamableMcpDispatchConfig {
  const pluginTools = new Map(list.runtimes)
  return {
    tools: list.tools,
    buildInitializeResult: (params) => {
      const requested =
        isPlainObject(params) && typeof params['protocolVersion'] === 'string'
          ? params['protocolVersion']
          : undefined
      const version =
        requested && ['2024-11-05', '2025-03-26', '2025-06-18'].includes(requested)
          ? requested
          : '2025-06-18'
      return {
        protocolVersion: version,
        capabilities: { tools: { listChanged: false } },
        serverInfo: TOOLS_SERVER_META,
        instructions:
          list.tools.length > 0
            ? '这里提供已启用 Magpie 插件通过 tool 钩子注册的工具，工具名为「插件短名_工具名」。'
            : '插件工具当前已关闭或没有已启用插件提供工具；启用含 tool 钩子的插件后会自动出现。',
      }
    },
    validateCall: (name, args) => {
      const runtime = pluginTools.get(name)
      if (!runtime) {
        throw new McpToolExecutionError(
          list.tools.length === 0
            ? '插件工具当前已关闭或没有已启用插件提供工具'
            : `未知插件工具：${name}`,
        )
      }
      validatePluginToolArgs(runtime, args)
    },
    runTool: async (name, args) => {
      const runtime = pluginTools.get(name)
      if (!runtime) {
        return {
          content: [
            {
              type: 'text',
              text:
                list.tools.length === 0
                  ? '插件工具当前已关闭或没有已启用插件提供工具'
                  : `未知插件工具：${name}`,
            },
          ],
          isError: true,
        }
      }
      return runPluginTool(runtime, args)
    },
  }
}

export function buildPluginToolsServerCard(list: PluginToolListResult): Record<string, unknown> {
  return {
    name: TOOLS_SERVER_META.name,
    title: TOOLS_SERVER_META.title,
    version: TOOLS_SERVER_META.version,
    description:
      list.tools.length > 0
        ? 'IHUI AI 网关插件工具 MCP：由已启用的 Magpie 插件 tool 钩子注册，供任意智能体直接调用。'
        : 'IHUI AI 网关插件工具 MCP：当前没有已启用插件提供工具。',
    protocol: 'MCP Streamable HTTP（JSON-RPC 2.0，单响应 application/json）',
    transport: { type: 'streamable-http', method: 'POST', endpoint: TOOLS_SERVER_META.endpoint },
    auth: 'Authorization: Bearer <网关 API Key>',
    tools: list.tools.map((t) => ({ name: t.name, title: t.title, description: t.description })),
    plugins: list.plugins,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
