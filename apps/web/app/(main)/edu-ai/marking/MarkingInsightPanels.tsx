// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * AI 批改闭环面板:批改记录 / 学情分析 / 学业报告(2026-12-22)。
 *
 * 数据全部来自 API 的 ai_marking_record 汇总接口(/api/ai-marking/records|analysis|report),
 * 计算规则只在 apps/api/src/services/ai-marking-insight.ts 一份;这里只负责渲染,
 * 与 RN 端共享同名字段(Web 用 @ihui/ui-react + Tailwind,RN 用 packages/app 原生视图)。
 */
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  BarChart3,
  BookOpenCheck,
  CheckCircle,
  ChevronDown,
  FileText,
  Lightbulb,
  Loader2,
  Trash2,
  TriangleAlert,
  XCircle,
} from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'

export interface MarkingRecordSummary {
  id: string
  kind: string
  subject: string | null
  gradeLevel: string | null
  title: string | null
  score: number
  maxScore: number
  rate: number
  comment: string
  itemCount: number
  wrongCount: number
  cover: string | null
  model: string | null
  createdAt: string
}

export interface MarkingItemDetail {
  question: string
  studentAnswer: string
  correctAnswer: string
  verdict: string
  score: number
  comment: string
  errorType: string
}

export interface MarkingRecordDetail {
  id: string
  kind: string
  subject: string | null
  gradeLevel: string | null
  title: string | null
  score: number
  maxScore: number
  comment: string
  strengths: string[]
  weaknesses: string[]
  suggestions: string[]
  items: MarkingItemDetail[]
  model: string | null
  createdAt: string
}

export interface MarkingInsightData {
  days?: number
  totalCount: number
  totalItems: number
  wrongCount: number
  avgRate: number
  mastery: string
  masteryLabel: string
  bestSubject: string | null
  weakSubject: string | null
  trendDelta: number | null
  subjects: Array<{ subject: string; count: number; avgRate: number; wrongCount: number }>
  errorTypes: Array<{ type: string; count: number; ratio: number; advice: string }>
  weakPoints: Array<{ errorType: string; count: number; examples: string[]; advice: string }>
  wrongItems: Array<{
    recordId: string
    subject: string
    question: string
    studentAnswer: string
    correctAnswer: string
    errorType: string
    comment: string
    createdAt: string
  }>
  trend: Array<{ date: string; count: number; avgRate: number }>
  highlights: string[]
  suggestions: string[]
}

function formatDateTime(value: string): string {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-1 p-3">
        <p className="text-label text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        {hint ? <p className="text-label text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  )
}

function RateBar({ label, rate, right }: { label: string; rate: number; right?: string }) {
  const width = Math.max(0, Math.min(100, rate))
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-body">
        <span className="min-w-0 truncate">{label}</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">{right ?? `${rate}%`}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

/** 批改记录列表 + 点击展开详情(含删除) */
export function MarkingHistoryPanel() {
  const t = useTranslations('eduAi.marking')
  const qc = useQueryClient()
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [detail, setDetail] = React.useState<MarkingRecordDetail | null>(null)
  const [detailLoading, setDetailLoading] = React.useState(false)
  const [deletingId, setDeletingId] = React.useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['ai-marking', 'records'],
    queryFn: async () => {
      const r = await fetchApi<{ items: MarkingRecordSummary[]; total: number }>(
        '/api/ai-marking/records?limit=30',
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  async function toggleDetail(id: string) {
    if (openId === id) {
      setOpenId(null)
      setDetail(null)
      return
    }
    setOpenId(id)
    setDetail(null)
    setDetailLoading(true)
    try {
      const r = await fetchApi<{ record: MarkingRecordDetail }>(`/api/ai-marking/records/${id}`)
      if (r.success) setDetail(r.data.record)
    } finally {
      setDetailLoading(false)
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id)
    try {
      const r = await fetchApi(`/api/ai-marking/records/${id}`, { method: 'DELETE' })
      if (r.success) {
        if (openId === id) {
          setOpenId(null)
          setDetail(null)
        }
        await qc.invalidateQueries({ queryKey: ['ai-marking'] })
      }
    } finally {
      setDeletingId(null)
    }
  }

  const items = data?.items ?? []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg py-8 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
          <BookOpenCheck className="h-8 w-8" />
          <p className="text-body">{t('historyEmpty')}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {items.map((rec) => {
        const open = openId === rec.id
        return (
          <Card key={rec.id}>
            <CardContent className="min-[640px]:p-3 space-y-3 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleDetail(rec.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                      open && 'rotate-180',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-medium">
                      {rec.subject || t('noSubject')} · {rec.title || t('tabGrade')}
                    </span>
                    <span className="block text-label text-muted-foreground">
                      {formatDateTime(rec.createdAt)}
                    </span>
                  </span>
                </button>
                <span className="text-right">
                  <span className="block text-lg font-bold tabular-nums">
                    {rec.score}
                    <span className="text-label font-normal text-muted-foreground">
                      /{rec.maxScore}
                    </span>
                  </span>
                  <span className="block text-label text-muted-foreground">
                    {t('historyMeta', {
                      items: rec.itemCount,
                      wrong: rec.wrongCount,
                      rate: rec.rate,
                    })}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleDelete(rec.id)}
                  disabled={deletingId === rec.id}
                  aria-label={t('historyDelete')}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-rose-600 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {open ? (
                detailLoading ? (
                  <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('loading')}
                  </div>
                ) : detail && detail.id === rec.id ? (
                  <div className="space-y-3 border-t border-line-divider pt-3">
                    {detail.comment ? (
                      <p className="whitespace-pre-wrap text-body text-muted-foreground">
                        {detail.comment}
                      </p>
                    ) : null}
                    {detail.items.length > 0 ? (
                      <div className="space-y-2">
                        {detail.items.map((item, index) => {
                          const wrong =
                            item.verdict.includes('错') || item.verdict.includes('部分')
                          return (
                            <div key={`${index}-${item.question}`} className="rounded-md p-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-label text-muted-foreground">
                                  #{index + 1}
                                </span>
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 text-label',
                                    wrong ? 'text-rose-600' : 'text-emerald-600',
                                  )}
                                >
                                  {wrong ? (
                                    <XCircle className="h-3.5 w-3.5" />
                                  ) : (
                                    <CheckCircle className="h-3.5 w-3.5" />
                                  )}
                                  {item.verdict}
                                </span>
                                <span className="ml-auto text-label tabular-nums">
                                  {item.score}
                                </span>
                              </div>
                              {item.question ? (
                                <p className="mt-1 whitespace-pre-wrap text-body">{item.question}</p>
                              ) : null}
                              {item.studentAnswer ? (
                                <p className="text-label text-muted-foreground">
                                  {`${t('studentAnswer')}: ${item.studentAnswer}`}
                                </p>
                              ) : null}
                              {item.correctAnswer ? (
                                <p className="text-label text-muted-foreground">
                                  {t('correctAnswer')}
                                  {item.correctAnswer}
                                </p>
                              ) : null}
                              {item.errorType ? (
                                <p className="text-label text-rose-600">
                                  {t('errorType')}
                                  {item.errorType}
                                </p>
                              ) : null}
                              {item.comment ? (
                                <p className="text-label">{item.comment}</p>
                              ) : null}
                            </div>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null
              ) : null}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

/** 学情分析(近 90 天):统计 + 学科/错因分布 + 薄弱点 + 最近错题 */
export function MarkingAnalysisPanel() {
  const t = useTranslations('eduAi.marking')
  const days = 90
  const { data, isLoading } = useQuery({
    queryKey: ['ai-marking', 'analysis', days],
    queryFn: async () => {
      const r = await fetchApi<MarkingInsightData>(`/api/ai-marking/analysis?days=${days}`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg py-8 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }
  if (!data || data.totalCount === 0) {
    return (
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
          <BarChart3 className="h-8 w-8" />
          <p className="text-body">{t('analysisEmpty')}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
        <StatCard label={t('analysisTotal')} value={String(data.totalCount)} />
        <StatCard label={t('analysisAvgRate')} value={`${data.avgRate}%`} />
        <StatCard label={t('analysisWrong')} value={String(data.wrongCount)} />
        <StatCard
          label={t('analysisMastery')}
          value={data.masteryLabel}
          hint={data.trendDelta !== null ? t('trendDelta', { delta: data.trendDelta }) : undefined}
        />
      </div>

      {data.subjects.length > 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <h3 className="text-body font-medium">{t('analysisSubjects')}</h3>
            {data.subjects.map((s) => (
              <RateBar
                key={s.subject}
                label={`${s.subject}（${t('analysisCount', { count: s.count })}）`}
                rate={s.avgRate}
                right={`${s.avgRate}% · ${t('historyWrongCount', { count: s.wrongCount })}`}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {data.errorTypes.length > 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <h3 className="text-body font-medium">{t('analysisErrorTypes')}</h3>
            {data.errorTypes.map((e) => (
              <RateBar
                key={e.type}
                label={e.type}
                rate={e.ratio}
                right={`${e.count} · ${e.ratio}%`}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {data.weakPoints.length > 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-3 p-3">
            <h3 className="text-body font-medium">{t('analysisWeakPoints')}</h3>
            {data.weakPoints.map((w) => (
              <div key={w.errorType} className="space-y-1">
                <p className="flex items-center gap-1.5 text-body font-medium">
                  <TriangleAlert className="h-4 w-4 text-amber-600" />
                  {w.errorType}
                  <span className="text-label font-normal text-muted-foreground">
                    {t('historyWrongCount', { count: w.count })}
                  </span>
                </p>
                <p className="text-label leading-relaxed text-muted-foreground">{w.advice}</p>
                {w.examples.length > 0 ? (
                  <ul className="space-y-1">
                    {w.examples.map((ex, i) => (
                      <li key={`${i}-${ex}`} className="truncate text-label text-muted-foreground">
                        · {ex}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {data.wrongItems.length > 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <h3 className="text-body font-medium">{t('analysisWrongItems')}</h3>
            {data.wrongItems.slice(0, 10).map((w, i) => (
              <div
                key={`${w.recordId}-${i}`}
                className="space-y-1 rounded-md p-2"
              >
                <div className="flex items-center gap-2 text-label text-muted-foreground">
                  <span>{w.subject}</span>
                  <span>{formatDateTime(w.createdAt)}</span>
                  {w.errorType ? <span className="text-rose-600">{w.errorType}</span> : null}
                </div>
                <p className="whitespace-pre-wrap text-body">{w.question || '—'}</p>
                {w.studentAnswer ? (
                  <p className="text-label text-rose-600">
                    {`${t('studentAnswer')}: ${w.studentAnswer}`}
                  </p>
                ) : null}
                {w.correctAnswer ? (
                  <p className="text-label text-emerald-600">
                    {t('correctAnswer')}
                    {w.correctAnswer}
                  </p>
                ) : null}
                {w.comment ? <p className="text-label text-muted-foreground">{w.comment}</p> : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

/** 学业报告(近 30 天):总览 + 亮点 + 各科 + 失分原因 + 改进建议 */
export function MarkingReportPanel() {
  const t = useTranslations('eduAi.marking')
  const days = 30
  const { data, isLoading } = useQuery({
    queryKey: ['ai-marking', 'report', days],
    queryFn: async () => {
      const r = await fetchApi<MarkingInsightData>(`/api/ai-marking/report?days=${days}`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg py-8 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }
  if (!data || data.totalCount === 0) {
    return (
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
          <FileText className="h-8 w-8" />
          <p className="text-body">{t('reportEmpty')}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <Card className="border-line-selected bg-primary/5">
        <CardContent className="min-[640px]:p-3 space-y-1 p-3">
          <p className="text-label text-muted-foreground">
            {t('reportPeriod', { days })}
          </p>
          <p className="text-xl font-bold">
            {t('reportSummary', {
              count: data.totalCount,
              rate: data.avgRate,
              label: data.masteryLabel,
            })}
          </p>
          {data.bestSubject || data.weakSubject ? (
            <p className="text-label text-muted-foreground">
              {t('reportBestWeak', {
                best: data.bestSubject || '—',
                weak: data.weakSubject || '—',
              })}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {data.highlights.length > 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <h3 className="flex items-center gap-1.5 text-body font-medium">
              <CheckCircle className="h-4 w-4 text-emerald-600" />
              {t('reportHighlights')}
            </h3>
            <ul className="space-y-1">
              {data.highlights.map((h, i) => (
                <li key={`${i}-${h}`} className="text-body">
                  · {h}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {data.subjects.length > 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <h3 className="text-body font-medium">{t('reportSubjects')}</h3>
            {data.subjects.map((s) => (
              <RateBar
                key={s.subject}
                label={`${s.subject}（${t('analysisCount', { count: s.count })}）`}
                rate={s.avgRate}
                right={`${s.avgRate}%`}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {data.errorTypes.length > 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <h3 className="text-body font-medium">{t('reportErrorTypes')}</h3>
            {data.errorTypes.map((e) => (
              <RateBar key={e.type} label={e.type} rate={e.ratio} right={`${e.ratio}%`} />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {data.suggestions.length > 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <h3 className="flex items-center gap-1.5 text-body font-medium">
              <Lightbulb className="h-4 w-4 text-amber-600" />
              {t('reportSuggestions')}
            </h3>
            <ul className="space-y-2">
              {data.suggestions.map((s, i) => (
                <li key={`${i}-${s}`} className="text-body leading-relaxed">
                  {i + 1}. {s}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
