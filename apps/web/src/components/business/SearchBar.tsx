// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 搜索框(业务壳):全项目搜索交互只有一套 —— 唯一 SearchInput 的顶部下滑面板,
// 历史 / 热门 / 联想三段落在这个面板的 panelExtra 里(2026-12-18 收编,原独立 PortalPanel 下拉已删除)。
// 本文件只保留业务语义:value 过滤、提交去重(IME 组合期与 120ms)、历史持久化归属。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { SearchInput } from '@ihui/ui-react'
import { useSearchHistory } from '@/hooks/use-search-history'
import { useSearchPopular } from '@/hooks/use-search-popular'
import { HistorySection, PopularSection, SuggestionsSection } from './search-suggestions'

interface SearchBarProps {
  placeholder?: string
  onSearch?: (value: string) => void
  suggestions?: string[]
  history?: string[]
  onHistoryClick?: (item: string) => void
  onClearHistory?: () => void
  className?: string
  /** 面板首次打开即聚焦输入框 */
  focusOnMount?: boolean
  /** 面板开合(受控,可选):顶栏按钮这类外部入口用它控制同一个面板 */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** 不渲染页面内触发条,只留面板(外部按钮已提供入口) */
  hideTrigger?: boolean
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
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: SearchBarProps) {
  const t = useTranslations('common')
  const resolvedPlaceholder = placeholder ?? t('searchPlaceholder')
  const [value, setValue] = React.useState('')
  const [innerOpen, setInnerOpen] = React.useState(false)
  const open = openProp ?? innerOpen
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) setInnerOpen(next)
      onOpenChange?.(next)
    },
    [openProp, onOpenChange],
  )
  const lastSubmitAtRef = React.useRef(0)

  // 历史记录两种模式互斥:外层传 history 由外层持久化;未传则 hook 自管 localStorage。
  const isStandalone = historyProp === undefined
  const hookHistory = useSearchHistory()
  const history = isStandalone ? hookHistory.history : historyProp

  const submitSearch = () => {
    if (pickedByKeyRef.current) {
      pickedByKeyRef.current = false
      return
    }
    const trimmed = value.trim()
    if (!trimmed) return
    // RNW 的 onSubmitEditing 与原生 form submit 可能各来一次,去重避免重复写历史/触发两次搜索
    const now = Date.now()
    if (now - lastSubmitAtRef.current < 120) return
    lastSubmitAtRef.current = now
    if (isStandalone) hookHistory.addHistory(trimmed)
    onSearch?.(trimmed)
    setOpen(false)
  }

  const filteredSuggestions = React.useMemo(
    () =>
      value
        ? suggestions.filter((s) => s.toLowerCase().includes(value.toLowerCase())).slice(0, 8)
        : [],
    [value, suggestions],
  )

  const popular = useSearchPopular()
  // 方向键选中的词:面板底部的「↑↓ 选择」提示必须真能按,不能只是画在卡片上
  const [activeItem, setActiveItem] = React.useState<string>('')
  // 键盘选词与输入框 Enter 提交是同一个键:选词后要拦住紧接着的 submit
  const pickedByKeyRef = React.useRef(false)
  const handleHistoryItemClick = (item: string) => {
    if (isStandalone) hookHistory.addHistory(item)
    else onHistoryClick?.(item)
    setValue(item)
    setOpen(false)
  }
  const handleSuggestionItemClick = (item: string) => {
    setValue(item)
    if (isStandalone) hookHistory.addHistory(item)
    onSearch?.(item)
    setOpen(false)
  }
  const handlePopularItemClick = (item: string) => {
    setValue(item)
    if (isStandalone) hookHistory.addHistory(item)
    onSearch?.(item)
    setOpen(false)
  }

  // 三段按"有内容"显示,空容器不出;静默态(无输入)给历史 + 热门,有输入给联想。
  // 当前可见词条(方向键在"看得见的这一份"里走,顺序与视觉一致)
  const flatItems = value ? filteredSuggestions : [...history, ...popular]
  const pickByKey = (item: string) => {
    pickedByKeyRef.current = true
    setValue(item)
    if (isStandalone) hookHistory.addHistory(item)
    onSearch?.(item)
    setOpen(false)
    setActiveItem('')
  }
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (flatItems.length === 0) return
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const current = flatItems.indexOf(activeItem)
      const nextIndex =
        current === -1
          ? step === 1
            ? 0
            : flatItems.length - 1
          : (current + step + flatItems.length) % flatItems.length
      setActiveItem(flatItems[nextIndex] ?? '')
      return
    }
    if (event.key === 'Enter' && activeItem) {
      event.preventDefault()
      pickByKey(activeItem)
    }
  }

  // 外层 w-full 必须写:panelExtra 落在 react-native-web 的面板里,裸 div 会被收缩成内容宽。
  const panelExtra = (
    <div className="flex max-h-[52vh] w-full flex-col gap-1 overflow-y-auto pr-0.5">
      {value ? (
        <SuggestionsSection
          items={filteredSuggestions}
          onItemClick={handleSuggestionItemClick}
          activeItem={activeItem}
        />
      ) : (
        <>
          <HistorySection
            items={history}
            onItemClick={handleHistoryItemClick}
            activeItem={activeItem}
            {...(onClearHistory ? { onClear: onClearHistory } : {})}
          />
          <PopularSection
            items={popular}
            onItemClick={handlePopularItemClick}
            activeItem={activeItem}
          />
        </>
      )}
    </div>
  )

  return (
    <div className={cn('w-full', className)}>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          submitSearch()
        }}
      >
        <SearchInput
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setActiveItem('')
          }}
          onSubmit={submitSearch}
          onKeyDown={handleKeyDown}
          placeholder={resolvedPlaceholder}
          focusOnMount={focusOnMount}
          wrapperClassName="w-full"
          open={open}
          onOpenChange={setOpen}
          hideTrigger={hideTrigger}
          panelExtra={panelExtra}
        />
      </form>
    </div>
  )
}
