// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Pencil, Sparkles, Tag } from 'lucide-react'
import Image from 'next/image'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  Loading,
  Badge,
  Button,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  StatusPill,
} from '@ihui/ui-react'
import { Avatar, VipBadge } from '@/components/data'
import { toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DescriptionList } from '@/components/data/DescriptionList'
import { AgentPublicPanel } from '@/components/agents/agent-public-panel'
import { AgentProgressPanel } from '@/components/ai/agent-progress-panel'
import { TaskListPanel } from '@/components/ai/task-list-panel'
import type { SwarmData, BackgroundAgent } from '@/components/ai/types'
import { getAgentPermission } from '@ihui/api-client'
import type { AgentPublicCapabilities } from '@ihui/types'
import { usePageVisibility } from '@/hooks/use-page-visibility'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useChatStore } from '@/stores/chat'
import { createCurrencyFormatter } from '@/lib/format'

const RUNTIME_POLL_MS = 5_000
const RUNTIME_POLL_HIDDEN_MS = 30_000

/** 仅当前打开的标签页才需要对应面板代码;非首标签的监控/计划/运行时面板按需拆包加载。 */
function AgentPanelLoading() {
  return (
    <div className="flex min-h-[120px] items-center justify-center" aria-hidden="true">
      <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
    </div>
  )
}

const AgentSwarmMonitor = dynamic(
  () => import('@/components/ai/agent-swarm-monitor').then((m) => m.AgentSwarmMonitor),
  { loading: AgentPanelLoading },
)
const CheckpointHistoryPanel = dynamic(
  () => import('@/components/ai/checkpoint-history-panel').then((m) => m.CheckpointHistoryPanel),
  { loading: AgentPanelLoading },
)
const PlanReviewPanel = dynamic(
  () => import('@/components/ai/plan-review-panel').then((m) => m.PlanReviewPanel),
  { loading: AgentPanelLoading },
)
const SubAgentActivityFeed = dynamic(
  () => import('@/components/ai/sub-agent-activity-feed').then((m) => m.SubAgentActivityFeed),
  { loading: AgentPanelLoading },
)
const BackgroundAgentsPanel = dynamic(
  () => import('@/components/ai/background-agents-panel').then((m) => m.BackgroundAgentsPanel),
  { loading: AgentPanelLoading },
)
const PermissionConfirmDialog = dynamic(
  () => import('@/components/ai/permission-confirm-dialog').then((m) => m.PermissionConfirmDialog),
  { loading: () => null },
)
const AgentRuntimePanel = dynamic(
  () => import('@/components/ai/agent-runtime-panel').then((m) => m.AgentRuntimePanel),
  { loading: AgentPanelLoading },
)
const DispatchSubagentDialog = dynamic(
  () => import('@/components/ai/dispatch-subagent-dialog').then((m) => m.DispatchSubagentDialog),
  { loading: () => null },
)

interface Agent {
  agentId: string
  name: string
  description: string | null
  avatar: string | null
  cover: string | null
  categoryId: string | null
  workspaceId: string | null
  status: string
  price: number
  isFree: boolean
  isVipExclusive?: boolean | null
  sort: number
  remark: string | null
  createdAt: string
  updatedAt: string
  agentPublic?: AgentPublicCapabilities | null
}

// ---- Agent 详情页运行时数据(5 个 Tab:progress/swarm/checkpoint/plan/background) ----
// 由后端 GET /api/subagents/by-agent/:agentId/summary 返回,数据源为 agent_tasks 表。

/** 进度步骤(对齐 AgentProgressPanel props) */
interface RuntimeProgressStep {
  id: string
  title: string
  status: 'pending' | 'running' | 'done' | 'error'
  detail?: string
  duration?: number
}

/** 检查点(对齐 CheckpointHistoryPanel props) */
interface RuntimeCheckpoint {
  id: string
  label: string
  timestamp: string
  diff?: string
}

/** 计划步骤(对齐 PlanReviewPanel props) */
interface RuntimePlanStep {
  id: string
  description: string
  tools?: string[]
}

/** 计划(对齐 PlanReviewPanel props) */
interface RuntimePlan {
  steps: RuntimePlanStep[]
  summary?: string
}

/** 运行时汇总(端点返回结构) */
interface AgentRuntimeSummary {
  steps: RuntimeProgressStep[]
  swarmData: SwarmData | null
  checkpoints: RuntimeCheckpoint[]
  plan: RuntimePlan
  agents: BackgroundAgent[]
}

const STATUS_KEY: Record<string, string> = {
  pending: 'statusPending',
  published: 'statusPublished',
  rejected: 'statusRejected',
  offline: 'statusOffline',
}

const STATUS_CLASS: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  published: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  rejected: 'bg-destructive/10 text-destructive',
  offline: 'bg-muted text-muted-foreground',
}

const PERMISSION_REASON_KEY: Record<string, string> = {
  free: 'permissionReasonFree',
  vip: 'permissionReasonVip',
  purchased: 'permissionReasonPurchased',
  vip_only: 'permissionReasonVipOnly',
  paid: 'permissionReasonVip',
}

export default function AgentDetailPage() {
  const t = useTranslations('agent')
  const tc = useTranslations('common')
  const tchat = useTranslations('aiChat')
  const locale = useLocale()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = params.id
  // 登录态门:详情本体公开可游客浏览;权限校验与运行时汇总是登录态私有查询,未就绪不发
  const { allow } = useAuthGate()
  const [permOpen, setPermOpen] = React.useState(false)
  const [dispatchOpen, setDispatchOpen] = React.useState(false)
  const [linking, setLinking] = React.useState(false)
  // 从 chat store 读取 sub-agent 活动流(多 agent 多路复用:SSE chunk 按 agentId 分流后累加)
  const subAgentActivities = useChatStore((s) => s.subAgentActivities)

  const {
    data: agent,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['agents', 'detail', id],
    queryFn: () => apiOrThrow<Agent>(`/api/agents/${id}`),
    enabled: !!id,
  })

  // 仅在详情页调用 getAgentPermission，避免列表层 N+1 请求
  const { data: permission, isLoading: permLoading } = useQuery({
    queryKey: ['agents', 'permission', id],
    queryFn: () => getAgentPermission(id),
    enabled: !!id && allow,
    retry: false,
  })

  // Agent 运行时数据(progress/swarm/checkpoint/plan/background 5 个 Tab)。
  // 请求失败时保持 undefined → 各组件走内置空态,不造假数据。
  // 页面可见时 5s 轮询、隐藏时降频 30s(后台任务完成通知依赖本查询的状态跳变)
  const visible = usePageVisibility()
  const { data: runtime, refetch: refetchRuntime } = useQuery({
    queryKey: ['agents', 'runtime', id],
    queryFn: () => apiOrThrow<AgentRuntimeSummary>(`/api/subagents/by-agent/${id}/summary`),
    enabled: !!id && allow,
    retry: false,
    refetchInterval: visible ? RUNTIME_POLL_MS : RUNTIME_POLL_HIDDEN_MS,
  })

  const firstRef = React.useRef(true)
  React.useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false
      return
    }
    if (visible) void refetchRuntime()
  }, [visible, refetchRuntime])

  const priceFmt = createCurrencyFormatter(locale)
  const statusKey = agent ? (STATUS_KEY[agent.status] ?? 'statusPending') : ''
  const statusClass = agent ? (STATUS_CLASS[agent.status] ?? STATUS_CLASS.pending) : ''
  const permInfo = permission?.success ? permission.data : undefined

  // 交给总管调度：复用工作台智能体接进派单面的幂等端点（同一智能体只建一条 personal 定义）。
  // 此前这个入口只在 /master 的统一清单里，用户在市场详情页看完智能体没法直接派活。
  async function linkToMaster() {
    if (!agent || linking) return
    setLinking(true)
    try {
      const linked = await apiOrThrow<{ created: boolean; reactivated?: boolean }>(
        `/api/agent-registry/workspace-agents/${id}/link`,
        { method: 'POST', body: JSON.stringify({}) },
      )
      const name = agent.name?.trim() || id
      toast.success(
        linked.created
          ? t('linkToMasterCreated', { name })
          : linked.reactivated
            ? t('linkToMasterReactivated', { name })
            : t('linkToMasterAlready', { name }),
      )
    } catch (err) {
      const detail = toFriendlyOr(err, '')
      toast.error(detail ? t('linkToMasterFailedWithDetail', { detail }) : t('linkToMasterFailed'))
    } finally {
      setLinking(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.push('/agents')}>
          <ArrowLeft className="h-4 w-4" />
          {tc('back')}
        </Button>
        {agent && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button size="sm" onClick={() => router.push(`/agents/edit/${id}`)}>
              <Pencil className="h-4 w-4" />
              {tc('edit')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDispatchOpen(true)}>
              <Sparkles className="h-4 w-4" />
              {tchat('dispatchSubagent')}
            </Button>
            {/* 市场详情页此前没有「交给总管调度」出口：登录用户看完详情可直接接进派单面。
                未登录游客仍能正常浏览（按钮不发请求、不出现在游客面前）。 */}
            {allow ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void linkToMaster()}
                disabled={linking}
              >
                {linking ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {t('linkToMaster')}
              </Button>
            ) : null}
          </div>
        )}
      </div>

      {/* 2026-08-06: 派单入口带 agentId,运行轨迹持久化到 agent_tasks(5 Tab 真实数据) */}
      {dispatchOpen ? (
        <DispatchSubagentDialog open onOpenChange={setDispatchOpen} agentId={id} />
      ) : null}

      {isLoading ? (
        <div className="flex items-center justify-center py-[calc(var(--spacing-6xl)_+_var(--spacing-lg))] text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : !agent ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-12 text-center">
          <Sparkles className="h-10 w-10 text-muted-foreground/40" />
          <p className="text-body text-muted-foreground">{t('notFound')}</p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-lg">
            <div className="relative h-32 w-full bg-muted">
              {agent.cover ? (
                <Image src={agent.cover} alt={agent.name} fill className="object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground/40">
                  <Sparkles className="h-10 w-10" />
                </div>
              )}
              {agent.isVipExclusive && (
                <div className="absolute left-2 top-2">
                  <VipBadge />
                </div>
              )}
            </div>
            <div className="space-y-3 p-3">
              <div className="flex items-start gap-3">
                <Avatar
                  src={agent.avatar ?? undefined}
                  name={agent.name ?? 'A'}
                  size="lg"
                  shape="square"
                  className="-mt-8 h-16 w-16 text-heading rounded-xl"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <h1 className="break-words text-heading font-bold tracking-tight">
                    {agent.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        'h-auto border-transparent hover:bg-transparent',
                        cn(
                          'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                          statusClass,
                        ),
                      )}
                    >
                      {t(statusKey)}
                    </Badge>
                    {agent.isVipExclusive && <VipBadge size="md" />}
                    {agent.categoryId && (
                      <StatusPill className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground">
                        <Tag className="h-3 w-3" />
                        {t('category')}
                      </StatusPill>
                    )}
                    <span
                      className={cn(
                        'section-title-sm',
                        agent.isFree ? 'text-emerald-600 dark:text-emerald-500' : 'text-primary',
                      )}
                    >
                      {agent.isFree ? t('free') : priceFmt.format(agent.price / 100)}
                    </span>
                  </div>
                  {/* VIP 权限校验状态（调用 getAgentPermission 实时显示） */}
                  {permLoading ? (
                    <div className="flex items-center gap-1.5 text-label text-muted-foreground">
                      <Loading iconOnly size="md" className="h-3 w-3" />
                      {t('permissionLoading')}
                    </div>
                  ) : permInfo ? (
                    <div
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-label font-medium',
                        permInfo.hasPermission
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
                      )}
                    >
                      {permInfo.hasPermission ? t('permissionAllowed') : t('permissionDenied')}
                      {(() => {
                        const reasonKey = permInfo.type && PERMISSION_REASON_KEY[permInfo.type]
                        return reasonKey ? ` · ${t(reasonKey)}` : ''
                      })()}
                    </div>
                  ) : null}
                </div>
              </div>
              <p className="whitespace-pre-wrap text-body leading-relaxed">
                {agent.description || t('noDescription')}
              </p>
              <AgentPublicPanel capabilities={agent.agentPublic} />
              <div className="mt-4 pt-4">
                <DescriptionList
                  column={3}
                  items={[
                    { label: t('fieldAgentId'), value: agent.agentId },
                    { label: t('fieldCategory'), value: agent.categoryId ?? '—' },
                    { label: t('fieldWorkspace'), value: agent.workspaceId ?? '—' },
                    { label: t('fieldStatus'), value: t(statusKey) },
                    {
                      label: t('fieldPrice'),
                      value: agent.isFree ? t('free') : priceFmt.format(agent.price / 100),
                    },
                    { label: t('fieldSort'), value: agent.sort },
                    {
                      label: t('fieldCreatedAt'),
                      value: formatLocalDateTime(agent.createdAt, locale),
                    },
                    {
                      label: t('fieldUpdatedAt'),
                      value: formatLocalDateTime(agent.updatedAt, locale),
                    },
                    { label: t('fieldRemark'), value: agent.remark ?? '—' },
                  ]}
                />
              </div>
            </div>
          </div>

          <Tabs defaultValue="progress" className="w-full">
            <TabsList className="flex w-full flex-wrap">
              <TabsTrigger value="progress">{t('tabProgress')}</TabsTrigger>
              <TabsTrigger value="swarm">{t('tabSwarm')}</TabsTrigger>
              <TabsTrigger value="checkpoint">{t('tabCheckpoint')}</TabsTrigger>
              <TabsTrigger value="plan">{t('tabPlan')}</TabsTrigger>
              <TabsTrigger value="activity">{t('tabActivity')}</TabsTrigger>
              <TabsTrigger value="background">{t('tabBackground')}</TabsTrigger>
              <TabsTrigger value="permission">{t('tabPermission')}</TabsTrigger>
              <TabsTrigger value="runtime">{t('tabRuntime')}</TabsTrigger>
            </TabsList>
            <TabsContent value="progress" className="space-y-4">
              <AgentProgressPanel steps={runtime?.steps ?? []} />
              <TaskListPanel tasks={[]} />
            </TabsContent>
            <TabsContent value="swarm" className="mt-3 space-y-4">
              <AgentSwarmMonitor swarmId={agent.agentId} swarmData={runtime?.swarmData ?? null} />
            </TabsContent>
            <TabsContent value="checkpoint" className="mt-3 space-y-4">
              <CheckpointHistoryPanel
                checkpoints={runtime?.checkpoints ?? []}
                sessionId={agent.agentId}
              />
            </TabsContent>
            <TabsContent value="plan" className="mt-3 space-y-4">
              <PlanReviewPanel plan={runtime?.plan ?? { steps: [] }} />
            </TabsContent>
            <TabsContent value="activity" className="mt-3 space-y-4">
              <SubAgentActivityFeed swarmId={agent.agentId} activities={subAgentActivities} />
            </TabsContent>
            <TabsContent value="background" className="mt-3 space-y-4">
              <BackgroundAgentsPanel agents={runtime?.agents ?? []} />
            </TabsContent>
            <TabsContent value="permission" className="space-y-3">
              <Button variant="outline" size="sm" onClick={() => setPermOpen(true)}>
                {t('viewPermissionExample')}
              </Button>
              <PermissionConfirmDialog open={permOpen} onOpenChange={setPermOpen} toolCall={null} />
            </TabsContent>
            <TabsContent value="runtime" className="mt-3 space-y-4">
              <div className="h-[calc(100dvh-13rem)] min-h-[320px] overflow-hidden rounded-lg border border-line-container">
                <AgentRuntimePanel />
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
