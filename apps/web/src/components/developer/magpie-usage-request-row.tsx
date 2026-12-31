// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用量账本 › 单条请求行 + 逐次尝试明细（2026-12-22 第 242 批）。
 * 展示脱敏后的请求元数据与每次候选尝试（来源、匿名账号、模型、状态、耗时、错误摘要）。
 */
import { useTranslations } from 'next-intl'
import type { UsageAttempt, UsageRow } from './magpie-usage-types'
import { fmtUsageTime, fmtUsageTokens } from './magpie-usage-format'
import { StatusPill } from '@ihui/ui-react'

function attemptTone(status: UsageAttempt['status']): string {
  if (status === 'success') return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
  if (status === 'failed') return 'bg-red-500/10 text-red-600 dark:text-red-400'
  if (status === 'skipped') return 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
  return 'bg-muted text-muted-foreground'
}

function AttemptLine({ attempt, index }: { attempt: UsageAttempt; index: number }) {
  const t = useTranslations('admin.magpieUsageRequestRow')
  const attemptLabel = (status: UsageAttempt['status']): string => {
    if (status === 'success') return t('success')
    if (status === 'failed') return t('failed')
    if (status === 'skipped') return t('skipped')
    return t('unknown')
  }
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded bg-card px-2 py-1 text-label">
      <span className="tabular-nums text-muted-foreground">#{index + 1}</span>
      <span className={`rounded px-1.5 py-0.5 font-medium ${attemptTone(attempt.status)}`}>
        {attemptLabel(attempt.status)}
      </span>
      {attempt.provider_code ? <span>{t('source', { provider: attempt.provider_code })}</span> : null}
      {attempt.model ? <span className="text-muted-foreground">{attempt.model}</span> : null}
      {attempt.account_ref ? (
        <span className="text-muted-foreground">{t('account', { account: attempt.account_ref })}</span>
      ) : null}
      {attempt.http_status ? (
        <span className="tabular-nums text-muted-foreground">HTTP {attempt.http_status}</span>
      ) : null}
      <span className="tabular-nums text-muted-foreground">{attempt.latency_ms} ms</span>
      {typeof attempt.wait_ms === 'number' ? (
        <span className="tabular-nums text-muted-foreground">{t('queued', { ms: attempt.wait_ms })}</span>
      ) : null}
      {attempt.error ? <span className="break-all text-destructive">{attempt.error}</span> : null}
    </div>
  )
}

export function MagpieUsageRequestRow({ row }: { row: UsageRow }) {
  const t = useTranslations('admin.magpieUsageRequestRow')
  const attempts = row.attempts ?? []
  const tries = row.tries ?? attempts.length
  return (
    <div className="space-y-1.5 rounded-md bg-muted-soft p-2 text-label">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <StatusPill
            className={`    ${
              row.failed
                ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {row.failed ? t('failed') : t('success')}
          </StatusPill>
          <span className="font-medium">{row.agent}</span>
          <span className="truncate">{row.model}</span>
          {row.provider ? <span className="text-muted-foreground">{t('source', { provider: row.provider })}</span> : null}
          {row.origin !== 'gateway' ? (
            <span className="rounded bg-background px-1.5 py-0.5 text-muted-foreground">
              {row.origin === 'reported' ? t('reported') : t('sessionDirect')}
            </span>
          ) : null}
          {row.retried || tries > 1 ? (
            <span className="rounded bg-warning-tint px-1.5 py-0.5 text-amber-600 dark:text-amber-400">
              {t('retry', { count: Math.max(tries, 2) })}
            </span>
          ) : null}
        </div>
        <span className="shrink-0 tabular-nums text-muted-foreground">
          {fmtUsageTime(row.time)}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
        <span className="tabular-nums">
          {t('usage', { input: fmtUsageTokens(row.in), output: fmtUsageTokens(row.out), total: fmtUsageTokens(row.tokens) })}
        </span>
        <span className="tabular-nums">{row.ms} ms</span>
        {row.ttft_ms !== null ? <span className="tabular-nums">{t('ttft', { ms: row.ttft_ms })}</span> : null}
        {row.account ? <span>{t('account', { account: row.account })}</span> : null}
        {row.purpose ? <span>{t('purpose', { purpose: row.purpose })}</span> : null}
        {row.sent_model ? <span>{t('sentModel', { model: row.sent_model })}</span> : null}
        {row.status !== null && row.status !== '' ? <span>{t('status', { status: String(row.status) })}</span> : null}
        {row.err ? <span className="break-all text-destructive">{t('error', { err: row.err })}</span> : null}
      </div>

      {attempts.length > 0 ? (
        <div className="space-y-1 rounded-md bg-muted-soft p-1.5">
          <div className="text-muted-foreground">{t('attempts', { count: tries || attempts.length })}</div>
          {attempts.map((attempt, index) => (
            <AttemptLine key={`${row.id}-attempt-${index}`} attempt={attempt} index={index} />
          ))}
        </div>
      ) : tries > 1 ? (
        <div className="text-muted-foreground">{t('attemptsMissing', { count: tries })}</div>
      ) : null}
    </div>
  )
}