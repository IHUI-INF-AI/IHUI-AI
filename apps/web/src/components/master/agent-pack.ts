// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」导出 / 导入（ihui-agent-pack v1）。
 *
 * 目的：把一只或一批智能体的可携带配置（名字、人设提示词、模型、工具、技能等）
 * 打包成一份 JSON 文件，换台设备 / 换个账号 / 备份后能一键导回来。
 * 只搬「配置」不搬「运行数据」：id、版本号、统计、内置标记、团队归属一律不导出，
 * 导入时一律在导入者名下新建（scope=personal），不覆盖别人的东西。
 */
import { padNumber } from '@ihui/shared/utils/pad'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { finiteNumberOrUndefined as num } from '@ihui/shared/utils/number-guard'

export const AGENT_PACK_KIND = 'ihui-agent-pack'
export const AGENT_PACK_VERSION = 1

export interface AgentPackAgent {
  name: string
  displayName: string
  description?: string
  role?: string
  systemPrompt?: string
  model?: string | null
  temperature?: number
  maxTokens?: number | null
  tools?: string[]
  skills?: string[]
  concurrencyLimit?: number
  isDispatchable?: boolean
}

export interface AgentPack {
  kind: typeof AGENT_PACK_KIND
  version: number
  exportedAt: string
  agents: AgentPackAgent[]
}

export type AgentPackErrorCode = 'format' | 'version' | 'empty' | 'agent'

export class AgentPackError extends Error {
  code: AgentPackErrorCode
  constructor(code: AgentPackErrorCode) {
    super(code)
    this.name = 'AgentPackError'
    this.code = code
  }
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined
}

function strList(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined
  const list = v
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim())
  return list.length ? Array.from(new Set(list)) : undefined
}

/** 从定义详情里摘出可携带字段（白名单，绝不整包 spread）。 */
export function pickPortableAgent(detail: Record<string, unknown>): AgentPackAgent | null {
  const name = str(detail.name)
  const displayName = str(detail.displayName)
  if (!name && !displayName) return null
  const out: AgentPackAgent = {
    name: name ?? displayName ?? '',
    displayName: displayName ?? name ?? '',
  }
  const description = str(detail.description)
  if (description) out.description = description
  const role = str(detail.role)
  if (role) out.role = role
  const systemPrompt = str(detail.systemPrompt)
  if (systemPrompt) out.systemPrompt = systemPrompt
  if (typeof detail.model === 'string' || detail.model === null)
    out.model = detail.model as string | null
  const temperature = num(detail.temperature)
  if (temperature !== undefined) out.temperature = temperature
  if (typeof detail.maxTokens === 'number' || detail.maxTokens === null)
    out.maxTokens = detail.maxTokens as number | null
  const tools = strList(detail.tools)
  if (tools) out.tools = tools
  const skills = strList(detail.skills)
  if (skills) out.skills = skills
  const concurrency = num(detail.concurrencyLimit)
  if (concurrency !== undefined) out.concurrencyLimit = concurrency
  if (typeof detail.isDispatchable === 'boolean') out.isDispatchable = detail.isDispatchable
  return out
}

/** 归一化一条导入条目；字段不合法就点名（不静默丢）。 */
export function normalizePackAgent(raw: unknown): AgentPackAgent {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new AgentPackError('agent')
  const detail = raw as Record<string, unknown>
  const picked = pickPortableAgent(detail)
  if (!picked) throw new AgentPackError('agent')
  if (!picked.name || !picked.displayName) throw new AgentPackError('agent')
  return picked
}

export function buildAgentPack(agents: AgentPackAgent[], now = new Date()): AgentPack {
  return {
    kind: AGENT_PACK_KIND,
    version: AGENT_PACK_VERSION,
    exportedAt: now.toISOString(),
    agents,
  }
}

export function serializeAgentPack(pack: AgentPack): string {
  return `${JSON.stringify(pack, null, 2)}\n`
}

export function parseAgentPack(text: string): AgentPack {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new AgentPackError('format')
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new AgentPackError('format')
  const obj = raw as Record<string, unknown>
  if (obj.kind !== AGENT_PACK_KIND) throw new AgentPackError('format')
  if (obj.version !== AGENT_PACK_VERSION) throw new AgentPackError('version')
  if (!Array.isArray(obj.agents)) throw new AgentPackError('format')
  if (obj.agents.length === 0) throw new AgentPackError('empty')
  if (obj.agents.length > 100) throw new AgentPackError('format')
  const agents = obj.agents.map((item) => normalizePackAgent(item))
  return {
    kind: AGENT_PACK_KIND,
    version: AGENT_PACK_VERSION,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : '',
    agents,
  }
}

export interface AgentPackImportReceiptItem {
  name: string
  ok: boolean
  reason?: string
}

export interface AgentPackImportReceipt {
  total: number
  succeeded: number
  failed: number
  items: AgentPackImportReceiptItem[]
}

/** 逐条新建（单条失败不拖累整批），返回逐项回执：哪只成了、哪只没成、为什么。 */
export async function importAgentPack(
  pack: AgentPack,
  create: (body: Record<string, unknown>) => Promise<unknown>,
  describeError: (err: unknown) => string = (err) => errorMessage(err),
): Promise<AgentPackImportReceipt> {
  const items: AgentPackImportReceiptItem[] = []
  for (const agent of pack.agents) {
    try {
      const body: Record<string, unknown> = {
        scope: 'personal',
        name: agent.name,
        displayName: agent.displayName,
        role: agent.role ?? 'custom',
      }
      if (agent.description) body.description = agent.description
      if (agent.systemPrompt) body.systemPrompt = agent.systemPrompt
      if (agent.model !== undefined) body.model = agent.model
      if (agent.temperature !== undefined) body.temperature = agent.temperature
      if (agent.maxTokens !== undefined) body.maxTokens = agent.maxTokens
      if (agent.tools?.length) body.tools = agent.tools
      if (agent.skills?.length) body.skills = agent.skills
      if (agent.concurrencyLimit !== undefined) body.concurrencyLimit = agent.concurrencyLimit
      if (agent.isDispatchable !== undefined) body.isDispatchable = agent.isDispatchable
      await create(body)
      items.push({ name: agent.displayName, ok: true })
    } catch (err) {
      items.push({ name: agent.displayName, ok: false, reason: describeError(err) })
    }
  }
  const succeeded = items.filter((x) => x.ok).length
  return { total: items.length, succeeded, failed: items.length - succeeded, items }
}

export function agentPackFilename(now = new Date()): string {
  return `ihui-agents-${now.getFullYear()}${padNumber(now.getMonth() + 1)}${padNumber(now.getDate())}-${padNumber(now.getHours())}${padNumber(now.getMinutes())}.json`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
