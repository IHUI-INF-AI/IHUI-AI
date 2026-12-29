// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { NEWS_CHANNELS, type NewsChannelId } from '@ihui/shared/news'
import { cn } from '@/lib/utils'

const CHANNEL_LABEL_KEYS: Record<NewsChannelId, string> = {
  selected: 'labelSelected',
  all: 'labelAll',
  'first-party': 'labelFirstParty',
  'model-release': 'labelModelRelease',
  product: 'labelProduct',
  industry: 'labelIndustry',
  paper: 'labelPaper',
  tutorial: 'labelTutorial',
  opinion: 'labelOpinion',
}

const CHANNEL_CAPTION_KEYS: Record<NewsChannelId, string> = {
  selected: 'captionSelected',
  all: 'captionAll',
  'first-party': 'captionFirstParty',
  'model-release': 'captionModelRelease',
  product: 'captionProduct',
  industry: 'captionIndustry',
  paper: 'captionPaper',
  tutorial: 'captionTutorial',
  opinion: 'captionOpinion',
}

interface Props {
  active: NewsChannelId
  onChange: (id: NewsChannelId) => void
  className?: string
}

export function NewsChannelBar({ active, onChange, className }: Props) {
  const t = useTranslations('newsChannels')
  return (
    <nav
      aria-label={t('aria')}
      data-tooltip={t(CHANNEL_CAPTION_KEYS[active])}
      className={className}
    >
      <div role="tablist" aria-label={t('aria')} className="flex flex-wrap items-center gap-1">
        {NEWS_CHANNELS.map((channel) => {
          const on = channel.id === active
          return (
            <Button
              variant="bare"
              size="auto"
              key={channel.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(channel.id)}
              className={cn(
                'shrink-0 rounded-md px-2.5 py-1.5 text-caption font-medium transition-colors',
                on
                  ? 'bg-foreground text-background shadow-elevation-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {t(CHANNEL_LABEL_KEYS[channel.id])}
            </Button>
          )
        })}
      </div>
    </nav>
  )
}
