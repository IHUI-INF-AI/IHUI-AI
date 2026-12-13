// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { AlertCircle, ArrowLeft, Loader2, RotateCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, Button } from '@ihui/ui-react'
import { fetchVisualization } from '@/lib/context-api'
import { TokenPieChart } from '@/components/context/TokenPieChart'
import { TokenHistoryChart } from '@/components/context/TokenHistoryChart'
import { AiAssistButton } from '@/components/ai/ai-assist'

export default function ContextVisualizationPage() {
  // 2026-10-15 登录态门(与 knowledge-base 同型):未就绪/未登录不发注定 401 的查询
  const t = useTranslations('contextHub')
  const locale = useLocale()
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const [conversationId, setConversationId] = React.useState('')
  const vizQ = useQuery({
    queryKey: ['context', 'visualization', conversationId],
    enabled: allow,
    queryFn: () => fetchVisualization(conversationId),
  })

  const data = vizQ.data
  const events = data?.compressionEvents ?? []

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/context"
            className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" />
            {t('backToOverview')}
          </Link>
          <h1 className="mt-1 text-heading font-bold tracking-tight">{t('vizTitle')}</h1>
          <p className="mt-0.5 text-body text-muted-foreground">{t('vizSubtitle')}</p>
        </div>
        <Button
          variant="bare"
          type="button"
          onClick={() => void vizQ.refetch()}
          className="h-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <RotateCw className="h-3 w-3" />
          {t('refresh')}
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-body">{t('sessionFilter')}</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center gap-2">
            <input
              value={conversationId}
              onChange={(e) => setConversationId(e.target.value)}
              placeholder={t('sessionFilterPlaceholder')}
              className="h-8 flex-1 rounded-md border border-input bg-transparent px-2.5 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
            />
          </div>
        </CardContent>
      </Card>

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : vizQ.isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : vizQ.error ? (
        <div className="flex items-center gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-body text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {t('loadFailed')}: {(vizQ.error as Error).message}
          </span>
        </div>
      ) : !data ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-body text-muted-foreground">
          <p>{t('noData')}</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'context.visualization_empty' }} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-[360px_1fr]">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-body">{t('currentDist')}</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <TokenPieChart distribution={data.current} size={220} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-body">{t('historyTrend')}</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <TokenHistoryChart data={data.history} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-body">
                {t('compressEvents', { count: events.length })}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {events.length === 0 ? (
                <div className="py-8 text-center text-body text-muted-foreground">
                  {t('noCompressEvents')}
                </div>
              ) : (
                <ol className="space-y-2">
                  {events.map((e, i) => {
                    const ratio = e.compressionRatio
                    return (
                      <li
                        key={`${e.timestamp}-${i}`}
                        className="flex items-center gap-3 rounded-lg border bg-card p-2.5"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-100 text-label font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                          {(ratio * 100).toFixed(0)}%
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-label font-medium">
                            {new Intl.DateTimeFormat(locale, {
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            }).format(new Date(e.timestamp))}
                          </p>
                          <p className="text-label text-muted-foreground tabular-nums">
                            {e.beforeTokens.toLocaleString()} → {e.afterTokens.toLocaleString()}{' '}
                            tokens
                          </p>
                        </div>
                        <div className="h-1.5 w-24 overflow-hidden rounded-xs bg-muted">
                          <div
                            className="h-full bg-amber-500"
                            style={{ width: `${Math.min(100, ratio * 100)}%` }}
                          />
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
