// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { eduExamScoreTrend, eduExamScoreWeakness } from '@ihui/api-client'
import { useTheme } from '@/hooks/use-theme'
import { EduGradeTrendScreen } from '@ihui/rn-app/pilot'

interface TrendEntry {
  id: string
  examName: string
  subject: string
  score: number
  totalScore: number
  examDate: string
}

/** 后端真行:weak 是 0..1 比率,没有 percentage / isWeak */
interface WeaknessRaw {
  subject?: string | null
  avgScore?: number | null
  totalScore?: number | null
  examCount?: number | null
  weak?: number | null
  percentage?: number | null
  isWeak?: boolean | null
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * 成绩趋势 / 薄弱环节承载器:两段取数 + 薄弱行归一 + 导航注入,渲染体走共享屏
 * EduGradeTrendScreen。
 *
 * 2026-12-06 修三个假字段(旧 Web 页):
 *  ① 后端 weakness 端点回 `{ weaknesses }`,旧页读 `data.weakness`(单数) ⇒ radar 恒空;
 *  ② 后端没有 `percentage`,旧页读它 ⇒ 得分率恒 NaN;
 *  ③ 后端没有 `isWeak`,旧页读它 ⇒ 薄弱徽章恒不亮。
 * 本承载器两种键名都认,percentage 缺失按 avgScore/totalScore*100 现算,isWeak 回落 `weak`,
 * 数字字段统一数值归一(脏数据不参与除法)。
 */
export default function TrendPage() {
  const params = useParams<{ studentId: string }>()
  const studentId = params?.studentId ?? ''
  const router = useRouter()
  const t = useTranslations()
  const { resolvedTheme } = useTheme()

  const [selectedSubject, setSelectedSubject] = useState('')

  const trendQ = useQuery({
    queryKey: ['edu-ai-management', 'exam-score', 'trend', studentId, selectedSubject],
    queryFn: async () => {
      const r = await eduExamScoreTrend<{ list: TrendEntry[] }>(studentId, {
        subject: selectedSubject || undefined,
      })
      if (!r.success) throw new Error(r.error ?? '')
      return r.data
    },
    enabled: Boolean(studentId),
  })

  const weaknessQ = useQuery({
    queryKey: ['edu-ai-management', 'exam-score', 'weakness', studentId],
    queryFn: async () => {
      const r = await eduExamScoreWeakness<{ weaknesses?: WeaknessRaw[]; weakness?: WeaknessRaw[] }>(
        studentId,
      )
      if (!r.success) throw new Error(r.error ?? '')
      return r.data
    },
    enabled: Boolean(studentId),
  })

  const entries = useMemo(
    () =>
      (trendQ.data?.list ?? []).map((e) => ({
        id: e.id,
        examName: e.examName,
        subject: e.subject,
        score: num(e.score),
        totalScore: num(e.totalScore),
        examDate: e.examDate,
      })),
    [trendQ.data],
  )

  const weaknesses = useMemo(() => {
    const rows = weaknessQ.data?.weaknesses ?? weaknessQ.data?.weakness ?? []
    return rows.map((w) => {
      const avgScore = num(w.avgScore)
      const totalScore = num(w.totalScore)
      const percentage =
        w.percentage !== undefined && w.percentage !== null
          ? num(w.percentage)
          : totalScore > 0
            ? Math.round((avgScore / totalScore) * 1000) / 10
            : 0
      const isWeak =
        typeof w.isWeak === 'boolean' ? w.isWeak : w.weak !== undefined && w.weak !== null ? num(w.weak) < 0.6 : percentage < 60
      return {
        subject: w.subject ?? '',
        avgScore,
        totalScore,
        percentage,
        examCount: num(w.examCount),
        isWeak,
      }
    })
  }, [weaknessQ.data])

  const onBack = useCallback(() => router.push('/edu/edu-management/grades'), [router])
  const onRetry = useCallback(() => {
    void trendQ.refetch()
    void weaknessQ.refetch()
  }, [trendQ, weaknessQ])
  const onSelectSubject = useCallback((s: string) => setSelectedSubject(s), [])

  return (
    <EduGradeTrendScreen
      t={t}
      entries={entries}
      weaknesses={weaknesses}
      selectedSubject={selectedSubject}
      loading={trendQ.isLoading || weaknessQ.isLoading}
      error={trendQ.error ? messageOf(trendQ.error) : ''}
      onBack={onBack}
      onRetry={onRetry}
      onSelectSubject={onSelectSubject}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
