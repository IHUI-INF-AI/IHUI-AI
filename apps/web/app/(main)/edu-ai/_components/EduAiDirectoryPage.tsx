// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { type LucideIcon } from 'lucide-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'

import { selectClassNarrow } from '@/lib/form-styles'
import { apiOrThrow } from '@/lib/api'
import {
  Loading,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Empty, ListPager, PageShell } from '@/components/common'
import { AiAlert, AiAssistButton } from '@/components/ai/ai-assist'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 10

export interface EduAiDirectoryListData<TItem> {
  list: TItem[]
  total: number
  page: number
  pageSize: number
}

export interface EduAiDirectoryLevelOption {
  value: string
  label: string
}

interface EduAiDirectoryPageProps<TItem extends { id: string }, TDetailResponse, TDetail> {
  pageKey: string
  apiBase: string
  levelParamKey: string
  icon: LucideIcon
  emptyIcon: LucideIcon
  errorCode: string
  emptyErrorCode: string
  listClassName: string
  levels: readonly EduAiDirectoryLevelOption[]
  labels: {
    title: string
    subtitle: string
    search: string
    allLevels: string
    loading: string
    empty: string
    prev: string
    next: string
    viewDetail: string
    pageSummary: (page: number, totalPages: number) => string
  }
  selectDetail: (raw: TDetailResponse) => TDetail
  renderCard: (item: TItem, onSelect: () => void) => React.ReactNode
  renderDetailTitle: (detail: TDetail) => React.ReactNode
  renderDetailDescription: (detail: TDetail) => React.ReactNode
  renderDetailBody: (detail: TDetail) => React.ReactNode
}

export function EduAiDirectoryPage<TItem extends { id: string }, TDetailResponse, TDetail>({
  pageKey,
  apiBase,
  levelParamKey,
  icon: Icon,
  emptyIcon: EmptyIcon,
  errorCode,
  emptyErrorCode,
  listClassName,
  levels,
  labels,
  selectDetail,
  renderCard,
  renderDetailTitle,
  renderDetailDescription,
  renderDetailBody,
}: EduAiDirectoryPageProps<TItem, TDetailResponse, TDetail>) {
  const [keyword, setKeyword] = React.useState('')
  const [debouncedKeyword, setDebouncedKeyword] = React.useState('')
  const [level, setLevel] = React.useState('all')
  const [page, setPage] = React.useState(1)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  // 关键词 300ms 防抖
  React.useEffect(() => {
    const tm = setTimeout(() => setDebouncedKeyword(keyword), 300)
    return () => clearTimeout(tm)
  }, [keyword])

  // 关键词或级别变化时回到第一页
  React.useEffect(() => {
    setPage(1)
  }, [debouncedKeyword, level])

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['edu-ai', pageKey, page, debouncedKeyword, level],
    queryFn: () => {
      const qs = new URLSearchParams()
      qs.set('page', String(page))
      qs.set('pageSize', String(PAGE_SIZE))
      qs.set('status', 'active')
      if (debouncedKeyword) qs.set('keyword', debouncedKeyword)
      if (level !== 'all') qs.set(levelParamKey, level)
      return apiOrThrow<EduAiDirectoryListData<TItem>>(`${apiBase}?${qs.toString()}`)
    },
  })

  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailError,
    error: detailErrorObj,
  } = useQuery({
    queryKey: ['edu-ai', pageKey, 'detail', selectedId],
    queryFn: () => apiOrThrow<TDetailResponse>(`${apiBase}/${selectedId}`).then(selectDetail),
    enabled: !!selectedId,
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <Icon className="h-7 w-7 text-primary" />
          {labels.title}
        </h1>
        <p className="text-label text-muted-foreground">{labels.subtitle}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={labels.search}
          wrapperClassName="w-full max-w-xs"
        />
        <Select value={level} onValueChange={setLevel}>
          <SelectTrigger className={cn(selectClassNarrow, 'w-36')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{labels.allLevels}</SelectItem>
            {levels.map((lv) => (
              <SelectItem key={lv.value} value={lv.value}>
                {lv.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {labels.loading}
        </div>
      ) : isError ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode }}
          variant="danger"
          description={toUserFriendlyMessage(error)}
        />
      ) : list.length === 0 ? (
        <Empty
          icon={EmptyIcon}
          title={labels.empty}
          action={<AiAssistButton ctx={{ channel: 'search', errorCode: emptyErrorCode }} />}
        />
      ) : (
        <div className={listClassName}>
          {list.map((item) => (
            <React.Fragment key={item.id}>{renderCard(item, () => setSelectedId(item.id))}</React.Fragment>
          ))}
        </div>
      )}

      {!isLoading && !isError && list.length > 0 && (
        <ListPager
          summary={labels.pageSummary(page, totalPages)}
          page={page}
          totalPages={totalPages}
          prevLabel={labels.prev}
          nextLabel={labels.next}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}

      <Dialog
        open={!!selectedId}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detail ? renderDetailTitle(detail) : labels.viewDetail}</DialogTitle>
            <DialogDescription>
              {detail ? renderDetailDescription(detail) : labels.viewDetail}
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {labels.loading}
            </div>
          ) : detailError ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode }}
              variant="danger"
              description={toUserFriendlyMessage(detailErrorObj)}
            />
          ) : detail ? (
            renderDetailBody(detail)
          ) : null}
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}