// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { TrendingUp, BookOpen, AlertTriangle } from 'lucide-react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts'

import { eduExamScoreTrend, eduExamScoreWeakness } from '@ihui/api-client'
import {
  CHART_GREEN,
  CHART_AMBER,
  CHART_RED,
  CHART_VIOLET,
  CHART_PINK,
  CHART_CYAN,
  CHART_ORANGE,
} from '@ihui/design-tokens'
import { ChartTip } from '@/components/charts/ChartTip'
import { FeaturePageShell } from '@/components/layout'
import {
  Loading,
  StatusPill,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'

/* ─── Types ─── */

interface TrendEntry {
  id: string
  examName: string
  subject: string
  score: number
  totalScore: number
  examDate: string
}

interface WeaknessItem {
  subject: string
  avgScore: number
  totalScore: number
  percentage: number
  examCount: number
  isWeak: boolean
}

interface RawWeaknessItem {
  subject: string
  avgScore: number
  totalScore?: number
  percentage?: number
  examCount?: number
  isWeak?: boolean
  weak?: boolean | number
}

interface WeaknessResp {
  weaknesses?: RawWeaknessItem[]
  weakness?: RawWeaknessItem[]
}

/* ─── API helper ─── */

/* ─── Color palette ─── */

const SUBJECT_COLORS = [
  'var(--primary)',
  CHART_GREEN,
  CHART_AMBER,
  CHART_RED,
  CHART_VIOLET,
  CHART_PINK,
  CHART_CYAN,
  CHART_ORANGE,
]

/* ─── Page ─── */

export default function TrendPage() {
  const params = useParams()
  const studentId = params?.studentId as string
  const t = useTranslations('eduGrades')
  const tc = useTranslations('common')

  const [selectedSubject, setSelectedSubject] = React.useState('')

  /* ── Queries ── */
  const {
    data: trendData,
    isLoading: trendLoading,
    isError: trendError,
    refetch: refetchTrend,
  } = useQuery({
    queryKey: ['edu-ai-management', 'exam-score', 'trend', studentId, selectedSubject],
    queryFn: async () => {
      const r = await eduExamScoreTrend<{ list: TrendEntry[] }>(studentId, {
        subject: selectedSubject || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!studentId,
    // 切换科目时保留旧数据，筛选器与图表不整页闪烁
    placeholderData: (prev) => prev,
  })

  const {
    data: weaknessData,
    isLoading: weaknessLoading,
    isError: weaknessError,
    refetch: refetchWeakness,
  } = useQuery({
    queryKey: ['edu-ai-management', 'exam-score', 'weakness', studentId],
    queryFn: async () => {
      const r = await eduExamScoreWeakness<WeaknessResp>(studentId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!studentId,
  })

  const trendList = React.useMemo(() => trendData?.list ?? [], [trendData])
  const weakness = React.useMemo<WeaknessItem[]>(() => {
    const rows = weaknessData?.weaknesses ?? weaknessData?.weakness ?? []
    return rows.map((row) => {
      const totalScore = row.totalScore ?? 0
      const percentage =
        typeof row.percentage === 'number'
          ? row.percentage
          : totalScore > 0
            ? Math.round((row.avgScore / totalScore) * 100)
            : 0
      const isWeak =
        typeof row.isWeak === 'boolean'
          ? row.isWeak
          : typeof row.weak === 'boolean'
            ? row.weak
            : typeof row.weak === 'number'
              ? row.weak > 0
              : percentage < 60
      return {
        subject: row.subject,
        avgScore: row.avgScore,
        totalScore,
        percentage,
        examCount: row.examCount ?? 0,
        isWeak,
      }
    })
  }, [weaknessData])

  /* ── Derived ── */
  const subjects = React.useMemo(() => {
    const set = new Set(trendList.map((entry) => entry.subject))
    return Array.from(set).sort()
  }, [trendList])

  // Group trend data by subject for multiple lines
  const trendBySubject = React.useMemo(() => {
    const map = new Map<string, TrendEntry[]>()
    for (const entry of trendList) {
      const list = map.get(entry.subject) ?? []
      list.push(entry)
      map.set(entry.subject, list)
    }
    return map
  }, [trendList])

  // Unique exam names for x-axis
  const examNames = React.useMemo(() => {
    const set = new Set(trendList.map((entry) => entry.examName))
    return Array.from(set)
  }, [trendList])

  // Radar chart data
  const radarData = React.useMemo(() => {
    return weakness.map((w) => ({
      subject: w.subject,
      percentage: w.percentage,
      fullMark: 100,
    }))
  }, [weakness])

  /* ── Loading / Error ── */
  if ((trendLoading && !trendData) || (weaknessLoading && !weaknessData)) {
    return (
      <FeaturePageShell
        title={t('trendTitle')}
        description={t('trendSubtitle', { studentId: studentId?.slice(0, 8) ?? '' })}
        icon={TrendingUp}
        domain="edu"
      >
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          <span>{t('loading')}</span>
        </div>
      </FeaturePageShell>
    )
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与导航域标题恒等)。
    // registry 的 href 索引只登记各域首页入口(/learn、/models 等)、/dashboard,不含
    // /edu-management/* 路由前缀,自动解析会返回 null,故显式传 domain="edu"。
    <FeaturePageShell
      title={t('trendTitle')}
      description={t('trendSubtitle', { studentId: studentId?.slice(0, 8) ?? '' })}
      icon={TrendingUp}
      domain="edu"
    >
      {/* Subject filter */}
      <Card>
        <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          <Select
            value={selectedSubject || 'all'}
            onValueChange={(value) => setSelectedSubject(value === 'all' ? '' : value)}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder={t('allSubjects')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allSubjects')}</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Score Trend Line Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-body font-medium">
            <TrendingUp className="h-4 w-4" />
            {t('scoreTrend')}
            {trendLoading && <Loading iconOnly size="md" className="h-4 w-4 text-muted-foreground" />}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {trendError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-muted-foreground">
              <AlertCircle className="h-8 w-8" />
              <p className="text-body">{tc('loadFailed')}</p>
              <Button variant="secondary" size="sm" onClick={() => refetchTrend()}>
                {tc('retry')}
              </Button>
            </div>
          ) : trendList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <AlertCircle className="mb-2 h-8 w-8" />
              <p className="text-body">{t('emptyScores')}</p>
            </div>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={examNames.map((name) => {
                    const point: Record<string, string | number> = { examName: name }
                    for (const [subject, entries] of trendBySubject) {
                      const entry = entries.find((e) => e.examName === name)
                      if (entry) point[subject] = entry.score
                    }
                    return point
                  })}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-line-divider" />
                  <XAxis dataKey="examName" className="text-label" />
                  <YAxis className="text-label" />
                  <ChartTip />
                  {Array.from(trendBySubject.entries()).map(([subject], i) => (
                    <Line
                      key={subject}
                      type="monotone"
                      dataKey={subject}
                      stroke={SUBJECT_COLORS[i % SUBJECT_COLORS.length]}
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subject Breakdown Radar Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-body font-medium">
            <BookOpen className="h-4 w-4" />
            {t('subjectScoreDistribution')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {weaknessError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-muted-foreground">
              <AlertCircle className="h-8 w-8" />
              <p className="text-body">{tc('loadFailed')}</p>
              <Button variant="secondary" size="sm" onClick={() => refetchWeakness()}>
                {tc('retry')}
              </Button>
            </div>
          ) : radarData.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <p className="text-body">{t('emptySubjects')}</p>
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid className="stroke-line-divider" />
                  <PolarAngleAxis dataKey="subject" className="text-label" />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} className="text-label" />
                  <Radar
                    name={t('radarSeriesName')}
                    dataKey="percentage"
                    stroke="var(--primary)"
                    fill="var(--primary)"
                    fillOpacity={0.2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Weakness List */}
      {!weaknessError && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-body font-medium">
              <AlertTriangle className="h-4 w-4" />
              {t('weaknesses')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {weakness.length === 0 ? (
              <div className="empty-state-center">
                <p className="text-body">{t('emptyData')}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {weakness.map((w) => (
                  <div
                    key={w.subject}
                    className="flex items-center justify-between rounded-md border p-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-medium">{w.subject}</span>
                      {w.isWeak && (
                        <StatusPill tone="danger" className="text-size-badge">
                          {t('weakBadge')}
                        </StatusPill>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-body text-muted-foreground">
                      <span>{t('avgScoreStat', { score: w.avgScore })}</span>
                      <span>{t('scoreRateStat', { percentage: w.percentage })}</span>
                      <span>{t('examCountStat', { count: w.examCount })}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
