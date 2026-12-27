// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体 · 编辑抽屉的动作层（2026-12-10 O76 第十三刀）：
 * 保存（乐观锁 ifVersion）与回滚，从 MasterAgentEditor 原样抽出，判定与文案不变。
 */
'use client'

import { describeMasterError } from './master-error-text'
import { api, type AgentDefinitionDetail } from './master-agent-editor-api'
import type { AgentEditorModel } from './master-agent-editor-model'
import type { RegistryT } from './registry-console-meta'

export function createAgentEditorActions(
  src: AgentEditorModel,
  hooks: { onSaved: (notice: string) => void; onClose: () => void },
  t: RegistryT,
) {
  const {
    concurrency,
    definitionId,
    description,
    detail,
    displayName,
    fill,
    isDispatchable,
    maxTurns,
    memoryEnabled,
    model,
    permissionMode,
    rollbackTarget,
    role,
    saving,
    setError,
    setRollbackTarget,
    setSaving,
    skills,
    systemPrompt,
    temperature,
    tools,
  } = src
  const { onClose, onSaved } = hooks
  async function save() {
    if (!detail || saving) return
    if (!displayName.trim()) {
      setError(t('nameRequired'))
      return
    }
    setSaving(true)
    setError('')
    try {
      // O73 预算维:轮次上限写进已持久化的 budget JSON 列(保留 timeout_s 等其余键);
      // 留空＝删掉 maxTurns 键,执行层回落智能体默认轮次。
      const nextBudget: Record<string, unknown> = { ...(detail.budget ?? {}) }
      if (maxTurns.trim()) {
        nextBudget.maxTurns = Math.min(100, Math.max(1, Math.round(Number(maxTurns) || 1)))
      } else {
        delete nextBudget.maxTurns
      }
      // O73 权限维：只动 permissions.mode，保留其余策略键；留空＝删 mode 键，回落派发/环境默认。
      const nextPermissions: Record<string, unknown> = { ...(detail.permissions ?? {}) }
      if (permissionMode) {
        nextPermissions.mode = permissionMode
      } else {
        delete nextPermissions.mode
      }
      // O73 记忆维：只动 memoryPolicy.enabled，保留其余策略键；开启＝删键回落默认开。
      const nextMemoryPolicy: Record<string, unknown> = { ...(detail.memoryPolicy ?? {}) }
      if (memoryEnabled) {
        delete nextMemoryPolicy.enabled
      } else {
        nextMemoryPolicy.enabled = false
      }
      const updated = await api<AgentDefinitionDetail>(
        `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            ifVersion: detail.version,
            displayName: displayName.trim(),
            description: description.trim(),
            role,
            model: model.trim() ? model.trim() : null,
            ...(temperature.trim() ? { temperature: Number(temperature) } : {}),
            concurrencyLimit: Math.min(8, Math.max(1, Number(concurrency) || 2)),
            budget: nextBudget,
            permissions: nextPermissions,
            memoryPolicy: nextMemoryPolicy,
            isDispatchable,
            systemPrompt,
            tools,
            skills,
            changeSummary: t('editSummary'),
            reason: t('selfEditReason'),
          }),
        },
      )
      fill(updated)
      onSaved(t('savedNotice', { name: updated.displayName, version: updated.version }))
      onClose()
    } catch (err) {
      setError(describeMasterError(err, t('saveFailed')))
    } finally {
      setSaving(false)
    }
  }

  async function rollback() {
    if (!detail || !rollbackTarget || saving) return
    setSaving(true)
    setError('')
    try {
      const result = await api<{ requiresApproval?: boolean; approvalId?: string }>(
        `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/rollback`,
        {
          method: 'POST',
          body: JSON.stringify({
            targetVersion: rollbackTarget.version,
            ifVersion: detail.version,
            reason: t('rollbackReason'),
          }),
        },
      )
      if (result.requiresApproval) {
        setError(t('rollbackNeedsApproval'))
      } else {
        onSaved(t('rollbackDone', { version: rollbackTarget.version }))
        onClose()
      }
    } catch (err) {
      setError(describeMasterError(err, t('rollbackFailed')))
    } finally {
      setSaving(false)
    }
    setRollbackTarget(null)
  }
  return { rollback, save }
}
