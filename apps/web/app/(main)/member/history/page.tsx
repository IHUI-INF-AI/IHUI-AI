// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronRight, FileText, Folder, History, Loader2 } from 'lucide-react'

import { clearBrowseHistory, listBrowseHistory } from '@ihui/api-client'

import { AuthGatePrompt, BackButton, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'

// 图标映射按 targetType 取值并带兜底(FileText)：targetType 在共享契约里是开放值域，
// 后端上报白名单只是它的子集，所以这里用 Record<string, …> 而不是再锁一份本地联合类型。
const TYPE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  project: Folder,
  file: FileText,
  doc: FileText,
  post: FileText,
}

// 界面只展示业务文案，不把 user/post 这类内部类型名直接露给用户；未知类型统一落「内容」。
const TYPE_LABEL_KEY: Record<string, string> = {
  project: 'types.project',
  file: 'types.file',
  doc: 'types.doc',
  post: 'types.post',
}

/** 历史项可安全直达的站内详情页（不确定的类型保持纯文本，避免拼出死链）。 */
function historyHref(item: { targetType: string; targetId: string }): string | null {
  if (item.targetType === 'project') return `/workspace/${item.targetId}`
  return null
}

export default function MemberHistoryPage() {
  const t = useTranslations('browseHistory')
  const tc = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['member', 'history'],
    queryFn: async () => {
      const r = await listBrowseHistory()
      if (!r.success) throw new Error(r.error)
      return r.data.list ?? []
    },
    enabled: allow,
  })

  const clearMut = useMutation({
    mutationFn: async () => {
      const res = await clearBrowseHistory()
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: () => {
      toast.success(t('clearSuccess'))
      void qc.invalidateQueries({ queryKey: ['member', 'history'] })
    },
    onError: () => toast.error(t('clearFailed')),
  })

  const items = data ?? []
  const dateFmt = createDateFormatter(locale, 'monthDayTime')

  const handleClear = async () => {
    const ok = await confirm({
      title: t('clearConfirmTitle'),
      description: t('clearConfirmDesc'),
      confirmText: t('clearAll'),
      variant: 'destructive',
    })
    if (ok) clearMut.mutate()
  }

  return (
    <PageShell className="mx-auto max-w-3xl space-y-4">
      <BackButton />
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex min-w-0 items-center gap-2 page-title">
            <History className="h-6 w-6 shrink-0 text-primary" />
            <span className="truncate">{t('title')}</span>
          </h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        {allow && items.length > 0 && (
          <RowDeleteButton
            variant="outline"
            size="sm"
            onClick={() => void handleClear()}
            disabled={clearMut.isPending}
            loading={clearMut.isPending}
            className="shrink-0 whitespace-nowrap"
            iconClassName="h-4 w-4 shrink-0"
            loadingIconClassName="h-4 w-4 shrink-0"
          >
            <span className="whitespace-nowrap">{t('clearAll')}</span>
          </RowDeleteButton>
        )}
      </div>

      {!ready ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
          <span className="whitespace-nowrap">{t('checkingAuth')}</span>
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
          <span className="whitespace-nowrap">{t('loading')}</span>
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
          dense
        />
      ) : items.length === 0 ? (
        <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <History className="h-8 w-8 shrink-0 text-muted-foreground opacity-40" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <ul className="space-y-2 rounded-lg border p-2">
          {items.map((item) => {
            const Icon = TYPE_ICON[item.targetType] ?? FileText
            const href = historyHref(item)
            const content = (
              <>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="shrink-0 whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                  {t(TYPE_LABEL_KEY[item.targetType] ?? 'types.other')}
                </span>
                <span className="min-w-0 flex-1 truncate text-body font-medium">
                  {item.title ?? item.targetId}
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums text-label text-muted-foreground">
                  {formatWithDateFormatterOrRaw(item.visitedAt, dateFmt)}
                </span>
              </>
            )
            return (
              <li key={item.id} className="rounded-md transition-colors hover:bg-muted/30">
                {href ? (
                  <Link
                    href={href}
                    className="flex items-center gap-3 px-3 py-2.5 text-foreground no-underline"
                  >
                    {content}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 px-3 py-2.5">{content}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialogRenderer />
    </PageShell>
  )
}
