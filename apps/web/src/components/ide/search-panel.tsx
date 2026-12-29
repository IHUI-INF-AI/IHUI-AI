// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { grepFiles } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { fileExtOf } from '@ihui/shared/utils'
import { TapTarget, Button, Input } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import {
  Search,
  CaseSensitive,
  Regex,
  WholeWord,
  Replace,
  ReplaceAll,
  ChevronRight,
  FileCode,
  FileJson,
  Hash,
  FileText,
  History,
  X,
} from 'lucide-react'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

interface SearchResult {
  filename: string
  line: number
  preview: string
  matchStart?: number
  matchEnd?: number
}

type FileType = 'all' | 'tsx' | 'ts' | 'css' | 'json'

const FILE_TYPE_FILTERS: {
  id: FileType
  /** `ide.*` 命名空间下的键 */
  labelKey?: string
  /** shared canonical(`common.*`)下的键 —— 「全部」全站只有一个词包,端内不得另立一档 */
  commonKey?: string
  label?: string
  icon: typeof FileCode
}[] = [
  { id: 'all', commonKey: 'all', icon: FileText },
  { id: 'tsx', label: 'TSX', icon: FileCode },
  { id: 'ts', label: 'TS', icon: FileCode },
  { id: 'css', label: 'CSS', icon: Hash },
  { id: 'json', label: 'JSON', icon: FileJson },
]

const HISTORY_KEY = 'ide:search-history'

function groupByFile(results: SearchResult[]): Map<string, SearchResult[]> {
  const map = new Map<string, SearchResult[]>()
  for (const r of results) {
    if (!map.has(r.filename)) map.set(r.filename, [])
    map.get(r.filename)!.push(r)
  }
  return map
}

/** 解析 grepFiles 的 matches(类型收窄后仍按 unknown 防御) */
function parseGrepResults(raw: unknown): SearchResult[] {
  if (!Array.isArray(raw)) return []
  const out: SearchResult[] = []
  for (const item of raw) {
    const r = item as Record<string, unknown>
    const file = typeof r.file === 'string' ? r.file : typeof r.path === 'string' ? r.path : ''
    const line =
      typeof r.line === 'number' ? r.line : typeof r.lineNumber === 'number' ? r.lineNumber : 0
    const content =
      typeof r.content === 'string'
        ? r.content
        : typeof r.text === 'string'
          ? r.text
          : typeof r.preview === 'string'
            ? r.preview
            : ''
    if (!file) continue
    out.push({
      filename: file.split('/').pop() ?? file,
      line,
      preview: content,
      matchStart: typeof r.matchStart === 'number' ? r.matchStart : undefined,
      matchEnd: typeof r.matchEnd === 'number' ? r.matchEnd : undefined,
    })
  }
  return out
}

export function SearchPanel() {
  const t = useTranslations('ide')
  const tcommon = useTranslations('common')
  const { activeView, workspacePath } = useIDEWorkspace()
  const [query, setQuery] = React.useState('')
  const [replaceValue, setReplaceValue] = React.useState('')
  const [showReplace, setShowReplace] = React.useState(false)
  const [caseSensitive, setCaseSensitive] = React.useState(false)
  const [wholeWord, setWholeWord] = React.useState(false)
  const [useRegex, setUseRegex] = React.useState(false)
  const [fileType, setFileType] = React.useState<FileType>('all')
  const [collapsedFiles, setCollapsedFiles] = React.useState<Set<string>>(new Set())
  const [results, setResults] = React.useState<SearchResult[]>([])
  const [searched, setSearched] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [history, setHistory] = React.useState<string[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const saved = localStorage.getItem(HISTORY_KEY)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  React.useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    } catch {
      // ignore
    }
  }, [history])

  if (activeView !== 'search') return null

  const filtered = results.filter((r) => fileType === 'all' || fileExtOf(r.filename) === fileType)
  const grouped = groupByFile(filtered)
  const totalMatches = filtered.length
  const fileCount = grouped.size

  const toggleFile = (filename: string) => {
    setCollapsedFiles((prev) => {
      return toggleSetValue(prev, filename)
    })
  }

  const runSearch = async () => {
    const q = query.trim()
    if (!q) return
    if (!workspacePath) return
    setLoading(true)
    setSearched(true)
    setHistory((prev) => [q, ...prev.filter((h) => h !== q)].slice(0, 5))
    try {
      const result = await grepFiles({
        workspacePath,
        pattern: q,
        outputMode: 'content',
        glob: fileType !== 'all' ? `*.${fileType}` : undefined,
      })
      if (result.success) {
        setResults(parseGrepResults(result.data.matches))
      } else {
        setResults([])
      }
    } catch (e) {
      console.error('search error:', e)
      setResults([])
      toast.error(t('searchPanel.searchFailed'))
    } finally {
      setLoading(false)
    }
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') runSearch()
  }

  const toggleBtn = (active: boolean) =>
    cn(active ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50')

  return (
    <div className="flex w-[min(18rem,48%)] min-w-0 shrink-0 flex-col bg-muted/20">
      <div className="flex items-center gap-1 px-2 py-1.5">
        <Button
          variant="bare"
          size="icon-3xs"
          onClick={() => setShowReplace(!showReplace)}
          className="text-muted-foreground hover:bg-muted/50"
          aria-label={t('searchPanel.toggleReplace')}
        >
          <ChevronRight
            className={cn('h-3 w-3 transition-transform', showReplace && 'rotate-90')}
          />
        </Button>
        <div className="flex-1">
          {/* 全项目统一搜索框(共享 SearchInput 圆角输入井) */}
          <SearchInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('searchPanel.searchPlaceholder')}
            size="sm"
          />
        </div>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={() => setCaseSensitive(!caseSensitive)}
          className={toggleBtn(caseSensitive)}
          aria-label={t('searchPanel.caseSensitive')}
        >
          <CaseSensitive className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={() => setWholeWord(!wholeWord)}
          className={toggleBtn(wholeWord)}
          aria-label={t('searchPanel.wholeWord')}
        >
          <WholeWord className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={() => setUseRegex(!useRegex)}
          className={toggleBtn(useRegex)}
          aria-label={t('searchPanel.useRegex')}
        >
          <Regex className="h-3.5 w-3.5" />
        </Button>
      </div>

      {showReplace && (
        <div className="flex items-center gap-1 px-2 pb-1.5 pl-[calc(var(--spacing-2xl)_+_var(--spacing-xs))]">
          <div className="relative flex-1">
            <Replace className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={replaceValue}
              onChange={(e) => setReplaceValue(e.target.value)}
              placeholder={t('searchPanel.replacePlaceholder')}
              className="w-full rounded-md border border-line-container bg-background py-1 pl-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] pr-2 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            />
          </div>
          <Button
            variant="bare"
            size="icon-3xs"
            className="text-muted-foreground hover:bg-muted/50"
            aria-label={t('searchPanel.replace')}
          >
            <Replace className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="bare"
            size="icon-3xs"
            className="text-muted-foreground hover:bg-muted/50"
            aria-label={t('searchPanel.replaceAll')}
          >
            <ReplaceAll className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      <div className="flex items-center gap-1 px-2 pb-1.5">
        {FILE_TYPE_FILTERS.map((f) => {
          const Icon = f.icon
          return (
            <Button
              variant="bare"
              key={f.id}
              onClick={() => setFileType(f.id)}
              className={cn(
                'h-auto',
                'flex items-center gap-1 rounded-md px-1.5 py-0.5 text-label transition-colors',
                fileType === f.id
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50',
              )}
            >
              <Icon className="h-3 w-3" />
              <span>
                {f.commonKey ? tcommon(f.commonKey) : f.labelKey ? t(f.labelKey) : f.label}
              </span>
            </Button>
          )
        })}
      </div>

      <div className="flex-1 overflow-auto">
        {!workspacePath ? (
          <div className="px-3 py-2 text-label text-muted-foreground">
            {t('searchPanel.openWorkspaceHint')}
          </div>
        ) : loading ? (
          <div className="px-3 py-2 text-label text-muted-foreground">
            {t('searchPanel.searching')}
          </div>
        ) : query && totalMatches > 0 ? (
          <div className="px-2 py-1">
            <div className="mb-1 text-label text-muted-foreground">
              {t('searchPanel.resultSummary', { matches: totalMatches, files: fileCount })}
            </div>
            {Array.from(grouped.entries()).map(([filename, items]) => {
              const collapsed = collapsedFiles.has(filename)
              const Icon =
                fileExtOf(filename) === 'json'
                  ? FileJson
                  : fileExtOf(filename) === 'css'
                    ? Hash
                    : FileCode
              return (
                <div key={filename} className="mb-0.5">
                  <TapTarget
                    onClick={() => toggleFile(filename)}
                    className="flex w-full items-center gap-1 rounded-md px-1.5 py-1 text-label hover:bg-muted/40"
                  >
                    {collapsed ? (
                      <ChevronRight className="h-3 w-3 shrink-0" />
                    ) : (
                      <ChevronDown className="h-3 w-3 shrink-0" />
                    )}
                    <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate font-medium">{filename}</span>
                    <span className="ml-auto rounded bg-muted px-1 text-muted-foreground">
                      {items.length}
                    </span>
                  </TapTarget>
                  {!collapsed && (
                    <div className="ml-4">
                      {items.map((r, i) => (
                        <div
                          key={i}
                          className="cursor-pointer rounded px-1.5 py-0.5 text-label hover:bg-muted/30"
                        >
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <span className="text-foreground/70">{r.line}</span>
                            <span className="truncate">{r.preview}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : query && searched ? (
          <div className="px-3 py-2 text-label text-muted-foreground">
            {t('searchPanel.noResults')}
          </div>
        ) : !query && history.length > 0 ? (
          <div className="px-2 py-1">
            <div className="mb-1 flex items-center gap-1 px-1 text-label text-muted-foreground">
              <History className="h-3 w-3" />
              <span>{t('searchPanel.recentSearches')}</span>
            </div>
            {history.map((h, i) => (
              <div
                key={i}
                className="group flex items-center gap-1 rounded px-1.5 py-1 text-label hover:bg-muted/30"
              >
                <Search className="h-3 w-3 text-muted-foreground" />
                <Button
                  variant="bare"
                  size="auto"
                  onClick={() => setQuery(h)}
                  className="flex-1 truncate text-left"
                >
                  {h}
                </Button>
                <Button
                  variant="icon-muted"
                  size="icon-3xs"
                  onClick={() => setHistory((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100 group-focus-within:opacity-100"
                  aria-label={t('searchPanel.remove')}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-3 py-2 text-label text-muted-foreground">
            {t('searchPanel.inputHint')}
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
