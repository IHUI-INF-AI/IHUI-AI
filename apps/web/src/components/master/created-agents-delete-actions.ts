// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的智能体」的三种删除（注册表定义 / 子智能体角色 / 工作台智能体）：各自一次确认，互不串门。 */
'use client'

import { type FormEvent } from 'react'

import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import { logMasterOperation } from './master-audit-log'
import { refreshMasterPendingCount } from '@/hooks/use-master-pending-count'
import type { AgentDefinitionView } from './created-agents-card'
import type { CreatedAgentsSource } from './created-agents-source'

type DeleteT = (key: string, values?: Record<string, string | number>) => string

export function createDeleteActions(src: CreatedAgentsSource, t: DeleteT) {
  const {
    setDeleteTarget,
    setDeleteError,
    setNotice,
    deleteTarget,
    deleteBusy,
    setDeleteBusy,
    roleDeleteTarget,
    roleDeleteBusy,
    setRoleDeleteBusy,
    setRoleDeleteError,
    setRoleDeleteTarget,
    workspaceDeleteTarget,
    workspaceDeleteBusy,
    setWorkspaceDeleteBusy,
    setWorkspaceDeleteError,
    setWorkspaceDeleteTarget,
    load,
    loadUnified,
    justCreated,
    setJustCreated,
  } = src

  function openDelete(item: AgentDefinitionView) {
    setDeleteTarget(item)
    setDeleteError('')
    setNotice('')
  }

  async function confirmDelete(event: FormEvent) {
    event.preventDefault()
    if (!deleteTarget || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      const precheck = await api<{ precheckToken: string }>(
        `/api/agent-registry/definitions/${deleteTarget.id}/precheck-delete`,
        { method: 'POST', body: JSON.stringify({}) },
      )
      const created = await api<{ approvalId: string }>(
        `/api/agent-registry/definitions/${deleteTarget.id}`,
        {
          method: 'DELETE',
          body: JSON.stringify({
            precheckToken: precheck.precheckToken,
            reason: t('delReason'),
          }),
        },
      )
      // 用户已经在屏中确认过；typedName 由前端带上真实定义名，
      // 后端仍会重跑预检、消费审批，不存在“模型直接删库”。
      await api(`/api/agent-registry/approvals/${created.approvalId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ typedName: deleteTarget.name, reason: t('delTypedReason') }),
      })
      refreshMasterPendingCount()
      setNotice(t('delDone', { name: deleteTarget.displayName ?? '' }))
      logMasterOperation({
        action: t('auditDeleteDefinition'),
        detail: deleteTarget.displayName || deleteTarget.name || deleteTarget.id,
        tone: 'danger',
      })
      // 建完即派活的成功条还指着这个智能体时一起撤掉，别让「立即派活」点进已删除的定义。
      if (justCreated?.id === deleteTarget.id) setJustCreated(null)
      setDeleteTarget(null)
      await load(true)
      await loadUnified(true)
    } catch (err) {
      setDeleteError(describeMasterError(err, t('deleteFailed')))
    } finally {
      setDeleteBusy(false)
    }
  }

  /**
   * 子智能体角色删除：角色落 Postgres（subagent_custom_roles），没有回收站也没有恢复接口；
   * 所以这里单独走一次确认，不在通用删除弹层里复用。
   */
  async function confirmRoleDelete() {
    if (!roleDeleteTarget || roleDeleteBusy) return
    setRoleDeleteBusy(true)
    setRoleDeleteError('')
    try {
      await api(`/api/subagents/roles/custom/${encodeURIComponent(roleDeleteTarget.id)}`, {
        method: 'DELETE',
      })
      setNotice(t('delRoleDone', { name: roleDeleteTarget.displayName ?? '' }))
      logMasterOperation({
        action: t('auditDeleteRole'),
        detail: roleDeleteTarget.displayName || roleDeleteTarget.id,
        tone: 'danger',
      })
      setRoleDeleteTarget(null)
      await loadUnified(true)
    } catch (err) {
      setRoleDeleteError(describeMasterError(err, t('deleteFailed')))
    } finally {
      setRoleDeleteBusy(false)
    }
  }

  /**
   * 工作台智能体删除：物理删 agents 行。服务端有结算检查，
   * 409 时把「有结算记录不能删」原样显示给用户，不吞成通用失败。
   */
  async function confirmWorkspaceDelete() {
    if (!workspaceDeleteTarget || workspaceDeleteBusy) return
    setWorkspaceDeleteBusy(true)
    setWorkspaceDeleteError('')
    try {
      await api(`/api/agents/${encodeURIComponent(workspaceDeleteTarget.id)}`, {
        method: 'DELETE',
      })
      setNotice(t('delWorkspaceDone', { name: workspaceDeleteTarget.displayName ?? '' }))
      logMasterOperation({
        action: t('auditDeleteWorkspace'),
        detail: workspaceDeleteTarget.displayName || workspaceDeleteTarget.id,
        tone: 'danger',
      })
      setWorkspaceDeleteTarget(null)
      await loadUnified(true)
    } catch (err) {
      setWorkspaceDeleteError(describeMasterError(err, t('deleteFailed')))
    } finally {
      setWorkspaceDeleteBusy(false)
    }
  }

  return { openDelete, confirmDelete, confirmRoleDelete, confirmWorkspaceDelete }
}
