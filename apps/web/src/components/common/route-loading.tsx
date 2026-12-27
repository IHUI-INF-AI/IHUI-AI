// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'

/** 路由加载骨架统一外壳：后台页面默认带内边距，个别页面可覆盖。 */
export function RouteLoadingPage({
  children,
  className = 'space-y-4 p-3',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={className}>{children}</div>
}

/** 页面标题 + 副标题骨架。 */
export function RouteLoadingHeader({
  titleClass = 'w-40',
  subtitleClass = 'w-64',
  titleHeight = 'h-8',
}: {
  titleClass?: string
  subtitleClass?: string
  titleHeight?: string
}) {
  return (
    <div className="space-y-2">
      <div className={`skeleton ${titleHeight} ${titleClass} rounded`} />
      <div className={`skeleton h-4 ${subtitleClass} rounded-xs`} />
    </div>
  )
}

/** 顶部筛选条：N 个胶囊 + 可选搜索框占位。 */
export function RouteLoadingFilterBar({
  count = 3,
  chipClass = 'w-20',
  withSearch = true,
}: {
  count?: number
  chipClass?: string
  withSearch?: boolean
}) {
  return (
    <div className="flex gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`skeleton h-9 ${chipClass} rounded`} />
      ))}
      {withSearch ? <div className="skeleton h-9 flex-1 rounded" /> : null}
    </div>
  )
}

type CardFooterVariant = 'none' | 'tags' | 'smallTags' | 'meta'

/** 卡片网格骨架：支持封面图/头像两种头图形态，以及标签/元信息两种底栏。 */
export function RouteLoadingCardGrid({
  count = 6,
  columns = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3',
  cardClass = 'space-y-3 rounded-xl p-3',
  mediaClass,
  avatarClass,
  avatarTitleClass = 'w-28',
  avatarSubtitleClass = 'w-20',
  avatarTrailingClass,
  titleClass = 'w-3/4',
  lines = 1,
  footer = 'meta',
  tagCount = 2,
}: {
  count?: number
  columns?: string
  cardClass?: string
  mediaClass?: string
  avatarClass?: string
  avatarTitleClass?: string
  avatarSubtitleClass?: string
  avatarTrailingClass?: string
  titleClass?: string
  lines?: number
  footer?: CardFooterVariant
  tagCount?: number
}) {
  return (
    <div className={columns}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={cardClass}>
          {mediaClass ? <div className={`skeleton ${mediaClass}`} /> : null}
          {avatarClass ? (
            <div className="flex items-center gap-3">
              <div className={`skeleton ${avatarClass}`} />
              <div className="flex-1 space-y-1">
                <div className={`skeleton h-5 ${avatarTitleClass} rounded`} />
                <div className={`skeleton h-4 ${avatarSubtitleClass} rounded-xs`} />
              </div>
              {avatarTrailingClass ? (
                <div className={`skeleton ${avatarTrailingClass}`} />
              ) : null}
            </div>
          ) : null}
          {titleClass ? <div className={`skeleton h-5 ${titleClass} rounded`} /> : null}
          {Array.from({ length: lines }).map((_, j) => (
            <div
              key={j}
              className={`skeleton h-4 ${j === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full'} rounded-xs`}
            />
          ))}
          {footer === 'tags' ? (
            <div className="flex gap-2">
              {Array.from({ length: tagCount }).map((_, j) => (
                <div key={j} className="skeleton h-6 w-16 rounded" />
              ))}
            </div>
          ) : null}
          {footer === 'meta' ? (
            <div className="flex gap-3">
              {Array.from({ length: tagCount }).map((_, j) => (
                <div
                  key={j}
                  className={`skeleton h-4 ${j === 0 ? 'w-20' : 'w-24'} rounded-xs`}
                />
              ))}
            </div>
          ) : null}
          {footer === 'smallTags' ? (
            <div className="flex gap-2">
              {Array.from({ length: tagCount }).map((_, j) => (
                <div key={j} className="skeleton h-4 w-16 rounded-xs" />
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}
