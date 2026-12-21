// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowUpRight, Search, X } from 'lucide-react'
import { getNewsSearch } from '@ihui/api-client'
import {
  NEWS_SEARCH_QUERY_MAX,
  NEWS_SEARCH_RECENT_STORAGE_KEY,
  buildNewsSearchAnswerHref,
  normalizeNewsSearchQuery,
  normalizeNewsSearchResponse,
  parseNewsSearchRecent,
  withNewsSearchRecent,
  type NewsSearchResponse,
} from '@ihui/shared/news'
import { Button, Dialog, DialogContent, DialogTitle } from '@ihui/ui-react'
import { NewsSearchDiscovery } from './NewsSearchDiscovery'
import { NewsSearchResults } from './NewsSearchResults'

const SEARCH_DEBOUNCE_MS = 220

function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return []
  try {
    return parseNewsSearchRecent(window.localStorage.getItem(NEWS_SEARCH_RECENT_STORAGE_KEY))
  } catch {
    return []
  }
}

function writeRecentSearches(list: string[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(NEWS_SEARCH_RECENT_STORAGE_KEY, JSON.stringify(list))
  } catch {
    // 隐私模式或配额不足时忽略，搜索本身不受影响
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export function NewsSearchCommand() {
  const t = useTranslations('aiNews')
  const tSearch = useTranslations('newsSearch')
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [data, setData] = React.useState<NewsSearchResponse | null>(null)
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [recent, setRecent] = React.useState<string[]>([])
  const [reloadToken, setReloadToken] = React.useState(0)
  const resultRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const activeQuery = normalizeNewsSearchQuery(query)

  const closePalette = React.useCallback(() => {
    setOpen(false)
    setQuery('')
    setData(null)
    setError(null)
    setIsLoading(false)
  }, [])

  const openPalette = React.useCallback(() => {
    setQuery('')
    setData(null)
    setError(null)
    setRecent(readRecentSearches())
    setOpen(true)
  }, [])

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      if (open) closePalette()
      else openPalette()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closePalette, open, openPalette])

  React.useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    let cancelled = false
    setData(null)
    setError(null)
    setIsLoading(true)
    const timer = window.setTimeout(async () => {
      try {
        const result = await getNewsSearch(activeQuery, controller.signal)
        if (cancelled) return
        if (!result.success || !result.data) {
          throw new Error(result.error || tSearch('errorFallback'))
        }
        setData(normalizeNewsSearchResponse(result.data))
      } catch (err) {
        if (cancelled || isAbortError(err)) return
        setError(err instanceof Error ? err.message : tSearch('errorFallback'))
        setData(null)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }, activeQuery ? SEARCH_DEBOUNCE_MS : 0)
    return () => {
      cancelled = true
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [activeQuery, open, reloadToken, tSearch])

  const recordQuery = React.useCallback((raw: string) => {
    const normalized = normalizeNewsSearchQuery(raw)
    if (!normalized) return
    setRecent((prev) => {
      const next = withNewsSearchRecent(prev, normalized)
      writeRecentSearches(next)
      return next
    })
  }, [])

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!activeQuery) return
    recordQuery(activeQuery)
    const href = buildNewsSearchAnswerHref(activeQuery)
    if (href) window.location.assign(href)
  }

  const handleItemSelect = React.useCallback(() => {
    recordQuery(activeQuery)
    closePalette()
  }, [activeQuery, closePalette, recordQuery])

  const handleClearRecent = () => {
    setRecent([])
    writeRecentSearches([])
  }

  const handleContentKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const items = Array.from(
      resultRef.current?.querySelectorAll<HTMLElement>('[data-news-search-item]') ?? [],
    )
    if (items.length === 0) return
    const current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const currentIndex = current ? items.indexOf(current) : -1
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      items[currentIndex < 0 ? 0 : Math.min(items.length - 1, currentIndex + 1)]?.focus()
      return
    }
    if (currentIndex === -1) return
    event.preventDefault()
    if (currentIndex <= 0) inputRef.current?.focus()
    else items[currentIndex - 1]?.focus()
  }

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label={t('newsDeskTools.searchAria')}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-body-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Search className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden sm:inline">{t('newsDeskTools.search')}</span>
        <kbd className="hidden rounded-md bg-muted px-1.5 py-0.5 font-sans text-caption text-muted-foreground md:inline">
          Ctrl K
        </kbd>
      </button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) openPalette()
          else closePalette()
        }}
      >
        <DialogContent
          className="max-h-[86vh] w-[calc(100vw-1rem)] max-w-2xl gap-0 overflow-hidden p-0"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            inputRef.current?.focus()
          }}
          onKeyDown={handleContentKeyDown}
        >
          <DialogTitle className="sr-only">{tSearch('dialogTitle')}</DialogTitle>
          <form onSubmit={handleSubmit} className="border-b border-line-divider">
            <div className="flex items-center gap-2 px-4 py-3 pr-11">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={tSearch('inputAria')}
                placeholder={tSearch('placeholder')}
                autoComplete="off"
                spellCheck={false}
                maxLength={NEWS_SEARCH_QUERY_MAX}
                className="min-w-0 flex-1 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground"
              />
              {isLoading ? (
                <span
                  className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-muted border-t-foreground"
                  aria-hidden
                />
              ) : null}
              {query ? (
                <button
                  type="button"
                  aria-label={tSearch('clearAria')}
                  onClick={() => {
                    setQuery('')
                    inputRef.current?.focus()
                  }}
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : null}
            </div>
          </form>

          <div ref={resultRef} className="max-h-[60vh] overflow-y-auto overscroll-contain">
            {error ? (
              <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                <p className="text-body-sm text-destructive">{error}</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReloadToken((value) => value + 1)}
                >
                  {tSearch('retry')}
                </Button>
              </div>
            ) : isLoading && !data ? (
              <div className="space-y-2 px-4 py-4 sm:px-5" aria-label={tSearch('loading')}>
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="h-14 animate-pulse rounded-xl bg-muted" />
                ))}
              </div>
            ) : activeQuery && data ? (
              <NewsSearchResults
                data={data}
                query={activeQuery}
                onItemSelect={handleItemSelect}
                onReset={() => {
                  setQuery('')
                  inputRef.current?.focus()
                }}
                onRetry={() => setReloadToken((value) => value + 1)}
              />
            ) : data ? (
              <NewsSearchDiscovery
                discovery={data.discovery}
                recent={recent}
                onPickQuery={(next) => {
                  setQuery(next)
                  inputRef.current?.focus()
                }}
                onClearRecent={handleClearRecent}
              />
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-divider px-4 py-2 text-caption text-muted-foreground">
            <span className="hidden items-center gap-1.5 sm:flex">
              <kbd className="rounded-md bg-muted px-1">↑</kbd>
              <kbd className="rounded-md bg-muted px-1">↓</kbd>
              {tSearch('hintNavigate')}
              <kbd className="ml-1 rounded-md bg-muted px-1">Enter</kbd>
              {tSearch('hintOpen')}
              <kbd className="ml-1 rounded-md bg-muted px-1">Esc</kbd>
              {tSearch('hintClose')}
            </span>
            {activeQuery && data && data.total > 0 && data.answerHref ? (
              <Link
                href={data.answerHref}
                data-news-search-item=""
                onClick={handleItemSelect}
                className="inline-flex items-center gap-1 font-medium text-foreground transition-colors hover:text-primary"
              >
                {tSearch('viewAll', { total: data.total })}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            ) : (
              <span>{tSearch('footerBrand')}</span>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
