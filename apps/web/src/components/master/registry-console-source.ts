// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 注册台取数层：状态、列表/审批加载与轮询；动作层与派生层都只读它返回的对象。 */
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'

import { useRegistryConsoleEffects } from './registry-console-effects'

import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import { isTestDefinition } from './master-utils'
import { type ApprovalView, type ConsoleView, type DefinitionView } from './registry-console-shared'

export interface RegistryConsoleSourceOptions {
  initialView: ConsoleView
  embedded: boolean
}

export function useRegistryConsoleSource({ initialView, embedded }: RegistryConsoleSourceOptions) {
  const t = useTranslations('registryConsole')
  // 稳定失败文案依赖：避免翻译函数换新把 reload 回调变成新函数、触发加载副作用反复重跑。
  const loadFailedText = t('loadFailed')
  const [items, setItems] = useState<DefinitionView[]>([])
  const [approvals, setApprovals] = useState<ApprovalView[]>([])
  const [definitionNames, setDefinitionNames] = useState<Record<string, string>>({})
  const [query, setQuery] = useState('')
  /** 输入即时回显、请求晚 300ms 发：边打边搜不打爆接口（2026-12-06）。 */
  const [debouncedQuery, setDebouncedQuery] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300)
    return () => window.clearTimeout(timer)
  }, [query])
  const [status, setStatus] = useState('active')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [masterName, setMasterName] = useState(() => t('defaultMasterName'))
  const [masterNameMax, setMasterNameMax] = useState(24)
  const [selected, setSelected] = useState<DefinitionView | null>(null)
  const [versions, setVersions] = useState<Array<Record<string, unknown>>>([])
  const [approval, setApproval] = useState<ApprovalView | null>(null)
  const [deciding, setDeciding] = useState<'approve' | 'reject' | null>(null)
  const [approvalTab, setApprovalTab] = useState<'pending' | 'history'>('pending')
  const [approvalLimit, setApprovalLimit] = useState(20)
  const [approvalTotal, setApprovalTotal] = useState(0)
  const [approvalApiCount, setApprovalApiCount] = useState(0)
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0)
  const [expiredApprovalCount, setExpiredApprovalCount] = useState(0)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [view, setView] = useState<ConsoleView>(initialView)
  const [chatKey, setChatKey] = useState(0)
  /** 工具候选来自当前账号已有定义；技能列表页不带回，允许直接输名字。 */
  const knownTools = useMemo(
    () => Array.from(new Set(items.flatMap((item) => item.tools ?? []))).sort(),
    [items],
  )

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      setError('')
      try {
        const params = new URLSearchParams({ limit: '30' })
        if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim())
        if (status) params.set('status', status)
        const allParams = new URLSearchParams({ limit: '100' })
        const approvalParams = new URLSearchParams()
        if (approvalTab === 'pending') approvalParams.set('status', 'pending')
        approvalParams.set('limit', String(approvalLimit))
        const [defs, apps, allDefs] = await Promise.all([
          api<{ items: DefinitionView[]; total: number }>(
            `/api/agent-registry/definitions?${params}`,
          ),
          api<{ items?: ApprovalView[]; total?: number }>(
            `/api/agent-registry/approvals?${approvalParams.toString()}`,
          ).catch(() => ({ items: [] as ApprovalView[], total: 0 })),
          api<{ items?: DefinitionView[]; total?: number }>(
            `/api/agent-registry/definitions?${allParams}`,
          ).catch(() => ({ items: [] as DefinitionView[], total: 0 })),
        ])
        setItems(defs.items)
        const names: Record<string, string> = {}
        for (const item of [...defs.items, ...(allDefs.items ?? [])]) {
          if (isTestDefinition(item.name)) continue
          const label = item.displayName?.trim()
          if (label) names[item.id] = label
        }
        setDefinitionNames(names)

        const rawApprovals = apps.items ?? []
        const now = Date.now()
        const expired = rawApprovals.filter(
          (item) =>
            item.status === 'pending' &&
            item.expiresAt &&
            new Date(item.expiresAt).getTime() <= now,
        )
        const pendingRaw = rawApprovals.filter(
          (item) =>
            item.status === 'pending' &&
            !isTestDefinition(item.definitionName) &&
            (!item.expiresAt || new Date(item.expiresAt).getTime() > now),
        )
        setPendingApprovalCount(pendingRaw.length)
        setExpiredApprovalCount(approvalTab === 'pending' ? expired.length : 0)
        setApprovalApiCount(rawApprovals.length)
        setApprovalTotal(apps.total ?? rawApprovals.length)
        setApprovals(
          rawApprovals.filter((item) => {
            if (isTestDefinition(item.definitionName)) return false
            if (approvalTab === 'history') return item.status !== 'pending'
            return (
              item.status === 'pending' &&
              (!item.expiresAt || new Date(item.expiresAt).getTime() > now)
            )
          }),
        )
      } catch (err) {
        if (!silent) setError(describeMasterError(err, loadFailedText))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [approvalLimit, approvalTab, debouncedQuery, loadFailedText, status],
  )

  useRegistryConsoleEffects({
    approvalTab,
    embedded,
    masterName,
    reload,
    setApproval,
    setApprovalTab,
    setDeciding,
    setLoading,
    setMasterName,
    setMasterNameMax,
    setSelected,
    view,
  })

  return {
    approval,
    approvalApiCount,
    approvalLimit,
    approvalTab,
    approvalTotal,
    approvals,
    chatKey,
    createError,
    creating,
    debouncedQuery,
    deciding,
    definitionNames,
    error,
    expiredApprovalCount,
    items,
    knownTools,
    loading,
    masterName,
    masterNameMax,
    notice,
    pendingApprovalCount,
    query,
    reload,
    selected,
    setApproval,
    setApprovalApiCount,
    setApprovalLimit,
    setApprovalTab,
    setApprovalTotal,
    setApprovals,
    setChatKey,
    setCreateError,
    setCreating,
    setDebouncedQuery,
    setDeciding,
    setDefinitionNames,
    setError,
    setExpiredApprovalCount,
    setItems,
    setLoading,
    setMasterName,
    setMasterNameMax,
    setNotice,
    setPendingApprovalCount,
    setQuery,
    setSelected,
    setShowCreate,
    setStatus,
    setVersions,
    setView,
    showCreate,
    status,
    versions,
    view,
  }
}

export type RegistryConsoleSource = ReturnType<typeof useRegistryConsoleSource>
