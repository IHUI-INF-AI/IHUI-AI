// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import DOMPurify from 'dompurify'
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { TapTarget, Loading, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { resolveEpubHref, type EpubBook } from '@/lib/epub-reader'
import { openEbook } from '@/lib/ebook-formats'
import { previewExtOf } from '@/lib/file-preview-kind'
import { blobForBytes, fetchPreviewBytes } from '@/lib/preview-source'
import { cn } from '@/lib/utils'

interface EpubPreviewProps {
  readonly src: string
  readonly name: string
  readonly ext?: string
  readonly className?: string
}

function parseChapterDocument(raw: string): Document {
  const xml = new DOMParser().parseFromString(raw, 'application/xhtml+xml')
  if (xml.getElementsByTagName('parsererror').length === 0) return xml
  return new DOMParser().parseFromString(raw, 'text/html')
}

/**
 * EPUB 电子书阅读器:container.xml → OPF spine 章节,目录取 nav.xhtml / NCX;
 * 章节 XHTML 先经 DOMPurify 净化(禁脚本/iframe/事件属性),再把包内图片改写成 blob: URL,
 * 包内章节链接转成阅读器翻章;外链一律去掉 href,防止 WebView 被邮件/电子书正文带走。
 */
export function EpubPreview({ src, name, ext, className }: EpubPreviewProps) {
  const [book, setBook] = React.useState<EpubBook | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [chapterIndex, setChapterIndex] = React.useState(0)
  const [chapterHtml, setChapterHtml] = React.useState('')
  const [chapterLoading, setChapterLoading] = React.useState(true)
  const [chapterError, setChapterError] = React.useState<string | null>(null)
  const resourceUrlsRef = React.useRef<string[]>([])

  const revokeResources = React.useCallback(() => {
    for (const url of resourceUrlsRef.current) URL.revokeObjectURL(url)
    resourceUrlsRef.current = []
  }, [])

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setBook(null)
    setError(null)
    setLoading(true)
    setChapterIndex(0)
    setChapterHtml('')
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const opened = await openEbook(bytes, ext || previewExtOf(name) || 'epub')
        if (disposed || controller.signal.aborted) return
        setBook(opened)
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : '电子书解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [src, name, ext])

  React.useEffect(() => {
    if (!book) return
    const chapter = book.chapters[chapterIndex]
    if (!chapter) return
    let cancelled = false
    revokeResources()
    setChapterHtml('')
    setChapterError(null)
    setChapterLoading(true)
    const createdUrls: string[] = []

    void (async () => {
      try {
        const raw = await book.readChapterText(chapter.path)
        const doc = parseChapterDocument(raw)
        const bodyEl = doc.getElementsByTagName('body')[0]
        const bodyHtml = bodyEl?.innerHTML ?? doc.documentElement?.innerHTML ?? raw
        const clean = DOMPurify.sanitize(bodyHtml, {
          USE_PROFILES: { html: true },
          FORBID_ATTR: ['title'],
          FORBID_TAGS: [
            'script',
            'iframe',
            'object',
            'embed',
            'form',
            'meta',
            'base',
            'link',
            'style',
          ],
        })
        const container = document.createElement('div')
        container.innerHTML = clean
        // 禁止通过内联样式 url()/@import/svg image 拉取外部资源,阅读电子书不向第三方发请求。
        for (const el of Array.from(container.querySelectorAll('*'))) {
          const style = el.getAttribute('style')
          if (style && /url\s*\(|@import/i.test(style)) el.removeAttribute('style')
          if (el.hasAttribute('background')) el.removeAttribute('background')
          if (el.tagName === 'SOURCE') el.remove()
        }

        for (const img of Array.from(container.querySelectorAll('img'))) {
          img.removeAttribute('srcset')
          const original = img.getAttribute('src') ?? ''
          if (!original || /^(data:|blob:)/i.test(original)) continue
          const resourcePath = resolveEpubHref(chapter.path, original)
          const bytes = resourcePath ? await book.readResource(resourcePath) : null
          if (cancelled) return
          if (!bytes) {
            img.remove()
            continue
          }
          const url = URL.createObjectURL(blobForBytes(bytes, previewExtOf(resourcePath)))
          createdUrls.push(url)
          img.setAttribute('src', url)
          img.removeAttribute('loading')
        }
        for (const anchor of Array.from(container.querySelectorAll('a'))) {
          const href = anchor.getAttribute('href') ?? ''
          if (href.startsWith('#')) continue
          const target = resolveEpubHref(chapter.path, href)
          const targetIndex = book.chapters.findIndex((c) => c.path === target)
          anchor.removeAttribute('href')
          if (targetIndex >= 0) {
            anchor.setAttribute('data-epub-chapter', String(targetIndex))
            anchor.setAttribute('role', 'link')
            anchor.setAttribute('tabindex', '0')
          } else {
            anchor.setAttribute('data-tooltip', href)
          }
        }
        if (cancelled) return
        resourceUrlsRef.current = createdUrls
        setChapterHtml(container.innerHTML)
      } catch (err) {
        if (cancelled) return
        for (const url of createdUrls) URL.revokeObjectURL(url)
        setChapterError(err instanceof Error ? err.message : '章节读取失败')
      } finally {
        if (!cancelled) setChapterLoading(false)
      }
    })()

    return () => {
      cancelled = true
      for (const url of createdUrls) URL.revokeObjectURL(url)
    }
  }, [book, chapterIndex, revokeResources])

  React.useEffect(() => () => revokeResources(), [revokeResources])

  const openChapterAt = (target: EventTarget | null) => {
    if (!book || !(target instanceof Element)) return false
    const link = target.closest('[data-epub-chapter]')
    const raw = link?.getAttribute('data-epub-chapter')
    if (raw === null || raw === undefined) return false
    const index = Number(raw)
    if (Number.isInteger(index) && index >= 0 && index < book.chapters.length)
      setChapterIndex(index)
    return true
  }

  const openChapterFromEvent = (event: React.MouseEvent<HTMLElement>) => {
    openChapterAt(event.target)
  }

  const openChapterFromKey = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    if (openChapterAt(event.target)) event.preventDefault()
  }

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">正在解析电子书 {name}…</p>
      </div>
    )
  }

  if (error || !book) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">电子书打开失败</p>
        <p className="max-w-md text-label text-muted-foreground">
          {error ?? '该文件可能不是有效的电子书'}
        </p>
        <a
          className="text-label text-primary underline underline-offset-4"
          href={src}
          download={name}
        >
          下载原文件
        </a>
      </div>
    )
  }

  const chapter = book.chapters[chapterIndex]
  const total = book.chapters.length
  return (
    <div
      className={cn(
        'flex h-[600px] max-h-[min(72vh,100%)] min-h-0 flex-col overflow-hidden rounded-md border border-line-container bg-background',
        className,
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line-container bg-muted-soft px-4 py-2.5">
        <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="truncate text-body font-medium">{book.title}</span>
        {book.author ? (
          <span className="truncate text-label text-muted-foreground">{book.author}</span>
        ) : null}
        {book.language ? (
          <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
            {book.language}
          </span>
        ) : null}
        <span className="ml-auto text-label text-muted-foreground">
          {chapterIndex + 1} / {total} 章
        </span>
      </div>
      <div className="flex min-h-0 flex-1">
        <aside
          className="hidden w-56 shrink-0 overflow-y-auto border-r border-line-container bg-muted p-1.5 md:block"
          aria-label="章节目录"
        >
          {book.chapters.map((item, index) => (
            <Tooltip key={`${item.id}:${item.path}`} content={item.title}>
              <Button padX="2" padY="1.5"
                size="auto"
                type="button"
                variant="ghost"
                className={cn("flex w-full items-start text-left text-label", index === chapterIndex && 'bg-muted font-medium text-primary')}
                onClick={() => setChapterIndex(index)}
              >
                <span className="line-clamp-2">{item.title}</span>
              </Button>
            </Tooltip>
          ))}
        </aside>
        <main className="min-w-0 flex-1 overflow-y-auto">
          {chapterLoading ? (
            <div className="flex h-full flex-col items-center justify-center gap-2">
              <Loading iconOnly size="md" className="h-5 w-5 text-primary" />
              <p className="text-label text-muted-foreground">正在加载章节…</p>
            </div>
          ) : chapterError ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <AlertCircle className="h-5 w-5 text-destructive" aria-hidden="true" />
              <p className="text-label text-muted-foreground">{chapterError}</p>
            </div>
          ) : (
            // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- 章节链接由 dangerouslySetInnerHTML 注入,事件委托到阅读区
            <TapTarget asChild><article
              className="mx-auto max-w-3xl p-5 text-body leading-7 break-words [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-line-container [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_h1]:mb-3 [&_h1]:text-display [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-heading [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-medium [&_img]:mx-auto [&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full [&_li]:my-1 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2.5 [&_pre]:overflow-auto [&_pre]:rounded [&_pre]:bg-muted [&_pre]:p-3 [&_table]:my-3 [&_table]:max-w-full [&_table]:border-collapse [&_td]:border [&_td]:border-line-container [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-line-container [&_th]:px-2 [&_th]:py-1 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_a[data-epub-chapter]]:cursor-pointer [&_a[data-epub-chapter]]:text-primary [&_a[data-epub-chapter]]:underline"
              onClick={openChapterFromEvent}
              onKeyDown={openChapterFromKey}
              dangerouslySetInnerHTML={{ __html: chapterHtml }}
            /></TapTarget>
          )}
        </main>
      </div>
      <div className="flex shrink-0 items-center gap-2 border-t border-line-container bg-muted-soft px-3 py-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={chapterIndex <= 0}
          onClick={() => setChapterIndex((i) => Math.max(0, i - 1))}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          上一章
        </Button>
        <span className="min-w-0 flex-1 truncate text-center text-label text-muted-foreground">
          {chapter?.title}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={chapterIndex >= total - 1}
          onClick={() => setChapterIndex((i) => Math.min(total - 1, i + 1))}
        >
          下一章
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
