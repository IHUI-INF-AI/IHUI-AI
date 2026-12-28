// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { toast } from '@/components/common'
import {
  DialogFooter,
  Button,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Input,
  Textarea,
  NativeSelect,
} from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { activeDispatchesKey, swarmTopologyKey } from '@/hooks/use-subagent-dispatch'
import type { SubagentRole, OrchestrationMode, SubagentDispatch } from '@ihui/shared/subagents'
import {
  ROLE_OPTIONS,
  ORCHESTRATION_OPTIONS,
  PRIORITY_OPTIONS,
  linesToArray,
} from './dispatch-subagent-types'
import type { DispatchPreset, DagNodeInput, DagEdgeInput } from './dispatch-subagent-types'
import { Field } from './dispatch-subagent-field'
import { createClientId } from '@/lib/client-id'

// button-exempt-file: 本文件两类按钮都不适合迁 Button 档位体系——
//   ① 优先级/最大次数选择器（3 处）：外观由数据驱动的 `o.color`、`emerald-500` 运行时拼接，
//      静态基座表达不了「每一档一个语义色」；
//   ② DAG 节点移除、角色列表的「手动新建/编辑/删除」（4 处）：都是 `px-1.5 py-0.5 text-size-badge`
//      的 18-20px 微徽章，通用 Button 最小档 xs 是 28px，迁入会把密集列表行撑高 8-10px 并错行。
//   若要统一这两类，得先立「微徽章档」和「语义色枚举档」，属设计体系决策，不是代码整洁度能推的。
//   复核期限 @2027-06-30。

// ===========================================================================
// Tab 1: 派发表单(原有功能)
// ===========================================================================

export function DispatchForm({
  onOpenChange,
  agentId,
  preset,
}: {
  onOpenChange: (open: boolean) => void
  agentId?: string
  preset?: DispatchPreset
}) {
  const t = useTranslations('dispatchDialog')
  const tcommon = useTranslations('common')
  const queryClient = useQueryClient()

  const [goal, setGoal] = React.useState(() => preset?.goal ?? '')
  const [agentRole, setAgentRole] = React.useState<SubagentRole>(() => preset?.agentRole ?? 'coder')
  const [orchestration, setOrchestration] = React.useState<OrchestrationMode>(
    () => preset?.orchestration ?? 'parallel',
  )
  const [affectedFilesText, setAffectedFilesText] = React.useState(() =>
    (preset?.affectedFiles ?? []).join('\n'),
  )
  const [forbiddenText, setForbiddenText] = React.useState(() =>
    preset?.forbidden && preset.forbidden.length > 0
      ? preset.forbidden.join('\n')
      : t('defaultForbidden'),
  )
  const [verifyCommandsText, setVerifyCommandsText] = React.useState(() =>
    (preset?.verifyCommands ?? []).join('\n'),
  )
  const [constraints, setConstraints] = React.useState(() => preset?.constraints ?? '')
  const [deliverables, setDeliverables] = React.useState(() => preset?.deliverables ?? '')
  const [maxAttempts, setMaxAttempts] = React.useState(1)
  const [delayMs, setDelayMs] = React.useState(1000)
  const [priority, setPriority] = React.useState<'low' | 'normal' | 'high' | 'urgent'>(
    () => preset?.priority ?? 'normal',
  )
  const [enableQuotas, setEnableQuotas] = React.useState(false)
  const [timeoutMs, setTimeoutMs] = React.useState(300000)
  const [tokenQuota, setTokenQuota] = React.useState(50000)
  const [quotaRetries, setQuotaRetries] = React.useState(2)
  const [enableDag, setEnableDag] = React.useState(false)
  const [dagNodes, setDagNodes] = React.useState<DagNodeInput[]>([
    { id: 'node1', agentRole: 'researcher', task: t('defaultDagNodeTask') },
  ])
  const [dagEdges, setDagEdges] = React.useState<DagEdgeInput[]>([])
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [successDispatchId, setSuccessDispatchId] = React.useState<string | null>(null)

  const orchestrationDescKey = ORCHESTRATION_OPTIONS.find((o) => o.value === orchestration)?.descKey

  const canSubmit =
    goal.trim().length > 0 &&
    affectedFilesText.trim().length > 0 &&
    constraints.trim().length > 0 &&
    deliverables.trim().length > 0 &&
    !isSubmitting &&
    (!enableDag || dagNodes.length > 0)

  const addDagNode = () => {
    const newId = `node${dagNodes.length + 1}-${createClientId()}`
    setDagNodes([...dagNodes, { id: newId, agentRole: 'coder', task: '' }])
  }
  const removeDagNode = (id: string) => {
    setDagNodes(dagNodes.filter((n) => n.id !== id))
    setDagEdges(dagEdges.filter((e) => e.from !== id && e.to !== id))
  }
  const updateDagNode = (id: string, field: 'agentRole' | 'task', value: string) => {
    setDagNodes(dagNodes.map((n) => (n.id === id ? { ...n, [field]: value } : n)))
  }
  const addDagEdge = () => {
    if (dagNodes.length < 2) return
    setDagEdges([
      ...dagEdges,
      {
        uid: createClientId(),
        from: dagNodes[0]!.id,
        to: dagNodes[1]!.id,
        condition: '',
      },
    ])
  }
  const removeDagEdge = (idx: number) => setDagEdges(dagEdges.filter((_, i) => i !== idx))
  const updateDagEdge = (idx: number, field: 'from' | 'to' | 'condition', value: string) => {
    setDagEdges(dagEdges.map((e, i) => (i === idx ? { ...e, [field]: value } : e)))
  }

  const handleSubmit = async () => {
    if (!canSubmit) return
    setIsSubmitting(true)
    try {
      const body: Record<string, unknown> = {
        goal: goal.trim(),
        affectedFiles: linesToArray(affectedFilesText),
        forbidden: linesToArray(forbiddenText),
        verifyCommands: linesToArray(verifyCommandsText),
        constraints: constraints.trim(),
        deliverables: deliverables.trim(),
        agentRole,
        orchestration,
        priority,
        retry: maxAttempts > 1 ? { maxAttempts, delayMs } : undefined,
      }
      // 2026-08-06: 从 agents 详情页派发时带 agentId,派单运行轨迹落 agent_tasks
      if (agentId) body.agentId = agentId
      if (enableQuotas) body.quotas = { timeoutMs, tokenQuota, maxRetries: quotaRetries }
      if (enableDag && dagNodes.length > 0) {
        body.dag = {
          nodes: dagNodes.map((n) => ({ id: n.id, agentRole: n.agentRole, task: n.task })),
          edges: dagEdges.map((e) => ({
            from: e.from,
            to: e.to,
            ...(e.condition.trim() ? { condition: e.condition.trim() } : {}),
          })),
        }
        body.orchestration = 'parallel'
      }
      const r = await fetchApi<{ dispatch: SubagentDispatch }>('/api/subagents/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!r.success) {
        if (r.status === 429)
          toast.error(t('toastConcurrencyLimit'), { description: t('toastConcurrencyLimitDesc') })
        else if (r.status === 400) toast.error(t('toastBadRequest'), { description: r.error })
        else toast.error(t('toastDispatchFailed'), { description: r.error })
        return
      }
      if (!r.data?.dispatch) {
        toast.error(t('toastDispatchFailed'), { description: t('toastResponseMissing') })
        return
      }
      setSuccessDispatchId(r.data.dispatch.id)
      toast.success(t('toastDispatched'), { description: t('toastPriorityDesc', { priority }) })
      void queryClient.invalidateQueries({ queryKey: activeDispatchesKey })
      void queryClient.invalidateQueries({ queryKey: swarmTopologyKey })
    } catch (e) {
      toast.error(t('toastDispatchFailed'), {
        description: toUserFriendlyMessage(e),
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (successDispatchId) {
    return (
      <div className="space-y-3 py-4 text-label">
        <div className="rounded-md bg-emerald-500/5 px-3 py-2.5">
          <div className="font-medium text-emerald-700 dark:text-emerald-400">
            {t('dispatchSuccess')}
          </div>
          <div className="mt-1 text-muted-foreground">
            Dispatch ID:
            <code className="ml-1 rounded bg-muted px-1.5 py-0.5 font-mono text-size-caption">
              {successDispatchId}
            </code>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {tcommon('close')}
          </Button>
          <Button
            size="sm"
            onClick={() => setSuccessDispatchId(null)}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {t('dispatchAnother')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-h-[55vh] space-y-3 overflow-y-auto py-2 pr-1 text-label">
      <Field label={t('fields.goal')} required>
        <Textarea
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          rows={2}
          placeholder={t('taskGoalPlaceholder')}
          className="w-full resize-none rounded-md border border-line-container bg-transparent px-2.5 py-1.5 text-label shadow-elevation-sm placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('fields.agentRole')}>
          <Select value={agentRole} onValueChange={(v) => setAgentRole(v as SubagentRole)}>
            <SelectTrigger className="h-8 text-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value} className="text-label">
                  {t(o.labelKey)}({o.value})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t('fields.orchestration')}>
          <Select
            value={orchestration}
            onValueChange={(v) => setOrchestration(v as OrchestrationMode)}
          >
            <SelectTrigger className="h-8 text-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ORCHESTRATION_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value} className="text-label">
                  {t(o.labelKey)}({o.value})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      {orchestrationDescKey && (
        <div className="rounded-md bg-muted/50 px-2.5 py-1.5 text-size-caption text-muted-foreground">
          {t(orchestrationDescKey)}
        </div>
      )}
      <Field label={t('fields.priority')}>
        <div className="flex gap-1">
          {PRIORITY_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setPriority(o.value)}
              className={
                'flex-1 rounded-md border border-line-container px-2 py-1 text-size-caption font-medium transition-colors ' +
                (priority === o.value
                  ? `border-line-container-strong ${o.color}`
                  : 'border-line-container bg-background text-muted-foreground hover:bg-muted')
              }
            >
              {t(o.labelKey)}
            </button>
          ))}
        </div>
      </Field>
      <Field label={t('fields.affectedFiles')} required>
        <Textarea
          value={affectedFilesText}
          onChange={(e) => setAffectedFilesText(e.target.value)}
          rows={3}
          placeholder={'d:\\path\\to\\file1\nd:\\path\\to\\file2'}
          className="w-full resize-y rounded-md border border-line-container bg-transparent px-2.5 py-1.5 font-mono text-label shadow-elevation-sm placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
        />
      </Field>
      <Field label={t('fields.forbidden')}>
        <Textarea
          value={forbiddenText}
          onChange={(e) => setForbiddenText(e.target.value)}
          rows={2}
          className="w-full resize-none rounded-md border border-line-container bg-transparent px-2.5 py-1.5 text-label shadow-elevation-sm placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
        />
      </Field>
      <Field label={t('fields.verifyCommands')}>
        <Textarea
          value={verifyCommandsText}
          onChange={(e) => setVerifyCommandsText(e.target.value)}
          rows={2}
          placeholder={'pnpm --filter @ihui/api typecheck'}
          className="w-full resize-y rounded-md border border-line-container bg-transparent px-2.5 py-1.5 font-mono text-label shadow-elevation-sm placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
        />
      </Field>
      <Field label={t('fields.constraints')} required>
        <Textarea
          value={constraints}
          onChange={(e) => setConstraints(e.target.value)}
          rows={2}
          className="w-full resize-none rounded-md border border-line-container bg-transparent px-2.5 py-1.5 text-label shadow-elevation-sm placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
        />
      </Field>
      <Field label={t('fields.deliverables')} required>
        <Textarea
          value={deliverables}
          onChange={(e) => setDeliverables(e.target.value)}
          rows={2}
          className="w-full resize-none rounded-md border border-line-container bg-transparent px-2.5 py-1.5 text-label shadow-elevation-sm placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
        />
      </Field>
      {/* DAG 编辑器 */}
      <div className="space-y-1.5 rounded-lg bg-card px-2.5 py-2">
        <label className="flex items-center gap-1.5 text-label font-medium text-foreground">
          <input
            type="checkbox"
            checked={enableDag}
            onChange={(e) => setEnableDag(e.target.checked)}
            className="h-3 w-3 rounded-md"
          />
          <span>{t('dagTitle')}</span>
        </label>
        {enableDag && (
          <div className="space-y-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-size-caption text-muted-foreground">{t('dagNodes')}</span>
                <Button
                  variant="outline"
                  type="button"
                  onClick={addDagNode}
                  className="rounded-md border border-line-container bg-background px-1.5 py-0.5 text-size-badge text-foreground hover:bg-muted"
                >
                  {t('dagAddNode')}
                </Button>
              </div>
              {dagNodes.map((node) => (
                <div key={node.id} className="flex items-center gap-1.5">
                  <Tooltip content={node.id}>
                    <code className="w-16 shrink-0 truncate rounded-md bg-muted px-1 py-0.5 font-mono text-size-badge">
                      {node.id.slice(0, 8)}
                    </code>
                  </Tooltip>
                  <NativeSelect
                    value={node.agentRole}
                    onChange={(e) => updateDagNode(node.id, 'agentRole', e.target.value)}
                    className="h-6 w-24 rounded-md border border-line-container bg-transparent px-1 text-size-badge focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                  >
                    {ROLE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {t(o.labelKey)}
                      </option>
                    ))}
                  </NativeSelect>
                  <Input
                    type="text"
                    value={node.task}
                    onChange={(e) => updateDagNode(node.id, 'task', e.target.value)}
                    placeholder={t('taskDescPlaceholder')}
                    className="h-6 flex-1 rounded-md border border-line-container bg-transparent px-1.5 text-size-badge focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                  />
                  <Button
                    variant="bare"
                    size="icon-3xs"
                    type="button"
                    onClick={() => removeDagNode(node.id)}
                    className="border border-line-container bg-background text-size-badge text-red-500 hover:bg-red-500/10"
                    aria-label={t('dagRemoveNode')}
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-size-caption text-muted-foreground">
                  {t('dagEdgesOptional')}
                </span>
                <Button
                  variant="outline"
                  type="button"
                  onClick={addDagEdge}
                  disabled={dagNodes.length < 2}
                  className="rounded-md border border-line-container bg-background px-1.5 py-0.5 text-size-badge text-foreground hover:bg-muted disabled:opacity-40"
                >
                  {t('dagAddEdge')}
                </Button>
              </div>
              {dagEdges.map((edge, idx) => (
                <div key={edge.uid} className="flex items-center gap-1">
                  <NativeSelect
                    value={edge.from}
                    onChange={(e) => updateDagEdge(idx, 'from', e.target.value)}
                    className="h-6 w-20 rounded-md border border-line-container bg-transparent px-1 text-size-badge focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                  >
                    {dagNodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.id.slice(0, 8)}
                      </option>
                    ))}
                  </NativeSelect>
                  <span className="text-size-badge text-muted-foreground">→</span>
                  <NativeSelect
                    value={edge.to}
                    onChange={(e) => updateDagEdge(idx, 'to', e.target.value)}
                    className="h-6 w-20 rounded-md border border-line-container bg-transparent px-1 text-size-badge focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                  >
                    {dagNodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.id.slice(0, 8)}
                      </option>
                    ))}
                  </NativeSelect>
                  <Input
                    type="text"
                    value={edge.condition}
                    onChange={(e) => updateDagEdge(idx, 'condition', e.target.value)}
                    placeholder={t('conditionPlaceholder')}
                    className="h-6 flex-1 rounded-md border border-line-container bg-transparent px-1.5 font-mono text-size-badge focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                  />
                  <Button
                    variant="bare"
                    size="icon-3xs"
                    type="button"
                    onClick={() => removeDagEdge(idx)}
                    className="border border-line-container bg-background text-size-badge text-red-500 hover:bg-red-500/10"
                    aria-label={t('dagRemoveEdge')}
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {/* 重试 */}
      <div className="space-y-1.5 rounded-lg bg-card px-2.5 py-2">
        <span className="text-label font-medium text-foreground">{t('retrySection')}</span>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <span className="text-size-caption text-muted-foreground">
              {t('fields.retryCount')}
            </span>
            <div className="flex gap-0.5">
              {[1, 2, 3].map((n) => (
                <Button
                  key={n}
                  type="button"
                  variant="bare"
                  size="icon-3xs"
                  aria-label={`${t('fields.retryCount')} ${n}`}
                  onClick={() => setMaxAttempts(n)}
                  className={
                    'border border-line-container text-size-caption font-medium transition-colors ' +
                    (maxAttempts === n
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'border-line-container bg-background text-muted-foreground hover:bg-muted')
                  }
                >
                  {n}
                </Button>
              ))}
            </div>
          </div>
          {maxAttempts > 1 && (
            <div className="flex items-center gap-1">
              <span className="text-size-caption text-muted-foreground">{t('interval')}</span>
              <Input
                type="number"
                min={0}
                step={100}
                value={delayMs}
                onChange={(e) => setDelayMs(Math.max(0, parseInt(e.target.value || '0', 10)))}
                className="h-6 w-16 rounded-md border border-line-container bg-transparent px-1.5 text-size-caption focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
              />
              <span className="text-size-caption text-muted-foreground">ms</span>
            </div>
          )}
        </div>
      </div>
      {/* 配额 */}
      <div className="space-y-1.5 rounded-lg bg-card px-2.5 py-2">
        <label className="flex items-center gap-1.5 text-label font-medium text-foreground">
          <input
            type="checkbox"
            checked={enableQuotas}
            onChange={(e) => setEnableQuotas(e.target.checked)}
            className="h-3 w-3 rounded-md"
          />
          <span>{t('quotasSection')}</span>
        </label>
        {enableQuotas && (
          <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-3">
            <div>
              <div className="text-size-badge text-muted-foreground">{t('fields.timeoutMs')}</div>
              <Input
                type="number"
                min={1000}
                step={1000}
                value={timeoutMs}
                onChange={(e) => setTimeoutMs(Math.max(1000, parseInt(e.target.value || '0', 10)))}
                className="h-6 w-full rounded-md border border-line-container bg-transparent px-1.5 text-size-badge focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
              />
            </div>
            <div>
              <div className="text-size-badge text-muted-foreground">{t('fields.tokenQuota')}</div>
              <Input
                type="number"
                min={1000}
                step={1000}
                value={tokenQuota}
                onChange={(e) => setTokenQuota(Math.max(1000, parseInt(e.target.value || '0', 10)))}
                className="h-6 w-full rounded-md border border-line-container bg-transparent px-1.5 text-size-badge focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
              />
            </div>
            <div>
              <div className="text-size-badge text-muted-foreground">{t('fields.maxRetries')}</div>
              <Input
                type="number"
                min={0}
                max={3}
                value={quotaRetries}
                onChange={(e) =>
                  setQuotaRetries(Math.min(3, Math.max(0, parseInt(e.target.value || '0', 10))))
                }
                className="h-6 w-full rounded-md border border-line-container bg-transparent px-1.5 text-size-badge focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
              />
            </div>
          </div>
        )}
      </div>
      <DialogFooter className="gap-2 min-[640px]:flex-nowrap">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onOpenChange(false)}
          disabled={isSubmitting}
          className="shrink-0"
        >
          <span className="whitespace-nowrap">{tcommon('cancel')}</span>
        </Button>
        <Button
          size="sm"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
        >
          <span className="whitespace-nowrap">
            {isSubmitting ? t('dispatching') : t('dispatchAction')}
          </span>
        </Button>
      </DialogFooter>
    </div>
  )
}
