// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 2026-07-28 升级:三段式搜索面板(历史/热门/联想),对齐 VS Code / Cursor 搜索面板 UX。
// 三段由 ./search-suggestions 子组件渲染,本文件聚焦:
//   1) input 聚焦态 + 外部点击关闭
//   2) value 过滤(联想段)
//   3) 提交(Enter + form submit,绕过中文 IME composition)
//   4) 三段按"有内容"决定是否显示,避免空容器
// 保留全部 props 不变(对 TagsView 契约零破坏)。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { SearchInput } from '@ihui/ui-react'
import { useSearchHistory } from '@/hooks/use-search-history'
import { useSearchPopular } from '@/hooks/use-search-popular'
// 2026-09-15 治理:定位/portal/外点关闭统一收敛到 PortalPanel(此前 absolute 就地渲染,
// 会被 overflow-hidden 祖先裁剪)。
import { PortalPanel } from '@/components/feedback/portal-panel'
import { HistorySection, PopularSection, SuggestionsSection } from './search-suggestions'

interface SearchBarProps {
  placeholder?: string
  onSearch?: (value: string) => void
  suggestions?: string[]
  history?: string[]
  onHistoryClick?: (item: string) => void
  onClearHistory?: () => void
  className?: string
  /** 挂载后自动聚焦输入框(用 ref+effect 实现,避免 jsx-a11y/no-autofocus 警告) */
  focusOnMount?: boolean
}

export function SearchBar({
  placeholder,
  onSearch,
  suggestions = [],
  history: historyProp,
  onHistoryClick,
  onClearHistory,
  className,
  focusOnMount = false,
}: SearchBarProps) {
  const t = useTranslations('common')
  const resolvedPlaceholder = placeholder ?? t('searchPlaceholder')
  const [value, setValue] = React.useState('')
  const [focused, setFocused] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const lastSubmitAtRef = React.useRef(0)

  // 2026-07-28 注:历史记录支持两种模式 ——
  //   1) 外层传 `history` prop(TagsView 场景):以 prop 为准,外层负责持久化
  //   2) 未传 prop:用 hook 内部状态,hook 自管 localStorage(独立消费场景)
  // 两种模式互斥,避免重复写 localStorage 引发竞态。
  const isStandalone = historyProp === undefined
  const hookHistory = useSearchHistory()
  const history = isStandalone ? hookHistory.history : historyProp

  // 2026-09-15 治理:外点关闭改由 PortalPanel onClose 统一提供(原 2026-07-28 的
  // focused gate + document mousedown/touchstart 监听已删除,面板 portal 到 body 后
  // 仍以 containerRef 为锚点,面板内部点击被自动排除)。
  // PortalPanel 面板与输入框同宽(原 w-full)需同步锚点宽度。
  const [anchorWidth, setAnchorWidth] = React.useState(0)

  // 2026-12-18:全项目统一搜索框。本组件直接消费唯一共享 SearchInput(@ihui/ui-react 转出的
  // 共享实现 Web 适配壳),Enter 提交、IME 组合期保护、明暗 token 均由统一组件处理。
  const submitSearch = () => {
    const trimmed = value.trim()
    if (!trimmed) return
    // RNW 的 onSubmitEditing 与原生 form submit 可能各来一次,去重避免重复写入历史/触发两次搜索
    const now = Date.now()
    if (now - lastSubmitAtRef.current < 120) return
    lastSubmitAtRef.current = now
    if (isStandalone) hookHistory.addHistory(trimmed)
    onSearch?.(trimmed)
    setFocused(false)
  }

  // 2026-07-28 修复(用户反馈"没有历史搜索记录时还显示一个空容器"):
  // 把"是否有可显示内容"作为唯一条件,过滤结果提前到 useMemo 复用。
  const filteredSuggestions = React.useMemo(
    () =>
      value
        ? suggestions.filter((s) => s.toLowerCase().includes(value.toLowerCase())).slice(0, 8)
        : [],
    [value, suggestions],
  )

  // 2026-07-28 升级:三段式面板的"是否有内容"汇总 ——
  //   联想段(value):有匹配建议
  //   静默段(!value):有历史 或 有热门
  const popular = useSearchPopular()
  const hasSilentSection = !value && (history.length > 0 || popular.length > 0)
  const hasQuerySection = value.length > 0 && filteredSuggestions.length > 0
  const showDropdown = focused && (hasSilentSection || hasQuerySection)

  React.useLayoutEffect(() => {
    if (!showDropdown) return
    const el = containerRef.current
    if (!el) return
    const sync = () => setAnchorWidth(el.offsetWidth)
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => ro.disconnect()
  }, [showDropdown])

  // 2026-07-28 注:点击历史项触发外层 onHistoryClick(由外层写持久化);
  // standalone 模式下额外写 hook 内部状态。
  const handleHistoryItemClick = (item: string) => {
    if (isStandalone) {
      hookHistory.addHistory(item)
    } else {
      onHistoryClick?.(item)
    }
    setValue(item)
    setFocused(false)
  }

  // 2026-07-28 注:联想段点击 — 直接填值 + 触发搜索(对齐原行为)。
  const handleSuggestionItemClick = (item: string) => {
    setValue(item)
    if (isStandalone) hookHistory.addHistory(item)
    onSearch?.(item)
    setFocused(false)
  }

  // 2026-07-28 注:热门段点击 — 填值 + 触发搜索(参考 VS Code 行为)。
  const handlePopularItemClick = (item: string) => {
    setValue(item)
    if (isStandalone) hookHistory.addHistory(item)
    onSearch?.(item)
    setFocused(false)
  }

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {/* 搜索框本体 = 全项目唯一共享 SearchInput(经 react-native-web),web 不再维护第二套输入井 */}
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          submitSearch()
        }}
      >
        <SearchInput
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onSubmit={submitSearch}
          onFocus={() => setFocused(true)}
          placeholder={resolvedPlaceholder}
          focusOnMount={focusOnMount}
          wrapperClassName="p-1.5"
        />
      </form>
      <PortalPanel
        open={showDropdown}
        anchorRef={containerRef}
        onClose={() => setFocused(false)}
        side="bottom"
        align="start"
        gap={4}
        style={anchorWidth ? { width: anchorWidth } : undefined}
        // 段间节奏:space-y-2 = 0.5rem = 8px(Tailwind 间距档 2,与原 h-2 占位节点同值 ⇒ 视觉零变化);
        // §4 禁分割线的替代正是 space-y-*,故不在段之间插任何线/空 div。
        className="space-y-2 overflow-hidden rounded-xl border border-stroke-strong bg-popover p-1 text-popover-foreground shadow-elevation-md"
      >
        {!value ? (
          <>
            <HistorySection
              items={history}
              onItemClick={handleHistoryItemClick}
              {...(onClearHistory ? { onClear: onClearHistory } : {})}
            />
            <PopularSection items={popular} onItemClick={handlePopularItemClick} />
          </>
        ) : (
          <SuggestionsSection items={filteredSuggestions} onItemClick={handleSuggestionItemClick} />
        )}
      </PortalPanel>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
