// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 注册台的四段副作用（2026-12-10 O76 第十二刀）：加载/轮询、让宽、总管名、切视图复位。 */
'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'

import { useAiPanelStore } from '@/stores/ai-panel'
import { masterApi as api } from './master-api'
import { isMasterOpsView } from './registry-console-meta'
import { type ConsoleView, type MasterProfileView } from './registry-console-shared'

interface RegistryConsoleEffectsArgs {
  embedded: boolean
  view: ConsoleView
  approvalTab: 'pending' | 'history'
  reload: (silent?: boolean) => Promise<void>
  masterName: string
  setMasterName: (value: string) => void
  setMasterNameMax: (value: number) => void
  setLoading: (value: boolean) => void
  setApproval: (value: null) => void
  setDeciding: (value: null) => void
  setApprovalTab: (value: 'pending') => void
  setSelected: (value: null) => void
}

export function useRegistryConsoleEffects({
  embedded,
  view,
  approvalTab,
  reload,
  masterName,
  setMasterName,
  setMasterNameMax,
  setLoading,
  setApproval,
  setDeciding,
  setApprovalTab,
  setSelected,
}: RegistryConsoleEffectsArgs) {
  const t = useTranslations('registryConsole')
  // 翻译函数走 ref：改标题的副作用不再因翻译函数换新而每次渲染重跑；masterName 变时仍会更新标题。
  const tRef = useRef(t)
  tRef.current = t
  useEffect(() => {
    // 当前对话产物由面板自己按 masterSessionId 读取,不拉注册表;
    // 否则未登录或注册表接口暂不可用时会弹错,而用户只是想在总管首页看这次产物。
    // 运营四屏（体检/经营账本/扩编/变现）各有自己的取数源，同样不在这条线里拉注册表。
    if (embedded && (view === 'artifacts' || isMasterOpsView(view))) {
      setLoading(false)
      return
    }
    void reload()
    if (view === 'approvals' && approvalTab === 'pending') {
      const timer = window.setInterval(() => {
        if (document.visibilityState !== 'visible') return
        void reload(true)
      }, 10_000)
      return () => window.clearInterval(timer)
    }
    return undefined
  }, [approvalTab, embedded, reload, view])

  useEffect(() => {
    // 审批、智能体库和任务页优先让出整宽；聊天入口仍在左侧，需要时再打开。
    if (embedded && (view === 'approvals' || view === 'registry' || view === 'tasks')) {
      useAiPanelStore.getState().closePanel()
    }
  }, [embedded, view])

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const profile = await api<MasterProfileView>('/api/master/profile')
        if (!alive) return
        setMasterName(profile.displayName || t('defaultMasterName'))
        if (profile.maxLength) setMasterNameMax(profile.maxLength)
      } catch {
        // 未登录或接口暂不可用时保持默认名，不阻断注册表和对话。
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const keys: Partial<Record<ConsoleView, string>> = {
      registry: 'docRegistry',
      approvals: 'docApprovals',
      tasks: 'docTasks',
      health: 'docHealth',
      ledger: 'docLedger',
      expand: 'docExpand',
      monetize: 'docMonetize',
      collab: 'docCollab',
    }
    const label = tRef.current(keys[view] ?? 'docArtifacts')
    document.title = tRef.current('docTitle', { name: masterName, label })
  }, [masterName, view])

  useEffect(() => {
    if (view !== 'approvals') {
      setApproval(null)
      setDeciding(null)
      setApprovalTab('pending')
    }
    if (view !== 'registry') setSelected(null)
  }, [view])
}