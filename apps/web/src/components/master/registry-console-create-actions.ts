// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 注册台动作层（二）：新建智能体提交与审批页签切换。 */
'use client'


import { describeMasterError } from './master-error-text'
import type { RegistryT } from './registry-console-meta'
import { masterApi as api } from './master-api'
import { masterAgentSlug } from './master-utils'
import type { AgentCreateDraft } from './MasterAgentCreateForm'
import type { RegistryConsoleSource } from './registry-console-source'

export function createRegistryCreateActions(src: RegistryConsoleSource, t: RegistryT) {
  const {
    approvalTab,
    creating,
    reload,
    setApproval,
    setApprovalApiCount,
    setApprovalLimit,
    setApprovalTab,
    setApprovalTotal,
    setApprovals,
    setCreateError,
    setCreating,
    setDeciding,
    setError,
    setExpiredApprovalCount,
    setNotice,
    setShowCreate,
  } = src

  async function createAgent(draft: AgentCreateDraft) {
    if (creating) return
    setCreating(true)
    setCreateError('')
    try {
      const displayName = draft.displayName.trim()
      await api('/api/agent-registry/definitions', {
        method: 'POST',
        body: JSON.stringify({
          name: masterAgentSlug(displayName),
          displayName,
          description: draft.description.trim() || undefined,
          scope: draft.scope,
          teamId: draft.scope === 'team' && draft.teamId ? draft.teamId : null,
          role: draft.role || 'custom',
          model: draft.model.trim() || null,
          tools: draft.tools,
          skills: draft.skills,
          systemPrompt: draft.systemPrompt.trim() || undefined,
        }),
      })
      setShowCreate(false)
      setNotice(t('definitionCreated'))
      await reload()
    } catch (err) {
      setCreateError(describeMasterError(err, t('createFailed')))
    } finally {
      setCreating(false)
    }
  }

  function switchApprovalTab(next: 'pending' | 'history') {
    if (next === approvalTab) return
    setApprovalTab(next)
    setApproval(null)
    setDeciding(null)
    setApprovals([])
    setApprovalApiCount(0)
    setApprovalTotal(0)
    setExpiredApprovalCount(0)
    setApprovalLimit(20)
    setError('')
  }


  return { createAgent, switchApprovalTab }
}
