// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ImageIcon, Mic, Plus, Search } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Input } from '@ihui/ui-react'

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
          <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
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
        <div className="relative block min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="ui-control h-10 w-full rounded-md bg-card pl-9 pr-[76px] text-body text-foreground placeholder:text-muted-foreground"
          />
          <span className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
            <button
              type="button"
              onClick={() => toast.info(t('voiceHint'))}
              title={t('voiceHint')}
              aria-label={t('voiceHint')}
              className="flex h-10 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Mic className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => toast.info(t('imageHint'))}
              title={t('imageHint')}
              aria-label={t('imageHint')}
              className="flex h-10 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <ImageIcon className="h-4 w-4" />
            </button>
          </span>
        </div>
        <button
          type="button"
          onClick={onSearchSubmit}
          aria-label={t('searchPlaceholder')}
          className="ui-control flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-background transition-opacity hover:opacity-90"
        >
          <Search className="h-4 w-4" />
        </button>
      </div>
    </header>
  )
}
