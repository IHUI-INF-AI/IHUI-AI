// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 2026-07-28 立:SearchBar 三段式搜索面板的三段子组件(历史/热门/联想)。
// 拆分原因:SearchBar.tsx 已在用户反馈中修复 2 次(input 时序 / Enter IME / 空容器),
//          把每段 UI 收敛到独立组件后,SearchBar 主文件聚焦"聚焦态 + 段拼接 + 提交",
//          后续每段改样式 / 替换数据源不影响主流程。
// 视觉规则遵循 AGENTS.md §4:段与段之间不画线(既无单边 border-t,也无背景色发丝线),
// 靠「分组标题 + 留白」区分;分组的可访问性语义由 <Section> 的 role="group" + aria-label 承载。
// 段间节奏由**消费方的面板容器**(`space-y-*`)承担,本文件不导出任何占位空 div
// (§4 给的替代正是 space-y-*/背景对比;spacer 节点为存在而存在,且要求父级知道每段的空态策略)。

import * as React from 'react'
import Link from 'next/link'
import { Clock, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, TapTarget } from '@ihui/ui-react'

/** 历史段最多铺几行:存储上限是 10 条,10 条全显会把面板撑到 612px 高(实测),
 *  一张"小弹窗"不该是一堵墙。超出部分在段头给「全部 N 条」入口,
 *  键盘方向键也只走看得见的这几条(SearchBar 用同一常量切片,两边不能各算一份)。 */
export const HISTORY_VISIBLE_MAX = 6

interface SectionProps {
  label: string
  /** 段标题右侧操作(例如"清除全部") */
  action?: React.ReactNode
  children: React.ReactNode
}

/** 行项外观:方向键选中(active)与 hover 同一视觉,键盘/鼠标不两套 */
function itemClass(active: boolean): string {
  return [
    'flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-[14px] transition-colors',
    active ? 'bg-accent text-foreground' : 'text-foreground/90 hover:bg-accent/70',
  ].join(' ')
}

function Section({ label, action, children }: SectionProps) {
  // -mx-2:把整段向两侧各探出 8px,段内再统一 px-2 补回 —— 段标题、行图标与面板输入行的放大镜
  // 落在同一条左对齐线上,而 hover 底色可以一直铺到离卡片边 8px 处(2026-12-19 美化对齐)。
  return (
    <div role="group" aria-label={label} className="-mx-2">
      <div className="flex items-center justify-between px-2 pb-1 pt-2">
        <span className="text-size-caption font-medium tracking-wide text-muted-foreground/80">
          {label}
        </span>
        {action}
      </div>
      {children}
    </div>
  )
}

interface HistorySectionProps {
  items: string[]
  onItemClick: (item: string) => void
  onClear?: () => void
  /** 点「全部 N 条」前的收尾(面板得先关,否则新页面被遮罩盖住) */
  onMoreClick?: () => void
  /** 方向键选中的词(与列表同一份 key) */
  activeItem?: string
}

/** 历史记录段(只在 !value 时显示) */
export function HistorySection({
  items,
  onItemClick,
  onClear,
  onMoreClick,
  activeItem,
}: HistorySectionProps) {
  const t = useTranslations('common')
  if (items.length === 0) return null
  const shown = items.slice(0, HISTORY_VISIBLE_MAX)
  const hiddenCount = items.length - shown.length
  const more =
    hiddenCount > 0 ? (
      <Link
        href="/search/history"
        {...(onMoreClick ? { onClick: onMoreClick } : {})}
        className="-m-1 rounded p-1 text-size-caption text-muted-foreground transition-colors hover:text-foreground"
      >
        全部 {items.length} 条
      </Link>
    ) : null
  const clearButton =
    onClear !== undefined ? (
      <button
        type="button"
        onClick={onClear}
        // 「清空」是不可撤销的破坏动作:热区放大到 24 高(p-1 配 -m-1 不挪位置),
        // hover 变红与左侧「全部 N 条」拉开,别让两个灰字挨着看不清点的是哪个。
        className="-m-1 rounded-md p-1 text-size-caption text-muted-foreground transition-colors hover:text-destructive"
      >
        {t('clear')}
      </button>
    ) : null
  const action =
    more || clearButton ? (
      <div className="flex items-center gap-2.5">
        {more}
        {clearButton}
      </div>
    ) : undefined
  return (
    <Section label={t('searchHistory')} {...(action ? { action } : {})}>
      {shown.map((item) => (
        <TapTarget
          key={item}
          type="button"
          onClick={() => onItemClick(item)}
          className={itemClass(activeItem === item)}
          {...(activeItem === item ? ({ 'data-search-active': '' } as object) : null)}
        >
          <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{item}</span>
        </TapTarget>
      ))}
    </Section>
  )
}

interface PopularSectionProps {
  items: string[]
  onItemClick: (item: string) => void
  /** 方向键选中的词(与列表同一份 key) */
  activeItem?: string
}

// 2026-07-28 注:热门段标签"热门搜索"暂硬编码,等 i18n subagent 补
// search.popularSearches 后再切到 useTranslations('search')('popularSearches')。
// 当前不允许修改 i18n JSON 文件(任务约束),next-intl 缺 key 会 throw。
const POPULAR_LABEL = '热门搜索'

/** 热门搜索段(只在 !value 时显示)。
 *  词条走共享 Button(secondary/xs,28 高小标签)流式换行:热门是多条短词,做成一行行小标签
 *  比「两列带橙色火焰图标的清单」轻一档,也和全站按钮同源(2026-12-19 精简美化)。 */
export function PopularSection({ items, onItemClick, activeItem }: PopularSectionProps) {
  if (items.length === 0) return null
  return (
    <Section label={POPULAR_LABEL}>
      <div className="flex flex-wrap gap-1.5 px-2">
        {items.map((item) => (
          <Button
            key={item}
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => onItemClick(item)}
            className={[
              // hover/active 各取一档可辨的底色:亮档 secondary(#f5f5f5)→ muted(#ebebeb),暗档 muted→ accent(#303030)
              'max-w-full hover:bg-muted dark:hover:bg-accent',
              activeItem === item ? 'bg-muted text-foreground dark:bg-accent' : '',
            ].join(' ')}
            {...(activeItem === item ? ({ 'data-search-active': '' } as object) : null)}
          >
            <span className="truncate">{item}</span>
          </Button>
        ))}
      </div>
    </Section>
  )
}

interface EmptyHintProps {
  children: React.ReactNode
}

/** 空态:一段里一个可点的词都没有时,面板会只剩输入行 —— 看着像坏了。
 *  这里给一行说明,顺带告诉用户"还能直接回车搜"(2026-12-18 补)。 */
export function EmptyHint({ children }: EmptyHintProps) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 px-0 py-3 text-[13px] leading-relaxed text-muted-foreground"
    >
      <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}

/** 热门去重:历史里已有的词不再在热门里重复一遍(同一张卡片上「时钟 + 火焰」各列一次,
 *  用户会当成两个不同入口)。判据保持纯函数,便于单测钉住。 */
export function dedupePopular(history: readonly string[], popular: readonly string[]): string[] {
  const seen = new Set(history)
  return popular.filter((item) => !seen.has(item))
}

/** 面板底部提示只写此刻真按得动的键:一个可点的词都没有时,↑↓ 按了也没有任何反应。 */
export function panelHintFor(rowCount: number): string {
  return rowCount > 0 ? '↑↓ 选择 · Enter 搜索 · Esc 关闭' : 'Enter 搜索 · Esc 关闭'
}

interface SuggestionsSectionProps {
  items: string[]
  onItemClick: (item: string) => void
  /** 方向键选中的词(与列表同一份 key) */
  activeItem?: string
}

/** 联想建议段(只在 value 时显示,value 已作为过滤条件传入;无标题,紧凑 UX) */ export function SuggestionsSection({
  items,
  onItemClick,
  activeItem,
}: SuggestionsSectionProps) {
  if (items.length === 0) return null
  return (
    <div>
      {items.map((item) => (
        <TapTarget
          key={item}
          type="button"
          onClick={() => onItemClick(item)}
          className={itemClass(activeItem === item)}
          {...(activeItem === item ? ({ 'data-search-active': '' } as object) : null)}
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{item}</span>
        </TapTarget>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
