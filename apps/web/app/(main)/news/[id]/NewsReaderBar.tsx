// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// ai-entry-exempt: 非空态：阅读统计栏未取到正文时的短标签占位，不是页面空态
'use client'

import * as React from 'react'
import {
  Check,
  Clock,
  Copy,
  Download,
  Highlighter,
  List,
  Pause,
  Play,
  Search,
  Settings,
  Square,
  Volume2,
  X,
} from 'lucide-react'
import { ChevronDown, ChevronUp, Maximize2, Minimize2 } from '@/components/icons/lucide-safe'
import { Button, ShareGlyph } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import {
  buildNewsArticleMarkdown,
  countNewsReadingStats,
  type NewsArticleDetail,
  type NewsReadingPreferences,
} from '@ihui/shared/news'
import { SITE_ORIGIN } from '@ihui/shared/share'
import { cn } from '@/lib/utils'
import { ReaderOutlineDialog, ReaderSettingsDialog } from './NewsReaderDialogs'
import { NewsPosterDialog } from './NewsPosterDialog'
import { NewsReaderAnnotations } from './NewsReaderAnnotations'
import {
  collectNewsReaderOutline,
  copyTextToClipboard,
  jumpToNewsReaderAnchor,
  type ReaderOutlineItem,
} from './news-reader'
import {
  useNewsReaderFind,
  useNewsReaderProgress,
  useNewsReaderSpeech,
} from './use-news-reader-tools'
import { useNewsReaderAnnotations } from './use-news-reader-annotations'

const TOOL_COMPACT = 'gap-1'
const TOOL_CLASS = `${TOOL_COMPACT} text-muted-foreground hover:text-foreground`

interface NewsReaderBarProps {
  article: NewsArticleDetail
  readingHtml: string
  focusMode: boolean
  onFocusModeChange: (next: boolean) => void
  prefs: NewsReadingPreferences
  onPrefsChange: (next: NewsReadingPreferences) => void
}

function toolbarButtonClass(active = false): string {
  return cn(TOOL_CLASS, active && 'bg-accent text-foreground')
}

export function NewsReaderBar({
  article,
  readingHtml,
  focusMode,
  onFocusModeChange,
  prefs,
  onPrefsChange,
}: NewsReaderBarProps) {
  const [outlineOpen, setOutlineOpen] = React.useState(false)
  const [outlineItems, setOutlineItems] = React.useState<ReaderOutlineItem[]>([])
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [posterOpen, setPosterOpen] = React.useState(false)
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'error'>('idle')
  const [downloadState, setDownloadState] = React.useState<'idle' | 'done' | 'error'>('idle')
  const [exportHref, setExportHref] = React.useState<string | null>(null)
  const copyTimer = React.useRef<number | null>(null)
  const downloadTimer = React.useRef<number | null>(null)
  const exportFilename = `ihui-news-${article.id.replace(/[^\w-]+/g, '-')}.md`

  const stats = React.useMemo(() => countNewsReadingStats(readingHtml), [readingHtml])
  const progress = useNewsReaderProgress(article.id)
  const find = useNewsReaderFind(article.id)
  const notes = useNewsReaderAnnotations(article)
  const speech = useNewsReaderSpeech(article)

  React.useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
      if (downloadTimer.current) window.clearTimeout(downloadTimer.current)
    },
    [],
  )

  const markdownOf = React.useCallback(
    (withExportTime: boolean) => {
      const url =
        typeof window !== 'undefined'
          ? `${SITE_ORIGIN}/news/${encodeURIComponent(article.id)}`
          : undefined
      return buildNewsArticleMarkdown(article, {
        url,
        exportedAt: withExportTime ? new Date().toISOString() : null,
      })
    },
    [article],
  )

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof URL.createObjectURL !== 'function') {
      setExportHref(null)
      return
    }
    const blob = new Blob([markdownOf(true)], { type: 'text/markdown;charset=utf-8' })
    const objectUrl = URL.createObjectURL(blob)
    setExportHref(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [markdownOf])

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(markdownOf(false))
    setCopyState(ok ? 'copied' : 'error')
    if (copyTimer.current) window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopyState('idle'), 2000)
  }

  const handleDownload = () => {
    setDownloadState('done')
    if (downloadTimer.current) window.clearTimeout(downloadTimer.current)
    downloadTimer.current = window.setTimeout(() => setDownloadState('idle'), 2000)
  }

  const openOutline = () => {
    setOutlineItems(collectNewsReaderOutline(article))
    setOutlineOpen(true)
  }

  const speechActive = speech.state !== 'idle'
  const speechProgress =
    speech.total > 0 ? Math.min(100, ((speech.index + 1) / speech.total) * 100) : 0

  return (
    <>
      <style>{`
        ::highlight(ihui-news-find) { background-color: #fde68a; color: #1a1a1a; }
        ::highlight(ihui-news-find-current) { background-color: #fdba74; color: #1a1a1a; }
      `}</style>
      {progress > 0 && (
        <div
          role="progressbar"
          aria-label="阅读进度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="pointer-events-none fixed left-0 top-0 z-sticky h-0.5 bg-primary transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      )}

      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          {stats.readingMinutes > 0 ? `约 ${stats.readingMinutes} 分钟` : '暂无正文'}
          {stats.wordCount > 0 ? ` · ${stats.wordCount.toLocaleString('zh-CN')} 字` : ''}
        </span>
        <span className="text-muted-foreground/80">
          支持目录跳转、文内查找、朗读、批注与多端导出
        </span>
      </div>

      <div className="news-reader-toolbar sticky top-0 z-sticky -mx-3 mb-4 rounded-lg bg-card px-3 py-2 shadow-elevation-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            padX="2"
            className={toolbarButtonClass(outlineOpen)}
            onClick={openOutline}
          >
            <List className="h-3.5 w-3.5" aria-hidden />
            目录
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-pressed={find.findOpen}
            padX="2"
            className={toolbarButtonClass(find.findOpen)}
            onClick={() => {
              if (find.findOpen) find.closeFind()
              else find.setFindOpen(true)
            }}
          >
            <Search className="h-3.5 w-3.5" aria-hidden />
            查找
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            padX="2"
            className={toolbarButtonClass(speechActive)}
            onClick={speech.toggle}
            disabled={!speech.supported}
          >
            {speech.state === 'speaking' ? (
              <Pause className="h-3.5 w-3.5" aria-hidden />
            ) : speech.state === 'paused' ? (
              <Play className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden />
            )}
            {speech.state === 'speaking' ? '暂停' : speech.state === 'paused' ? '继续' : '朗读'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            padX="2"
            className={toolbarButtonClass()}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings className="h-3.5 w-3.5" aria-hidden />
            设置
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-pressed={notes.panelOpen}
            padX="2"
            className={toolbarButtonClass(notes.panelOpen)}
            onClick={() => {
              if (notes.panelOpen) notes.setPanelOpen(false)
              else notes.setPanelOpen(true)
            }}
          >
            <Highlighter className="h-3.5 w-3.5" aria-hidden />
            批注{notes.annotations.length > 0 ? ` ${notes.annotations.length}` : ''}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            padX="2"
            className={toolbarButtonClass()}
            onClick={() => setPosterOpen(true)}
          >
            <ShareGlyph className="h-3.5 w-3.5" />
            海报
          </Button>
          <Button
            type="button"
            variant={copyState === 'copied' ? 'secondary' : 'ghost'}
            size="xs"
            padX="2"
            className={copyState === 'copied' ? TOOL_COMPACT : TOOL_CLASS}
            onClick={() => void handleCopy()}
          >
            {copyState === 'copied' ? (
              <Check className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden />
            )}
            {copyState === 'copied' ? '已复制' : '复制 MD'}
          </Button>
          <Button
            asChild
            variant={downloadState === 'done' ? 'secondary' : 'ghost'}
            size="xs"
            padX="2"
            className={downloadState === 'done' ? TOOL_COMPACT : TOOL_CLASS}
          >
            <a
              href={exportHref ?? undefined}
              download={exportFilename}
              onClick={(event) => {
                if (!exportHref) {
                  event.preventDefault()
                  setDownloadState('error')
                  return
                }
                handleDownload()
              }}
            >
              {downloadState === 'done' ? (
                <Check className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden />
              )}
              <span>{downloadState === 'done' ? '已导出' : '导出 MD'}</span>
            </a>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-pressed={focusMode}
            padX="2"
            className={toolbarButtonClass(focusMode)}
            onClick={() => onFocusModeChange(!focusMode)}
          >
            {focusMode ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden />
            )}
            {focusMode ? '退出专注' : '专注'}
          </Button>
        </div>

        {(copyState === 'error' || downloadState === 'error') && (
          <p
            role="alert"
            className="mt-2 rounded-lg bg-destructive-soft px-2.5 py-1.5 text-caption text-destructive"
          >
            {copyState === 'error'
              ? '剪贴板不可用，请重试或改用导出 Markdown。'
              : '浏览器拦截了文件下载，请检查下载权限。'}
          </p>
        )}

        {speechActive && (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-muted-soft px-2.5 py-1.5 text-caption text-muted-foreground">
            <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span role="status" className="min-w-0">
              {speech.state === 'paused' ? '朗读已暂停' : '正在朗读'} · 第{' '}
              {Math.min(speech.index + 1, speech.total)} / {speech.total} 段
            </span>
            <span className="ml-auto inline-flex items-center gap-1">
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={speech.cycleRate}
                aria-label="切换朗读语速"
              >
                语速 {speech.rate}x
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                aria-label="停止朗读"
                onClick={speech.stop}
              >
                <Square className="h-3 w-3" aria-hidden />
              </Button>
            </span>
            <div className="h-1 w-full overflow-hidden rounded-xs bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${speechProgress}%` }}
              />
            </div>
          </div>
        )}

        {find.findOpen && (
          <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-muted-soft p-2">
            <SearchInput
              ref={find.inputRef}
              value={find.query}
              onChange={(event) => find.setQuery(event.target.value)}
              onKeyDown={find.onFindKeyDown}
              placeholder="查找正文关键词，回车跳到下一处"
              aria-label="文内查找"
              variant="bare"
              wrapperClassName="min-w-0 flex-1"
            />
            <span
              role="status"
              className="shrink-0 min-w-[52px] text-caption tabular-nums text-muted-foreground"
            >
              {find.query.trim()
                ? find.count > 0
                  ? `${find.activeIndex + 1} / ${find.count}`
                  : '未找到'
                : '输入关键词'}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="icon-xs"
              aria-label="上一处匹配"
              disabled={find.count === 0}
              onClick={() => find.move(-1)}
            >
              <ChevronUp className="h-3.5 w-3.5" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon-xs"
              aria-label="下一处匹配"
              disabled={find.count === 0}
              onClick={() => find.move(1)}
            >
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="关闭文内查找"
              onClick={find.closeFind}
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </div>
        )}
      </div>

      <ReaderOutlineDialog
        open={outlineOpen}
        onOpenChange={setOutlineOpen}
        items={outlineItems}
        onSelect={(id) => {
          window.setTimeout(() => jumpToNewsReaderAnchor(id), 80)
        }}
      />
      <ReaderSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        prefs={prefs}
        onChange={onPrefsChange}
      />
      <NewsReaderAnnotations controller={notes} />
      <NewsPosterDialog open={posterOpen} onOpenChange={setPosterOpen} article={article} />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
