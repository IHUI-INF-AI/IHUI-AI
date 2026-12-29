// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」智能体清单的请求层（2026-12-10 O76 第二十七刀），从 hook 内原样抽出。
 *
 * 这里只做「拿 request 打一套接口、把响应折成屏能用的形状」，一个 React 状态都不碰；
 * 本地状态、幂等移除、调用顺序留在 use-master-agents 本体。
 * 每个函数都以 `message` 回传可直接展示的中文回执 —— 屏上不弹原生提示。
 */
import { masterAgentSlug } from '@ihui/shared'
import { resolveMasterT } from './master-i18n'
import type { MasterAgentSummary } from './MasterScreen'
import type { MasterRequest } from './use-master-chat'
import {
  normalize,
  type DefinitionDetailResponse,
  type MasterAgentCreateInput,
  type MasterAgentDraft,
  type MasterAgentDraftExtras,
  type MasterAgentDraftSnapshot,
  type MasterAgentRollbackResult,
  type MasterAgentVersionView,
  type MasterAgentVersionsResult,
  type UnifiedResponse,
} from './master-agents-types'

type Outcome<T = void> = { ok: true; value: T } | { ok: false; message: string }

function approvalRequiredText(): string {
  return resolveMasterT()('master.agentsRequests.approvalRequired')
}

/** 工具/技能输入框：逗号、顿号或换行分隔，去空去重并保持输入顺序。 */
function parseNameList(value: string): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const part of value.split(/[\n,，、]/)) {
    const name = part.trim()
    if (!name || seen.has(name)) continue
    seen.add(name)
    names.push(name)
  }
  return names
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

/** 取统一清单：一次 GET，行折成屏能直接渲染的形状。 */
export async function fetchAgentList(
  request: MasterRequest,
): Promise<Outcome<MasterAgentSummary[]>> {
  try {
    const res = await request<UnifiedResponse>('/api/agent-registry/unified', { method: 'GET' })
    if (!res.success || !res.data) {
      return { ok: false, message: res.message || resolveMasterT()('master.agentsRequests.listFailed') }
    }
    const list = Array.isArray(res.data.items) ? res.data.items : []
    return { ok: true, value: list.map((row) => normalize(row, resolveMasterT())) }
  } catch {
    return { ok: false, message: resolveMasterT()('master.agentsRequests.listNetwork') }
  }
}

/** 删工作台智能体：后端会一并停用它的调度定义(防「删了还能派活」)。 */
export async function deleteWorkspaceAgent(
  request: MasterRequest,
  agentId: string,
): Promise<Outcome> {
  try {
    const res = await request(`/api/agents/${encodeURIComponent(agentId)}`, { method: 'DELETE' })
    if (!res.success) return { ok: false, message: res.message || resolveMasterT()('master.agentsRequests.deleteFailed') }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: resolveMasterT()('master.agentsRequests.deleteNetwork') }
  }
}

/** 启停一条登记态智能体定义：先读详情取乐观锁版本，再带 ifVersion 调启停端点。 */
export async function setDefinitionStatus(
  request: MasterRequest,
  definitionId: string,
  action: 'enable' | 'disable',
): Promise<Outcome> {
  try {
    const detail = await request<DefinitionDetailResponse>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
      { method: 'GET' },
    )
    const version =
      detail.success && detail.data && typeof detail.data.version === 'number'
        ? detail.data.version
        : 0
    if (version <= 0) {
      return {
        ok: false,
        message: resolveMasterT()('master.agentsRequests.toggleFailed'),
      }
    }
    const res = await request(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/${action}`,
      { method: 'POST', body: JSON.stringify({ ifVersion: version }) },
    )
    if (!res.success) {
      return {
        ok: false,
        message: res.message || resolveMasterT()('master.agentsRequests.toggleFailed'),
      }
    }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: resolveMasterT()('master.agentsRequests.toggleNetwork') }
  }
}

/** 取一条定义，折成编辑抽屉的表单值与乐观锁版本。提示词不截断 —— 截了保存就写没。 */
export async function readDefinitionDraft(
  request: MasterRequest,
  definitionId: string,
): Promise<Outcome<MasterAgentDraftSnapshot>> {
  try {
    const res = await request<DefinitionDetailResponse>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
      { method: 'GET' },
    )
    if (!res.success || !res.data) {
      return { ok: false, message: res.message || resolveMasterT()('master.agentsRequests.definitionFailed') }
    }
    const row = res.data
    const budget = asRecord(row.budget)
    const permissions = asRecord(row.permissions)
    const memoryPolicy = asRecord(row.memoryPolicy)
    const rawMaxTurns = budget?.maxTurns
    const rawPermissionMode = permissions?.mode
    return {
      ok: true,
      value: {
        version: typeof row.version === 'number' ? row.version : 0,
        extras: { budget, permissions, memoryPolicy },
        draft: {
          displayName: String(row.displayName ?? ''),
          description: String(row.description ?? ''),
          systemPrompt: String(row.systemPrompt ?? ''),
          model: row.model ? String(row.model) : '',
          temperature:
            typeof row.temperature === 'number' || typeof row.temperature === 'string'
              ? String(row.temperature)
              : '',
          isDispatchable: row.isDispatchable !== false,
          role: row.role ? String(row.role) : 'custom',
          concurrency: String(row.concurrencyLimit ?? 2),
          maxTurns:
            typeof rawMaxTurns === 'number' || typeof rawMaxTurns === 'string'
              ? String(rawMaxTurns)
              : '',
          permissionMode: typeof rawPermissionMode === 'string' ? rawPermissionMode : '',
          memoryEnabled: memoryPolicy?.enabled !== false,
          tools: Array.isArray(row.tools) ? row.tools.join(resolveMasterT()('master.agentsRequests.listSep')) : '',
          skills: Array.isArray(row.skills) ? row.skills.join(resolveMasterT()('master.agentsRequests.listSep')) : '',
        },
      },
    }
  } catch {
    return { ok: false, message: resolveMasterT()('master.agentsRequests.definitionNetwork') }
  }
}

/**
 * 保存智能体定义（2026-12-17 对齐 Web 高级字段）。
 *
 * 工具/技能/角色/并发/轮次/权限档/记忆闭环全量带上；budget、permissions、
 * memoryPolicy 三个 JSON 列先展开服务端原值再只改对应键，其余策略不丢。
 */
export async function patchDefinitionDraft(
  request: MasterRequest,
  definitionId: string,
  version: number,
  draft: MasterAgentDraft,
  extras?: MasterAgentDraftExtras,
): Promise<Outcome> {
  const nextBudget: Record<string, unknown> = { ...(extras?.budget ?? {}) }
  if (draft.maxTurns.trim()) {
    nextBudget.maxTurns = Math.min(100, Math.max(1, Math.round(Number(draft.maxTurns) || 1)))
  } else {
    delete nextBudget.maxTurns
  }
  const nextPermissions: Record<string, unknown> = { ...(extras?.permissions ?? {}) }
  if (draft.permissionMode) nextPermissions.mode = draft.permissionMode
  else delete nextPermissions.mode
  const nextMemoryPolicy: Record<string, unknown> = { ...(extras?.memoryPolicy ?? {}) }
  if (draft.memoryEnabled) delete nextMemoryPolicy.enabled
  else nextMemoryPolicy.enabled = false
  try {
    const res = await request(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          ifVersion: version,
          displayName: draft.displayName.trim(),
          description: draft.description.trim(),
          role: draft.role.trim() || 'custom',
          model: draft.model.trim() ? draft.model.trim() : null,
          ...(draft.temperature.trim() ? { temperature: Number(draft.temperature) } : {}),
          concurrencyLimit: Math.min(8, Math.max(1, Number(draft.concurrency) || 2)),
          budget: nextBudget,
          permissions: nextPermissions,
          memoryPolicy: nextMemoryPolicy,
          isDispatchable: draft.isDispatchable,
          systemPrompt: draft.systemPrompt,
          tools: parseNameList(draft.tools),
          skills: parseNameList(draft.skills),
          changeSummary: resolveMasterT()('master.agentsRequests.editSummary'),
          reason: resolveMasterT()('master.agentsRequests.editReason'),
        }),
      },
    )
    if (!res.success) {
      if (res.status === 428) {
        return {
          ok: false,
          message: resolveMasterT()('master.agentsRequests.saveApprovalRequired'),
        }
      }
      return { ok: false, message: res.message || resolveMasterT()('master.agentsRequests.saveFailed') }
    }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: resolveMasterT()('master.agentsRequests.saveNetwork') }
  }
}

/** 取定义的历史版本（与 Web 编辑器同一个 GET，按需调用）。 */
export async function fetchDefinitionVersions(
  request: MasterRequest,
  definitionId: string,
): Promise<MasterAgentVersionsResult> {
  try {
    const res = await request<{ items?: MasterAgentVersionView[] }>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/versions?limit=50`,
      { method: 'GET' },
    )
    if (!res.success) {
      return {
        ok: false,
        items: [],
        message: res.message || resolveMasterT()('master.agentsRequests.versionsFailed'),
      }
    }
    const items = Array.isArray(res.data?.items) ? res.data.items : []
    return { ok: true, items }
  } catch {
    return { ok: false, items: [], message: resolveMasterT()('master.agentsRequests.versionsNetwork') }
  }
}

/** 回滚到指定历史版本（生成新版本，旧版本保留）；428 原话提示需要审批。 */
export async function rollbackDefinitionVersion(
  request: MasterRequest,
  definitionId: string,
  version: number,
  targetVersion: number,
): Promise<MasterAgentRollbackResult> {
  try {
    const res = await request<{ requiresApproval?: boolean; approvalId?: string }>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/rollback`,
      {
        method: 'POST',
        body: JSON.stringify({
          targetVersion,
          ifVersion: version,
          reason: resolveMasterT()('master.agentsRequests.rollbackReason'),
        }),
      },
    )
    if (res.status === 428) {
      return { ok: false, requiresApproval: true, message: approvalRequiredText() }
    }
    if (!res.success) {
      return { ok: false, message: res.message || resolveMasterT()('master.agentsRequests.rollbackFailed') }
    }
    if (res.data?.requiresApproval) {
      return { ok: false, requiresApproval: true, message: approvalRequiredText() }
    }
    return { ok: true }
  } catch {
    return { ok: false, message: resolveMasterT()('master.agentsRequests.rollbackNetwork') }
  }
}

/** 新建智能体定义：机器名由 shared 的 masterAgentSlug 生成。 */
export async function createAgentDefinition(
  request: MasterRequest,
  displayName: string,
  input: MasterAgentCreateInput,
): Promise<Outcome> {
  try {
    const res = await request('/api/agent-registry/definitions', {
      method: 'POST',
      body: JSON.stringify({
        name: masterAgentSlug(displayName),
        displayName,
        description: input.description?.trim() || undefined,
        scope: input.scope ?? 'personal',
        teamId: input.scope === 'team' ? (input.teamId ?? null) : null,
        role: input.role?.trim() || 'custom',
        model: input.model?.trim() || null,
        tools: input.tools ?? [],
        skills: input.skills ?? [],
        systemPrompt: input.systemPrompt?.trim() || undefined,
      }),
    })
    if (!res.success) return { ok: false, message: res.message || resolveMasterT()('master.agentsRequests.createFailed') }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: resolveMasterT()('master.agentsRequests.createNetwork') }
  }
}

/**
 * 删智能体定义：预检拿令牌 → 建审批单 → 带机器名批准，三步缺一不可。
 *
 * 只删定义记录（进回收站 30 天可恢复），不动工作台智能体。机器名（name）
 * 必须从详情里现取 —— 审批后端逐字比对的是它，拿显示名去批准会被拒。
 */
export async function deleteDefinitionChain(
  request: MasterRequest,
  definitionId: string,
): Promise<Outcome> {
  try {
    const detail = await request<DefinitionDetailResponse>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
      { method: 'GET' },
    )
    const machineName = detail.success && detail.data ? String(detail.data.name ?? '').trim() : ''
    if (!machineName) {
      return { ok: false, message: detail.message || resolveMasterT()('master.agentsRequests.noMachineName') }
    }
    const precheck = await request<{ precheckToken?: string }>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/precheck-delete`,
      { method: 'POST', body: JSON.stringify({}) },
    )
    const token = precheck.success && precheck.data ? precheck.data.precheckToken : ''
    if (!token) return { ok: false, message: precheck.message || resolveMasterT()('master.agentsRequests.precheckFailed') }
    const created = await request<{ approvalId?: string }>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
      { method: 'DELETE', body: JSON.stringify({ precheckToken: token, reason: resolveMasterT()('master.agentsRequests.deleteReason') }) },
    )
    const approvalId = created.success && created.data ? created.data.approvalId : ''
    if (!approvalId) {
      return { ok: false, message: created.message || resolveMasterT()('master.agentsRequests.approvalCreateFailed') }
    }
    // 用户已在屏中确认过；后端仍会重跑预检、消费审批，不存在绕过确认的路径。
    const approved = await request(
      `/api/agent-registry/approvals/${encodeURIComponent(approvalId)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ typedName: machineName, reason: resolveMasterT()('master.agentsRequests.deleteConfirmReason') }),
      },
    )
    if (!approved.success) {
      return { ok: false, message: approved.message || resolveMasterT()('master.agentsRequests.approveFailed') }
    }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: resolveMasterT()('master.agentsRequests.deleteNetwork') }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
