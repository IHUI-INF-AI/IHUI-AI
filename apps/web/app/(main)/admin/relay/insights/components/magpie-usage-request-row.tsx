// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用量账本 › 单条请求行 + 逐次尝试明细（2026-12-22 第 242 批）。
 * 展示脱敏后的请求元数据与每次候选尝试（来源、匿名账号、模型、状态、耗时、错误摘要）。
 */
import type { UsageAttempt, UsageRow } from './magpie-usage-types'

function fmtTime(raw: string): string {
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return raw
  return d.toLocaleString('zh-CN', { hour12: false })
}

function fmtTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

function attemptTone(status: UsageAttempt['status']): string {
  if (status === 'success') return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
  if (status === 'failed') return 'bg-red-500/10 text-red-600 dark:text-red-400'
  if (status === 'skipped') return 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
  return 'bg-muted text-muted-foreground'
}

function attemptLabel(status: UsageAttempt['status']): string {
  if (status === 'success') return '成功'
  if (status === 'failed') return '失败'
  if (status === 'skipped') return '跳过'
  return '未知'
}

function AttemptLine({ attempt, index }: { attempt: UsageAttempt; index: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded bg-card px-2 py-1 text-label">
      <span className="tabular-nums text-muted-foreground">#{index + 1}</span>
      <span className={`rounded px-1.5 py-0.5 font-medium ${attemptTone(attempt.status)}`}>
        {attemptLabel(attempt.status)}
      </span>
      {attempt.provider_code ? <span>来源 {attempt.provider_code}</span> : null}
      {attempt.model ? <span className="text-muted-foreground">{attempt.model}</span> : null}
      {attempt.account_ref ? (
        <span className="text-muted-foreground">账号 {attempt.account_ref}</span>
      ) : null}
      {attempt.http_status ? (
        <span className="tabular-nums text-muted-foreground">HTTP {attempt.http_status}</span>
      ) : null}
      <span className="tabular-nums text-muted-foreground">{attempt.latency_ms} ms</span>
      {typeof attempt.wait_ms === 'number' ? (
        <span className="tabular-nums text-muted-foreground">排队 {attempt.wait_ms} ms</span>
      ) : null}
      {attempt.error ? <span className="break-all text-destructive">{attempt.error}</span> : null}
    </div>
  )
}

export function MagpieUsageRequestRow({ row }: { row: UsageRow }) {
  const attempts = row.attempts ?? []
  const tries = row.tries ?? attempts.length
  return (
    <div className="space-y-1.5 rounded-md bg-muted/40 p-2 text-label">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className={`rounded-md px-2 py-0.5 font-medium ${
              row.failed
                ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {row.failed ? '失败' : '成功'}
          </span>
          <span className="font-medium">{row.agent}</span>
          <span className="truncate">{row.model}</span>
          {row.provider ? <span className="text-muted-foreground">来源 {row.provider}</span> : null}
          {row.origin !== 'gateway' ? (
            <span className="rounded bg-background px-1.5 py-0.5 text-muted-foreground">
              {row.origin === 'reported' ? '上报' : '会话直读'}
            </span>
          ) : null}
          {row.retried || tries > 1 ? (
            <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400">
              重试 · 共 {Math.max(tries, 2)} 次
            </span>
          ) : null}
        </div>
        <span className="shrink-0 tabular-nums text-muted-foreground">{fmtTime(row.time)}</span>
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
        <span className="tabular-nums">
          {fmtTokens(row.in)} 入 / {fmtTokens(row.out)} 出 · 共 {fmtTokens(row.tokens)} token
        </span>
        <span className="tabular-nums">{row.ms} ms</span>
        {row.ttft_ms !== null ? <span className="tabular-nums">首字 {row.ttft_ms} ms</span> : null}
        {row.account ? <span>账号 {row.account}</span> : null}
        {row.purpose ? <span>用途 {row.purpose}</span> : null}
        {row.sent_model ? <span>实际发送 {row.sent_model}</span> : null}
        {row.status !== null && row.status !== '' ? <span>状态 {String(row.status)}</span> : null}
        {row.err ? <span className="break-all text-destructive">错误 {row.err}</span> : null}
      </div>

      {attempts.length > 0 ? (
        <div className="space-y-1 rounded-md bg-muted/60 p-1.5">
          <div className="text-muted-foreground">逐次尝试（{tries || attempts.length}）</div>
          {attempts.map((attempt, index) => (
            <AttemptLine key={`${row.id}-attempt-${index}`} attempt={attempt} index={index} />
          ))}
        </div>
      ) : tries > 1 ? (
        <div className="text-muted-foreground">共尝试 {tries} 次，日志未记录逐次明细。</div>
      ) : null}
    </div>
  )
}
