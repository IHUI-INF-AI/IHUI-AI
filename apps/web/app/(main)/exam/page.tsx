// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 考试列表 —— 共享屏 ExamScreen 的 Web 承载器。
 *
 * 屏本来就把 Web 的差异做成了槽位：titleText/subtitleText 覆盖标题、
 * hideAttempts 隐藏「已考/上限」（Web 数据面没有次数字段）、
 * renderBadge 替换状态徽章（Web 没有时间窗概念）、renderAction 换操作区
 * （Web 用「开始考试」链接跳 /exam/[id]）。这里再补一个可选分页槽，
 * 因为 Web 是 20 条/页服务端分页，移动端是下拉刷新。
 * Web 侧只保留 getExams 取数、页码状态与路由跳转。
 */

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'

import { ExamScreen, type ExamItem } from '@ihui/rn-app/pilot'

import { getExams } from '@ihui/api-client'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

interface Paper {
  id: string
  title: string
  description?: string
  questionCount: number
  totalScore: number
  passScore: number
  duration: number
}

interface PapersData {
  list: Paper[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

export default function ExamPage() {
  const t = useTranslations()
  const tGate = useTranslations('chatHistory')
  const router = useRouter()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()
  const [page, setPage] = React.useState(1)

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['exam', 'papers', page],
    queryFn: async (): Promise<PapersData> => {
      const r = await getExams({ page, pageSize: PAGE_SIZE })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as PapersData
    },
    enabled: allow,
  })

  const items = React.useMemo<ExamItem[]>(
    () =>
      (data?.list ?? []).map((paper) => ({
        id: paper.id,
        title: paper.title,
        description: paper.description,
        duration: paper.duration,
        totalScore: paper.totalScore,
        passScore: paper.passScore,
        questionCount: paper.questionCount,
        attemptCount: 0,
        maxAttempts: 0,
      })),
    [data],
  )

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  if (!allow) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  return (
    <ExamScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={() => router.back()}
      items={items}
      getStatus={() => 'inProgress'}
      loading={isLoading}
      refreshing={isRefetching}
      error={error ? (error as Error).message : ''}
      toast=""
      onRefresh={() => {
        void refetch()
      }}
      onStart={(exam) => router.push(`/exam/${exam.id}`)}
      hideAttempts
      renderBadge={() => null}
      renderAction={(exam) => (
        <Link
          href={`/exam/${exam.id}`}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-body font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {t('exam.startExam')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
      pagination={{
        page,
        totalPages,
        onChange: setPage,
        label: t('common.pageOf', { page, total: totalPages }),
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
