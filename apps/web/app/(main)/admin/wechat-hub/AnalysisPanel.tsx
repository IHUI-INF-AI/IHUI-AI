// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Brain } from 'lucide-react'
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
  Switch,
} from '@ihui/ui-react'

import type { WechatAnalysisKind, WechatAnalysisRunView } from '@ihui/types'
import AnalysisResultView from './AnalysisResultView'
import { wechatHubApi } from './wechat-hub-api'
import { ErrorState } from '@/components/common/ErrorState'

const KIND_KEYS: Array<{ value: WechatAnalysisKind; labelKey: 'kindSummary' | 'kindDaily' | 'kindTodos' | 'kindKeywords' | 'kindRelations' | 'kindSentiment' | 'kindProfile' }> = [
  { value: 'summary', labelKey: 'kindSummary' },
  { value: 'daily', labelKey: 'kindDaily' },
  { value: 'todos', labelKey: 'kindTodos' },
  { value: 'keywords', labelKey: 'kindKeywords' },
  { value: 'relations', labelKey: 'kindRelations' },
  { value: 'sentiment', labelKey: 'kindSentiment' },
  { value: 'profile', labelKey: 'kindProfile' },
]

export default function AnalysisPanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatAnalysis')
  const [kind, setKind] = React.useState<WechatAnalysisKind>('summary')
  const [conversationId, setConversationId] = React.useState('all')
  const [limit, setLimit] = React.useState('200')
  const [force, setForce] = React.useState(false)
  const [run, setRun] = React.useState<WechatAnalysisRunView | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const conversationsQuery = useQuery({
    queryKey: ['wechat-hub', 'conversations', accountId],
    queryFn: () => wechatHubApi.conversations(accountId, 100),
  })
  const analyzeMutation = useMutation({
    mutationFn: () =>
      wechatHubApi.analyze({
        accountId,
        conversationId: conversationId === 'all' ? undefined : conversationId,
        kind,
        limit: Number(limit) || 200,
        force,
      }),
    onSuccess: (data) => {
      setRun(data)
      setError(null)
    },
    onError: (e) => {
      setRun(null)
      setError(toFriendlyOr(e, t('analyzeFailed')))
    },
  })

  const conversations = conversationsQuery.data ?? []

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-body">
            <Brain className="h-4 w-4 text-primary" />
            {t('title')}
          </CardTitle>
          <CardDescription>
            {t('desc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? <ErrorState message={t('analyzeFailed')} hint={error} dense /> : null}
          <div className="grid grid-cols-1 gap-3 min-[800px]:grid-cols-3">
            <div className="space-y-1">
              <Label>{t('analysisType')}</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as WechatAnalysisKind)}>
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
              <Label>{t('scope')}</Label>
              <Select value={conversationId} onValueChange={setConversationId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allConversations')}</SelectItem>
                  {conversations.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.title || item.platformChatId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="wechat-analysis-limit">{t('limit')}</Label>
              <Input
                id="wechat-analysis-limit"
                type="number"
                min={10}
                max={1000}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() => {
                setError(null)
                analyzeMutation.mutate()
              }}
              disabled={analyzeMutation.isPending}
            >
              {analyzeMutation.isPending ? (
                <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
              ) : (
                <Brain className="mr-1 h-4 w-4" />
              )}
              {t('start')}
            </Button>
            <div className="flex items-center gap-2">
              <Switch
                id="wechat-analysis-force"
                checked={force}
                onCheckedChange={setForce}
                size="sm"
              />
              <Label htmlFor="wechat-analysis-force">{t('forceLabel')}</Label>
            </div>
            {run ? (
              <span className="font-[weight:inherit] text-label text-muted-foreground">
                {t('statusLabel', { status: run.status })}
                {run.model ? ` · ${run.model}` : ''}
                {run.tokens ? ` · ${run.tokens} tokens` : ''}
              </span>
            ) : null}
          </div>
        </CardContent>
      </Card>
      {run?.result ? <AnalysisResultView result={run.result} /> : null}
      {run?.error ? <ErrorState message={t('modelFailed')} hint={run.error} dense /> : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠