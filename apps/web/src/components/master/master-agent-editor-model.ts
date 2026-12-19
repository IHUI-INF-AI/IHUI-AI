// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体 · 编辑抽屉的取数层（2026-12-10 O76 第十三刀）：
 * 表单状态、详情载入、版本历史与工具/技能候选。动作（保存/回滚）见 editor-actions。
 */
'use client'

import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'

import { describeMasterError } from './master-error-text'
import type { AgentDefinitionDetail, VersionView } from './master-agent-editor-api'
import { api } from './master-agent-editor-api'

export function useAgentEditorModel(
  definitionId: string,
  knownTools: string[],
  knownSkills: string[],
) {
  const t = useTranslations('agentEditor')
  // 只把文案字符串放进依赖：t 若每次渲染都变，详情/版本会反复重读，界面一直卡在「正在读取…」。
  const loadFailedText = t('loadFailed')
  const versionsLoadFailedText = t('versionsLoadFailed')
  const [detail, setDetail] = useState<AgentDefinitionDetail | null>(null)
  const [tab, setTab] = useState<'edit' | 'versions'>('edit')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [detailReloadKey, setDetailReloadKey] = useState(0)
  const reloadDetail = useCallback(() => setDetailReloadKey((value) => value + 1), [])

  const [displayName, setDisplayName] = useState('')
  const [description, setDescription] = useState('')
  const [role, setRole] = useState('custom')
  const [model, setModel] = useState('')
  // 同屏可能开两个编辑器（定义 + 团队定义），datalist 的 id 必须各用各的，否则建议列表串台。
  const modelListId = `master-agent-models-${useId()}`
  const [temperature, setTemperature] = useState('')
  const [concurrency, setConcurrency] = useState('2')
  const [maxTurns, setMaxTurns] = useState('')
  const [permissionMode, setPermissionMode] = useState('')
  const [memoryEnabled, setMemoryEnabled] = useState(true)
  const [isDispatchable, setIsDispatchable] = useState(true)
  const [systemPrompt, setSystemPrompt] = useState('')
  const [tools, setTools] = useState<string[]>([])
  const [skills, setSkills] = useState<string[]>([])

  const [versions, setVersions] = useState<VersionView[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [rollbackTarget, setRollbackTarget] = useState<VersionView | null>(null)

  const fill = useCallback((view: AgentDefinitionDetail) => {
    setDetail(view)
    setDisplayName(view.displayName ?? '')
    setDescription(view.description ?? '')
    setRole(view.role || 'custom')
    setModel(view.model ?? '')
    setTemperature(typeof view.temperature === 'number' ? String(view.temperature) : '')
    setConcurrency(String(view.concurrencyLimit ?? 2))
    const budgetMaxTurns = view.budget?.maxTurns
    setMaxTurns(typeof budgetMaxTurns === 'number' ? String(budgetMaxTurns) : '')
    const defPermMode = view.permissions?.mode
    setPermissionMode(typeof defPermMode === 'string' ? defPermMode : '')
    setMemoryEnabled(view.memoryPolicy?.enabled !== false)
    setIsDispatchable(view.isDispatchable !== false)
    setSystemPrompt(view.systemPrompt ?? '')
    setTools(Array.isArray(view.tools) ? view.tools : [])
    setSkills(Array.isArray(view.skills) ? view.skills : [])
  }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      setLoading(true)
      setError('')
      try {
        const view = await api<AgentDefinitionDetail>(
          `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
        )
        if (alive) fill(view)
      } catch (err) {
        if (alive) setError(describeMasterError(err, loadFailedText))
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [definitionId, detailReloadKey, fill, loadFailedText])

  const loadVersions = useCallback(async () => {
    setVersionsLoading(true)
    try {
      const body = await api<{ items?: VersionView[] }>(
        `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/versions?limit=50`,
      )
      setVersions(body.items ?? [])
    } catch (err) {
      setError(describeMasterError(err, versionsLoadFailedText))
    } finally {
      setVersionsLoading(false)
    }
  }, [definitionId, versionsLoadFailedText])

  useEffect(() => {
    if (tab === 'versions' && versions.length === 0) void loadVersions()
  }, [tab, versions.length, loadVersions])

  const toolOptions = useMemo(() => {
    const merged = new Set<string>([...knownTools, ...tools])
    return Array.from(merged).sort()
  }, [knownTools, tools])

  const skillOptions = useMemo(() => {
    const merged = new Set<string>([...knownSkills, ...skills])
    return Array.from(merged).sort()
  }, [knownSkills, skills])
  return {
    concurrency,
    definitionId,
    description,
    detail,
    displayName,
    error,
    fill,
    isDispatchable,
    loadVersions,
    loading,
    maxTurns,
    memoryEnabled,
    model,
    modelListId,
    permissionMode,
    reloadDetail,
    role,
    rollbackTarget,
    saving,
    setConcurrency,
    setDescription,
    setDetail,
    setDisplayName,
    setError,
    setIsDispatchable,
    setMaxTurns,
    setMemoryEnabled,
    setModel,
    setPermissionMode,
    setRollbackTarget,
    setRole,
    setSaving,
    setSkills,
    setSystemPrompt,
    setTab,
    setTemperature,
    setTools,
    skillOptions,
    skills,
    systemPrompt,
    tab,
    temperature,
    toolOptions,
    tools,
    versions,
    versionsLoading,
  }
}

export type AgentEditorModel = ReturnType<typeof useAgentEditorModel>
