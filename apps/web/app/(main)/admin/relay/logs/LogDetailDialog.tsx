// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Check, Copy } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { useClipboard } from '@/hooks/use-clipboard'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  StatusPill,
} from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { createNumberFormatter } from '@/lib/format'
import { createDateFormatter } from '@/lib/date-format'

/** 详情面读数(与 GET /api/admin/relay/logs/:id 的 data 同形) */
interface RawTextReadout {
  state: 'present' | 'absent' | 'empty' | 'purged' | 'never-written' | 'unjudged'
  storedChars: number | null
  returnedChars: number | null
  text: string | null
  readSideCapped: boolean
  writerTruncated: boolean
  readerCap: number
}

interface LogDetail {
  id: string
  createdAt: string
  userId: string
  username: string | null
  email: string | null
  model: string
  callType: string
  providerCode: string | null
  status: string
  httpStatus: number | null
  latencyMs: number
  ttftMs: number | null
  costCents: number | null
  refunded: boolean
  retryable: number
  errorMessage: string | null
  conversationId: string | null
  traceId: string | null
  callerKeyId: string | null
  configId: number | null
  accountKeyPoolId: string | null
  clientIp: string | null
  usage: {
    prompt: number
    completion: number
    total: number
    cacheRead: number
    cacheCreation: number
  }
  rawRetention: { retained: boolean; retentionDays: number | null; purgedAt: string | null }
  prompt: RawTextReadout
  response: RawTextReadout
  metadata: Record<string, unknown> | null
  metadataState: 'read' | 'unjudged'
  sanitized: boolean
}

const RAW_STATE_KEYS: Record<RawTextReadout['state'], string> = {
  present: 'rawPresent',
  empty: 'rawEmpty',
  absent: 'rawAbsent',
  purged: 'rawPurged',
  'never-written': 'rawNeverWritten',
  unjudged: 'rawUnjudged',
}

const RAW_STATE_CLASS: Record<RawTextReadout['state'], string> = {
  present: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  empty: 'bg-muted text-muted-foreground',
  absent: 'bg-muted text-muted-foreground',
  purged: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  'never-written': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  unjudged: 'bg-red-500/10 text-red-600 dark:text-red-400',
}

/** 一格一读数:标签在上、读数在下,读数整条单行(守门 240 R8) */
function Readout({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-size-badge uppercase text-muted-foreground">{label}</div>
      <div className="whitespace-nowrap text-label tabular-nums">{value}</div>
    </div>
  )
}

function RawTextBlock({ title, readout }: { title: string; readout: RawTextReadout }) {
  const t = useTranslations('relayLogs')
  const { copy, copied } = useClipboard()
  const locale = useLocale()
  const numFmt = createNumberFormatter(locale)
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-label font-medium">{title}</span>
        <span
          className={`whitespace-nowrap rounded-md px-2 py-0.5 text-size-badge ${RAW_STATE_CLASS[readout.state]}`}
        >
          {t(RAW_STATE_KEYS[readout.state] as 'rawPresent')}
        </span>
        {readout.storedChars !== null && (
          <span className="whitespace-nowrap text-size-badge text-muted-foreground tabular-nums">
            {readout.returnedChars !== null
              ? t('charsStoredReturned', {
                  stored: numFmt.format(readout.storedChars),
                  returned: numFmt.format(readout.returnedChars),
                })
              : t('charsStored', { stored: numFmt.format(readout.storedChars) })}
          </span>
        )}
        {readout.text !== null && (
          <Tooltip content={copied ? t('copied') : t('copyBody')}>
            <span className="inline-flex">
              <Button size="icon-2xs" variant="ghost" onClick={() => void copy(readout.text ?? '')}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span className="sr-only">{t('copyTitle', { title })}</span>
              </Button>
            </span>
          </Tooltip>
        )}
      </div>
      {/* 两处截断是两件不同的事,必须分开说:库里的正文本身就不是全文 / 面板这一屏没显示全 */}
      {readout.writerTruncated && (
        <p className="text-size-badge text-amber-600 dark:text-amber-400">{t('writerTruncated')}</p>
      )}
      {readout.readSideCapped && (
        <p className="text-size-badge text-amber-600 dark:text-amber-400">
          {t('readerCapped', { cap: numFmt.format(readout.readerCap) })}
        </p>
      )}
      {readout.text !== null ? (
        <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 font-mono text-label">
          {readout.text}
        </pre>
      ) : (
        <p className="rounded-md bg-muted/50 px-3 py-2 text-label text-muted-foreground">
          {t('noBody')}
        </p>
      )}
    </div>
  )
}

export function LogDetailDialog({
  logId,
  onOpenChange,
}: {
  logId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('relayLogs')
  const locale = useLocale()
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin', 'relay', 'logs', 'detail', logId],
    enabled: !!logId,
    queryFn: async () => {
      const r = await fetchApi<LogDetail>(`/api/admin/relay/logs/${logId}`)
      return unwrapApiResult(r)
    },
  })

  const fmt = createDateFormatter(locale, 'shortDateMediumTime')
  const numFmt = createNumberFormatter(locale)

  return (
    <Dialog open={!!logId} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('detailTitle')}</DialogTitle>
          <DialogDescription className="truncate font-mono text-label">
            {logId ?? ''}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center gap-2 py-6 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {t('loadingDetail')}
          </div>
        ) : isError ? (
          // 取不到输入就明说"未判定",不渲染一份看起来完整的空详情
          <div className="rounded-md bg-red-500/10 px-3 py-2 text-label text-red-600 dark:text-red-400">
            {t('detailFailed', {
              error: toFriendlyOr(error, t('unknownError')),
            })}
          </div>
        ) : data ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 min-[520px]:grid-cols-3">
              <Readout label={t('labelTime')} value={fmt.format(new Date(data.createdAt))} />
              <Readout label={t('labelUser')} value={data.username ?? data.userId.slice(0, 8)} />
              <Readout label={t('labelModel')} value={data.model} />
              <Readout label={t('labelStatus')} value={data.status} />
              <Readout
                label="HTTP"
                value={data.httpStatus === null ? t('notRecorded') : numFmt.format(data.httpStatus)}
              />
              <Readout label={t('labelProvider')} value={data.providerCode ?? t('notRecorded')} />
              <Readout label={t('labelLatency')} value={numFmt.format(data.latencyMs)} />
              <Readout
                label={t('labelTtft')}
                value={data.ttftMs === null ? t('none') : numFmt.format(data.ttftMs)}
              />
              <Readout
                label={t('labelCost')}
                value={
                  data.costCents === null ? t('notRecorded') : (data.costCents / 100).toFixed(4)
                }
              />
              <Readout label={t('labelUsage')} value={numFmt.format(data.usage.total)} />
              <Readout
                label={t('labelInOut')}
                value={`${numFmt.format(data.usage.prompt)}/${numFmt.format(data.usage.completion)}`}
              />
              <Readout
                label={t('labelCacheReadWrite')}
                value={`${numFmt.format(data.usage.cacheRead)}/${numFmt.format(data.usage.cacheCreation)}`}
              />
              <Readout
                label={t('labelRetryTier')}
                value={
                  data.status === 'success'
                    ? t('notApplicable')
                    : data.retryable === 1
                      ? t('retryable')
                      : t('notRetryable')
                }
              />
              <Readout label={t('labelCallType')} value={data.callType} />
              <Readout label={t('labelRefunded')} value={data.refunded ? t('yes') : t('no')} />
              <Readout
                label={t('labelRawRetention')}
                value={
                  data.rawRetention.retained
                    ? t('retainedDays', { days: data.rawRetention.retentionDays ?? t('default') })
                    : t('disabled')
                }
              />
              <Readout
                label={t('labelPurgedAt')}
                value={
                  data.rawRetention.purgedAt
                    ? fmt.format(new Date(data.rawRetention.purgedAt))
                    : t('neverPurged')
                }
              />
              <Readout label={t('labelClientIp')} value={data.clientIp ?? t('notRecorded')} />
            </div>

            {data.errorMessage && (
              <div className="rounded-md bg-red-500/10 px-3 py-2 text-label text-red-600 dark:text-red-400">
                <span className="font-medium">{t('errorInfo')}</span>
                <span className="break-words">{data.errorMessage}</span>
              </div>
            )}

            <RawTextBlock title={t('promptBody')} readout={data.prompt} />
            <RawTextBlock title={t('responseBody')} readout={data.response} />

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-label font-medium">
                metadata
                {data.metadataState === 'unjudged' && (
                  <StatusPill toneClassName="bg-red-500/10 text-size-badge text-red-600 dark:text-red-400 font-normal">
                    {t('rawUnjudged')}
                  </StatusPill>
                )}
                <span className="whitespace-nowrap text-size-badge text-muted-foreground">
                  {t('credentialsStripped')}
                </span>
              </div>
              <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 font-mono text-label">
                {data.metadata === null ? t('noMetadata') : JSON.stringify(data.metadata, null, 2)}
              </pre>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Readout label={t('labelConversationId')} value={data.conversationId ?? t('none')} />
              <Readout label="Trace id" value={data.traceId ?? t('notRecorded')} />
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
