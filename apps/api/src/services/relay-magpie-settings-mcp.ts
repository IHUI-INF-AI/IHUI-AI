/**
 * /mcp/magpie/settings — Magpie 设置 MCP（2026-12-22 第 263 批）。
 *
 * 对标 Magpie internal/gateway/settings_mcp.go + internal/settingsmcp：
 * - 只回应本机回环的 Agent MCP 客户端，拒绝浏览器来源与受限网关 Key；
 * - 五个工具与 Magpie 同名：get_config / list_models / list_settings / set_setting / set_agent_model；
 * - 不读取也不写入任何 Key/token/登录凭据：Agent 状态复用 relay-agent-config CLI（只回显掩码），
 *   供应商只输出 id/name/baseUrl/模型摘要与数量，不输出 keyList/accounts；
 * - 修改类操作全部转调既有服务（路由默认值、每日预热、relay-agent-config apply），不复制写盘逻辑。
 */
import { listMagpieProviders, type MagpieProviderView } from './relay-magpie-admin-providers.js'
import { listRoutingGroups, type RoutingGroupWithMembers } from './relay-routing-group.js'
import { readRoutingDefaults, updateRoutingDefaults } from './relay-magpie-routing-defaults.js'
import {
  readMagpieWarmupSettings,
  updateMagpieWarmupSettings,
} from './relay-magpie-daily-warmup.js'
import {
  readMagpieStatsSettings,
  updateMagpieStatsSettings,
  type MagpieStatsSettings,
} from './relay-magpie-stats.js'
import { parseRelayAgentConfigJson, runRelayAgentConfigCli } from './relay-agent-config-cli.js'
import {
  isMcpRecord,
  negotiateMcpProtocolVersion,
  type StreamableMcpDispatchConfig,
  type StreamableMcpToolCallResult,
  type StreamableMcpToolDefinition,
} from '../utils/mcp-streamable.js'

export const MAGPIE_SETTINGS_SERVER_NAME = 'ihui-magpie-settings'
export const MAGPIE_SETTINGS_SERVER_TITLE = 'IHUI AI 设置 MCP'
export const MAGPIE_SETTINGS_ENDPOINT = '/mcp/magpie/settings'
const SERVER_VERSION = '1.0.0'

export type MagpieSettingKey =
  | 'routing.sink'
  | 'routing.firstToken'
  | 'routing.patience'
  | 'warmup.enabled'
  | 'warmup.hourUtc'
  | 'warmup.minuteUtc'
  | 'privacy.countMe'
  | 'privacy.shareUsage'

const SETTING_KEYS: readonly MagpieSettingKey[] = [
  'routing.sink',
  'routing.firstToken',
  'routing.patience',
  'warmup.enabled',
  'warmup.hourUtc',
  'warmup.minuteUtc',
  'privacy.countMe',
  'privacy.shareUsage',
]

export interface MagpieSettingRow {
  key: MagpieSettingKey
  value: boolean | number
  type: 'boolean' | 'integer'
  description: string
  minimum?: number
  maximum?: number
}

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
const WRITE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

export const MAGPIE_SETTINGS_MCP_TOOLS: readonly StreamableMcpToolDefinition[] = [
  {
    name: 'get_config',
    title: '读取当前配置',
    description:
      '读取本机 IHUI AI 的当前设置：已接入的 Coding Agent 与模型（Key 只回显掩码）、供应商与模型摘要（不含 Key/token/账号凭据）、路由组与可设置项。改配置前先读它。',
    inputSchema: objectSchema({}),
    annotations: READ_ANNOTATIONS,
  },
  {
    name: 'list_models',
    title: '列出可用模型',
    description:
      '按关键词列出已配置供应商的模型（id、名称、供应商、是否启用/公开），可按 query 过滤并用 limit 限制条数（默认 50，最多 200）。',
    inputSchema: objectSchema({
      query: {
        type: 'string',
        description: '可选：按模型 id、名称或供应商关键词过滤（不区分大小写）',
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 200,
        default: 50,
        description: '最多返回条数',
      },
    }),
    annotations: READ_ANNOTATIONS,
  },
  {
    name: 'list_settings',
    title: '列出可设置项',
    description:
      '列出可通过 set_setting 修改的设置项当前值与类型说明（路由组默认值、每日预热时间、本机匿名统计隐私开关）。',
    inputSchema: objectSchema({}),
    annotations: READ_ANNOTATIONS,
  },
  {
    name: 'set_setting',
    title: '修改单个设置',
    description:
      '修改一个可设置项：routing.sink（布尔）、routing.firstToken / routing.patience（0–86400 整数）、warmup.enabled（布尔）、warmup.hourUtc（0–23 整数）、warmup.minuteUtc（0–59 整数）、privacy.countMe（布尔，本机匿名统计开关）、privacy.shareUsage（布尔，是否记录供应商/模型/路由名）。只改指定项，不删除任何配置。',
    inputSchema: objectSchema(
      {
        key: {
          type: 'string',
          enum: [...SETTING_KEYS],
          description: '设置项键名，先用 list_settings 查看当前值',
        },
        value: {
          description: '新值（布尔项传布尔值，整数项传整数）',
        },
      },
      ['key', 'value'],
    ),
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: 'set_agent_model',
    title: '修改 Agent 模型',
    description:
      '把本机一个已接入的 Coding Agent（如 claude-code、codex、gemini-cli）使用的模型改成指定模型；复用 relay-agent-config apply，只改模型字段，不改网关地址/Key，返回修改后的摘要（Key 掩码）。',
    inputSchema: objectSchema(
      {
        agent: {
          type: 'string',
          description: 'Agent id（如 claude-code / codex / gemini-cli / opencode）',
        },
        model: { type: 'string', description: '要设置的模型名（1–200 字）' },
      },
      ['agent', 'model'],
    ),
    annotations: WRITE_ANNOTATIONS,
  },
]

export interface MagpieSettingsToolOutput {
  text: string
  data?: Record<string, unknown>
}

function asString(value: unknown, max = 200): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function modelSummary(raw: unknown): Record<string, unknown> | null {
  const m = isMcpRecord(raw) ? raw : {}
  const id = asString(m.id, 200)
  if (!id) return null
  return {
    id,
    name: asString(m.name, 200) || id,
    enabled: m.enabled !== false,
    exposed: m.exposed !== false,
    ...(typeof m.kind === 'string' && m.kind ? { kind: m.kind } : {}),
  }
}

function providerSummary(provider: MagpieProviderView): Record<string, unknown> {
  const models = (provider.models ?? [])
    .map(modelSummary)
    .filter((m): m is Record<string, unknown> => m !== null)
  return {
    id: provider.id,
    name: provider.name,
    baseUrl: provider.baseUrl,
    apiFormat: provider.apiFormat,
    off: provider.off,
    ...(provider.offUntil ? { offUntil: provider.offUntil } : {}),
    exposed: provider.exposed,
    noModels: provider.noModels,
    listOff: provider.listOff,
    routing: provider.routing ?? '',
    affinity: provider.affinity ?? '',
    sink: provider.sink,
    usefirst: provider.usefirst,
    bestInFamily: provider.bestInFamily,
    freeOnly: provider.freeOnly,
    key_count: provider.keyList?.length ?? 0,
    account_count: provider.accounts?.length ?? 0,
    models,
  }
}

function routingGroupSummary(group: RoutingGroupWithMembers): Record<string, unknown> {
  const raw = group as unknown as Record<string, unknown>
  const members = Array.isArray(raw.members)
    ? raw.members.filter(isMcpRecord).map((m) => ({
        model: asString(m.model, 200),
        weight: Number.isFinite(Number(m.weight)) ? Number(m.weight) : 1,
        priority: Number.isFinite(Number(m.priority)) ? Number(m.priority) : 0,
        enabled: m.enabled !== false,
      }))
    : []
  return {
    id: asString(raw.id, 100),
    slug: asString(raw.slug, 100),
    displayName: asString(raw.displayName ?? raw.name, 200),
    ...(typeof raw.strategy === 'string' && raw.strategy ? { strategy: raw.strategy } : {}),
    enabled: raw.enabled !== false,
    ...(typeof raw.remark === 'string' && raw.remark ? { remark: raw.remark.slice(0, 500) } : {}),
    members,
  }
}

function parseBooleanValue(value: unknown, label: string): boolean {
  if (typeof value === 'boolean') return value
  if (value === 1 || value === '1' || value === 'true') return true
  if (value === 0 || value === '0' || value === 'false') return false
  throw new Error(`${label} 必须是布尔值`)
}

function parseIntegerValue(
  value: unknown,
  label: string,
  minimum: number,
  maximum: number,
): number {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').trim())
  if (!Number.isInteger(n) || n < minimum || n > maximum) {
    throw new Error(`${label} 必须是 ${minimum}–${maximum} 的整数`)
  }
  return n
}

function buildSettingRows(
  routing: Awaited<ReturnType<typeof readRoutingDefaults>>,
  warmup: ReturnType<typeof readMagpieWarmupSettings>,
  stats: MagpieStatsSettings,
): MagpieSettingRow[] {
  return [
    {
      key: 'routing.sink',
      value: routing.sink,
      type: 'boolean',
      description: '路由组默认 sink：被限流账号后置',
    },
    {
      key: 'routing.firstToken',
      value: routing.firstToken,
      type: 'integer',
      description: '路由组默认首 token 观察窗口（0–86400）',
      minimum: 0,
      maximum: 86_400,
    },
    {
      key: 'routing.patience',
      value: routing.patience,
      type: 'integer',
      description: '路由组默认等待首 token 秒数（0–86400）',
      minimum: 0,
      maximum: 86_400,
    },
    {
      key: 'warmup.enabled',
      value: warmup.enabled,
      type: 'boolean',
      description: '每日预热是否启用',
    },
    {
      key: 'warmup.hourUtc',
      value: warmup.hourUtc,
      type: 'integer',
      description: '每日预热 UTC 小时（0–23）',
      minimum: 0,
      maximum: 23,
    },
    {
      key: 'warmup.minuteUtc',
      value: warmup.minuteUtc,
      type: 'integer',
      description: '每日预热 UTC 分钟（0–59）',
      minimum: 0,
      maximum: 59,
    },
    {
      key: 'privacy.countMe',
      value: stats.countMe,
      type: 'boolean',
      description: stats.disabledByEnv
        ? '本机匿名统计总开关（当前被 DO_NOT_TRACK / MAGPIE_NO_STATS 强制关闭；只写本机文件，不外发）'
        : '本机匿名统计总开关（只写本机文件，不外发；默认关闭）',
    },
    {
      key: 'privacy.shareUsage',
      value: stats.shareUsage,
      type: 'boolean',
      description: '开启匿名统计时是否记录供应商、模型、路由名称（只写本机文件）',
    },
  ]
}

async function loadSettingRows(): Promise<MagpieSettingRow[]> {
  const routing = await readRoutingDefaults()
  const warmup = readMagpieWarmupSettings()
  const stats = readMagpieStatsSettings()
  return buildSettingRows(routing, warmup, stats)
}

function formatSettingValue(row: MagpieSettingRow): string {
  return `${row.key} = ${String(row.value)}`
}

export async function getMagpieSettingsConfig(): Promise<Record<string, unknown>> {
  const [statusRaw, providers, groups, settings] = await Promise.all([
    runRelayAgentConfigCli(['status', '--json']),
    listMagpieProviders(),
    listRoutingGroups(),
    loadSettingRows(),
  ])
  const parsed = parseRelayAgentConfigJson(statusRaw)
  const status = isMcpRecord(parsed) ? parsed : {}
  const rawAgents = Array.isArray(status.agents) ? status.agents.filter(isMcpRecord) : []
  const agents = rawAgents
    .filter(
      (a) => a.exists === true || Boolean(a.baseUrl) || Boolean(a.model) || Boolean(a.apiKeyMasked),
    )
    .map((a) => ({
      agent: asString(a.agent, 64),
      label: asString(a.label, 100),
      path: asString(a.path, 500),
      exists: a.exists === true,
      baseUrl: typeof a.baseUrl === 'string' ? a.baseUrl : null,
      model: typeof a.model === 'string' ? a.model : null,
      apiKeyMasked: typeof a.apiKeyMasked === 'string' ? a.apiKeyMasked : null,
      fast: a.fast === true,
      tiers: isMcpRecord(a.tiers) ? a.tiers : {},
    }))
  return {
    agents,
    agents_supported: rawAgents.length,
    providers: providers.map(providerSummary),
    routing_groups: groups.map(routingGroupSummary),
    settings,
  }
}

async function listModels(args: Record<string, unknown>): Promise<MagpieSettingsToolOutput> {
  const query = asString(args.query, 200).toLowerCase()
  const limit = args.limit === undefined ? 50 : parseIntegerValue(args.limit, 'limit', 1, 200)
  const providers = await listMagpieProviders()
  const matched: Array<Record<string, unknown>> = []
  for (const provider of providers) {
    for (const raw of provider.models ?? []) {
      const m = isMcpRecord(raw) ? raw : {}
      const id = asString(m.id, 200)
      if (!id) continue
      const name = asString(m.name, 200) || id
      if (
        query &&
        ![id, name, provider.id, provider.name].some((s) => s.toLowerCase().includes(query))
      ) {
        continue
      }
      matched.push({
        id,
        name,
        provider: provider.id,
        providerName: provider.name,
        enabled: m.enabled !== false,
        exposed: m.exposed !== false,
        ...(typeof m.kind === 'string' && m.kind ? { kind: m.kind } : {}),
      })
    }
  }
  const models = matched.slice(0, limit)
  const text = models.length
    ? models
        .map(
          (m) =>
            `${String(m.provider)}/${String(m.id)} (${String(m.name)})${m.enabled === false ? ' [停用]' : ''}`,
        )
        .join('\n')
    : '没有匹配的模型'
  return {
    text,
    data: {
      models,
      total: matched.length,
      truncated: matched.length > models.length,
      limit,
      ...(query ? { query } : {}),
    },
  }
}

async function listSettings(): Promise<MagpieSettingsToolOutput> {
  const rows = await loadSettingRows()
  const text = rows
    .map(
      (row) =>
        `${formatSettingValue(row)}（${row.type}${row.minimum !== undefined ? `，${row.minimum}–${row.maximum}` : ''}）— ${row.description}`,
    )
    .join('\n')
  return { text, data: { settings: rows } }
}

async function setSetting(args: Record<string, unknown>): Promise<MagpieSettingsToolOutput> {
  const key = asString(args.key, 100) as MagpieSettingKey
  if (!SETTING_KEYS.includes(key)) {
    throw new Error(`未知设置项：${key || '(空)'}`)
  }
  if (args.value === undefined || args.value === null) {
    throw new Error(`设置 ${key} 需要提供 value`)
  }
  let value: boolean | number
  switch (key) {
    case 'routing.sink': {
      value = parseBooleanValue(args.value, 'routing.sink')
      await updateRoutingDefaults({ sink: value })
      break
    }
    case 'routing.firstToken': {
      value = parseIntegerValue(args.value, 'routing.firstToken', 0, 86_400)
      await updateRoutingDefaults({ firstToken: value })
      break
    }
    case 'routing.patience': {
      value = parseIntegerValue(args.value, 'routing.patience', 0, 86_400)
      await updateRoutingDefaults({ patience: value })
      break
    }
    case 'warmup.enabled': {
      value = parseBooleanValue(args.value, 'warmup.enabled')
      updateMagpieWarmupSettings({ enabled: value })
      break
    }
    case 'warmup.hourUtc': {
      value = parseIntegerValue(args.value, 'warmup.hourUtc', 0, 23)
      updateMagpieWarmupSettings({ hourUtc: value })
      break
    }
    case 'warmup.minuteUtc': {
      value = parseIntegerValue(args.value, 'warmup.minuteUtc', 0, 59)
      updateMagpieWarmupSettings({ minuteUtc: value })
      break
    }
    case 'privacy.countMe': {
      value = parseBooleanValue(args.value, 'privacy.countMe')
      updateMagpieStatsSettings({ countMe: value })
      break
    }
    case 'privacy.shareUsage': {
      value = parseBooleanValue(args.value, 'privacy.shareUsage')
      updateMagpieStatsSettings({ shareUsage: value })
      break
    }
  }
  return {
    text: `已设置 ${key} = ${String(value)}`,
    data: { key, value },
  }
}

async function setAgentModel(args: Record<string, unknown>): Promise<MagpieSettingsToolOutput> {
  const agent = asString(args.agent, 64)
  if (!/^[a-z0-9-]{1,64}$/.test(agent)) {
    throw new Error('agent 必须是合法的 Agent id（小写字母、数字、连字符）')
  }
  const model = asString(args.model, 200)
  if (!model || /[\r\n\0]/.test(model)) {
    throw new Error('model 必须是 1–200 字的模型名')
  }
  const raw = await runRelayAgentConfigCli(['apply', agent, '--model', model, '--json'])
  const parsed = parseRelayAgentConfigJson(raw)
  const results = isMcpRecord(parsed) && Array.isArray(parsed.results) ? parsed.results : []
  const row = isMcpRecord(results[0]) ? results[0] : {}
  if (row.error) throw new Error(String(row.error))
  const after = isMcpRecord(row.after) ? row.after : null
  const changed = row.changed !== false
  const text = `已把 Agent ${agent} 的模型设为 ${model}${changed ? '' : '（配置未变化）'}`
  return {
    text,
    data: {
      agent,
      model,
      changed,
      ...(after
        ? {
            after: {
              agent: asString(after.agent, 64) || agent,
              model: asString(after.model, 200) || model,
              baseUrl: typeof after.baseUrl === 'string' ? after.baseUrl : null,
              apiKeyMasked: typeof after.apiKeyMasked === 'string' ? after.apiKeyMasked : null,
            },
          }
        : {}),
    },
  }
}

export async function runMagpieSettingsTool(
  name: string,
  args: Record<string, unknown>,
): Promise<MagpieSettingsToolOutput> {
  switch (name) {
    case 'get_config': {
      const data = await getMagpieSettingsConfig()
      return { text: JSON.stringify(data, null, 2), data }
    }
    case 'list_models':
      return listModels(args)
    case 'list_settings':
      return listSettings()
    case 'set_setting':
      return setSetting(args)
    case 'set_agent_model':
      return setAgentModel(args)
    default:
      throw new Error(`未知工具：${name}`)
  }
}

export function buildMagpieSettingsMcpDispatchConfig(): StreamableMcpDispatchConfig {
  return {
    tools: MAGPIE_SETTINGS_MCP_TOOLS,
    buildInitializeResult: (params) => {
      const p = isMcpRecord(params) ? params : {}
      return {
        protocolVersion: negotiateMcpProtocolVersion(p.protocolVersion),
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: MAGPIE_SETTINGS_SERVER_NAME,
          title: MAGPIE_SETTINGS_SERVER_TITLE,
          version: SERVER_VERSION,
        },
        instructions:
          '本机 IHUI AI 的当前设置：已接入的 Agent 与模型、供应商与模型、路由组与可设置项。改配置前先用 get_config 或 list_settings 读取；只有用户明确要求时才修改，并说明改了什么。Key、token 与登录凭据永不读取或写入，也不删除任何配置。',
      }
    },
    runTool: async (name, args): Promise<StreamableMcpToolCallResult> => {
      const out = await runMagpieSettingsTool(name, args)
      return {
        content: [{ type: 'text', text: out.text }],
        ...(out.data ? { structuredContent: out.data } : {}),
      }
    },
  }
}

export function buildMagpieSettingsMcpServerCard(): Record<string, unknown> {
  return {
    name: MAGPIE_SETTINGS_SERVER_NAME,
    title: MAGPIE_SETTINGS_SERVER_TITLE,
    version: SERVER_VERSION,
    description:
      'IHUI AI 设置 MCP：读取本机配置与模型，修改路由默认值/每日预热设置，以及通过既有 Agent 配置 CLI 修改单个 Agent 的模型。',
    protocol: 'MCP Streamable HTTP（JSON-RPC 2.0，单响应 application/json）',
    transport: { type: 'streamable-http', method: 'POST', endpoint: MAGPIE_SETTINGS_ENDPOINT },
    auth: '仅本机回环请求；Authorization: Bearer <完整权限网关 API Key> + X-Api-Secret',
    tools: MAGPIE_SETTINGS_MCP_TOOLS.map((t) => ({
      name: t.name,
      title: t.title,
      description: t.description,
    })),
  }
}

export const MAGPIE_SETTING_KEYS = SETTING_KEYS
