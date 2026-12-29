// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import { formatPrice } from '@ihui/shared/utils/format'
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { LineChart, TrendingUp, History, Coins, Clock, ChevronRight } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  TapTarget,
  Textarea,
  StatusPill,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { Empty, AuthGatePrompt, PageShell } from '@/components/common'
import { AiAlert, AiAssistButton } from '@/components/ai/ai-assist'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { createDateFormatter } from '@/lib/date-format'

/** 单次分析结果（与后端 StockAnalysisResult 对应；createdAt 经 JSON 序列化为 ISO 字符串） */
interface StockAnalysisResult {
  symbol: string
  analysis: string
  conversationId: string
  tokensUsed: number
  createdAt: string
  error?: string
  mock?: boolean
}

/** AI 积分余额 */
interface TokenBalance {
  permanent: number
  daily: number
  remaining: number
}

/** 历史记录分页响应 */
interface StockHistoryData {
  list: StockAnalysisResult[]
  total: number
  page?: number
  pageSize?: number
}

/** 分析请求错误（区分余额不足与一般错误） */
interface AnalyseError {
  kind: 'balance' | 'general'
  message: string
}

const HISTORY_PAGE_SIZE = 10
const QUESTION_MAX_LENGTH = 2000

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return createDateFormatter(undefined, 'yearMonthDayTime').format(date)
}

async function fetchBalance(): Promise<TokenBalance> {
  const res = await fetchApi<TokenBalance>('/api/stock/token-balance')
  return unwrapApiResult(res)
}

async function fetchHistory(): Promise<StockHistoryData> {
  const qs = new URLSearchParams({ page: '1', pageSize: String(HISTORY_PAGE_SIZE) })
  const res = await fetchApi<StockHistoryData>(`/api/stock/history?${qs.toString()}`)
  return unwrapApiResult(res)
}

export default function StockAnalysePage() {
  const t = useTranslations('eduAi.stock')
  const tc = useTranslations('common')
  const queryClient = useQueryClient()

  const [symbol, setSymbol] = React.useState('')
  const [question, setQuestion] = React.useState('')
  const [analysing, setAnalysing] = React.useState(false)
  const [result, setResult] = React.useState<StockAnalysisResult | null>(null)
  const [analyseError, setAnalyseError] = React.useState<AnalyseError | null>(null)
  const [detail, setDetail] = React.useState<StockAnalysisResult | null>(null)
  const [detailOpen, setDetailOpen] = React.useState(false)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求(余额/历史均为个性化数据)
  const { allow } = useAuthGate()

  const balanceQuery = useQuery({
    queryKey: ['stock', 'balance'],
    queryFn: fetchBalance,
    enabled: allow,
  })

  const historyQuery = useQuery({
    queryKey: ['stock', 'history'],
    queryFn: fetchHistory,
    enabled: allow,
  })

  const balance = balanceQuery.data
  const balancePermanent = balance?.permanent ?? 0
  const balanceDaily = balance?.daily ?? 0
  const balanceRemaining = balance?.remaining ?? 0

  const canAnalyse = symbol.trim().length > 0 && question.trim().length > 0 && !analysing
  const isMock = Boolean(result?.mock || result?.error)
  const historyList = historyQuery.data?.list ?? []

  const handleAnalyse = async (): Promise<void> => {
    if (!canAnalyse) return
    setAnalysing(true)
    setAnalyseError(null)
    setResult(null)
    try {
      const res = await fetchApi<StockAnalysisResult>('/api/stock/analyse', {
        method: 'POST',
        body: JSON.stringify({ symbol: symbol.trim(), question: question.trim() }),
      })
      if (!res.success) {
        setAnalyseError({
          kind: res.status === 402 ? 'balance' : 'general',
          message: res.error,
        })
        return
      }
      setResult(res.data)
      // 成功后刷新余额与历史
      void queryClient.invalidateQueries({ queryKey: ['stock', 'balance'] })
      void queryClient.invalidateQueries({ queryKey: ['stock', 'history'] })
    } catch (e) {
      setAnalyseError({ kind: 'general', message: toUserFriendlyMessage(e) })
    } finally {
      setAnalysing(false)
    }
  }

  const openDetail = (item: StockAnalysisResult): void => {
    setDetail(item)
    setDetailOpen(true)
  }

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <LineChart className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {/* AI 积分余额卡 */}
      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0">
          <Coins className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">{t('tokenBalance')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!allow ? (
            <AuthGatePrompt />
          ) : balanceQuery.isError ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.stock.error' }}
              variant="danger"
              description={toUserFriendlyMessage(balanceQuery.error)}
            />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-md bg-muted/50 p-3">
                  <p className="text-label text-muted-foreground">{t('permanent')}</p>
                  <p className="mt-0.5 section-title">
                    {balanceQuery.isLoading ? '—' : formatPrice(balancePermanent)}
                  </p>
                </div>
                <div className="rounded-md bg-muted/50 p-3">
                  <p className="text-label text-muted-foreground">{t('daily')}</p>
                  <p className="mt-0.5 section-title">
                    {balanceQuery.isLoading ? '—' : formatPrice(balanceDaily)}
                  </p>
                </div>
                <div className="rounded-md bg-muted/50 p-3">
                  <p className="text-label text-muted-foreground">{t('remaining')}</p>
                  <p className="mt-0.5 section-title text-emerald-600">
                    {balanceQuery.isLoading ? '—' : formatPrice(balanceRemaining)}
                  </p>
                </div>
              </div>
              <p className="text-label text-muted-foreground">{t('dailyHint')}</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* 分析区 */}
      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="stock-symbol">{t('symbol')}</Label>
            <Input
              id="stock-symbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder={t('symbolPlaceholder')}
              maxLength={20}
              className="h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="stock-question">{t('question')}</Label>
            <Textarea
              id="stock-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t('questionPlaceholder')}
              maxLength={QUESTION_MAX_LENGTH}
              rows={4}
              className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-50"
            />
            <p className="text-right text-label text-muted-foreground">
              {question.length}/{QUESTION_MAX_LENGTH}
            </p>
          </div>

          <Button
            onClick={() => {
              void handleAnalyse()
            }}
            disabled={!canAnalyse}
            className="gap-1.5"
          >
            {analysing ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <TrendingUp className="h-4 w-4" />
            )}
            {analysing ? t('analysing') : t('analyse')}
          </Button>

          {analyseError && (
            <Alert
              variant={analyseError.kind === 'balance' ? 'warning' : 'danger'}
              title={analyseError.kind === 'balance' ? t('needBalance') : t('error')}
              description={toUserFriendlyMessage(analyseError)}
              closable
              onClose={() => setAnalyseError(null)}
            />
          )}
        </CardContent>
      </Card>

      {/* 结果区 */}
      {result && (
        <Card>
          <CardHeader className="flex-row items-center gap-2 space-y-0">
            <TrendingUp className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">{t('result')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isMock && (
              <Alert variant="warning" title={t('mockWarning')} description={result.error} />
            )}
            {result.analysis ? (
              <p className="whitespace-pre-wrap break-words text-body leading-relaxed">
                {result.analysis}
              </p>
            ) : (
              !isMock && (
                <Empty
                  icon={LineChart}
                  title={t('empty')}
                  action={
                    <AiAssistButton ctx={{ channel: 'list', errorCode: 'stock.analysis_empty' }} />
                  }
                />
              )
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
              <span className="flex items-center gap-1">
                <Coins className="h-3.5 w-3.5" />
                {t('tokensUsed')}: {result.tokensUsed.toLocaleString()}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {t('time')}: {formatTime(result.createdAt)}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 历史记录 */}
      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0">
          <History className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">{t('history')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {!allow ? (
            <AuthGatePrompt />
          ) : historyQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
              <Loading iconOnly size="md" className="h-5 w-5" />
              {tc('loading')}
            </div>
          ) : historyQuery.isError ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.stock.error' }}
              variant="danger"
              description={toUserFriendlyMessage(historyQuery.error)}
            />
          ) : historyList.length === 0 ? (
            <Empty
              icon={History}
              title={t('noHistory')}
              action={
                <AiAssistButton ctx={{ channel: 'list', errorCode: 'stock.history_empty' }} />
              }
            />
          ) : (
            <ul className="space-y-1">
              {historyList.map((item) => (
                <li key={item.conversationId}>
                  <TapTarget
                    type="button"
                    onClick={() => openDetail(item)}
                    className="flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-accent"
                  >
                    <StatusPill className="shrink-0 rounded-md bg-muted px-2 py-0.5 font-mono text-label">
                      {item.symbol}
                    </StatusPill>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 block text-body">
                        {item.analysis || t('empty')}
                      </span>
                      <span className="block text-label text-muted-foreground">
                        {formatTime(item.createdAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-label text-primary">
                      {t('viewHistory')}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </TapTarget>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* 历史详情弹窗 */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2 pr-8">
              <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-body">
                {detail?.symbol}
              </span>
              {t('result')}
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {detail ? (
                <>
                  <span className="flex items-center gap-1">
                    <Coins className="h-3.5 w-3.5" />
                    {t('tokensUsed')}: {detail.tokensUsed.toLocaleString()}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {formatTime(detail.createdAt)}
                  </span>
                </>
              ) : (
                tc('loading')
              )}
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3">
              {detail.analysis ? (
                <p className="whitespace-pre-wrap break-words text-body leading-relaxed">
                  {detail.analysis}
                </p>
              ) : (
                <Empty icon={LineChart} title={t('empty')} />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
