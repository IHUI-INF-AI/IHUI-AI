// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loading, Button, Input, InputShellProvider } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { AlertTriangle, Bookmark, Globe, History, Lock } from 'lucide-react'
import {
  useWorkPanelStore,
  normalizeUrl,
  SEARCH_ENGINE_OPTIONS,
  searchEngineUrl,
} from '@/stores/work-panel'
import { dockedBrowserNavigate } from '@/lib/tauri-bridge'
import type { DockBrowserData } from '@/lib/tauri-bridge'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'

export interface WorkPanelAddressFieldProps {
  isReadOnlyPip: boolean
  isDockedMode: boolean
  isSecure: boolean | null
  currentUrl?: string
  isLoading: boolean
  placeholder: string
  bookmarks: DockBrowserData['bookmarks']
  history: DockBrowserData['history']
  searchEngine: string
  onCycleSearchEngine: () => void
  onSuggestOpenChange: (open: boolean) => void
  onSiteInfoOpenChange?: (open: boolean) => void
  onOpenSitePermissions?: () => void
  runDockAction: (action: () => Promise<string | null>) => Promise<void>
}

/**
 * 停靠浏览器地址栏：输入态只由本组件订阅，敲键不触发整块工作面板重渲染。
 * 建议列表按 combobox/listbox/option 语义接线，焦点始终留在输入框，
 * 方向键选择收藏、历史、当前搜索词搜索和切换搜索引擎，Esc 只收起建议不清空输入。
 */
export const WorkPanelAddressField = React.memo(function WorkPanelAddressField({
  isReadOnlyPip,
  isDockedMode,
  isSecure,
  currentUrl = '',
  isLoading,
  placeholder,
  bookmarks,
  history,
  searchEngine,
  onCycleSearchEngine,
  onSuggestOpenChange,
  onSiteInfoOpenChange,
  onOpenSitePermissions,
  runDockAction,
}: WorkPanelAddressFieldProps) {
  const tw = useTranslations('workPanel')
  const addressInput = useWorkPanelStore((s) => s.addressInput)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const baseId = React.useId().replace(/:/g, '')
  const listboxId = `${baseId}-address-suggestions`
  const [focused, setFocused] = React.useState(false)
  const [suggestDismissed, setSuggestDismissed] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(-1)
  const [siteInfoOpen, setSiteInfoOpen] = React.useState(false)
  React.useEffect(() => {
    onSiteInfoOpenChange?.(siteInfoOpen)
  }, [siteInfoOpen, onSiteInfoOpenChange])
  React.useEffect(() => () => onSiteInfoOpenChange?.(false), [onSiteInfoOpenChange])
  const siteOrigin = React.useMemo(() => {
    try {
      const u = new URL(currentUrl)
      if (u.protocol === 'http:' || u.protocol === 'https:') return u.origin
      return u.protocol || ''
    } catch {
      return ''
    }
  }, [currentUrl])
  React.useEffect(() => {
    setSiteInfoOpen(false)
  }, [currentUrl])
  React.useEffect(() => {
    if (!siteInfoOpen) return
    const onDocMouseDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setSiteInfoOpen(false)
    }
    document.addEventListener('mousedown', onDocMouseDown)
    return () => document.removeEventListener('mousedown', onDocMouseDown)
  }, [siteInfoOpen])
  const currentEngine =
    SEARCH_ENGINE_OPTIONS.find((opt) => opt.id === searchEngine) ?? SEARCH_ENGINE_OPTIONS[0]
  const engineLabel = currentEngine?.label ?? 'Bing'
  const engineId = currentEngine?.id ?? 'bing'

  const query = addressInput.trim()
  const queryNorm = query.toLowerCase()
  const suggestItems = React.useMemo(() => {
    const out: Array<{ kind: 'bookmark' | 'history'; url: string; title: string }> = []
    const seen = new Set<string>()
    for (const b of bookmarks) {
      if (out.length >= 8) break
      if (
        queryNorm &&
        !b.title.toLowerCase().includes(queryNorm) &&
        !b.url.toLowerCase().includes(queryNorm)
      ) {
        continue
      }
      if (seen.has(b.url)) continue
      seen.add(b.url)
      out.push({ kind: 'bookmark', url: b.url, title: b.title || b.url })
    }
    for (const h of history) {
      if (out.length >= 8) break
      if (
        queryNorm &&
        !h.title.toLowerCase().includes(queryNorm) &&
        !h.url.toLowerCase().includes(queryNorm)
      ) {
        continue
      }
      if (seen.has(h.url)) continue
      seen.add(h.url)
      out.push({ kind: 'history', url: h.url, title: h.title || h.url })
    }
    return out
  }, [bookmarks, history, queryNorm])

  const hasQuery = query.length > 0
  const optionCount = suggestItems.length + (hasQuery ? 2 : 0)
  const showSuggest =
    isDockedMode && !isReadOnlyPip && focused && !suggestDismissed && optionCount > 0
  const optionId = (index: number) => `${baseId}-address-option-${index}`
  const activeOptionId =
    showSuggest && activeIndex >= 0 && activeIndex < optionCount ? optionId(activeIndex) : undefined

  React.useEffect(() => {
    onSuggestOpenChange(showSuggest)
  }, [showSuggest, onSuggestOpenChange])
  React.useEffect(() => () => onSuggestOpenChange(false), [onSuggestOpenChange])

  React.useEffect(() => {
    setActiveIndex((index) => (index >= optionCount ? -1 : index))
  }, [optionCount])

  React.useEffect(() => {
    if (!activeOptionId) return
    const el = document.getElementById(activeOptionId)
    el?.scrollIntoView?.({ block: 'nearest' })
  }, [activeOptionId])

  const navigateNormalized = React.useCallback(
    (raw: string, forceSearch = false) => {
      if (!raw.trim()) return
      let target = forceSearch ? searchEngineUrl(raw.trim(), engineId) : normalizeUrl(raw, engineId)
      if (!target) return
      if (target.startsWith('/')) {
        try {
          target = new URL(target, window.location.origin).toString()
        } catch {
          return
        }
      }
      setFocused(false)
      setSuggestDismissed(false)
      setActiveIndex(-1)
      inputRef.current?.blur()
      void runDockAction(() => dockedBrowserNavigate(target))
    },
    [engineId, runDockAction],
  )

  const activateOption = React.useCallback(
    (index: number) => {
      if (index < 0 || index >= optionCount) return
      if (index < suggestItems.length) {
        const chosen = suggestItems[index]
        if (chosen) navigateNormalized(chosen.url)
        return
      }
      if (index === suggestItems.length) {
        if (query) navigateNormalized(query, true)
        return
      }
      if (hasQuery) onCycleSearchEngine()
    },
    [hasQuery, navigateNormalized, onCycleSearchEngine, optionCount, query, suggestItems],
  )

  const handleSubmit = React.useCallback(() => {
    // 停靠/画中画监看都是"跟随已有 Browser Hub 会话",地址栏不是导航入口。
    if (isReadOnlyPip) return
    const store = useWorkPanelStore.getState()
    if (!isDockedMode) {
      store.navigate(store.addressInput, 'user')
      return
    }
    navigateNormalized(store.addressInput)
  }, [isDockedMode, isReadOnlyPip, navigateNormalized])

  const handleChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSuggestDismissed(false)
    setActiveIndex(-1)
    useWorkPanelStore.getState().setAddressInput(e.target.value)
  }, [])

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 容器承接地址输入框与建议选项之间的共享键盘导航，选项由输入框通过 aria-activedescendant 虚拟聚焦
    <div
      ref={containerRef}
      className="relative flex min-w-0 flex-1 items-center"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false)
          setSuggestDismissed(false)
          setActiveIndex(-1)
        }
      }}
      onKeyDown={(e) => {
        const target = e.target as HTMLElement | null
        const onOption = Boolean(target?.closest('[data-dock-address-option]'))
        if (e.key === 'Escape' && siteInfoOpen) {
          e.preventDefault()
          e.stopPropagation()
          setSiteInfoOpen(false)
          return
        }
        if (e.key === 'Escape' && showSuggest) {
          e.preventDefault()
          e.stopPropagation()
          setSuggestDismissed(true)
          setActiveIndex(-1)
          inputRef.current?.focus({ preventScroll: true })
          return
        }
        if (!showSuggest && suggestDismissed && optionCount > 0 && e.key === 'ArrowDown') {
          e.preventDefault()
          setSuggestDismissed(false)
          setActiveIndex(0)
          return
        }
        if (!showSuggest || optionCount === 0) return
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setActiveIndex((index) => (index < 0 || index >= optionCount - 1 ? 0 : index + 1))
        } else if (e.key === 'ArrowUp') {
          e.preventDefault()
          setActiveIndex((index) => (index <= 0 ? optionCount - 1 : index - 1))
        } else if (e.key === 'Enter' && activeIndex >= 0) {
          e.preventDefault()
          activateOption(activeIndex)
        } else if (e.key === ' ' && onOption && activeIndex >= 0) {
          e.preventDefault()
          activateOption(activeIndex)
        }
      }}
    >
      <form
        className="flex min-w-0 flex-1 items-center"
        onSubmit={(e) => {
          e.preventDefault()
          handleSubmit()
        }}
      >
        <InputShellProvider>
          <div className="flex h-7 w-full items-center gap-1.5 rounded-md bg-background px-2.5 transition-colors focus-within:ring-1 focus-within:ring-line-focus">
            <Button
              size="icon-xs"
              variant="bare"
              type="button"
              data-dock-site-info-trigger=""
              aria-label={tw('siteInfoTitle')}
              aria-haspopup="dialog"
              aria-expanded={siteInfoOpen}
              disabled={isReadOnlyPip}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setSiteInfoOpen((open) => !open)
                setSuggestDismissed(true)
                setActiveIndex(-1)
              }}
              className="shrink-0 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-line-focus disabled:cursor-default"
            >
              {isSecure === false ? (
                <AlertTriangle aria-hidden className="h-3 w-3 shrink-0 text-amber-500" />
              ) : isSecure ? (
                <Lock aria-hidden className="h-3 w-3 shrink-0 text-emerald-500" />
              ) : (
                <Globe aria-hidden className="h-3 w-3 shrink-0 text-muted-foreground" />
              )}
            </Button>
            <Input
              ref={inputRef}
              data-ihui-address-input=""
              type="text"
              role="combobox"
              aria-label={placeholder}
              aria-autocomplete="list"
              aria-haspopup="listbox"
              aria-expanded={showSuggest}
              aria-controls={showSuggest ? listboxId : undefined}
              aria-activedescendant={activeOptionId}
              value={addressInput}
              onChange={handleChange}
              onFocus={() => {
                setFocused(true)
              }}
              placeholder={placeholder}
              className="font-[weight:inherit] h-5 min-w-0 flex-1 px-0 text-label"
            />
            {isLoading && (
              <Loading iconOnly size="md" className="h-3 w-3 shrink-0 text-muted-foreground" />
            )}
          </div>
        </InputShellProvider>
      </form>

      {siteInfoOpen ? (
        <div
          role="dialog"
          aria-label={tw('siteInfoTitle')}
          data-testid="dock-site-info"
          className="absolute left-0 top-full z-[1260] mt-1 w-72 max-w-[calc(100cqw-1rem)] rounded-md border border-line-container-strong bg-popover p-3 text-left shadow-elevation-lg"
        >
          <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
            {isSecure === false ? (
              <AlertTriangle aria-hidden className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            ) : isSecure ? (
              <Lock aria-hidden className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            ) : (
              <Globe aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            )}
            <span>{tw('siteInfoTitle')}</span>
          </div>
          <div className="font-[weight:inherit] mt-1.5 break-all font-mono text-label text-muted-foreground">
            {siteOrigin || tw('siteInfoUnknownOrigin')}
          </div>
          <p className="font-[weight:inherit] mt-2 text-label leading-relaxed text-muted-foreground">
            {isSecure === true
              ? tw('siteInfoSecure')
              : isSecure === false
                ? tw('siteInfoInsecure')
                : tw('siteInfoUnknown')}
          </p>
          {onOpenSitePermissions ? (
            <Button
              type="button"
              size="xs"
              variant="tertiary"
              className="mt-2.5"
              onClick={() => {
                setSiteInfoOpen(false)
                onOpenSitePermissions()
              }}
            >
              {tw('siteInfoPermissions')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {showSuggest ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label={tw('addressSuggestionsAria')}
          data-testid="dock-address-suggestions"
          className="absolute left-0 right-0 top-full z-[1250] mt-1 max-h-72 overflow-y-auto rounded-md border border-line-container-strong bg-popover p-1 shadow-elevation-lg"
        >
          {suggestItems.map((item, index) => (
            <Button
              variant="bare"
              size="auto"
              key={`${item.kind}:${item.url}`}
              id={optionId(index)}
              type="button"
              role="option"
              aria-selected={activeIndex === index}
              tabIndex={-1}
              data-dock-address-option=""
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => navigateNormalized(item.url)}
              className={cn(
                'flex w-full gap-2 rounded-md px-2 py-1.5 text-left transition-colors',
                activeIndex === index ? 'bg-muted' : 'hover:bg-muted/60',
              )}
            >
              {item.kind === 'bookmark' ? (
                <Bookmark aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <History aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0 flex-1">
                <span className="font-[weight:inherit] block truncate text-label text-foreground">{item.title}</span>
                <span className="block truncate text-size-badge text-muted-foreground">
                  {item.url}
                </span>
              </span>
              <span className="shrink-0 text-size-badge text-muted-foreground">
                {item.kind === 'bookmark'
                  ? tw('addressSuggestBookmarks')
                  : tw('addressSuggestHistory')}
              </span>
            </Button>
          ))}
          {hasQuery ? (
            <div role="presentation" className="mt-1 pt-1">
              <div role="presentation" className="flex items-center gap-1">
                <Button
                  variant="bare"
                  size="auto"
                  id={optionId(suggestItems.length)}
                  type="button"
                  role="option"
                  aria-selected={activeIndex === suggestItems.length}
                  tabIndex={-1}
                  data-dock-address-option=""
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(suggestItems.length)}
                  onClick={() => navigateNormalized(query, true)}
                  className={cn(
                    'font-[weight:inherit] flex min-w-0 flex-1 gap-2 rounded-md px-2 py-1.5 text-left text-label text-foreground transition-colors',
                    activeIndex === suggestItems.length ? 'bg-muted' : 'hover:bg-muted/60',
                  )}
                >
                  <Globe aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">
                    {tw('searchWith', { engine: engineLabel, query })}
                  </span>
                </Button>
                <Tooltip content={tw('switchSearchEngineAria')}>
                  <Button
                    id={optionId(suggestItems.length + 1)}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === suggestItems.length + 1}
                    aria-label={tw('switchSearchEngineAria')}
                    tabIndex={-1}
                    data-dock-address-option=""
                    size="xs"
                    variant="tertiary"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(suggestItems.length + 1)}
                    onClick={onCycleSearchEngine}
                    className={cn(
                      'shrink-0',
                      activeIndex === suggestItems.length + 1 && 'bg-muted text-foreground',
                    )}
                  >
                    {engineLabel}
                  </Button>
                </Tooltip>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
