// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { FileCheck, ArrowRight } from 'lucide-react'

import { getExams } from '@ihui/api-client'
import { Button } from '@ihui/ui-react'
import {
  ExamScreen,
  type ExamItem,
  type ExamStatus,
} from '@ihui/rn-app/features/exam/ExamScreen'
import { AuthGatePrompt, ListPager } from '@/components/common'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'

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

/** 共享屏承载器:取数/分页状态留端内,渲染走 ExamScreen(Web 无时间窗数据,状态一律未开始且不画徽章)。 */
export default function ExamPage() {
  // 屏用全路径键(examList.*),词条在 packages/i18n/messages/shared 内
  const tExamList = useTranslations()
  // 统一子功能页外壳的标题/描述仍取端内命名空间
  const t = useTranslations('exam')
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()
  const [page, setPage] = React.useState(1)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['exam', 'papers', page],
    queryFn: async (): Promise<PapersData> => {
      const r = await getExams({ page, pageSize: PAGE_SIZE })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as PapersData
    },
    enabled: allow,
  })

  const papers = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const items: ExamItem[] = papers.map((paper) => ({
    id: paper.id,
    title: paper.title,
    description: paper.description,
    duration: paper.duration,
    totalScore: paper.totalScore,
    passScore: paper.passScore,
    questionCount: paper.questionCount,
    // Web 数据面没有作答次数与时间窗,按收编约定填 0 并置 hideAttempts
    attemptCount: 0,
    maxAttempts: 0,
  }))

  return (
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={FileCheck} domain="edu">
      {!allow ? (
        <AuthGatePrompt message="请先登录后查看考试试卷" />
      ) : (
        <ExamScreen
          t={tExamList}
          items={items}
          getStatus={(): ExamStatus => 'notStarted'}
          loading={isLoading}
          refreshing={false}
          error={error ? (error as Error).message : ''}
          toast=""
          onRefresh={() => undefined}
          onStart={() => undefined}
          onBack={() => undefined}
          onRetry={() => void refetch()}
          colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
          hideHeader
          numColumns={3}
          hideAttempts
          // Web 原页无状态徽章,留 0 行位
          renderBadge={() => null}
          renderAction={(item) => (
            <Button asChild size="sm">
              <Link href={`/exam/${item.id}`}>
                {t('startExam')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
          renderPager={() =>
            total > PAGE_SIZE ? (
              <div className="mt-3">
                <ListPager
                  summary={t('pageInfo', { page, total: totalPages })}
                  page={page}
                  totalPages={totalPages}
                  onPrev={() => setPage((p) => Math.max(1, p - 1))}
                  onNext={() => setPage((p) => p + 1)}
                />
              </div>
            ) : null
          }
        />
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
