// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { NativeSelect } from '@ihui/ui-react'
import { findNewsTopic, NEWS_TOPIC_GROUPS } from '@ihui/shared/news'
import { cn } from '@/lib/utils'

export type NewsDeskView = 'feed' | 'favorites'

interface Props {
  view: NewsDeskView
  onViewChange: (view: NewsDeskView) => void
  onlySelected: boolean
  onOnlySelectedChange: (next: boolean) => void
  sort: 'latest' | 'score'
  onSortChange: (next: 'latest' | 'score') => void
  topic: string
  onTopicChange: (slug: string | null) => void
  /** 只看未读（可选：不传时保持旧调用方行为不变） */
  onlyUnread?: boolean
  onOnlyUnreadChange?: (next: boolean) => void
  unreadCount?: number
}

/**
 * 资讯情报台视图切换 + 信息流筛选条。
 * 容器保持透明无底色（用户已明确不得再出现整行灰底分类栏）；只有被选中的按钮自身带状态底色。
 */
export function NewsFeedToolbar({
  view,
  onViewChange,
  onlySelected,
  onOnlySelectedChange,
  sort,
  onSortChange,
  topic,
  onTopicChange,
  onlyUnread = false,
  onOnlyUnreadChange,
  unreadCount = 0,
}: Props) {
  const t = useTranslations('newsDesk')
  const views: Array<{ id: NewsDeskView; label: string }> = [
    { id: 'feed', label: t('viewFeed') },
    { id: 'favorites', label: t('viewFavorites') },
  ]
  const activeTopic = findNewsTopic(topic)

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2.5">
      <div role="tablist" aria-label={t('heading')} className="flex items-center gap-1">
        {views.map((item) => {
          const active = view === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onViewChange(item.id)}
              className={cn(
                'shrink-0 rounded-md px-3 py-1.5 text-body-sm font-medium transition-colors',
                active
                  ? 'bg-foreground text-background shadow-elevation-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {view === 'feed' && (
        <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
          {onOnlyUnreadChange && (
            <button
              type="button"
              aria-pressed={onlyUnread}
              onClick={() => onOnlyUnreadChange(!onlyUnread)}
              className={cn(
                'rounded-md px-2 py-1 text-caption transition-colors',
                onlyUnread
                  ? 'bg-foreground font-medium text-background'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {t('onlyUnread')}
              {unreadCount > 0 ? ` ${unreadCount}` : ''}
            </button>
          )}
          <div
            role="group"
            aria-label={t('scopeLabel')}
            className="flex items-center gap-1 text-caption"
          >
            <button
              type="button"
              aria-pressed={!onlySelected}
              onClick={() => onOnlySelectedChange(false)}
              className={cn(
                'rounded-md px-2 py-1 transition-colors',
                !onlySelected
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('scopeAll')}
            </button>
            <button
              type="button"
              aria-pressed={onlySelected}
              onClick={() => onOnlySelectedChange(true)}
              className={cn(
                'rounded-md px-2 py-1 transition-colors',
                onlySelected
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('onlySelected')}
            </button>
          </div>

          <div
            role="group"
            aria-label={t('sortLabel')}
            className="flex items-center gap-1 text-caption"
          >
            <button
              type="button"
              aria-pressed={sort === 'latest'}
              onClick={() => onSortChange('latest')}
              className={cn(
                'rounded-md px-2 py-1 transition-colors',
                sort === 'latest'
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('sortLatest')}
            </button>
            <button
              type="button"
              aria-pressed={sort === 'score'}
              onClick={() => onSortChange('score')}
              className={cn(
                'rounded-md px-2 py-1 transition-colors',
                sort === 'score'
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('sortScore')}
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 text-caption text-muted-foreground">
            <span>{t('topics')}</span>
            <NativeSelect
              aria-label={t('topics')}
              value={topic}
              onChange={(event) => onTopicChange(event.target.value || null)}
              className="h-7 w-auto rounded-md bg-card px-2 text-caption text-foreground"
            >
              <option value="">{t('allTopics')}</option>
              {NEWS_TOPIC_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.topics.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </label>
          {activeTopic && (
            <button
              type="button"
              onClick={() => onTopicChange(null)}
              className="rounded-md px-1.5 py-1 text-caption text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('clearTopic')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
