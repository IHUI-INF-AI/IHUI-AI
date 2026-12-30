// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 运行控制面板（2026-11-28 按本机 TRAE 宝实机改为浅色）。
 *
 * 只调用显式 HTTP 控制面 `/api/master/runs/{runId}/pause|resume|talk|stop`，
 * 不复制 agent_ops 的执行逻辑，也不在前端伪造运行状态。控制面只作用于当前
 * AI 服务进程内的 single run；这一点直接写在界面上，避免把“提交成功”误读成
 * “跨实例一定能暂停”。
 */
'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { MasterButton } from './master-button'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import { Button, Input } from '@ihui/ui-react'
import {
  controlMasterRun,
  describeRunControlError,
  describeRunControlResult,
  type RunControlAction,
  type RunControlResult,
} from './master-run-control'

type Action = Exclude<RunControlAction, 'talk'>

const ACTION_LABEL_KEYS: Record<Action, string> = {
  pause: 'actionPause',
  resume: 'actionResume',
  stop: 'actionStop',
}

const ACTION_STYLES: Record<Action, string> = {
  pause: 'bg-master-gold-soft text-master-gold hover:bg-master-gold-soft',
  resume: 'bg-master-green-soft text-master-green hover:bg-master-green-soft',
  stop: 'bg-master-red-soft text-master-red hover:bg-master-red-soft',
}

interface MasterRunControlPanelProps {
  masterName?: string
  /** 嵌进「我的任务」时不再撑满整页，只画一块紧凑控制卡。 */
  compact?: boolean
  /** 从任务卡片点「控制」时直接把编号带进来，用户不需要复制粘贴。 */
  initialRunId?: string
}

export function MasterRunControlPanel({
  masterName,
  compact = false,
  initialRunId = '',
}: MasterRunControlPanelProps) {
  const t = useTranslations('masterRunControl')
  const [runId, setRunId] = useState(initialRunId)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<Action | 'talk' | null>(null)
  const [result, setResult] = useState<RunControlResult | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!initialRunId) return
    setRunId(initialRunId)
    setResult(null)
    setError('')
  }, [initialRunId])

  async function call(action: Action | 'talk', body?: Record<string, unknown>) {
    const id = runId.trim()
    if (!id || busy) return
    setBusy(action)
    setError('')
    setResult(null)
    try {
      const data = await controlMasterRun(id, action, body, t)
      setResult(data)
    } catch (err) {
      // 先把结论码翻成一句人话；运维排查要看的原始码附在括号里，两不耽误。
      const { code, text } = describeRunControlError(err, t)
      setError(code ? `${text}（${code}）` : text || t('requestFailed'))
    } finally {
      setBusy(null)
    }
  }

  async function talk(event: FormEvent) {
    event.preventDefault()
    const text = message.trim()
    if (!text) return
    await call('talk', { message: text })
    setMessage('')
  }

  return (
    <section
      className={
        compact
          ? 'rounded-xl bg-master-surface p-4'
          : 'flex h-full min-h-0 flex-col bg-master-surface'
      }
    >
      <header className={compact ? '' : 'shrink-0 px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] py-6'}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              className={
                compact
                  ? 'text-size-strong font-semibold leading-6 text-master-ink'
                  : 'text-size-headline font-semibold leading-8 text-master-ink'
              }
            >
              {compact ? t('compactTitle') : t('title')}
            </h2>
            <p
              className={
                compact
                  ? 'mt-1 text-size-caption leading-5 text-master-ink-subtle'
                  : 'mt-1 max-w-[760px] text-size-body-sm leading-6 text-master-ink-subtle'
              }
            >
              {t('subtitle', { masterName: masterName ?? t('defaultMasterName') })}
            </p>
          </div>
          <span className="rounded-md border border-line-container px-2.5 py-1 text-size-caption text-master-ink-subtle">
            {t('scopeBadge')}
          </span>
        </div>
      </header>

      <div className={compact ? 'mt-3' : 'min-h-0 flex-1 overflow-y-auto px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] py-6'}>
        <div className={compact ? '' : 'w-full max-w-[820px]'}>
          <label
            htmlFor="master-run-id"
            className="mb-1.5 block text-size-label text-master-ink-subtle"
          >
            {t('runIdLabel')}
          </label>
          <div className="flex flex-wrap gap-2">
            <Input
              value={runId}
              onChange={(event) => setRunId(event.target.value)}
              placeholder={t('runIdPlaceholder')}
              id="master-run-id"
              aria-label={t('runIdAria')}
              className={`min-w-0 flex-1 rounded-md border border-line-container bg-master-canvas px-3 py-2.5 text-size-label text-master-ink-muted placeholder:text-master-ink-faint ${MASTER_FOCUS_RING} h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
            />
            {(Object.keys(ACTION_LABEL_KEYS) as Action[]).map((action) => (
              <Button size="auto"
                variant="bare"
                key={action}
                type="button"
                disabled={!runId.trim() || busy !== null}
                onClick={() => void call(action)}
                className={`rounded-md border border-line-container px-3.5 py-2.5 text-size-label font-medium transition disabled:opacity-25 ${ACTION_STYLES[action]}`}
              >
                {busy === action ? t('processing') : t(ACTION_LABEL_KEYS[action])}
              </Button>
            ))}
          </div>

          <form onSubmit={talk} className={compact ? 'mt-4' : 'mt-6'}>
            <label
              htmlFor="master-run-talk"
              className="mb-1.5 block text-size-label text-master-ink-subtle"
            >
              {t('talkLabel')}
            </label>
            <div className="flex flex-wrap gap-2">
              <Input
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={t('talkPlaceholder')}
                id="master-run-talk"
                aria-label={t('talkAria')}
                maxLength={8000}
                className={`min-w-0 flex-1 rounded-md border border-line-container bg-master-canvas px-3 py-2.5 text-size-body-sm text-master-ink-muted placeholder:text-master-ink-faint ${MASTER_FOCUS_RING} h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
              />
              <MasterButton
                size="label"
                type="submit"
                disabled={!runId.trim() || !message.trim() || busy !== null}
                className="py-2.5 font-medium disabled:opacity-25"
              >
                {busy === 'talk' ? t('sending') : t('send')}
              </MasterButton>
            </div>
          </form>

          {error && (
            <MasterInlineNotice tone="error" className="mt-5">
              {error}
            </MasterInlineNotice>
          )}
          {result && (
            <MasterInlineNotice tone="success" className="mt-5">
              <p data-testid="run-control-result" className="font-medium">
                {describeRunControlResult(result, t)}
              </p>
            </MasterInlineNotice>
          )}

          <p
            className={`${compact ? 'mt-5' : 'mt-[calc(var(--spacing-2xl)_+_var(--spacing-xs))]'} pt-3 text-size-label leading-5 text-master-ink-faint`}
          >
            {t('footnote')}
          </p>
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
