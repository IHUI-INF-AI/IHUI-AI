// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ImageIcon, Mic, Plus, Search } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Button } from '@ihui/ui-react'

export function HomeHeader({
  keyword,
  onKeywordChange,
  onSearchSubmit,
}: {
  keyword: string
  onKeywordChange: (value: string) => void
  onSearchSubmit: () => void
}) {
  const t = useTranslations('community')
  const tp = useTranslations('plaza')
  return (
    <header className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-display font-bold text-foreground">{t('title')}</h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <Link
          href="/community/plaza/new"
          className="ui-control mt-1 inline-flex items-center gap-1.5 rounded-md border border-line-container bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
        >
          <Plus className="h-4 w-4" />
          {tp('publish')}
        </Link>
      </div>
      {/* 对齐小程序 pages/community 的 InputArea:右侧两个入口只提示「完整版使用」,
          不假装可点(小程序端同一句提示,web 端不另造交互) */}
      <div className="flex items-center gap-2">
        <SearchInput
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          wrapperClassName="min-w-0 flex-1"
          trailingSlot={
            <span className="flex items-center gap-0.5">
              <Button
                size="icon-sm"
                variant="bare"
                type="button"
                onClick={() => toast.info(t('voiceHint'))}
                data-tooltip={t('voiceHint')}
                aria-label={t('voiceHint')}
                className="flex items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <Mic className="h-4 w-4" />
              </Button>
              <Button
                size="icon-sm"
                variant="bare"
                type="button"
                onClick={() => toast.info(t('imageHint'))}
                data-tooltip={t('imageHint')}
                aria-label={t('imageHint')}
                className="flex items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <ImageIcon className="h-4 w-4" />
              </Button>
            </span>
          }
        />
        <Button
          size="icon-xl"
          variant="bare"
          type="button"
          onClick={onSearchSubmit}
          aria-label={t('searchPlaceholder')}
          className="ui-control flex shrink-0 items-center justify-center rounded-md bg-foreground text-background transition-opacity hover:opacity-90"
        >
          <Search className="h-4 w-4" />
        </Button>
      </div>
    </header>
  )
}
