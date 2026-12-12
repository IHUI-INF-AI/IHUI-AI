// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ExamScreen, type ExamItem } from '@ihui/rn-app/pilot'

interface Exam {
  id: string
  title: string
  description?: string
  questionCount: number
  totalScore: number
  passScore: number
  duration: number
  attempted?: boolean
  bestScore?: number
}
interface ExamsData {
  list: Exam[]
  total: number
}

/**
 * 教育域考试列表 — 承载器。
 *
 * 渲染体由共享屏 ExamScreen 承担(与 RN / 小程序同一份);本端只保留取数与平台注入:
 * useAuthGate 登录门、/api/edu/exam 查询、成绩徽章(通过/未通过)、最佳成绩、
 * 详情页链接动作。数据面没有起止时间与次数字段 ⇒ getStatus 恒 inProgress,
 * 次数字段不传,共享屏按「不限次数」处理。
 */
export default function EduExamPage() {
  const t = useTranslations('eduExamListPage')
  const tRoot = useTranslations()
  const router = useRouter()
  const { allow } = useAuthGate()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'exams'],
    queryFn: () => apiOrThrow<ExamsData>('/api/edu/exam'),
    enabled: allow,
  })

  if (!allow) return <AuthGatePrompt message="请先登录后查看考试列表" />

  const exams = data?.list ?? []
  const items: ExamItem[] = exams.map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    duration: e.duration,
    totalScore: e.totalScore,
    passScore: e.passScore,
    questionCount: e.questionCount,
    // 数据面没有次数字段:占位 0 并由 hideAttempts 隐去该行(0 会让共享屏判「不限次数」,不会锁按钮)
    attemptCount: 0,
    maxAttempts: 0,
  }))
  const byId = new Map(exams.map((e) => [e.id, e]))

  return (
    <ExamScreen
      t={tRoot}
      items={items}
      getStatus={() => 'inProgress'}
      loading={isLoading}
      refreshing={false}
      error={error ? (error as Error).message : ''}
      toast=""
      onRefresh={() => { void refetch() }}
      onStart={(exam) => router.push(`/edu/exam/${exam.id}`)}
      onBack={() => router.back()}
      onRetry={() => { void refetch() }}
      titleText={t('title')}
      subtitleText={t('subtitle')}
      hideAttempts
      renderBadge={(exam) => {
        const raw = byId.get(exam.id)
        if (!raw?.attempted) return null
        const passed = (raw.bestScore ?? 0) >= raw.passScore
        return (
          <span
            className={
              passed
                ? 'shrink-0 rounded-md bg-emerald-500/10 px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-500'
                : 'shrink-0 rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground'
            }
          >
            {passed ? t('passed') : t('notPassed')}
          </span>
        )
      }}
      renderExtra={(exam) => {
        const raw = byId.get(exam.id)
        if (raw?.bestScore === undefined) return null
        return (
          <span className="text-label text-muted-foreground">{t('bestScore', { n: raw.bestScore })}</span>
        )
      }}
      renderAction={(exam) => (
        <Link
          href={`/edu/exam/${exam.id}`}
          className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-primary px-3 py-2 text-label font-medium text-primary-foreground"
        >
          {byId.get(exam.id)?.attempted ? t('retake') : t('start')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    />
  )
}
