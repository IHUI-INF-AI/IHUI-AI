// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 注册台动作层（一）：改名、重置、新会话、新建开关、查看版本、启停、删除与审批。 */
'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import type { RegistryT } from './registry-console-meta'
import type { ApprovalView, DefinitionView, MasterProfileView } from './registry-console-shared'
import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import { refreshMasterPendingCount } from '@/hooks/use-master-pending-count'
import type { RegistryConsoleSource } from './registry-console-source'

export function createRegistryActions(src: RegistryConsoleSource, t: RegistryT) {
  const {
    approval,
    masterNameMax,
    reload,
    setApproval,
    setApprovalTab,
    setChatKey,
    setDeciding,
    setError,
    setMasterName,
    setMasterNameMax,
    setNotice,
    setSelected,
    setShowCreate,
    setVersions,
    setView,
    showCreate,
  } = src

  async function renameMaster(next: string) {
    const profile = await api<MasterProfileView>('/api/master/profile', {
      method: 'PUT',
      body: JSON.stringify({ displayName: next }),
    })
    setMasterName(profile.displayName || next)
    setMasterNameMax(profile.maxLength || masterNameMax)
    setNotice(t('renamedDone', { name: profile.displayName || next }))
  }

  async function resetMaster() {
    const profile = await api<MasterProfileView>('/api/master/profile', { method: 'DELETE' })
    const name = profile.displayName || t('defaultMasterName')
    setMasterName(name)
    setNotice(t('resetDone', { name }))
  }

  function newConversation() {
    setChatKey((value) => value + 1)
    setView('chat')
  }

  function toggleCreate() {
    if (!showCreate) setView('registry')
    setShowCreate((value) => !value)
  }

  async function inspect(item: DefinitionView) {
    setSelected(item)
    setVersions([])
    try {
      const result = await api<{ items?: Array<Record<string, unknown>> }>(
        `/api/agent-registry/definitions/${item.id}/versions?limit=20`,
      )
      setVersions(result.items ?? [])
    } catch (err) {
      setError(describeMasterError(err, t('versionsLoadFailed')))
    }
  }

  async function toggle(item: DefinitionView) {
    try {
      const action = item.status === 'active' ? 'disable' : 'enable'
      await api(`/api/agent-registry/definitions/${item.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ ifVersion: item.version }),
      })
      setNotice(
        action === 'disable'
          ? t('agentDisabled', { name: item.displayName })
          : t('agentEnabled', { name: item.displayName }),
      )
      await reload()
    } catch (err) {
      setError(describeMasterError(err, t('opFailed')))
    }
  }

  async function startDelete(item: DefinitionView) {
    try {
      const precheck = await api<{ precheckToken: string; impact?: unknown }>(
        `/api/agent-registry/definitions/${item.id}/precheck-delete`,
        { method: 'POST', body: JSON.stringify({}) },
      )
      const created = await api<{ approvalId: string; status: string; expiresAt: string }>(
        `/api/agent-registry/definitions/${item.id}`,
        {
          method: 'DELETE',
          body: JSON.stringify({
            precheckToken: precheck.precheckToken,
            reason: t('deleteApprovalReason'),
          }),
        },
      )
      const detail = await api<ApprovalView>(`/api/agent-registry/approvals/${created.approvalId}`)
      setApproval(detail)
      setApprovalTab('pending')
      setView('approvals')
      setNotice(t('deleteApprovalCreated'))
      await reload()
    } catch (err) {
      setError(describeMasterError(err, t('deletePrecheckFailed')))
    }
  }

  async function decide(approved: boolean) {
    if (!approval) return
    setDeciding(approved ? 'approve' : 'reject')
    setError('')
    try {
      await api(`/api/agent-registry/approvals/${approval.id}/${approved ? 'approve' : 'reject'}`, {
        method: 'POST',
        body: JSON.stringify(
          approved
            ? { typedName: approval.definitionName ?? '', reason: t('approveReason') }
            : { reason: t('rejectReason') },
        ),
      })
      refreshMasterPendingCount()
      setNotice(approved ? t('approvedDone') : t('rejectedDone'))
      setApproval(null)
      await reload()
    } catch (err) {
      // 分支判断先看原始码（describeMasterError 会把码翻成人话，翻完就认不出了）；
      // 上屏的那句才走统一人话。
      const raw = errorMessageOr(err, '')
      if (raw.includes('APPROVAL_EXPIRED')) {
        refreshMasterPendingCount()
        setApproval(null)
        setNotice(t('approvalExpired'))
        await reload()
      } else {
        setError(describeMasterError(err, t('approvalFailed')))
      }
    } finally {
      setDeciding(null)
    }
  }

  return {
    renameMaster,
    resetMaster,
    newConversation,
    toggleCreate,
    inspect,
    toggle,
    startDelete,
    decide,
  }
}
