// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 注册台动作层（一）：改名、重置、新会话、新建开关、查看版本、启停、删除与审批。 */
'use client'


import { DEFAULT_MASTER_NAME, type ApprovalView, type DefinitionView, type MasterProfileView } from './registry-console-shared'
import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import { refreshMasterPendingCount } from '@/hooks/use-master-pending-count'
import type { RegistryConsoleSource } from './registry-console-source'

export function createRegistryActions(src: RegistryConsoleSource) {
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
    setNotice(`已改名为「${profile.displayName || next}」，下一轮对话会用它自称。`)
  }

  async function resetMaster() {
    const profile = await api<MasterProfileView>('/api/master/profile', { method: 'DELETE' })
    setMasterName(profile.displayName || DEFAULT_MASTER_NAME)
    setNotice('已恢复默认名「总管」。')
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
      setError(describeMasterError(err, '版本加载失败'))
    }
  }

  async function toggle(item: DefinitionView) {
    try {
      const action = item.status === 'active' ? 'disable' : 'enable'
      await api(`/api/agent-registry/definitions/${item.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ ifVersion: item.version }),
      })
      setNotice(`${item.displayName} 已${action === 'disable' ? '停用' : '启用'}`)
      await reload()
    } catch (err) {
      setError(describeMasterError(err, '操作失败'))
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
            reason: '控制台发起删除审批',
          }),
        },
      )
      const detail = await api<ApprovalView>(`/api/agent-registry/approvals/${created.approvalId}`)
      setApproval(detail)
      setApprovalTab('pending')
      setView('approvals')
      setNotice('删除确认已生成，请在「待你确认」中处理；未确认前不会删除。')
      await reload()
    } catch (err) {
      setError(describeMasterError(err, '删除预检失败'))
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
            ? { typedName: approval.definitionName ?? '', reason: '控制台确认删除' }
            : { reason: '控制台拒绝' },
        ),
      })
      refreshMasterPendingCount()
      setNotice(approved ? '已批准并执行' : '已拒绝，未执行删除')
      setApproval(null)
      await reload()
    } catch (err) {
      // 分支判断先看原始码（describeMasterError 会把码翻成人话，翻完就认不出了）；
      // 上屏的那句才走统一人话。
      const raw = err instanceof Error ? err.message : ''
      if (raw.includes('APPROVAL_EXPIRED')) {
        refreshMasterPendingCount()
        setApproval(null)
        setNotice('审批已过期，已刷新待确认列表')
        await reload()
      } else {
        setError(describeMasterError(err, '审批失败'))
      }
    } finally {
      setDeciding(null)
    }
  }

  return { renameMaster, resetMaster, newConversation, toggleCreate, inspect, toggle, startDelete, decide }
}
