// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { BarChart3, Copy, Download } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'

import type { WechatReportKind, WechatReportResult } from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { AiAlert } from '@/components/ai/ai-assist'
import { copyTextToClipboard } from '@/lib/clipboard'
import { downloadText } from '@/lib/download'

const KIND_KEYS: Array<{ value: WechatReportKind; labelKey: 'kindAnnual' | 'kindPair' | 'kindGroup' }> = [
  { value: 'annual', labelKey: 'kindAnnual' },
  { value: 'pair', labelKey: 'kindPair' },
  { value: 'group', labelKey: 'kindGroup' },
]

function downloadMarkdown(report: WechatReportResult) {
  downloadText(report.markdown, `${report.title.replace(/[\\/:*?"<>|]/g, '-')}.md`, 'text/markdown')
}

export default function ReportPanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatReportPanel')
  const [kind, setKind] = React.useState<WechatReportKind>('annual')
  const [year, setYear] = React.useState(String(new Date().getFullYear()))
  const [conversationId, setConversationId] = React.useState('')
  const [report, setReport] = React.useState<WechatReportResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)

  const conversationsQuery = useQuery({
    queryKey: ['wechat-hub', 'conversations', accountId],
    queryFn: () => wechatHubApi.conversations(accountId, 100),
  })
  const conversations = conversationsQuery.data ?? []

  const reportMutation = useMutation({
    mutationFn: () =>
      wechatHubApi.report(accountId, {
        kind,
        year: Number(year) || undefined,
        conversationId: kind === 'annual' ? undefined : conversationId || undefined,
      }),
    onSuccess: (data) => {
      setReport(data)
      setError(null)
    },
    onError: (e) => {
      setReport(null)
      setError(toFriendlyOr(e, t('generateFailed')))
    },
  })

  const needConversation = kind !== 'annual' && conversations.length > 0

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-body">
            <BarChart3 className="h-4 w-4 text-primary" />
            {t('title')}
          </CardTitle>
          <CardDescription>
            {t('desc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
              variant="danger"
              title={t('errorTitle')}
              description={error}
            />
          ) : null}
          <div className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-4">
            <div className="space-y-1">
              <Label>{t('reportType')}</Label>
              <Select value={kind} onValueChange={(value) => setKind(value as WechatReportKind)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KIND_KEYS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {t(item.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t('year')}</Label>
              <Input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" />
            </div>
            {kind === 'annual' ? null : (
              <div className="space-y-1">
                <Label>{t('conversation')}</Label>
                <Select value={conversationId} onValueChange={setConversationId}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('selectConversation')} />
                  </SelectTrigger>
                  <SelectContent>
                    {conversations.map((conversation) => (
                      <SelectItem key={conversation.id} value={conversation.id}>
                        {conversation.title || conversation.platformChatId}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex items-end">
              <Button
                onClick={() => reportMutation.mutate()}
                disabled={reportMutation.isPending || (needConversation && !conversationId)}
              >
                {reportMutation.isPending ? (
                  <Loading iconOnly size="md" className="mr-1.5 h-3.5 w-3.5" />
                ) : null}
                {t('generate')}
              </Button>
            </div>
          </div>

          {report ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 min-[900px]:grid-cols-4">
                {[
                  { label: t('statMessages'), value: report.stats.messageCount },
                  { label: t('statParticipants'), value: report.stats.participantCount },
                  { label: t('statActiveDays'), value: report.stats.activeDays },
                  {
                    label: t('statReply'),
                    value:
                      report.stats.medianReplySeconds === null
                        ? '—'
                        : `${report.stats.medianReplySeconds}s`,
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-md bg-muted-soft px-3 py-2">
                    <p className="text-size-caption text-muted-foreground">{item.label}</p>
                    <p className="section-title-sm">{item.value}</p>
                  </div>
                ))}
              </div>

              {report.highlights.length > 0 ? (
                <ul className="space-y-1 rounded-md p-3">
                  {report.highlights.map((highlight) => (
                    <li key={highlight} className="text-label text-muted-foreground">
                      · {highlight}
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (await copyTextToClipboard(report.markdown)) {
                      setCopied(true)
                      setTimeout(() => setCopied(false), 1_500)
                    }
                  }}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {copied ? t('copied') : t('copyMd')}
                </Button>
                <Button variant="outline" size="sm" onClick={() => downloadMarkdown(report)}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  {t('downloadMd')}
                </Button>
              </div>

              <pre className="max-h-[420px] overflow-auto rounded-md border border-line-divider bg-muted-soft p-3 text-size-label leading-relaxed whitespace-pre-wrap">
                {report.markdown}
              </pre>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠