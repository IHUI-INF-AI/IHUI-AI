// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import {
  FileText,
  ListChecks,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
} from 'lucide-react'

import {
  explainWrongQuestion,
  getWrongQuestionStats,
  listWrongQuestions,
  resolveWrongQuestion,
} from '@ihui/api-client'
import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@ihui/ui-react'
import { Badge } from '@/components/data/Badge'
import { AuthGatePrompt, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import type { WrongQuestionListItem as WrongQuestion } from '@ihui/types'
import { createDateFormatter } from '@/lib/date-format'

interface WrongQuestionListData {
  list: WrongQuestion[]
  total: number
  page: number
  pageSize: number
}

interface WrongQuestionStats {
  total: number
  unresolved: number
  resolved: number
}

const PAGE_SIZE = 10

export default function WrongQuestionsPage() {
  const t = useTranslations('exam.wrongQuestions')
  const tc = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()

  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const [examId, setExamId] = React.useState('')
  const [filter, setFilter] = React.useState<'all' | 'unresolved' | 'resolved'>('all')
  const [page, setPage] = React.useState(1)

  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'yearMonthDayTime'), [locale])

  const { data: statsEnvelope } = useQuery({
    queryKey: ['exam', 'wrong-questions', 'stats'],
    queryFn: async () => {
      const r = await getWrongQuestionStats<{ stats: WrongQuestionStats }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })
  const stats = statsEnvelope?.stats

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['exam', 'wrong-questions', 'list', examId, filter, page],
    queryFn: async (): Promise<WrongQuestionListData> => {
      const r = await listWrongQuestions<WrongQuestionListData>({
        page,
        pageSize: PAGE_SIZE,
        ...(examId.trim() ? { examId: examId.trim() } : {}),
        ...(filter === 'unresolved' ? { isResolved: 'false' } : {}),
        ...(filter === 'resolved' ? { isResolved: 'true' } : {}),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const resolveMut = useMutation({
    mutationFn: async (questionId: string) => {
      const r = await resolveWrongQuestion(questionId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('markSuccess'))
      qc.invalidateQueries({ queryKey: ['exam', 'wrong-questions'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // AI 讲解:POST /exam/wrong-questions/:questionId/explain(首调生成并落库,此后回放缓存,G-978072)
  const [explanation, setExplanation] = React.useState<{ title: string; text: string } | null>(null)
  const explainMut = useMutation({
    mutationFn: async (wq: WrongQuestion) => {
      const r = await explainWrongQuestion<{ explanation: string; cached: boolean }>(wq.questionId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d, wq) => {
      setExplanation({
        title: wq.questionTitle || wq.paperTitle || wq.questionId,
        text: d.explanation,
      })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  if (!ready) {
    return (
      <FeaturePageShell title={t('title')} description={t('subtitle')} icon={FileText} domain="edu">
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('checkingAuth')}
        </div>
      </FeaturePageShell>
    )
  }

  // 登录态门：未登录时保留页面外壳，只以登录引导替换数据区
  if (!allow) {
    return (
      <FeaturePageShell title={t('title')} description={t('subtitle')} icon={FileText} domain="edu">
        <AuthGatePrompt message={t('loginRequired')} />
      </FeaturePageShell>
    )
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const cards = [
    {
      label: t('statsTotal'),
      value: stats?.total ?? 0,
      Icon: ListChecks,
      tone: 'text-muted-foreground',
    },
    {
      label: t('statsUnresolved'),
      value: stats?.unresolved ?? 0,
      Icon: AlertCircle,
      tone: 'text-amber-500',
    },
    {
      label: t('statsResolved'),
      value: stats?.resolved ?? 0,
      Icon: CheckCircle2,
      tone: 'text-emerald-500',
    },
  ]

  function handleFilterChange(v: string) {
    setFilter(v as 'all' | 'unresolved' | 'resolved')
    setPage(1)
  }

  return (
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={FileText} domain="edu">
      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
        {cards.map(({ label, value, Icon, tone }) => (
          <Card key={label} className="transition-colors hover:bg-accent">
            <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3">
              <div>
                <p className="text-label text-muted-foreground">{label}</p>
                <p className="text-display font-bold">{value}</p>
              </div>
              <Icon className={`h-8 w-8 ${tone}`} />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={examId}
          onChange={(e) => {
            setExamId(e.target.value)
            setPage(1)
          }}
          placeholder={t('examIdPlaceholder')}
          className="h-9 w-64"
        />
        <Select value={filter} onValueChange={handleFilterChange}>
          <SelectTrigger className="h-9 w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('filterAll')}</SelectItem>
            <SelectItem value="unresolved">{t('filterUnresolved')}</SelectItem>
            <SelectItem value="resolved">{t('filterResolved')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[240px]">{t('colQuestion')}</TableHead>
              <TableHead>{t('colSource')}</TableHead>
              <TableHead>{t('colTime')}</TableHead>
              <TableHead>{t('colStatus')}</TableHead>
              <TableHead className="text-right">{t('colActions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  {t('loading')}
                </TableCell>
              </TableRow>
            ) : error ? (
              <TableRow>
                <TableCell colSpan={5} className="py-6">
                  <ErrorState
                    message={t('loadFailed')}
                    hint={toUserFriendlyMessage(error)}
                    onRetry={() => void refetch()}
                    retryLabel={tc('retry')}
                    dense
                  />
                </TableCell>
              </TableRow>
            ) : list.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  <FileText className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  {t('empty')}
                </TableCell>
              </TableRow>
            ) : (
              list.map((wq) => (
                <TableRow key={wq.id}>
                  <TableCell className="max-w-[280px] truncate">
                    {wq.questionTitle || wq.questionId.slice(0, 8)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{wq.paperTitle ?? '-'}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {dateFmt.format(new Date(wq.createdAt))}
                  </TableCell>
                  <TableCell>
                    {wq.isMastered ? (
                      <Badge variant="success">{t('filterResolved')}</Badge>
                    ) : (
                      <Badge variant="warning">{t('filterUnresolved')}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={explainMut.isPending}
                      onClick={() => explainMut.mutate(wq)}
                    >
                      {explainMut.isPending &&
                      explainMut.variables?.questionId === wq.questionId ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      {t('aiExplain')}
                    </Button>
                    {!wq.isMastered && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={resolveMut.isPending}
                        onClick={() => resolveMut.mutate(wq.questionId)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {t('markAsResolved')}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* AI 讲解结果卡(生成后持久化在错题行,再次点击直接回放缓存) */}
      {explanation && (
        <Card>
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex min-w-0 items-center gap-2 text-body font-semibold">
                <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate">
                  {t('aiExplain')} · {explanation.title}
                </span>
              </p>
              <Button
                size="sm"
                variant="ghost"
                aria-label="close"
                onClick={() => setExplanation(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="whitespace-pre-wrap text-body leading-relaxed text-muted-foreground">
              {explanation.text}
            </p>
          </CardContent>
        </Card>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-body text-muted-foreground">
            {t('total', { total })} · {t('pageInfo', { page, totalPages })}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
              {t('prev')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              {t('next')}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
