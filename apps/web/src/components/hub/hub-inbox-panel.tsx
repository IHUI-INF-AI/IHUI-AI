// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 个人中枢面板(2026-11-30 立,个人智能体批次 1c)。
//
// 一屏两件事:上面一个输入框把话说给中枢,下面四档把已有的事摆出来。
// 不做花活:没有拖拽、没有折叠动画、没有"智能建议"——先把"说一句 → 有落点 → 看得见"做实。
//
// 四档与后端 work_items.stage 一一对应,顺序按"该谁看"排:
//   要你处理 → 在跑 → 压着 → 已归档。读数(counts)由后端给,端上不自己数。
//
// 三种失败分开画:
//   读失败(无旧数据)   → 整块错误态,但保留标题与输入框,人能重试
//   读失败(有旧数据)   → 保留列表 + 一条琥珀横幅,不把旧列表吞掉
//   动作失败(提交/同步) → 只挂一条动作提示,不动列表

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button, Textarea } from '@ihui/ui-react'
import type { HubTurnResult, HubWorkItem } from '@ihui/api-client'

import {
  hubHttpStatus,
  useHubInbox,
  useHubMarkRead,
  useHubSyncInbox,
  useHubTurn,
} from './use-hub-inbox'

type Translator = (key: string, values?: Record<string, string | number>) => string

const CHANNEL_KEY: Record<HubWorkItem['channel'], string> = {
  web: 'channelWeb',
  mobile: 'channelMobile',
  desktop: 'channelDesktop',
  im: 'channelIm',
  cron: 'channelCron',
  github: 'channelGithub',
  api: 'channelApi',
}

/** 浏览器里优先用 crypto.randomUUID;老环境退回时间戳+随机串,长度都远小于后端 120 上限。 */
function newClientTurnId(): string {
  const cryptoObj = globalThis.crypto as Crypto | undefined
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function formatWhen(iso: string, locale?: string): string {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  return new Intl.DateTimeFormat(locale, {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(at)
}

function feedbackFor(result: HubTurnResult, t: Translator): string {
  if (result.destination === 'record') return t('noted')
  if (result.destination === 'defer') return t('deferred')
  if (result.disposition === 'accepted') {
    const started = result.dispatched.filter((row) => !row.error).length
    return t('created', { count: started })
  }
  if (result.disposition === 'duplicate') return t('duplicate')
  return t('notAccepted', { disposition: result.disposition })
}

function actionMessage(error: unknown, t: Translator): string {
  if (hubHttpStatus(error) === 409) return t('cloudUnavailable')
  return t('actionFailed', { message: error instanceof Error ? error.message : String(error) })
}

export function HubInboxPanel(): React.ReactElement {
  const t = useTranslations('hub')
  const inbox = useHubInbox()
  const sync = useHubSyncInbox()
  const turn = useHubTurn()
  const markRead = useHubMarkRead()

  const [text, setText] = React.useState('')
  const [feedback, setFeedback] = React.useState<string | null>(null)

  const submit = React.useCallback(async () => {
    const value = text.trim()
    if (value.length === 0 || turn.isPending) return
    setFeedback(null)
    try {
      const result = await turn.mutateAsync({
        text: value,
        channel: 'web',
        clientTurnId: newClientTurnId(),
      })
      setText('')
      setFeedback(feedbackFor(result, t))
    } catch (error) {
      setFeedback(actionMessage(error, t))
    }
  }, [text, t, turn])

  const groups = [
    {
      key: 'needsPerson' as const,
      label: t('groupNeedsPerson'),
      tone: 'border-stroke-danger bg-rose-50',
    },
    { key: 'working' as const, label: t('groupWorking'), tone: 'border-stroke-info bg-sky-50' },
    { key: 'idle' as const, label: t('groupIdle'), tone: 'border-stroke-warning bg-amber-50' },
    { key: 'ended' as const, label: t('groupEnded'), tone: 'border-stroke-strong bg-slate-50' },
  ]

  const view = inbox.data
  const failure = inbox.failure

  return (
    <section className="rounded-xl p-4" data-testid="hub-panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h2 className="section-title-sm">{t('title')}</h2>
          <p className="text-caption text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button
          variant="outline"
          onClick={() => sync.mutate()}
          disabled={sync.isPending}
          data-testid="hub-sync"
        >
          {sync.isPending ? t('syncing') : t('sync')}
        </Button>
      </div>

      <div className="mt-3 space-y-2">
        <Textarea
          className="min-h-[72px] w-full rounded-md border border-stroke-default bg-background px-3 py-2 text-body outline-none focus-visible:ring-2"
          placeholder={t('placeholder')}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={8000}
          data-testid="hub-input"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => void submit()}
            disabled={turn.isPending || text.trim().length === 0}
            data-testid="hub-submit"
          >
            {turn.isPending ? t('submitting') : t('submit')}
          </Button>
          <span className="text-caption text-muted-foreground">{t('submitHint')}</span>
        </div>
      </div>

      {feedback !== null ? (
        <p
          className="mt-3 rounded-md border border-stroke-success bg-emerald-50 px-3 py-2 text-body text-emerald-900"
          data-testid="hub-feedback"
        >
          {feedback}
        </p>
      ) : null}

      {failure !== null && view !== undefined ? (
        <p
          className="mt-3 rounded-md border border-stroke-warning bg-amber-50 px-3 py-2 text-body text-amber-900"
          data-testid="hub-stale"
        >
          {t('staleWarning', { message: failure.message })}
        </p>
      ) : null}

      {failure !== null && view === undefined ? (
        <p
          className="mt-3 rounded-lg border border-stroke-default px-4 py-8 text-center text-body"
          data-testid="hub-read-failed"
        >
          {failure.kind === 'auth'
            ? t('authFailed')
            : t('readFailed', { message: failure.message })}
        </p>
      ) : null}

      {inbox.isPending ? (
        <p
          className="mt-3 rounded-lg border border-stroke-default px-4 py-8 text-center text-body"
          data-testid="hub-loading"
        >
          {t('loading')}
        </p>
      ) : null}

      {view !== undefined && view.counts.total === 0 ? (
        <p className="mt-3 text-body text-muted-foreground" data-testid="hub-empty">
          {t('emptyTitle')} {t('emptyBody')}
        </p>
      ) : null}

      {view !== undefined && view.counts.total > 0 ? (
        <div className="mt-4 space-y-3" data-testid="hub-groups">
          {groups.map((group) => {
            const rows = view[group.key]
            if (rows.length === 0) return null
            return (
              // stroke-exempt: 收件箱分组状态卡,描边色随 group.tone 语义状态映射
              <div
                key={group.key}
                className={`rounded-md border border-stroke-default px-3 py-2 ${group.tone}`}
                data-testid={`hub-group-${group.key}`}
              >
                <p className="text-caption font-semibold">
                  {group.label} ({rows.length})
                </p>
                <ul className="mt-1 space-y-1">
                  {rows.map((item) => (
                    <li key={item.id} className="flex items-start gap-2" data-testid="hub-item">
                      {item.unread ? (
                        <span
                          className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500"
                          aria-label={t('unread')}
                          data-testid="hub-unread"
                        />
                      ) : (
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-transparent" />
                      )}
                      <span className="min-w-0">
                        <span className="block break-words text-body font-medium">
                          {item.title}
                        </span>
                        <span className="block text-caption text-muted-foreground">
                          {t(CHANNEL_KEY[item.channel])} · {formatWhen(item.createdAt)}
                          {item.resultSummary ? ` · ${item.resultSummary}` : ''}
                        </span>
                      </span>
                      {item.unread ? (
                        <button
                          type="button"
                          className="ml-auto shrink-0 text-caption underline underline-offset-2 disabled:opacity-50"
                          onClick={() => markRead.mutate(item.id)}
                          disabled={markRead.isPending}
                          data-testid="hub-mark-read"
                        >
                          {t('markRead')}
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
