// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 派单实况抽屉（2026-12-06 新增）。
 *
 * 为什么在总管里再做一个入口：/subagents 页和 /subagents/detail 页其实早已消费
 * DAG / 配额 / 消息三组接口，但用户从总管的「我的任务」看不到它们，必须跳页。
 * 这里做成右侧抽屉：左边列出当前账号的派单，点一条就地看 DAG、配额和消息，
 * 不离开总管工作区。数据仍走原接口，不新建后端路由。
 */
'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  ChevronLeft,
  GitBranch,
  Gauge,
  Loader2,
  MessagesSquare,
  Network,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react'

import { getAllSubagentDispatches } from '@ihui/api-client'
import {
  createDispatch,
  fetchDispatchDag,
  fetchDispatchMessages,
  fetchDispatchQuotas,
  openDispatchMessagesStream,
} from '@/lib/subagents-api'
import { DagGraph } from '@/components/subagents/DagGraph'
import { AgentMessageList } from '@/components/subagents/AgentMessageList'
import { QuotaBar } from '@/components/subagents/QuotaBar'
import { DispatchTimeline } from './MasterDispatchTimeline'
import { useSmartPoll } from './master-poll'
import { masterRoleLabel } from './master-utils'
import type {
  AgentMessage,
  DagDefinition,
  QuotaUsage,
  SubagentDispatch,
} from '@ihui/shared/subagents'
import { dispatchStatusLabel, dispatchStatusTone } from '@ihui/shared/subagents'
import type { ElementPackTone } from '@ihui/shared/chat/element-pack'

/**
 * 状态文案与语义色调取自 `@ihui/shared/subagents` 的 dispatch-status 单源
 * (2026-12-07 收口:此前 web/RN/小程序各写一份,文案与色调整体会漂移)。
 * 这里只保留「tone → 本端 Tailwind 类」这一层平台翻译,不再维护第二张状态表。
 */
const TONE_CLASSES: Record<ElementPackTone, string> = {
  neutral: 'bg-master-soft text-master-ink-muted',
  info: 'bg-master-blue-soft text-master-blue',
  success: 'bg-master-green-soft text-master-green',
  warning: 'bg-master-orange-soft text-master-orange',
  danger: 'bg-master-red-soft text-master-red',
}

/** 详情三段:概览(DAG+配额)/ 步骤时间轴 / 消息 */
type DetailTab = 'overview' | 'timeline' | 'messages'

const DETAIL_TABS: ReadonlyArray<{ key: DetailTab; label: string }> = [
  { key: 'overview', label: '概览' },
  { key: 'timeline', label: '步骤时间轴' },
  { key: 'messages', label: '消息' },
]

function timeText(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function dispatchTitle(dispatch: SubagentDispatch): string {
  const goal = dispatch.goal?.trim()
  return goal || `派单 ${dispatch.id.slice(0, 8)}`
}

interface MasterDispatchInspectorProps {
  onClose: () => void
}

export function MasterDispatchInspector({ onClose }: MasterDispatchInspectorProps) {
  const [dispatches, setDispatches] = useState<SubagentDispatch[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState('')
  const [selected, setSelected] = useState<SubagentDispatch | null>(null)

  const loadList = useCallback(async (silent = false) => {
    if (!silent) setListLoading(true)
    try {
      const result = await getAllSubagentDispatches({ limit: 100 })
      setDispatches(result.dispatches ?? [])
      setListError('')
    } catch (err) {
      setListError(err instanceof Error ? err.message : '派单列表读取失败')
    } finally {
      if (!silent) setListLoading(false)
    }
  }, [])

  // 有在跑的单就 2.5 秒一拍，静止 12 秒；页面隐藏不跑，切回来立即补一拍。
  const hasActive = dispatches.some(
    (dispatch) => dispatch.status === 'running' || dispatch.status === 'pending',
  )
  useSmartPoll(
    useCallback(() => loadList(true), [loadList]),
    { active: hasActive, activeMs: 2500, idleMs: 12000 },
  )

  return (
    <div className="fixed inset-0 z-modal flex justify-end" data-testid="master-dispatch-inspector">
      <button
        type="button"
        aria-label="关闭派单实况"
        className="absolute inset-0 bg-black/30"
        onClick={onClose}
      />
      <div className="relative flex h-full w-full max-w-[620px] flex-col bg-master-surface shadow-elevation-xl">
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            {selected && (
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="返回派单列表"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-size-subtitle font-semibold text-master-ink">
                {selected ? dispatchTitle(selected) : '派单实况'}
              </h2>
              <p className="truncate text-size-caption text-master-ink-faint">
                {selected
                  ? `${dispatchStatusLabel(selected.status)} · ${timeText(selected.createdAt)} 派出`
                  : '当前账号的子智能体派单，点开看 DAG、配额与消息'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadList(false)}
              disabled={listLoading}
              aria-label="刷新派单列表"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-master-line bg-master-surface text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${listLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭派单实况"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-master-line bg-master-surface text-master-ink-muted transition hover:bg-master-soft-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
          {selected ? (
            <DispatchDetail dispatch={selected} onRedispatched={() => void loadList(true)} />
          ) : listError ? (
            <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2.5 text-size-label text-master-red">
              {listError}
              <button
                type="button"
                onClick={() => void loadList(false)}
                className="ml-2 underline underline-offset-2"
              >
                重试
              </button>
            </div>
          ) : listLoading && dispatches.length === 0 ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">正在读取派单…</p>
          ) : dispatches.length === 0 ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">
              当前没有子智能体派单。跟总管说一句要并行做的事，派单后会出现在这里。
            </p>
          ) : (
            <ul className="space-y-1.5">
              {dispatches.map((dispatch) => (
                <li key={dispatch.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(dispatch)}
                    className="w-full rounded-lg border border-master-soft-4 bg-master-canvas px-3 py-2.5 text-left transition hover:border-master-line-2 hover:bg-master-surface"
                  >
                    <div className="flex items-center gap-2">
                      <Network className="h-3.5 w-3.5 shrink-0 text-master-gold" />
                      <span className="min-w-0 flex-1 truncate text-size-label font-semibold text-master-ink">
                        {dispatchTitle(dispatch)}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-size-badge ${
                          TONE_CLASSES[dispatchStatusTone(dispatch.status)]
                        }`}
                      >
                        {dispatch.status === 'running' && (
                          <span
                            aria-hidden="true"
                            className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-master-green align-middle"
                          />
                        )}
                        {dispatchStatusLabel(dispatch.status)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-faint">
                      {dispatch.agentRole && <span>{masterRoleLabel(dispatch.agentRole)}</span>}
                      <span>· {timeText(dispatch.createdAt)} 派出</span>
                      <span>· 编号 {dispatch.id.slice(0, 8)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function DispatchDetail({
  dispatch,
  onRedispatched,
}: {
  dispatch: SubagentDispatch
  onRedispatched?: () => void
}) {
  const [dag, setDag] = useState<DagDefinition | null>(null)
  const [quotas, setQuotas] = useState<QuotaUsage | null>(null)
  const [messages, setMessages] = useState<AgentMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [msgsError, setMsgsError] = useState('')
  const [tab, setTab] = useState<DetailTab>('overview')
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState('')
  const [retryDone, setRetryDone] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const [dagResult, quotaResult, msgResult] = await Promise.allSettled([
      fetchDispatchDag(dispatch.id),
      fetchDispatchQuotas(dispatch.id),
      fetchDispatchMessages(dispatch.id),
    ])
    if (dagResult.status === 'fulfilled') setDag(dagResult.value)
    else setError(dagResult.reason instanceof Error ? dagResult.reason.message : 'DAG 读取失败')
    if (quotaResult.status === 'fulfilled') setQuotas(quotaResult.value)
    if (msgResult.status === 'fulfilled') {
      setMessages(msgResult.value.messages ?? [])
      setMsgsError('')
    } else {
      setMsgsError(msgResult.reason instanceof Error ? msgResult.reason.message : '消息读取失败')
    }
    setLoading(false)
  }, [dispatch.id])

  useEffect(() => {
    void load()
  }, [load])

  // 消息：优先真 SSE（服务端变化时主动推），连不上才回落自适应轮询。
  // liveStatus 由流上的 status 更新，避免父级列表还没刷新时继续轮询。
  const [liveStatus, setLiveStatus] = useState(dispatch.status)
  const [streaming, setStreaming] = useState(false)
  useEffect(() => {
    setLiveStatus(dispatch.status)
  }, [dispatch.status])
  const running = liveStatus === 'running' || liveStatus === 'pending'

  useEffect(() => {
    if (!running) return
    setStreaming(true)
    const close = openDispatchMessagesStream(dispatch.id, {
      onMessages: (next) => {
        setMessages(next)
        setMsgsError('')
      },
      // 服务端只发派单契约内的状态（pending/running/completed/failed/cancelled/paused），
      // 联合类型从 SubagentDispatch 取，别在这里另立一份状态表。
      onStatus: (status) => setLiveStatus(status as SubagentDispatch['status']),
      onDone: () => setStreaming(false),
    })
    return () => {
      close()
      setStreaming(false)
    }
  }, [dispatch.id, running])

  const refreshMessages = useCallback(
    () =>
      fetchDispatchMessages(dispatch.id)
        .then((result) => {
          setMessages(result.messages ?? [])
          setMsgsError('')
        })
        .catch(() => {
          // 轮询失败不覆盖已有消息，保留上一拍内容。
        }),
    [dispatch.id],
  )
  // SSE 在线时零轮询；流断开/终态后才让轮询接管。
  useSmartPoll(refreshMessages, { active: running && !streaming, activeMs: 2000, idleMs: 8000 })

  /**
   * 按原目标再派一次（2026-12-07 补）。
   *
   * 此前失败/取消的派单只能看看，想重跑必须回总管把需求重说一遍。
   * 这里复用原派的 goal / 约束 / 交付物 / 角色 / 编排，等价于“照原样再来一遍”。
   */
  const canRedispatch = liveStatus === 'failed' || liveStatus === 'cancelled'
  const redispatch = useCallback(async () => {
    if (retrying) return
    setRetrying(true)
    setRetryError('')
    setRetryDone('')
    try {
      const result = await createDispatch({
        goal: dispatch.goal,
        affectedFiles: dispatch.affectedFiles ?? [],
        forbidden: dispatch.forbidden,
        verifyCommands: dispatch.verifyCommands,
        constraints: dispatch.constraints ?? '',
        deliverables: dispatch.deliverables ?? '',
        agentRole: dispatch.agentRole,
        orchestration: dispatch.orchestration,
      })
      if (result.outcome !== 'success') {
        setRetryError(
          result.error ||
            (result.outcome === 'concurrent_limit'
              ? '并发名额已满，等前一条跑完再试。'
              : '编排存在循环依赖，不能按原样重派。'),
        )
        return
      }
      setRetryDone(`已重新派出，新编号 ${(result.dispatch?.id ?? '').slice(0, 8)}`)
      onRedispatched?.()
    } catch (err) {
      setRetryError(err instanceof Error ? err.message : '重新派单失败')
    } finally {
      setRetrying(false)
    }
  }, [dispatch, onRedispatched, retrying])

  return (
    <div className="space-y-4 pt-1">
      <section className="rounded-lg border border-master-line bg-master-soft px-3 py-2.5">
        <p className="whitespace-pre-wrap break-words text-size-label leading-5 text-master-ink-muted">
          {dispatch.goal || '这条派单没有写目标。'}
        </p>
      </section>

      {canRedispatch && (
        <section
          data-testid="dispatch-redispatch"
          className="rounded-lg border border-master-gold-soft bg-master-gold-soft/40 px-3 py-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 flex-1 break-words text-size-caption leading-5 text-master-ink-muted">
              {dispatch.errorMessage
                ? `失败原因：${dispatch.errorMessage}`
                : '这条派单已经结束，可以按原目标再派一次。'}
            </p>
            <button
              type="button"
              onClick={() => void redispatch()}
              disabled={retrying}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption font-medium text-master-ink transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {retrying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              {retrying ? '正在重新派…' : '按原目标再来一次'}
            </button>
          </div>
          {retryError && <p className="mt-1.5 text-size-caption text-master-red">{retryError}</p>}
          {retryDone && <p className="mt-1.5 text-size-caption text-master-green">{retryDone}</p>}
        </section>
      )}

      {/* 2026-12-07:详情从一条长滚动拆成三段 —— DAG/配额、步骤时间轴、消息,
          各看各的,不用一路滚到底找。默认仍落在概览。 */}
      <div
        role="tablist"
        aria-label="派单详情视图"
        className="flex gap-1 rounded-lg border border-master-line bg-master-soft p-1"
      >
        {DETAIL_TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            data-testid={`dispatch-tab-${key}`}
            onClick={() => setTab(key)}
            className={`flex-1 rounded-md px-2 py-1 text-size-caption transition ${
              tab === key
                ? 'bg-master-surface font-semibold text-master-ink shadow-sm'
                : 'text-master-ink-muted hover:bg-master-soft-2'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <>
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-size-label font-semibold text-master-ink">
              <GitBranch className="h-3.5 w-3.5 text-master-gold" />
              DAG 可视化
            </h3>
            {loading ? (
              <p className="flex items-center gap-1.5 py-6 text-size-caption text-master-ink-faint">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                正在读取…
              </p>
            ) : error ? (
              <p className="rounded-md border border-master-red-soft bg-master-red-soft px-3 py-2 text-size-caption text-master-red">
                {error}
              </p>
            ) : dag ? (
              <div className="h-[320px] overflow-hidden rounded-lg border border-master-soft-4">
                <DagGraph dag={dag} />
              </div>
            ) : (
              <p className="text-size-caption text-master-ink-faint">这条派单没有 DAG 配置。</p>
            )}
          </section>

          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-size-label font-semibold text-master-ink">
              <Gauge className="h-3.5 w-3.5 text-master-gold" />
              资源配额
            </h3>
            {quotas ? (
              <div className="space-y-2.5 rounded-lg border border-master-line bg-master-surface px-3 py-2.5 text-size-caption">
                <QuotaBar
                  label="时间"
                  used={quotas.used.elapsedMs}
                  total={quotas.quota.timeoutMs}
                  unit="ms"
                />
                <QuotaBar
                  label="Token"
                  used={quotas.used.tokensUsed}
                  total={quotas.quota.tokenQuota}
                  unit=""
                />
                <QuotaBar
                  label="重试"
                  used={quotas.used.retriesUsed}
                  total={quotas.quota.maxRetries}
                  unit="次"
                />
                {quotas.exceeded && (
                  <p className="text-size-caption font-medium text-master-red">配额已超限</p>
                )}
              </div>
            ) : (
              <p className="text-size-caption text-master-ink-faint">
                {loading ? '正在读取…' : '这条派单没有配额数据。'}
              </p>
            )}
          </section>
        </>
      ) : tab === 'timeline' ? (
        <DispatchTimeline dispatch={dispatch} messages={messages} isLoading={loading} />
      ) : (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 text-size-label font-semibold text-master-ink">
            <MessagesSquare className="h-3.5 w-3.5 text-master-gold" />
            智能体消息
          </h3>
          {msgsError ? (
            <p className="rounded-md border border-master-red-soft bg-master-red-soft px-3 py-2 text-size-caption text-master-red">
              {msgsError}
            </p>
          ) : (
            <AgentMessageList messages={messages} isLoading={loading} />
          )}
        </section>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
