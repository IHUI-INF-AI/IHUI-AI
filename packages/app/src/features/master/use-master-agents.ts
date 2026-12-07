// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」智能体清单 —— RN 端与小程序端共用的一份数据层(2026-12-06 立)。
 *
 * Web 端的总管面板能看/删全部智能体,移动端此前只有聊天 —— 两端能力不对等。
 * 本 hook 把"取统一清单、删工作台智能体"这两件事收在共享层,屏只负责画,
 * 让 RN 与小程序直渲同一份,不各抄一遍请求逻辑。
 *
 * 口径:
 * - 清单走 /api/agent-registry/unified,含 source/actions/dispatchable,
 *   与 Web 面板同一个后端投影;
 * - 删除只对工作台条目开放(actions 含 'delete'),角色/定义走各自的删除链,
 *   不在这里冒充;
 * - 删除后本地幂等移除,不整表重拉 —— 少一次闪烁。
 */

import { useCallback, useState } from 'react'
import type { MasterRequest } from './use-master-chat'
import type { MasterAgentSummary } from './MasterScreen'

interface UnifiedResponse {
  items?: Array<{
    id?: string
    source?: string
    sourceLabel?: string
    name?: string
    displayName?: string
    description?: string
    status?: string
    updatedAt?: string
    dispatchable?: boolean | null
    definitionName?: string | null
    definitionId?: string | null
    actions?: string[]
    /** 战绩（注册表项才有）——与 web 面板同一份后端聚合，前端不二次计算 */
    stats?: {
      runs7d?: number
      runsTotal?: number
      successRate?: number
      lastRunAt?: string | null
    }
  }>
}

export interface UseMasterAgentsOptions {
  request: MasterRequest
}

/**
 * 编辑抽屉的表单值（2026-12-06）。
 *
 * 只收「提示词与模型」这组核心字段 —— 与 Web 的 MasterAgentEditor 同一批
 * 后端字段，但工具/技能/角色/并发这些高级项不搬到手机上：PATCH 是部分更新，
 * 不带就不动，原值不会被冲掉。
 */
export interface MasterAgentDraft {
  displayName: string
  description: string
  systemPrompt: string
  model: string
  temperature: string
  isDispatchable: boolean
}

/** 取回草稿时连同乐观锁版本一起给出：PATCH 必须带 ifVersion，否则服务端拒写。 */
export interface MasterAgentDraftSnapshot {
  draft: MasterAgentDraft
  version: number
}

export interface UseMasterAgentsResult {
  items: MasterAgentSummary[]
  loading: boolean
  errorText: string
  /** 正在删的那条 id(按钮转圈/禁用),null 表示空闲 */
  deletingId: string | null
  refresh: () => Promise<void>
  remove: (agentId: string) => Promise<boolean>
  /** 正在删的定义 id（注册表条目），null 表示空闲 */
  definitionDeletingId: string | null
  definitionDeleteError: string
  /**
   * 删智能体定义：预检拿令牌 → 建审批单 → 带机器名批准，三步缺一不可。
   * 删的是定义记录（进回收站 30 天可恢复），不是工作台智能体本身。
   */
  removeDefinition: (definitionId: string) => Promise<boolean>
  /** 编辑抽屉的取数/保存（走注册表定义接口，与 Web 编辑器同源） */
  draftLoading: boolean
  saving: boolean
  draftError: string
  loadDraft: (definitionId: string) => Promise<MasterAgentDraftSnapshot | null>
  saveDraft: (definitionId: string, version: number, draft: MasterAgentDraft) => Promise<boolean>
}

/** 把后端可能缺字段的行折成屏能直接渲染的形状,缺省值只在这一处定。 */
function normalize(raw: NonNullable<UnifiedResponse['items']>[number]): MasterAgentSummary {
  return {
    id: String(raw.id ?? ''),
    source: String(raw.source ?? 'workspace'),
    sourceLabel: String(raw.sourceLabel ?? '智能体'),
    name: String(raw.displayName ?? raw.name ?? '未命名智能体'),
    description: String(raw.description ?? ''),
    status: String(raw.status ?? 'active'),
    dispatchable: raw.dispatchable ?? null,
    definitionName: raw.definitionName ?? null,
    definitionId: raw.definitionId ?? null,
    actions: Array.isArray(raw.actions) ? raw.actions : [],
    // 只在后端真给了数字时才挂 stats —— 缺字段就不画体检角标,不拿 0 冒充「没跑过」
    stats:
      raw.stats && typeof raw.stats.runsTotal === 'number'
        ? {
            runs7d: typeof raw.stats.runs7d === 'number' ? raw.stats.runs7d : 0,
            runsTotal: raw.stats.runsTotal,
            successRate: typeof raw.stats.successRate === 'number' ? raw.stats.successRate : 0,
            lastRunAt: raw.stats.lastRunAt ?? null,
          }
        : undefined,
  }
}

interface DefinitionDetailResponse {
  id?: string
  /** 机器名：删除审批要求逐字核对的就是它，显示名不算。 */
  name?: string
  displayName?: string
  description?: string
  systemPrompt?: string
  model?: string | null
  temperature?: number | string | null
  isDispatchable?: boolean | null
  version?: number
}

export function useMasterAgents(options: UseMasterAgentsOptions): UseMasterAgentsResult {
  const { request } = options
  const [items, setItems] = useState<MasterAgentSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [definitionDeletingId, setDefinitionDeletingId] = useState<string | null>(null)
  const [definitionDeleteError, setDefinitionDeleteError] = useState('')
  const [draftLoading, setDraftLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftError, setDraftError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setErrorText('')
    try {
      const res = await request<UnifiedResponse>('/api/agent-registry/unified', {
        method: 'GET',
      })
      if (!res.success || !res.data) {
        setErrorText(res.message || '智能体清单没取回来,稍后再试。')
        return
      }
      const list = Array.isArray(res.data.items) ? res.data.items : []
      setItems(list.map((row) => normalize(row)))
    } catch {
      setErrorText('网络不通,智能体清单没取回来。')
    } finally {
      setLoading(false)
    }
  }, [request])

  /**
   * 删除工作台智能体。后端会一并停用它的调度定义(防"删了还能派活"),
   * 这里成功后只做本地移除 —— 不重拉清单,避免抽屉闪一下。
   */
  const remove = useCallback(
    async (agentId: string): Promise<boolean> => {
      setDeletingId(agentId)
      setErrorText('')
      try {
        const res = await request(`/api/agents/${encodeURIComponent(agentId)}`, {
          method: 'DELETE',
        })
        if (!res.success) {
          setErrorText(res.message || '删除没成功,稍后再试。')
          return false
        }
        setItems((prev) => prev.filter((row) => row.id !== agentId))
        return true
      } catch {
        setErrorText('网络不通,删除没成功。')
        return false
      } finally {
        setDeletingId(null)
      }
    },
    [request],
  )

  /**
   * 取一条定义，折成编辑抽屉的表单值与乐观锁版本。
   * 提示词可能很长，这里不做截断 —— 截了保存就会把后半段写没。
   */
  const loadDraft = useCallback(
    async (definitionId: string): Promise<MasterAgentDraftSnapshot | null> => {
      setDraftLoading(true)
      setDraftError('')
      try {
        const res = await request<DefinitionDetailResponse>(
          `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
          { method: 'GET' },
        )
        if (!res.success || !res.data) {
          setDraftError(res.message || '这条定义的提示词没取回来，稍后再试。')
          return null
        }
        const row = res.data
        const version = typeof row.version === 'number' ? row.version : 0
        return {
          version,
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
        }
      } catch {
        setDraftError('网络不通，提示词没取回来。')
        return null
      } finally {
        setDraftLoading(false)
      }
    },
    [request],
  )

  /**
   * 保存提示词与模型。字段集与 Web 的 MasterAgentEditor 对齐，
   * 但只带这六项（PATCH 是部分更新，工具/技能/角色/并发保持原值）。
   */
  const saveDraft = useCallback(
    async (definitionId: string, version: number, draft: MasterAgentDraft): Promise<boolean> => {
      if (!draft.displayName.trim()) {
        setDraftError('显示名不能为空。')
        return false
      }
      setSaving(true)
      setDraftError('')
      try {
        const res = await request(
          `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
          {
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
          },
        )
        if (!res.success) {
          setDraftError(res.message || '保存没成功，稍后再试。')
          return false
        }
        // 名字/描述/可派活状态可能都变了，清单整表重拉一次再关抽屉。
        await refresh()
        return true
      } catch {
        setDraftError('网络不通，保存没成功。')
        return false
      } finally {
        setSaving(false)
      }
    },
    [request, refresh],
  )

  /**
   * 删智能体定义（2026-12-06）：Web 面板的三步链原样搬进共享层。
   *
   * 只删定义记录，不动工作台智能体；记录进回收站 30 天内可恢复。
   * 机器名（name）必须从详情里现取 —— 审批后端逐字比对的是它，
   * 拿显示名去批准会被拒。
   */
  const removeDefinition = useCallback(
    async (definitionId: string): Promise<boolean> => {
      setDefinitionDeletingId(definitionId)
      setDefinitionDeleteError('')
      try {
        const detail = await request<DefinitionDetailResponse>(
          `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
          { method: 'GET' },
        )
        const machineName =
          detail.success && detail.data ? String(detail.data.name ?? '').trim() : ''
        if (!machineName) {
          setDefinitionDeleteError(detail.message || '没读到这条定义的机器名，删除没发起。')
          return false
        }
        const precheck = await request<{ precheckToken?: string }>(
          `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/precheck-delete`,
          { method: 'POST', body: JSON.stringify({}) },
        )
        const token = precheck.success && precheck.data ? precheck.data.precheckToken : ''
        if (!token) {
          setDefinitionDeleteError(precheck.message || '预检没通过，删除没发起。')
          return false
        }
        const created = await request<{ approvalId?: string }>(
          `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
          {
            method: 'DELETE',
            body: JSON.stringify({ precheckToken: token, reason: '在总管里删除' }),
          },
        )
        const approvalId = created.success && created.data ? created.data.approvalId : ''
        if (!approvalId) {
          setDefinitionDeleteError(created.message || '审批单没建起来，删除没发起。')
          return false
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
          setDefinitionDeleteError(approved.message || '批准没成功，删除没执行。')
          return false
        }
        setItems((prev) =>
          prev.filter((row) => row.id !== definitionId && row.definitionId !== definitionId),
        )
        return true
      } catch {
        setDefinitionDeleteError('网络不通，删除没成功。')
        return false
      } finally {
        setDefinitionDeletingId(null)
      }
    },
    [request],
  )

  return {
    items,
    loading,
    errorText,
    deletingId,
    refresh,
    remove,
    definitionDeletingId,
    definitionDeleteError,
    removeDefinition,
    draftLoading,
    saving,
    draftError,
    loadDraft,
    saveDraft,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
