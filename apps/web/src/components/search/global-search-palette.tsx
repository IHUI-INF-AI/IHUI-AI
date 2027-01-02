// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 全局快捷检索（Ctrl/Cmd + Shift + K）。
 *
 * 对照程序 SAG Wiki 的 0.2.x 有「任意界面唤起、直接搜本地知识库」的入口，
 * 本仓此前只有 /sag2 一个页面 —— 用户想知道「公司文档里有没有提过这件事」
 * 必须先想到去那个页面。本组件把这件事降到一次按键。
 *
 * 设计取舍：
 * - 只调 `/sag2/search`（离线 BM25，零模型、零延迟），**不调**多跳检索：
 *   快捷键场景要的是「立刻看到在哪」，深度多跳留给页面里的显式操作；
 * - 命中高亮由后端下发字符区间，前端只做渲染 —— 前端自己再算一遍必然与
 *   后端的 casefold 口径漂移；
 * - 无结果时显示后端给的真实原因（索引为空 / 词元无命中），不显示「暂无数据」
 *   这种把两种世界糊在一起的话。
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { sag2Search, type Sag2SearchItem } from '@/api/sag2-lexical'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { OPEN_KNOWLEDGE_SEARCH_EVENT } from '@/lib/shortcut-events'
import { Highlighted } from './highlighted'
import { Button, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useFocusOnArrival } from '@/hooks/use-focus-on-arrival'
import { workspacePortalHost } from '@/lib/workspace-fixed-layer'
/** 层栈 id(见 @/lib/overlay-stack):本弹层的 Esc 只在栈顶时消费 */
const GLOBAL_SEARCH_OVERLAY_ID = 'global-search-palette'

const OVERLAY_CLASS =
  'fixed inset-0 z-popover flex items-start justify-center bg-foreground/25 p-4 pt-[min(12vh,12%)]'

const PANEL_CLASS =
  'flex max-h-full min-h-0 w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line-container bg-background shadow-elevation-xl'

const ROW_CLASS = 'flex cursor-pointer flex-col gap-1 rounded-md text-left transition-colors'

type ExtFilter = 'all' | 'text' | 'office'

const EXT_PRESETS: Record<ExtFilter, string[] | undefined> = {
  all: undefined,
  text: ['.md', '.txt', '.rst', '.log'],
  office: ['.pdf', '.docx', '.xlsx', '.epub', '.html'],
}

export function GlobalSearchPalette({ initialOpen = false }: { initialOpen?: boolean } = {}) {
  const t = useTranslations('sag2Lexical')
  const router = useRouter()
  const [open, setOpen] = useState(initialOpen)
  const [query, setQuery] = useState('')
  const [ext, setExt] = useState<ExtFilter>('all')
  const [items, setItems] = useState<Sag2SearchItem[]>([])
  const [total, setTotal] = useState(0)
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)

  // 快捷键：Ctrl/Cmd+Shift+K 切换(由全局快捷键注册表派发自定义事件，面板不再自己
  // 监听裸 Ctrl+K，避免与命令面板同键双开)；打开时 Esc 关闭(与项目其它遮罩一致)。
  // Esc 只在层栈顶时消费：与其它浮层同开时，一次 Esc 只退最上面那层，不再把全部层一起关掉。
  useEffect(() => {
    const onOpenEvent = () => setOpen((value) => !value)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!isTopOverlay(GLOBAL_SEARCH_OVERLAY_ID)) return
        setOpen(false)
      }
    }
    window.addEventListener(OPEN_KNOWLEDGE_SEARCH_EVENT, onOpenEvent)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener(OPEN_KNOWLEDGE_SEARCH_EVENT, onOpenEvent)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // 层栈注册：打开时入栈，关闭/卸载时出栈（顺序与 push/pop 严格配对）。
  useEffect(() => {
    if (!open) return
    pushOverlay(GLOBAL_SEARCH_OVERLAY_ID)
    return () => popOverlay(GLOBAL_SEARCH_OVERLAY_ID)
  }, [open])

  useFocusOnArrival(inputRef, open)

  // 关掉时清空，避免下次打开还挂着上一次的旧结果（旧结果配新输入最误导）。
  useEffect(() => {
    if (open) return
    setQuery('')
    setItems([])
    setTotal(0)
    setError('')
    setActive(0)
  }, [open])

  // 防抖检索：输入停顿 220ms 才发请求，连打不刷屏。
  useEffect(() => {
    if (!open) return
    const trimmed = query.trim()
    if (!trimmed) {
      setItems([])
      setTotal(0)
      setError('')
      return
    }
    let cancelled = false
    setBusy(true)
    const timer = window.setTimeout(() => {
      const filters = EXT_PRESETS[ext] ? { ext: EXT_PRESETS[ext] } : undefined
      sag2Search(trimmed, 1, 20, { filters, highlight: true })
        .then((result) => {
          if (cancelled) return
          setItems(result.items ?? [])
          setTotal(result.total_files ?? 0)
          setError('')
          setActive(0)
        })
        .catch((e: unknown) => {
          if (cancelled) return
          setItems([])
          setTotal(0)
          setError(toUserFriendlyMessage(e))
        })
        .finally(() => {
          if (!cancelled) setBusy(false)
        })
    }, 220)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, ext, open])

  const go = useCallback(
    (item?: Sag2SearchItem) => {
      const target = item ?? items[active]
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      if (target) params.set('path', target.path)
      setOpen(false)
      router.push(`/sag2${params.toString() ? `?${params.toString()}` : ''}`)
    },
    [active, items, query, router],
  )

  const onPanelKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((value) => (items.length ? (value + 1) % items.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((value) => (items.length ? (value - 1 + items.length) % items.length : 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      go()
    }
  }

  if (!open || typeof document === 'undefined') return null

  const emptyHint = error ? error : busy ? t('loading') : total === 0 ? t('globalSearchEmpty') : ''

  const overlay = (
    <TapTarget asChild><div
      data-workspace-modal="true"
      className={OVERLAY_CLASS}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setOpen(false)
      }}
    >
      {/* 焦点始终在面板内的输入框，箭头/回车属于「漫游焦点」导航（combobox 模式）：
          role=dialog 无法加 tabIndex，键盘事件只能挂在面板上，故按交互容器放行。 */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        className={PANEL_CLASS}
        role="dialog"
        aria-modal="true"
        aria-label={t('globalSearchTitle')}
        onKeyDown={onPanelKey}
      >
        <div className="flex shrink-0 items-center gap-2 px-4 py-2">
          {/* 统一搜索框走内联形态（不传面板模式），自带放大镜与清空按钮，
              不会叠第二层弹窗；键盘导航仍由面板统一处理。 */}
          <SearchInput
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('globalSearchPlaceholder')}
            aria-label={t('globalSearchPlaceholder')}
            variant="bare"
            wrapperClassName="min-w-0 flex-1"
          />
          <kbd className="shrink-0 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 px-4 py-2">
          {(['all', 'text', 'office'] as ExtFilter[]).map((key) => (
            <Button variant="ghost" size="auto" padX="2" padY="0.5"
              key={key}
              type="button"
              onClick={() => setExt(key)}
              className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (`font-[weight:inherit] rounded-md .5 text-label transition-colors ${ ext === key ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted' }`)}
            >
              {t(`filter_${key}` as 'filter_all')}
            </Button>
          ))}
          <span className="font-[weight:inherit] ml-auto text-label text-muted-foreground">
            {busy ? t('loading') : `${total}`}
          </span>
        </div>

        <div
          className="max-h-[52vh] min-h-0 flex-1 overflow-y-auto p-2"
          role="listbox"
          aria-label={t('globalSearchTitle')}
        >
          {emptyHint ? (
            <p className="font-[weight:inherit] px-3 py-6 text-center text-body text-muted-foreground">
              {emptyHint}
            </p>
          ) : (
            items.map((item, index) => (
              <Button
                variant="ghost"
                size="auto"
                key={item.path}
                type="button"
                role="option"
                aria-selected={index === active}
                tabIndex={-1}
                onMouseEnter={() => setActive(index)}
                onClick={() => go(item)}
                padX="3"
                padY="2.5"
                className={`${ROW_CLASS} w-full font-normal hover:text-inherit ${
                  index === active ? 'bg-muted hover:bg-muted' : 'hover:bg-muted/60'
                }`}
              >
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-body font-medium text-foreground">
                    {item.title || item.path}
                  </span>
                  <span className="ml-auto shrink-0 text-size-caption text-muted-foreground">
                    {item.bm25.toFixed(2)}
                  </span>
                </div>
                <p className="font-[weight:inherit] line-clamp-2 text-label leading-relaxed text-muted-foreground">
                  <Highlighted text={item.snippet} spans={item.highlights} />
                </p>
                <p className="truncate text-size-caption text-muted-foreground">{item.path}</p>
              </Button>
            ))
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3 px-4 py-2 text-size-caption text-muted-foreground">
          <span>{t('globalSearchHint')}</span>
          <span className="ml-auto">{t('modelCalls')}: 0</span>
        </div>
      </div>
    </div></TapTarget>
  )

  // 快捷检索挂载在 (main) 布局、工作区卡片之外；portal 进卡片后 fixed inset-0 以卡片为包含块，
  // 遮罩与面板不再盖住 AI 面板/标签栏。找不到卡片(非工作区/独立渲染)时维持原整窗渲染。
  const host = workspacePortalHost()
  return host && host !== document.body ? createPortal(overlay, host) : overlay
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
