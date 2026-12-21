// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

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

/**
 * 资讯频道条（对标 AIHOT 首页频道：精选 / 全部 / 一手 / 模型 / 产品 / 行业 / 论文 / 教程 / 观点）。
 * 容器保持透明无底色；只有选中的频道自身带状态底色。
 */
export function NewsChannelBar({ active, onChange, className }: Props) {
  const t = useTranslations('newsChannels')
  return (
    <nav aria-label={t('aria')} className={cn('space-y-1.5', className)}>
      <div role="tablist" aria-label={t('aria')} className="flex items-center gap-1 overflow-x-auto pb-0.5">
        {NEWS_CHANNELS.map((channel) => {
          const on = channel.id === active
          return (
            <button
              key={channel.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(channel.id)}
              className={cn(
                'shrink-0 rounded-md px-3 py-1.5 text-body-sm font-medium transition-colors',
                on
                  ? 'bg-foreground text-background shadow-elevation-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {t(CHANNEL_LABEL_KEYS[channel.id])}
            </button>
          )
        })}
      </div>
      <p className="px-1 text-caption text-muted-foreground">{t(CHANNEL_CAPTION_KEYS[active])}</p>
    </nav>
  )
}