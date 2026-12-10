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
import type { MasterAgentSummary } from './MasterScreen'
import type { MasterRequest } from './use-master-chat'
import {
  normalize,
  type DefinitionDetailResponse,
  type MasterAgentCreateInput,
  type MasterAgentDraft,
  type MasterAgentDraftSnapshot,
  type UnifiedResponse,
} from './master-agents-types'

type Outcome<T = void> = { ok: true; value: T } | { ok: false; message: string }

/** 取统一清单：一次 GET，行折成屏能直接渲染的形状。 */
export async function fetchAgentList(
  request: MasterRequest,
): Promise<Outcome<MasterAgentSummary[]>> {
  try {
    const res = await request<UnifiedResponse>('/api/agent-registry/unified', { method: 'GET' })
    if (!res.success || !res.data) {
      return { ok: false, message: res.message || '智能体清单没取回来,稍后再试。' }
    }
    const list = Array.isArray(res.data.items) ? res.data.items : []
    return { ok: true, value: list.map((row) => normalize(row)) }
  } catch {
    return { ok: false, message: '网络不通,智能体清单没取回来。' }
  }
}

/** 删工作台智能体：后端会一并停用它的调度定义(防"删了还能派活")。 */
export async function deleteWorkspaceAgent(
  request: MasterRequest,
  agentId: string,
): Promise<Outcome> {
  try {
    const res = await request(`/api/agents/${encodeURIComponent(agentId)}`, { method: 'DELETE' })
    if (!res.success) return { ok: false, message: res.message || '删除没成功,稍后再试。' }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: '网络不通,删除没成功。' }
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
      return { ok: false, message: res.message || '这条定义的提示词没取回来，稍后再试。' }
    }
    const row = res.data
    return {
      ok: true,
      value: {
        version: typeof row.version === 'number' ? row.version : 0,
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
        },
      },
    }
  } catch {
    return { ok: false, message: '网络不通，提示词没取回来。' }
  }
}

/**
 * 保存提示词与模型。字段集与 Web 的 MasterAgentEditor 对齐，
 * 但只带这六项（PATCH 是部分更新，工具/技能/角色/并发保持原值）。
 */
export async function patchDefinitionDraft(
  request: MasterRequest,
  definitionId: string,
  version: number,
  draft: MasterAgentDraft,
): Promise<Outcome> {
  try {
    const res = await request(`/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ifVersion: version,
        displayName: draft.displayName.trim(),
        description: draft.description.trim(),
        model: draft.model.trim() ? draft.model.trim() : null,
        ...(draft.temperature.trim() ? { temperature: Number(draft.temperature) } : {}),
        isDispatchable: draft.isDispatchable,
        systemPrompt: draft.systemPrompt,
        changeSummary: '在总管里编辑提示词',
        reason: '本人编辑',
      }),
    })
    if (!res.success) return { ok: false, message: res.message || '保存没成功，稍后再试。' }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: '网络不通，保存没成功。' }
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
    if (!res.success) return { ok: false, message: res.message || '新建没成功，稍后再试。' }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: '网络不通，新建没成功。' }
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
    const machineName =
      detail.success && detail.data ? String(detail.data.name ?? '').trim() : ''
    if (!machineName) {
      return { ok: false, message: detail.message || '没读到这条定义的机器名，删除没发起。' }
    }
    const precheck = await request<{ precheckToken?: string }>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/precheck-delete`,
      { method: 'POST', body: JSON.stringify({}) },
    )
    const token = precheck.success && precheck.data ? precheck.data.precheckToken : ''
    if (!token) return { ok: false, message: precheck.message || '预检没通过，删除没发起。' }
    const created = await request<{ approvalId?: string }>(
      `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
      { method: 'DELETE', body: JSON.stringify({ precheckToken: token, reason: '在总管里删除' }) },
    )
    const approvalId = created.success && created.data ? created.data.approvalId : ''
    if (!approvalId) {
      return { ok: false, message: created.message || '审批单没建起来，删除没发起。' }
    }
    // 用户已在屏中确认过；后端仍会重跑预检、消费审批，不存在绕过确认的路径。
    const approved = await request(
      `/api/agent-registry/approvals/${encodeURIComponent(approvalId)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ typedName: machineName, reason: '本人确认删除' }),
      },
    )
    if (!approved.success) {
      return { ok: false, message: approved.message || '批准没成功，删除没执行。' }
    }
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, message: '网络不通，删除没成功。' }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
