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
import { SearchInput } from '@ihui/ui-react/search-input'
import { useSearchHistory } from '@/hooks/use-search-history'
import { useSearchPopular } from '@/hooks/use-search-popular'
import {
  HistorySection,
  PopularSection,
  SuggestionsSection,
  EmptyHint,
  HISTORY_VISIBLE_MAX,
  dedupePopular,
  panelHintFor,
} from './search-suggestions'

interface SearchPanelProps {
  placeholder?: string
  /** 外部查询词(如地址栏 q):带词直达或前进/后退时回显到输入框,不覆盖用户正在输入的内容 */
  query?: string
  onSearch?: (value: string) => void
  suggestions?: string[]
  history?: string[]
  /** 热门词(不传走 useSearchPopular 的硬编码基线;注入只为页面复用同一份数据/可测) */
  popular?: string[]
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

export function SearchPanel({
  placeholder,
  query,
  onSearch,
  suggestions = [],
  history: historyProp,
  popular: popularProp,
  onHistoryClick,
  onClearHistory,
  className,
  focusOnMount = false,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: SearchPanelProps) {
  const t = useTranslations('common')
  const resolvedPlaceholder = placeholder ?? t('searchPlaceholder')
  const [value, setValue] = React.useState(query ?? '')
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

  const popularFromHook = useSearchPopular()
  const popular = popularProp ?? popularFromHook
  // 方向键选中的词:面板底部的「↑↓ 选择」提示必须真能按,不能只是画在卡片上
  const [activeItem, setActiveItem] = React.useState<string>('')
  // 地址栏 q 变化(带词直达、浏览器前进/后退)时回显；用户输入不会改 query,因此不会被覆盖。
  React.useEffect(() => {
    if (query === undefined) return
    setValue(query)
    setActiveItem('')
  }, [query])
  // 高亮移出可视区时把那一行滚回来 —— 历史 + 热门最多 16 条,卡片只有 52vh,
  // 光让高亮跑、不跟滚动,走到下半屏就"选中了但看不见"(2026-12-18 补)。
  const panelBodyRef = React.useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    if (!activeItem) return
    // 高亮行由它自带的 data-search-active 认领(热门标签是共享 Button,高亮底色不再等于 .bg-accent)
    panelBodyRef.current
      ?.querySelector('[data-search-active], .bg-accent')
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeItem])
  // 键盘选词与输入框 Enter 提交是同一个键:选词后要拦住紧接着的 submit
  const pickedByKeyRef = React.useRef(false)
  // 点词即搜:历史 / 联想 / 热门三个段走同一条路 —— 三段各写一份就是同一件事的第二套实现。
  // standalone 模式下历史没有外部回调,过去只把词填回输入框就关面板,
  // 用户点了"历史里的词"却什么也没搜(2026-12-18 修)。
  const handleHistoryItemClick = (item: string) => {
    setValue(item)
    if (isStandalone) {
      hookHistory.addHistory(item)
      onSearch?.(item)
    } else {
      onHistoryClick?.(item)
    }
    setOpen(false)
  }
  const handlePickItem = (item: string) => {
    setValue(item)
    if (isStandalone) hookHistory.addHistory(item)
    onSearch?.(item)
    setOpen(false)
  }

  // 三段按"有内容"显示,空容器不出;静默态(无输入)给历史 + 热门,有输入给联想。
  // 热门里已经在历史出现过的词不再重复一遍 —— 同一张卡片上"时钟 + 火焰"各列一次,
  // 用户会以为是两个不同入口(2026-12-18 去重)。
  const visiblePopular = React.useMemo(() => dedupePopular(history, popular), [popular, history])
  // 历史段只铺前 6 行(其余收进段头「全部 N 条」),方向键也只能在这 6 行里走:
  // 否则 ↑↓ 会选中一条根本没画在面板上的词(2026-12-18)。
  const visibleHistory = React.useMemo(() => history.slice(0, HISTORY_VISIBLE_MAX), [history])
  // 当前可见词条(方向键在"看得见的这一份"里走,顺序与视觉一致)
  const flatItems = value ? filteredSuggestions : [...visibleHistory, ...visiblePopular]
  const pickByKey = (item: string) => {
    pickedByKeyRef.current = true
    setValue(item)
    if (isStandalone) hookHistory.addHistory(item)
    onSearch?.(item)
    setOpen(false)
    setActiveItem('')
  }
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // 中文/日文输入法组合期的 Enter 是"确认候选字",不是"选中这一行":
    // 不过滤掉的话,用拼音选字时会把高亮项直接搜出去(2026-12-18 补)。
    if ((event.nativeEvent as unknown as { isComposing?: boolean })?.isComposing) return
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
  // 高度上限 420(不再只用 52vh):960 高屏上 52vh=499,加输入行和底栏能把卡片顶到 612px,
  // 那就不是"独立小弹窗"了。420 让整卡封顶在 ~510,与 520 宽一起构成方正的一张卡。
  const panelExtra = (
    <div
      ref={panelBodyRef}
      // no-scrollbar:原生滚动条(宽 17px 的灰槽)会顶破 520 卡片右侧的 16 留白;内容仍可滚轮/方向键滚动
      // overflow-x-clip:段内用 -mx-2 让 hover 底色铺到离卡片边 8px,外探那一截在这里裁平,不产生横向滚动
      className="no-scrollbar flex max-h-[min(52vh,420px)] w-full flex-col gap-1 overflow-x-clip overflow-y-auto"
    >
      {value ? (
        filteredSuggestions.length > 0 ? (
          <SuggestionsSection
            items={filteredSuggestions}
            onItemClick={handlePickItem}
            activeItem={activeItem}
          />
        ) : (
          <EmptyHint>{t('searchNoMatch', { query: value })}</EmptyHint>
        )
      ) : history.length === 0 && visiblePopular.length === 0 ? (
        <EmptyHint>{t('searchEmptyHint')}</EmptyHint>
      ) : (
        <>
          <HistorySection
            items={history}
            onItemClick={handleHistoryItemClick}
            activeItem={activeItem}
            onMoreClick={() => setOpen(false)}
            {...(onClearHistory ? { onClear: onClearHistory } : {})}
          />
          <PopularSection
            items={visiblePopular}
            onItemClick={handlePickItem}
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
          panelHint={panelHintFor(flatItems.length, {
            withNav: t('searchPanelHintNav'),
            submitOnly: t('searchPanelHintSubmit'),
          })}
        />
      </form>
    </div>
  )
}
