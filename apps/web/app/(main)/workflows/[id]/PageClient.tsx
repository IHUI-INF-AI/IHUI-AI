// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  buildWorkflowIntervalTriggerConfig,
  hasWorkflowScheduleRule,
  parseWorkflowScheduleInterval,
  workflowScheduleIntervalText,
} from '@ihui/shared/utils/workflow-schedule-input'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import {
  ArrowLeft,
  Play,
  Square,
  RotateCcw,
  Workflow,
  Zap,
  Edit3,
  Save,
  X,
  ToggleLeft,
  ToggleRight,
  Info,
} from 'lucide-react'
import {
  cancelWorkflowInstance,
  deleteWorkflow,
  getWorkflow,
  listWorkflowInstances,
  retryWorkflowInstance,
  triggerWorkflow,
  updateWorkflow,
} from '@ihui/api-client'
import { WORKFLOW_TRIGGER_TYPES, type WorkflowTriggerType } from '@ihui/types'
import { AuthGatePrompt, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  Loading,
  Button,
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Textarea,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { CategoryTabBar } from '@/components/layout/CategoryTabBar'
import { TRIGGER_KEYS, INSTANCE_STATUS_KEYS, DETAIL_TAB_KEYS } from '../helpers'
import type { WorkflowStep } from '../editor/types'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'

/** 工作流编辑器依赖 @xyflow/react 流程图库:按需异步加载,不进入详情页首屏入口包。 */
const WorkflowEditor = dynamic(
  () => import('../editor/WorkflowEditor').then((m) => m.WorkflowEditor),
  { loading: () => null },
)

type TriggerType = WorkflowTriggerType
type InstStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
interface Workflow {
  id: string
  name: string
  description?: string
  triggerType: TriggerType
  triggerConfig?: Record<string, unknown> | null
  steps?: unknown[]
  isActive: boolean
  createdAt: string
}
interface Instance {
  id: string
  status: InstStatus
  startedAt?: string
  completedAt?: string
  error?: string
}

const STATUS_BADGE: Record<InstStatus, string> = {
  pending: 'bg-muted text-muted-foreground',
  running: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  completed: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  failed: 'bg-red-500/10 text-red-600 dark:text-red-400',
  cancelled: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
}

const TRIGGER_OPTIONS: TriggerType[] = [...WORKFLOW_TRIGGER_TYPES]

export default function WorkflowDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations('workflows')
  const tc = useTranslations('common')
  const tdt = useTranslations('dataTable')
  const locale = useLocale()
  const qc = useQueryClient()

  const [instPage, setInstPage] = React.useState(1)
  const INST_PAGE_SIZE = 10

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const wfQ = useQuery({
    queryKey: ['workflows', id],
    queryFn: async (): Promise<Workflow> => {
      const r = await getWorkflow(id)
      if (!r.success) throw new Error(r.error)
      return r.data.workflow as unknown as Workflow
    },
    enabled: allow,
  })

  const instQ = useQuery({
    queryKey: ['workflows', id, 'instances', instPage],
    queryFn: async (): Promise<{ list: Instance[]; total: number }> => {
      const r = await listWorkflowInstances({
        workflowId: id,
        page: instPage,
        pageSize: INST_PAGE_SIZE,
      })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as { list: Instance[]; total: number }
    },
    enabled: allow,
  })

  const insts = instQ.data?.list ?? []
  const instTotal = instQ.data?.total ?? 0
  const instTotalPages = Math.max(1, Math.ceil(instTotal / INST_PAGE_SIZE))

  const triggerMut = useMutation({
    mutationFn: async () => {
      const r = await triggerWorkflow(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workflows', id, 'instances'] }),
  })
  const cancelMut = useMutation({
    mutationFn: async (iId: string) => {
      const r = await cancelWorkflowInstance(iId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workflows', id, 'instances'] }),
  })
  const retryMut = useMutation({
    mutationFn: async (iId: string) => {
      const r = await retryWorkflowInstance(iId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workflows', id, 'instances'] }),
  })

  const saveStepsMut = useMutation({
    mutationFn: async (steps: WorkflowStep[]) => {
      const r = await updateWorkflow(id, { steps })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows', id] })
      setEditStepsMode(false)
    },
  })

  const toggleActiveMut = useMutation({
    mutationFn: async (isActive: boolean) => {
      const r = await updateWorkflow(id, { isActive })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows', id] })
    },
  })

  const deleteMut = useMutation({
    mutationFn: async () => {
      const r = await deleteWorkflow(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows'] })
      router.push('/workflows')
    },
  })

  const saveInfoMut = useMutation({
    mutationFn: async (data: {
      name: string
      description: string
      triggerType: TriggerType
      triggerConfig?: Record<string, unknown>
    }) => {
      const r = await updateWorkflow(id, data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows', id] })
      setEditInfoMode(false)
    },
  })

  const [tab, setTab] = React.useState<'instances' | 'definition'>('instances')
  const [editStepsMode, setEditStepsMode] = React.useState(false)
  const [editorSteps, setEditorSteps] = React.useState<WorkflowStep[]>([])
  const [deleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false)
  const [editInfoMode, setEditInfoMode] = React.useState(false)
  const [editName, setEditName] = React.useState('')
  const [editDesc, setEditDesc] = React.useState('')
  const [editTrigger, setEditTrigger] = React.useState<TriggerType>('manual')
  const [editInterval, setEditInterval] = React.useState('')
  const [editInfoErr, setEditInfoErr] = React.useState<string | null>(null)

  const handleStartEditSteps = () => {
    const raw = wfQ.data?.steps ?? []
    const steps: WorkflowStep[] = Array.isArray(raw) ? (raw as WorkflowStep[]) : []
    setEditorSteps(steps)
    setEditStepsMode(true)
  }

  const handleStartEditInfo = () => {
    const wf = wfQ.data
    if (!wf) return
    setEditName(wf.name)
    setEditDesc(wf.description ?? '')
    setEditTrigger(wf.triggerType)
    setEditInterval(workflowScheduleIntervalText(wf.triggerConfig))
    setEditInfoErr(null)
    setEditInfoMode(true)
  }

  const handleSaveInfo = () => {
    setEditInfoErr(null)
    const existingConfig = wfQ.data?.triggerConfig
    let triggerConfig: Record<string, unknown> | undefined
    if (editTrigger === 'schedule') {
      if (editInterval.trim()) {
        const interval = parseWorkflowScheduleInterval(editInterval)
        if (!interval.ok) {
          setEditInfoErr(t('create.scheduleIntervalInvalid'))
          return
        }
        triggerConfig = buildWorkflowIntervalTriggerConfig(existingConfig, interval.minutes)
      } else if (!hasWorkflowScheduleRule(existingConfig)) {
        setEditInfoErr(t('create.scheduleIntervalInvalid'))
        return
      }
    }
    saveInfoMut.mutate({
      name: editName,
      description: editDesc,
      triggerType: editTrigger,
      ...(triggerConfig ? { triggerConfig } : {}),
    })
  }

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTimeSeconds')
  const instanceActionError = (cancelMut.error ?? retryMut.error) as Error | null

  // 登录态门:未确认登录态前先显示校验中，确认未登录再给登录引导
  if (!ready)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('checkingAuth')}
      </div>
    )

  if (!allow)
    return (
      <div className="space-y-4 px-4 py-4">
        <AuthGatePrompt message={t('needLogin')} />
      </div>
    )

  if (wfQ.isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  if (wfQ.error)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(wfQ.error)}
          onRetry={() => void wfQ.refetch()}
          retryLabel={tc('retry')}
        />
      </div>
    )
  if (!wfQ.data)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <div className="rounded-lg border border-dashed py-8 text-center text-body text-muted-foreground">
          {t('notFound')}
        </div>
      </div>
    )

  const wf = wfQ.data

  return (
    <div className="space-y-4 px-4 py-4">
      {/* 删除确认对话框 */}
      <Dialog
        open={deleteConfirmOpen}
        onOpenChange={(open) => {
          setDeleteConfirmOpen(open)
          if (!open) deleteMut.reset()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('detail.confirmDelete')}</DialogTitle>
            <DialogDescription>{t('detail.deleteConfirm', { name: wf.name })}</DialogDescription>
          </DialogHeader>
          {deleteMut.isError && (
            <ErrorState
              dense
              message={t('deleteFailed')}
              hint={toUserFriendlyMessage(deleteMut.error)}
            />
          )}
          <DialogFooter>
            <Button
              variant="tertiary"
              onClick={() => setDeleteConfirmOpen(false)}
              disabled={deleteMut.isPending}
            >
              {t('editor.cancel')}
            </Button>
            <RowDeleteButton
              variant="destructive"
              size="default"
              tone="default"
              onClick={() => {
                deleteMut.mutate(undefined, {
                  onSuccess: () => setDeleteConfirmOpen(false),
                })
              }}
              disabled={deleteMut.isPending}
              loading={deleteMut.isPending}
            >
              {t('detail.delete')}
            </RowDeleteButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 编辑基本信息对话框 */}
      <Dialog
        open={editInfoMode}
        onOpenChange={(open) => {
          setEditInfoMode(open)
          if (!open) {
            saveInfoMut.reset()
            setEditInfoErr(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('detail.editInfo')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">{t('detail.name')}</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-desc">{t('detail.description')}</Label>
              <Textarea
                id="edit-desc"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={2}
                className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            </div>
            <div className="space-y-2">
              <Label>{t('detail.triggerType')}</Label>
              <Select value={editTrigger} onValueChange={(v) => setEditTrigger(v as TriggerType)}>
                <SelectTrigger className="h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRIGGER_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt === 'manual'
                        ? t('triggers.manual')
                        : opt === 'schedule'
                          ? t('triggers.schedule')
                          : opt === 'event'
                            ? t('triggers.event')
                            : opt === 'webhook'
                              ? t('triggers.webhook')
                              : t('triggers.unknown')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {editTrigger === 'schedule' && (
              <div className="space-y-2">
                <Label htmlFor="edit-schedule-interval">{t('create.scheduleInterval')}</Label>
                <Input
                  id="edit-schedule-interval"
                  type="number"
                  min={1}
                  max={43200}
                  value={editInterval}
                  onChange={(e) => setEditInterval(e.target.value)}
                  placeholder={t('create.scheduleIntervalPlaceholder')}
                />
                <p className="text-label text-muted-foreground">{t('create.scheduleHint')}</p>
              </div>
            )}
          </div>
          {editInfoErr && <div className="form-error">{editInfoErr}</div>}
          {saveInfoMut.isError && (
            <ErrorState
              dense
              message={t('actionFailed')}
              hint={toUserFriendlyMessage(saveInfoMut.error)}
            />
          )}
          <DialogFooter>
            <Button
              variant="tertiary"
              onClick={() => setEditInfoMode(false)}
              disabled={saveInfoMut.isPending}
            >
              {t('editor.cancel')}
            </Button>
            <Button onClick={handleSaveInfo} disabled={saveInfoMut.isPending || !editName.trim()}>
              {saveInfoMut.isPending ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {t('detail.saveInfo')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 返回按钮 */}
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={() => router.push('/workflows')}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Button>

      {/* 头部信息 */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-card p-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Workflow className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-heading font-bold tracking-tight">{wf.name}</h1>
            <p className="mt-0.5 text-body text-muted-foreground">{wf.description || '-'}</p>
            <div className="mt-1.5 flex items-center gap-2 text-label text-muted-foreground">
              <Zap className="h-3.5 w-3.5" />
              {t(TRIGGER_KEYS[wf.triggerType] ?? 'triggers.unknown')}
              <span
                className={cn(
                  'ml-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-label font-medium',
                  wf.isActive
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {wf.isActive ? t('status.active') : t('status.inactive')}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleStartEditInfo}>
            <Info className="h-4 w-4" />
            {t('detail.editInfo')}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => toggleActiveMut.mutate(!wf.isActive)}
            disabled={toggleActiveMut.isPending}
          >
            {wf.isActive ? (
              <ToggleLeft className="h-4 w-4 text-amber-500" />
            ) : (
              <ToggleRight className="h-4 w-4 text-emerald-500" />
            )}
            {wf.isActive ? t('detail.deactivate') : t('detail.activate')}
          </Button>
          <Button
            size="sm"
            onClick={() => triggerMut.mutate()}
            disabled={triggerMut.isPending || !wf.isActive}
          >
            <Play className="h-4 w-4" />
            {t('detail.trigger')}
          </Button>
          <RowDeleteButton
            size="sm"
            variant="destructive"
            onClick={() => setDeleteConfirmOpen(true)}
            disabled={deleteMut.isPending}
            tone="default"
            iconClassName="h-4 w-4"
          >
            {t('detail.delete')}
          </RowDeleteButton>
        </div>
        {triggerMut.isError && (
          <div className="w-full text-label text-destructive">
            {toUserFriendlyMessage(triggerMut.error)}
          </div>
        )}
        {toggleActiveMut.isError && (
          <div className="w-full text-label text-destructive">
            {toUserFriendlyMessage(toggleActiveMut.error)}
          </div>
        )}
      </div>

      {/* Tab 导航 */}
      <div>
        <CategoryTabBar
          ariaLabel={t('detail.tabsAria')}
          scrollActiveIntoView={false}
          items={(['instances', 'definition'] as const).map((k) => ({
            key: k,
            label: t(DETAIL_TAB_KEYS[k] ?? 'detail.tab_unknown'),
            active: tab === k,
            onClick: () => {
              setTab(k)
              if (k !== 'definition') setEditStepsMode(false)
            },
          }))}
        />
      </div>

      {/* Tab 内容 */}
      <div key={tab} className="animate-in fade-in-0 duration-(--duration-unified) ease-unified">
        {tab === 'instances' ? (
          instQ.isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('loading')}
            </div>
          ) : instQ.error ? (
            <ErrorState
              message={t('instancesLoadFailed')}
              hint={toUserFriendlyMessage(instQ.error)}
              onRetry={() => void instQ.refetch()}
              retryLabel={tc('retry')}
            />
          ) : insts.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center text-body text-muted-foreground">
              {t('detail.noInstances')}
            </div>
          ) : (
            <div className="space-y-2">
              {instanceActionError && (
                <ErrorState
                  dense
                  message={t('instanceActionFailed')}
                  hint={toUserFriendlyMessage(instanceActionError)}
                />
              )}
              {insts.map((i: Instance) => (
                <div
                  key={i.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3"
                >
                  <span
                    className={cn(
                      'inline-flex rounded px-2 py-0.5 text-label font-medium',
                      STATUS_BADGE[i.status],
                    )}
                  >
                    {t(INSTANCE_STATUS_KEYS[i.status] ?? 'instanceStatus.unknown')}
                  </span>
                  <div className="min-w-0 flex-1 text-label text-muted-foreground">
                    <div>
                      {t('detail.startedAt')}: {formatWithDateFormatter(i.startedAt, dateFmt)}
                    </div>
                    <div>
                      {t('detail.completedAt')}: {formatWithDateFormatter(i.completedAt, dateFmt)}
                    </div>
                    {i.error && (
                      <div className="mt-1 text-destructive">
                        {t('instanceDetail.error')}: {i.error}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => router.push(`/workflows/instances/${i.id}`)}
                    >
                      {t('detail.viewInstance')}
                    </Button>
                    {(i.status === 'running' || i.status === 'pending') && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-orange-600 hover:bg-orange-500/10"
                        onClick={() => cancelMut.mutate(i.id)}
                        disabled={cancelMut.isPending}
                      >
                        <Square className="h-4 w-4" />
                        {t('detail.cancel')}
                      </Button>
                    )}
                    {(i.status === 'failed' || i.status === 'cancelled') && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => retryMut.mutate(i.id)}
                        disabled={retryMut.isPending}
                      >
                        <RotateCcw className="h-4 w-4" />
                        {t('detail.retry')}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {/* 分页 */}
              {instTotalPages > 1 && (
                <ListPager
                  summary={tdt('paginationSummary', {
                    total: instTotal,
                    page: instPage,
                    pageCount: instTotalPages,
                  })}
                  page={instPage}
                  totalPages={instTotalPages}
                  onPrev={() => setInstPage((p) => Math.max(1, p - 1))}
                  onNext={() => setInstPage((p) => p + 1)}
                  prevLabel={tdt('prevPageAriaLabel')}
                  nextLabel={tdt('nextPageAriaLabel')}
                />
              )}
            </div>
          )
        ) : editStepsMode ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label font-semibold uppercase text-muted-foreground">
                {t('editor.editSteps')}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="tertiary"
                  onClick={() => setEditStepsMode(false)}
                  disabled={saveStepsMut.isPending}
                >
                  <X className="h-3.5 w-3.5" />
                  {t('editor.cancel')}
                </Button>
                <Button
                  size="sm"
                  onClick={() => saveStepsMut.mutate(editorSteps)}
                  disabled={saveStepsMut.isPending}
                >
                  {saveStepsMut.isPending ? (
                    <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {t('editor.save')}
                </Button>
              </div>
            </div>
            {saveStepsMut.isError && (
              <div className="form-error">{toUserFriendlyMessage(saveStepsMut.error)}</div>
            )}
            <WorkflowEditor steps={editorSteps} onChange={setEditorSteps} />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label font-semibold uppercase text-muted-foreground">
                {t('detail.definition')}
              </span>
              <Button size="sm" variant="outline" onClick={handleStartEditSteps}>
                <Edit3 className="h-3.5 w-3.5" />
                {t('editor.edit')}
              </Button>
            </div>
            <WorkflowEditor
              steps={Array.isArray(wf.steps) ? (wf.steps as WorkflowStep[]) : []}
              onChange={() => {}}
            />
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
