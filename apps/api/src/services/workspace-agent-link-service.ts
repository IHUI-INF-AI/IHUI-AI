// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工作台智能体 → 总管可派定义（2026-12-12 抽为服务）。
 *
 * 原先这段只活在 `workspace-agents-internal.ts` 的内部操作面里，网页端没有出口，
 * 用户只能对着总管说"把某某接进调度"。抽出来后，内部工具面与网页按钮共用同一条
 * 幂等链路：同一个人、同一个工作台智能体只会有一条未删除定义。
 */
import { and, eq, ne } from 'drizzle-orm'
import { agentDefinitions } from '@ihui/database'

import { findAgentById } from '../db/agents-queries.js'
import { db } from '../db/index.js'
import { AppError } from '../errors/AppError.js'
import {
  createAgentDefinition,
  setAgentDefinitionEnabled,
  updateAgentDefinition,
  type AgentRegistryActor,
  type UpdateAgentDefinitionInput,
} from './agent-registry-service.js'

/** 工作台智能体必须属于调用者本人才允许接进派单面（防止替别人建定义）。 */
export class LinkError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly statusCode: number,
  ) {
    super(message)
  }
}

export async function findLinkedDefinition(userId: string, agentId: string) {
  const rows = await db
    .select({
      id: agentDefinitions.id,
      name: agentDefinitions.name,
      status: agentDefinitions.status,
      isDispatchable: agentDefinitions.isDispatchable,
      version: agentDefinitions.version,
    })
    .from(agentDefinitions)
    .where(
      and(
        eq(agentDefinitions.marketAgentId, agentId),
        eq(agentDefinitions.ownerUserId, userId),
        ne(agentDefinitions.status, 'deleted'),
      ),
    )
    .limit(1)
  return rows[0]
}

/**
 * 工作台智能体 → 可派定义（幂等）。
 *
 * 定义是总管 `agent_ops.dispatch` 唯一能解析的种类（AgentDefinitionProvider 读
 * agent_definitions），所以"接进调度"就是在这里建一条 personal 定义：
 * systemPrompt 取 agents.agent_prompt、model 取 agents.agent_model，
 * marketAgentId 回指 agents.agent_id、isDispatchable=true。
 * 机器名用 `ws_<agentId 前 8 位>`，与工作台的中文名解耦（定义名有字符集约束）。
 */
export async function linkWorkspaceAgent(actor: AgentRegistryActor, agentId: string) {
  const agent = await findAgentById(agentId)
  if (!agent) throw new LinkError('AGENT_NOT_FOUND', '工作台智能体不存在', 404)
  if (String(agent.userId ?? '') !== actor.userId) {
    throw new LinkError('AGENT_FORBIDDEN', '只能把自己创建的工作台智能体接进调度', 403)
  }
  const existing = await findLinkedDefinition(actor.userId, agentId)
  if (existing) {
    // 定义可能被用户在注册表里停用过（status=disabled）或关过派单开关。
    // 这时工作台行仍显示「未接调度」，用户再点一次“接进调度”必须真的把它接回来，
    // 不能只回一句“早就接上了”却依然不可派活。
    let view = existing
    let reactivated = false
    if (existing.status !== 'active') {
      view = await setAgentDefinitionEnabled(actor, existing.id, true, existing.version)
      reactivated = true
    }
    if (!view.isDispatchable) {
      view = await updateAgentDefinition(actor, existing.id, {
        ifVersion: view.version,
        isDispatchable: true,
      })
      reactivated = true
    }
    return {
      created: false,
      reactivated,
      definitionId: view.id,
      definitionName: view.name,
      definitionStatus: view.status,
      isDispatchable: view.isDispatchable,
    }
  }
  const baseName = `ws_${agentId.replace(/-/g, '').slice(0, 8)}`
  const candidates = [baseName, `${baseName}_${Date.now().toString(36).slice(-4)}`]
  let lastError: unknown
  for (const name of candidates) {
    try {
      const view = await createAgentDefinition(actor, {
        scope: 'personal',
        name,
        displayName: agent.name.slice(0, 100),
        description: agent.description?.trim() || '从工作台接进总管调度，可直接派活。',
        role: 'custom',
        systemPrompt: agent.agentPrompt ?? '',
        model: agent.agentModel ?? null,
        isDispatchable: true,
        marketAgentId: agentId,
        metadata: { source: 'workspace_agents.link' },
        reason: '总管把工作台智能体接进派单面',
      })
      return {
        created: true,
        reactivated: false,
        definitionId: view.id,
        definitionName: view.name,
        definitionStatus: view.status,
        isDispatchable: view.isDispatchable,
      }
    } catch (err) {
      lastError = err
      // 只有名称撞车才换后缀重试；越权/校验错直接抛给调用方。
      if (!(err instanceof AppError) || err.errorCode !== 'AGENT_NAME_TAKEN') throw err
    }
  }
  throw lastError
}

/**
 * 工作台智能体改提示词/模型/名称后，同步已接进派单面的定义。
 *
 * 公网 PUT /api/agents/:agentId 与内部 workspace_agents.update 共用这一条同步链，
 * 避免两边字段口径漂移。未接调度（没有未删除定义）时原样返回 null。
 */
export async function syncLinkedDefinitionFromWorkspaceAgent(
  actor: AgentRegistryActor,
  agentId: string,
  patch: {
    displayName?: string
    description?: string | null
    systemPrompt?: string | null
    model?: string | null
  },
) {
  const linked = await findLinkedDefinition(actor.userId, agentId)
  if (!linked) return null
  const input: UpdateAgentDefinitionInput = { ifVersion: linked.version }
  if (patch.displayName !== undefined) {
    const name = patch.displayName.trim()
    if (name) input.displayName = name.slice(0, 100)
  }
  if (patch.description !== undefined) input.description = String(patch.description ?? '')
  if (patch.systemPrompt !== undefined) input.systemPrompt = String(patch.systemPrompt ?? '')
  if (patch.model !== undefined) input.model = patch.model
  if (Object.keys(input).length <= 1) return null
  return updateAgentDefinition(actor, linked.id, input)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
