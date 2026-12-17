// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Image from 'next/image'
import { Loader2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Label,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TapTarget,
  Button,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { formatDate } from '@/lib/date-utils'
import { toMediaImageUrl, toMediaStreamUrl } from '@/lib/media-proxy'

interface AigcRecord {
  recordId: string
  userId: string
  type: string
  vendor: string
  prompt: string
  resultUrl?: string
  createdAt: number
}

type ResourceType = 'image' | 'video' | 'audio' | '3d'

const TYPE_OPTIONS: ResourceType[] = ['image', 'video', 'audio', '3d']
const PAGE_SIZE = 12

export interface ResourceLibraryProps {
  type?: ResourceType
}

export function ResourceLibrary({ type }: ResourceLibraryProps) {
  const t = useTranslations('aiGeneration')
  const [activeType, setActiveType] = React.useState<string>(type ?? 'all')
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [preview, setPreview] = React.useState<AigcRecord | null>(null)

  const { data: records, isLoading } = useQuery({
    queryKey: ['aigc-records', activeType],
    queryFn: async () => {
      const query = activeType !== 'all' ? `?type=${activeType}` : ''
      const res = await fetchApi<AigcRecord[] | { list?: AigcRecord[] }>(
        `/api/ai/aigc/records${query}`,
      )
      if (!res.success) throw new Error(res.error)
      // 2026-12-14:接口已改成分页对象 { list, total, page, pageSize };
      // 旧页面仍按数组消费,直接把对象塞进 filtered.slice 会整页崩(生图页打不开)。
      const data = res.data
      if (Array.isArray(data)) return data
      return Array.isArray(data?.list) ? data.list : []
    },
  })

  const filtered = React.useMemo(() => {
    const list = records ?? []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter((r) => r.prompt.toLowerCase().includes(q))
  }, [records, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const renderPreview = (record: AigcRecord): React.ReactNode => {
    const url = record.resultUrl
    if (!url) return <p className="text-body text-muted-foreground">{t('noResult')}</p>
    switch (record.type) {
      case 'image':
        return (
          <Image
            src={toMediaImageUrl(url)}
            alt={record.prompt}
            width={800}
            height={600}
            unoptimized
            className="h-auto max-h-[70vh] w-full rounded-md border border-stroke-default"
          />
        )
      case 'video':
        return (
          <video
            src={toMediaStreamUrl(url)}
            controls
            className="w-full rounded-md border border-stroke-default"
          >
            <track kind="captions" />
          </video>
        )
      case 'audio':
        return (
          <audio src={toMediaStreamUrl(url)} controls className="w-full">
            <track kind="captions" />
          </audio>
        )
      case '3d':
        return (
          <a
            href={url}
            download
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-body text-primary hover:underline"
          >
            {t('downloadModel')}
          </a>
        )
      default:
        return (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-body text-primary hover:underline"
          >
            {t('download')}
          </a>
        )
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('resourceLibraryTitle')}</CardTitle>
        <p className="text-body text-muted-foreground">{t('resourceLibrarySubtitle')}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label>{t('type')}</Label>
            <Select
              value={activeType}
              onValueChange={(v) => {
                setActiveType(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('allTypes')}</SelectItem>
                {TYPE_OPTIONS.map((tp) => (
                  <SelectItem key={tp} value={tp}>
                    {tp}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <Label>{t('search')}</Label>
            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={t('searchPlaceholder')}
              size="lg"
              wrapperClassName="w-full"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-body text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('polling')}
          </div>
        ) : pageItems.length === 0 ? (
          <p className="text-body text-muted-foreground">{t('noData')}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-2 min-[768px]:grid-cols-2 tablet-lg:grid-cols-4">
              {pageItems.map((record) => (
                <TapTarget
                  key={record.recordId}
                  type="button"
                  onClick={() => setPreview(record)}
                  className="space-y-1 rounded-md border border-stroke-field p-2 text-left transition-colors hover:bg-accent"
                >
                  <div className="relative flex h-24 items-center justify-center overflow-hidden rounded bg-muted">
                    {record.type === 'image' && record.resultUrl ? (
                      <Image
                        src={toMediaImageUrl(record.resultUrl)}
                        alt={record.prompt}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <span className="text-label uppercase text-muted-foreground">
                        {record.type}
                      </span>
                    )}
                  </div>
                  <p className="text-label text-foreground">{record.prompt || t('noResult')}</p>
                  <p className="text-label text-muted-foreground">
                    {record.vendor} · {formatDate(record.createdAt)}
                  </p>
                </TapTarget>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <p className="text-body text-muted-foreground">
                {t('page', { current: currentPage, total: totalPages })}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="h-auto rounded-md border border-stroke-field px-3 py-1 text-body transition-colors hover:bg-accent disabled:opacity-50"
                >
                  {t('prev')}
                </Button>
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="h-auto rounded-md border border-stroke-field px-3 py-1 text-body transition-colors hover:bg-accent disabled:opacity-50"
                >
                  {t('next')}
                </Button>
              </div>
            </div>
          </>
        )}

        <Dialog
          open={!!preview}
          onOpenChange={(open) => {
            if (!open) setPreview(null)
          }}
        >
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t('preview')}</DialogTitle>
            </DialogHeader>
            {preview ? (
              <div className="space-y-3">
                {renderPreview(preview)}
                <div className="space-y-1 text-body text-muted-foreground">
                  <p>
                    {t('type')}: {preview.type}
                  </p>
                  <p>
                    {t('vendor')}: {preview.vendor}
                  </p>
                  <p>
                    {t('prompt')}: {preview.prompt || t('noResult')}
                  </p>
                  <p>
                    {t('createdAt')}: {formatDate(preview.createdAt)}
                  </p>
                </div>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}

export default ResourceLibrary
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
