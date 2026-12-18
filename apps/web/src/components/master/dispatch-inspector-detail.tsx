// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 单条派单详情（DAG / 配额 / 消息）（2026-12-10 O76 第十六刀），从抽屉原样抽出。 */
'use client'

import { useCallback, useEffect, useState } from 'react'
import { Gauge, GitBranch, Loader2, MessagesSquare } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { AgentMessageList } from '@/components/subagents/AgentMessageList'
import { DagGraph } from '@/components/subagents/DagGraph'
import { QuotaBar } from '@/components/subagents/QuotaBar'
import {
  fetchDispatchDag,
  fetchDispatchMessages,
  fetchDispatchQuotas,
  openDispatchMessagesStream,
} from '@/lib/subagents-api'
import { useSmartPoll } from './master-poll'
import { MasterInlineNotice } from './master-inline-notice'
import type {
  AgentMessage,
  DagDefinition,
  QuotaUsage,
  SubagentDispatch,
} from '@ihui/shared/subagents'

export function DispatchDetail({ dispatch }: { dispatch: SubagentDispatch }) {
  const t = useTranslations('masterDispatch')
  const [dag, setDag] = useState<DagDefinition | null>(null)
  const [quotas, setQuotas] = useState<QuotaUsage | null>(null)
  const [messages, setMessages] = useState<AgentMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [quotaError, setQuotaError] = useState('')
  const [msgsError, setMsgsError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setQuotaError('')
    setMsgsError('')
    const [dagResult, quotaResult, msgResult] = await Promise.allSettled([
      fetchDispatchDag(dispatch.id),
      fetchDispatchQuotas(dispatch.id),
      fetchDispatchMessages(dispatch.id),
    ])
    if (dagResult.status === 'fulfilled') setDag(dagResult.value)
    else setError(dagResult.reason instanceof Error ? dagResult.reason.message : t('dagFailed'))
    if (quotaResult.status === 'fulfilled') setQuotas(quotaResult.value)
    else
      setQuotaError(
        quotaResult.reason instanceof Error ? quotaResult.reason.message : t('quotaFailed'),
      )
    if (msgResult.status === 'fulfilled') {
      setMessages(msgResult.value.messages ?? [])
    } else {
      setMsgsError(msgResult.reason instanceof Error ? msgResult.reason.message : t('msgFailed'))
    }
    setLoading(false)
  }, [dispatch.id, t])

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
  // 手动重试与轮询分开：轮询失败保留上一拍内容，用户点重试时失败要明确报出来。
  const retryMessages = useCallback(async () => {
    setMsgsError('')
    try {
      const result = await fetchDispatchMessages(dispatch.id)
      setMessages(result.messages ?? [])
    } catch (err) {
      setMsgsError(err instanceof Error ? err.message : t('msgFailed'))
    }
  }, [dispatch.id, t])

  // SSE 在线时零轮询；流断开/终态后才让轮询接管。
  useSmartPoll(refreshMessages, { active: running && !streaming, activeMs: 2000, idleMs: 8000 })

  return (
    <div className="space-y-4 pt-1">
      <section className="rounded-lg bg-master-soft px-3 py-2.5">
        <p className="whitespace-pre-wrap break-words text-size-label leading-5 text-master-ink-muted">
          {dispatch.goal || t('noGoal')}
        </p>
      </section>

      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-size-label font-semibold text-master-ink">
          <GitBranch className="h-3.5 w-3.5 text-master-gold" />
          {t('dagTitle')}
        </h3>
        {loading ? (
          <p className="flex items-center gap-1.5 py-6 text-size-caption text-master-ink-faint">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {t('loading')}
          </p>
        ) : error ? (
          <MasterInlineNotice
            tone="error"
            action={
              <button
                type="button"
                onClick={() => void load()}
                className="shrink-0 underline underline-offset-2"
              >
                {t('reload')}
              </button>
            }
          >
            {error}
          </MasterInlineNotice>
        ) : dag ? (
          <div className="h-[320px] overflow-hidden rounded-lg">
            <DagGraph dag={dag} />
          </div>
        ) : (
          <p className="text-size-caption text-master-ink-faint">{t('noDag')}</p>
        )}
      </section>

      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-size-label font-semibold text-master-ink">
          <Gauge className="h-3.5 w-3.5 text-master-gold" />
          {t('quotaTitle')}
        </h3>
        {quotaError ? (
          <MasterInlineNotice
            tone="error"
            action={
              <button
                type="button"
                onClick={() => void load()}
                className="shrink-0 underline underline-offset-2"
              >
                {t('reload')}
              </button>
            }
          >
            {quotaError}
          </MasterInlineNotice>
        ) : quotas ? (
          <div className="space-y-2.5 rounded-lg bg-master-surface px-3 py-2.5 text-size-caption">
            <QuotaBar
              label={t('quotaTime')}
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
              label={t('quotaRetries')}
              used={quotas.used.retriesUsed}
              total={quotas.quota.maxRetries}
              unit={t('quotaTimesUnit')}
            />
            {quotas.exceeded && (
              <p className="text-size-caption font-medium text-master-red">{t('quotaExceeded')}</p>
            )}
          </div>
        ) : (
          <p className="text-size-caption text-master-ink-faint">
            {loading ? t('loading') : t('noQuota')}
          </p>
        )}
      </section>

      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-size-label font-semibold text-master-ink">
          <MessagesSquare className="h-3.5 w-3.5 text-master-gold" />
          {t('messagesTitle')}
        </h3>
        {msgsError ? (
          <MasterInlineNotice
            tone="error"
            action={
              <button
                type="button"
                onClick={() => void retryMessages()}
                className="shrink-0 underline underline-offset-2"
              >
                {t('reload')}
              </button>
            }
          >
            {msgsError}
          </MasterInlineNotice>
        ) : (
          <AgentMessageList messages={messages} isLoading={loading} />
        )}
      </section>
    </div>
  )
}
