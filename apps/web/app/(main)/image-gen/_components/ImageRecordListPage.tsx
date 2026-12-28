// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { ArrowLeft, type LucideIcon } from 'lucide-react'
import { Loading } from '@ihui/ui-react'

import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'
import { ImageRecordGrid } from './ImageRecordGrid'

export interface ImageRecordListItem {
  id: string
  prompt: string
  imageUrl: string
  createdAt: string
}

interface ImageRecordListPageProps {
  queryKey: readonly unknown[]
  fetchList: () => Promise<{
    success: boolean
    data?: { list: ImageRecordListItem[] }
    error?: string
  }>
  title: string
  subtitle: string
  titleIcon: LucideIcon
  emptyIcon: LucideIcon
  backLabel: string
  loadingLabel: string
  loadFailedLabel: string
  loginRequiredLabel: string
  emptyTitle: string
  retryLabel: string
  emptyErrorCode: string
  dateFormat: 'yearMonthDay' | 'yearMonthDayTime'
  /** 嵌入统一收藏中心等页签时去掉整页容器与返回栏，仅保留状态区。 */
  embedded?: boolean
}

/**
 * 图片生成「收藏 / 历史」共用列表页。
 * 两页仅数据接口、文案与图标不同，页面骨架、登录态门、加载/错误/空态保持单一实现。
 */
export function ImageRecordListPage({
  queryKey,
  fetchList,
  title,
  subtitle,
  titleIcon: TitleIcon,
  emptyIcon,
  backLabel,
  loadingLabel,
  loadFailedLabel,
  loginRequiredLabel,
  emptyTitle,
  retryLabel,
  emptyErrorCode,
  dateFormat,
  embedded = false,
}: ImageRecordListPageProps) {
  const locale = useLocale()
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await fetchList()
      if (!res.success || !res.data) throw new Error(res.error || loadFailedLabel)
      return res.data
    },
    enabled: allow,
  })

  const dateFmt = createDateFormatter(locale, dateFormat)
  const items = data?.list ?? []

  const content = !ready ? (
    <div className="text-muted-foreground flex items-center justify-center py-8">
      <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
      {loadingLabel}
    </div>
  ) : !allow ? (
    <AuthGatePrompt message={loginRequiredLabel} />
  ) : isLoading ? (
    <div className="text-muted-foreground flex items-center justify-center py-8">
      <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
      {loadingLabel}
    </div>
  ) : error ? (
    <ErrorState
      message={loadFailedLabel}
      hint={toUserFriendlyMessage(error)}
      onRetry={() => void refetch()}
      retryLabel={retryLabel}
      dense
    />
  ) : (
    <ImageRecordGrid
      items={items}
      formatDate={(item) => formatWithDateFormatterOrRaw(item.createdAt, dateFmt)}
      emptyTitle={emptyTitle}
      emptyIcon={emptyIcon}
      emptyAction={<AiAssistButton ctx={{ channel: 'list', errorCode: emptyErrorCode }} />}
    />
  )

  if (embedded) return <div className="space-y-4">{content}</div>

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <Link
        href="/image-gen"
        className="text-body text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        {backLabel}
      </Link>

      <div>
        <h1 className="page-title flex items-center gap-2">
          <TitleIcon className="text-primary h-6 w-6" />
          {title}
        </h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>
      {content}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
