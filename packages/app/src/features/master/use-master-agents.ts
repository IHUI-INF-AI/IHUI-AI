// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」智能体清单 —— RN 端与小程序端共用的一份数据层(2026-12-06 立)。
 *
 * Web 端的总管面板能看/删全部智能体,移动端此前只有聊天 —— 两端能力不对等。
 * 本 hook 把「取统一清单、删工作台智能体」这两件事收在共享层,屏只负责画,
 * 让 RN 与小程序直渲同一份,不各抄一遍请求逻辑。
 *
 * 口径:
 * - 清单走 /api/agent-registry/unified,含 source/actions/dispatchable,
 *   与 Web 面板同一个后端投影;
 * - 删除只对工作台条目开放(actions 含 'delete'),角色/定义走各自的删除链,
 *   不在这里冒充;
 * - 删除后本地幂等移除,不整表重拉 —— 少一次闪烁。
 *
 * 2026-12-10 O76 第二十七刀：类型搬进 master-agents-types，请求搬进
 * master-agents-requests，本文件只剩状态与调用顺序。
 */

import { useCallback, useState } from 'react'
import { useMasterT } from './master-i18n'
import type { MasterAgentSummary } from './MasterScreen'
import type {
  MasterAgentCreateInput,
  MasterAgentDraft,
  MasterAgentDraftExtras,
  MasterAgentDraftSnapshot,
  MasterAgentRollbackResult,
  MasterAgentVersionsResult,
  UseMasterAgentsOptions,
  UseMasterAgentsResult,
} from './master-agents-types'
import {
  createAgentDefinition,
  deleteDefinitionChain,
  deleteWorkspaceAgent,
  fetchAgentList,
  fetchDefinitionVersions,
  patchDefinitionDraft,
  readDefinitionDraft,
  rollbackDefinitionVersion,
  setDefinitionStatus,
} from './master-agents-requests'

export type {
  MasterAgentCreateInput,
  MasterAgentDraft,
  MasterAgentDraftExtras,
  MasterAgentDraftSnapshot,
  MasterAgentRollbackResult,
  MasterAgentVersionView,
  MasterAgentVersionsResult,
} from './master-agents-types'

export function useMasterAgents(options: UseMasterAgentsOptions): UseMasterAgentsResult {
  const { request } = options
  const t = useMasterT()
  const [items, setItems] = useState<MasterAgentSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [definitionDeletingId, setDefinitionDeletingId] = useState<string | null>(null)
  const [definitionDeleteError, setDefinitionDeleteError] = useState('')
  const [definitionToggling, setDefinitionToggling] = useState(false)
  const [definitionToggleError, setDefinitionToggleError] = useState('')
  const [draftLoading, setDraftLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftError, setDraftError] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setErrorText('')
    const outcome = await fetchAgentList(request)
    if (outcome.ok) setItems(outcome.value)
    else setErrorText(outcome.message)
    setLoading(false)
  }, [request])

  /** 删除工作台智能体。成功后只做本地移除 —— 不重拉清单,避免抽屉闪一下。 */
  const remove = useCallback(
    async (agentId: string): Promise<boolean> => {
      setDeletingId(agentId)
      setErrorText('')
      const outcome = await deleteWorkspaceAgent(request, agentId)
      if (outcome.ok) setItems((prev) => prev.filter((row) => row.id !== agentId))
      else setErrorText(outcome.message)
      setDeletingId(null)
      return outcome.ok
    },
    [request],
  )

  /** 取一条定义，折成编辑抽屉的表单值与乐观锁版本。 */
  const loadDraft = useCallback(
    async (definitionId: string): Promise<MasterAgentDraftSnapshot | null> => {
      setDraftLoading(true)
      setDraftError('')
      const outcome = await readDefinitionDraft(request, definitionId)
      if (!outcome.ok) setDraftError(outcome.message)
      setDraftLoading(false)
      return outcome.ok ? outcome.value : null
    },
    [request],
  )

  /** 保存整份定义；成功后整表重拉一次再关抽屉（名字/可派活状态可能都变了）。 */
  const saveDraft = useCallback(
    async (
      definitionId: string,
      version: number,
      draft: MasterAgentDraft,
      extras?: MasterAgentDraftExtras,
    ): Promise<boolean> => {
      if (!draft.displayName.trim()) {
        setDraftError(t('master.agentsHook.emptyDisplayName'))
        return false
      }
      setSaving(true)
      setDraftError('')
      const outcome = await patchDefinitionDraft(request, definitionId, version, draft, extras)
      if (!outcome.ok) setDraftError(outcome.message)
      else await refresh()
      setSaving(false)
      return outcome.ok
    },
    [request, refresh, t],
  )

  /** 版本历史按需读取；失败不弹原生提示，把回执交回抽屉。 */
  const loadVersions = useCallback(
    async (definitionId: string): Promise<MasterAgentVersionsResult> =>
      fetchDefinitionVersions(request, definitionId),
    [request],
  )

  /** 回滚后整表重拉：清单里的摘要/版本可能已变。 */
  const rollbackDraft = useCallback(
    async (
      definitionId: string,
      version: number,
      targetVersion: number,
    ): Promise<MasterAgentRollbackResult> => {
      if (version <= 0 || targetVersion <= 0) {
        return { ok: false, message: t('master.agentsHook.noVersion') }
      }
      setSaving(true)
      setDraftError('')
      const outcome = await rollbackDefinitionVersion(request, definitionId, version, targetVersion)
      if (outcome.ok) await refresh()
      setSaving(false)
      return outcome
    },
    [request, refresh, t],
  )

  /** 新建智能体定义；成功后整表重拉 —— 新智能体立刻出现在清单与派活候选里。 */
  const createDefinition = useCallback(
    async (input: MasterAgentCreateInput): Promise<{ ok: boolean; error?: string }> => {
      const displayName = input.displayName.trim()
      if (!displayName) {
        const nameRequired = t('master.agentsHook.nameRequired')
        setCreateError(nameRequired)
        return { ok: false, error: nameRequired }
      }
      setCreating(true)
      setCreateError('')
      const outcome = await createAgentDefinition(request, displayName, input)
      if (!outcome.ok) {
        setCreateError(outcome.message)
        setCreating(false)
        return { ok: false, error: outcome.message }
      }
      await refresh()
      setCreating(false)
      return { ok: true }
    },
    [request, refresh, t],
  )

  /** 删智能体定义（2026-12-06）：Web 面板的三步链原样搬进共享层。 */
  const removeDefinition = useCallback(
    async (definitionId: string): Promise<boolean> => {
      setDefinitionDeletingId(definitionId)
      setDefinitionDeleteError('')
      const outcome = await deleteDefinitionChain(request, definitionId)
      if (!outcome.ok) setDefinitionDeleteError(outcome.message)
      else
        setItems((prev) =>
          prev.filter((row) => row.id !== definitionId && row.definitionId !== definitionId),
        )
      setDefinitionDeletingId(null)
      return outcome.ok
    },
    [request],
  )

  /** 批量启停登记态智能体：逐条串行走带版本号的接口，成功项本地更新状态。 */
  const toggleDefinitions = useCallback(
    async (definitionIds: string[], action: 'enable' | 'disable'): Promise<boolean> => {
      const ids = Array.from(new Set(definitionIds.filter(Boolean)))
      if (ids.length === 0) return true
      setDefinitionToggling(true)
      setDefinitionToggleError('')
      let failedMessage = ''
      const okIds = new Set<string>()
      for (const id of ids) {
        const outcome = await setDefinitionStatus(request, id, action)
        if (outcome.ok) okIds.add(id)
        else if (!failedMessage) failedMessage = outcome.message
      }
      if (okIds.size > 0) {
        const nextStatus = action === 'disable' ? 'disabled' : 'active'
        setItems((prev) =>
          prev.map((row) =>
            row.source === 'registry' && okIds.has(row.id) ? { ...row, status: nextStatus } : row,
          ),
        )
      }
      if (failedMessage) setDefinitionToggleError(failedMessage)
      setDefinitionToggling(false)
      return !failedMessage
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
    definitionToggling,
    definitionToggleError,
    toggleDefinitions,
    draftLoading,
    saving,
    draftError,
    loadDraft,
    saveDraft,
    loadVersions,
    rollbackDraft,
    creating,
    createError,
    createDefinition,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
