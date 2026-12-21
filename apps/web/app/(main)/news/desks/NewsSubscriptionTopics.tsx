// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Search } from 'lucide-react'
import { NEWS_TOPIC_GROUPS, type NewsFeedFormat, type NewsFeedTopicGroup } from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { NewsFeedTopicCard } from './NewsSubscriptionStreamCards'

interface Props {
  groups: readonly NewsFeedTopicGroup[]
  groupFilter: string
  onGroupFilterChange: (id: string) => void
  query: string
  onQueryChange: (value: string) => void
  format: NewsFeedFormat
  copiedKey: string
  onCopy: (value: string, key: string) => void
  resolveUrl: (path: string) => string
}

/** 主题流区：分组页签 + 关键词过滤 + 44 个主题流卡片。 */
export function NewsSubscriptionTopics({
  groups,
  groupFilter,
  onGroupFilterChange,
  query,
  onQueryChange,
  format,
  copiedKey,
  onCopy,
  resolveUrl,
}: Props) {
  return (
    <section aria-label="主题流" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-body font-semibold tracking-tight text-foreground">主题流</h2>
          <p className="text-caption text-muted-foreground">
            按公司与模型、技术方向、内容类型追踪 {NEWS_TOPIC_GROUPS.reduce((sum, g) => sum + g.topics.length, 0)} 个主题
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="主题分组" className="flex flex-wrap items-center gap-1">
            {[{ id: 'all', label: '全部' }, ...NEWS_TOPIC_GROUPS].map((group) => {
              const active = groupFilter === group.id
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onGroupFilterChange(group.id)}
                  className={cn(
                    'shrink-0 rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                    active
                      ? 'bg-foreground text-background shadow-sm'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {group.label}
                </button>
              )
            })}
          </div>
          <label className="relative inline-flex items-center">
            <Search
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="搜索主题 / slug"
              aria-label="搜索主题流"
              className="h-8 w-44 rounded-md bg-card pl-8 pr-3 text-caption text-foreground shadow-sm outline-none placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-line-focus"
            />
          </label>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-5 py-10 text-center shadow-sm">
          <p className="text-body-sm text-muted-foreground">没有匹配“{query.trim()}”的主题流</p>
          <button
            type="button"
            onClick={() => {
              onQueryChange('')
              onGroupFilterChange('all')
            }}
            className="text-caption font-medium text-primary hover:underline"
          >
            清空搜索
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.id} className="space-y-2">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h3 className="text-body-sm font-semibold text-foreground">{group.label}</h3>
                <span className="text-caption text-muted-foreground">{group.description}</span>
                <span className="ml-auto text-caption tabular-nums text-muted-foreground">
                  {group.topics.length} 个主题流
                </span>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-2">
                {group.topics.map((topic) => (
                  <NewsFeedTopicCard
                    key={topic.slug}
                    topic={topic}
                    format={format}
                    copiedKey={copiedKey}
                    onCopy={onCopy}
                    resolveUrl={resolveUrl}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
