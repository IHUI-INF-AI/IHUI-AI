// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'

import { getMyRecords } from '@ihui/api-client'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useAuthStore } from '@/stores/auth'
import { ExamHistoryScreen, type ExamHistoryItem } from '@ihui/rn-app/pilot'

interface ExamRecord {
  id: string
  paperId: string
  score: string | number
  status: 'pending' | 'submitted' | 'graded' | string
  createdAt: string
}

interface ExamListResponse {
  list?: ExamRecord[]
  total?: number
}

/** 后端 pending|submitted|graded → 页面四档展示态 */
const STATUS_MAP: Record<string, 'draft' | 'published' | 'completed' | 'reviewing'> = {
  pending: 'draft',
  submitted: 'reviewing',
  graded: 'completed',
}

const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  published: 'bg-green-500/10 text-green-600',
  completed: 'bg-blue-500/10 text-blue-600',
  reviewing: 'bg-orange-500/10 text-orange-600',
}

async function fetchExams(): Promise<ExamRecord[]> {
  // 不传 userId:后端从 JWT 的 request.userId 取,查询参数里的 userId 会被忽略
  const r = await getMyRecords()
  if (!r.success) return []
  return (r.data as unknown as ExamListResponse)?.list ?? []
}

/**
 * 我的考试记录 — 承载器。
 *
 * 渲染体交给共享屏 ExamHistoryScreen(与 RN / 小程序同一份);本端只保留取数与平台注入:
 * 登录门、getMyRecords 查询、四档状态徽章、分数归一(numeric 经 JSON 变字符串)、
 * 时间按 locale 格式化、未交卷时「继续考试」链接。
 * 后端没有 title 字段 ⇒ 标题退回 paperId 前 8 位(与管理员批改页同一口径)。
 */
export default function UserExamPage() {
  const t = useTranslations('user.exam')
  const tRoot = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const { allow } = useAuthGate()
  const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })

  const STATUS_LABEL: Record<string, string> = {
    draft: t('statusDraft'),
    published: t('statusPublished'),
    completed: t('statusCompleted'),
    reviewing: t('statusReviewing'),
  }

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['user', 'exams', user?.id],
    enabled: allow && !!user?.id,
    queryFn: fetchExams,
  })

  if (!allow) return <AuthGatePrompt message="请先登录后查看考试记录" />

  const records = data ?? []
  const items: ExamHistoryItem[] = records.map((e) => ({
    id: e.id,
    examTitle: e.paperId.slice(0, 8),
    score: e.score === null || e.score === undefined ? 0 : Number(e.score),
    passed: e.status === 'graded',
    submittedAt: e.createdAt ? dateFmt.format(new Date(e.createdAt)) : '',
  }))
  const byId = new Map(records.map((r) => [r.id, r]))

  return (
    <ExamHistoryScreen
      t={tRoot}
      items={items}
      loading={isLoading}
      refreshing={false}
      error=""
      onRefresh={() => { void refetch() }}
      onPressItem={(id) => {
        const raw = byId.get(id)
        if (raw) router.push(`/exam/${raw.paperId}`)
      }}
      onBack={() => router.back()}
      onRetry={() => { void refetch() }}
      titleText={t('title')}
      renderBadge={(item) => {
        const display = STATUS_MAP[byId.get(item.id)?.status ?? ''] ?? 'draft'
        return (
          <span
            className={`shrink-0 rounded-md px-2 py-0.5 text-label ${STATUS_STYLE[display] ?? STATUS_STYLE.draft}`}
          >
            {STATUS_LABEL[display] ?? display}
          </span>
        )
      }}
      renderMeta={(item) => {
        const raw = byId.get(item.id)
        const score = raw?.score === null || raw?.score === undefined ? null : Number(raw.score)
        const hasScore = score !== null && Number.isFinite(score)
        return (
          <div className="mt-1 flex items-center gap-3 text-label text-muted-foreground">
            {hasScore ? (
              <span>
                {t('score')}: {score}
              </span>
            ) : null}
            {raw?.createdAt ? <span>{dateFmt.format(new Date(raw.createdAt))}</span> : null}
          </div>
        )
      }}
      renderAction={(item) => {
        const raw = byId.get(item.id)
        if (raw?.status !== 'pending') return null
        return (
          <Link
            href={`/exam/${raw.paperId}`}
            className="mt-2 inline-flex rounded-md bg-cta px-3 py-1 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90"
          >
            {t('continue')}
          </Link>
        )
      }}
    />
  )
}
