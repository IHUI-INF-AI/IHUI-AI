// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { FileSearch } from 'lucide-react'
import { Button, Loading, SearchInput } from '@ihui/ui-react'
import { decodeArchiveWithWasm } from '@/lib/archive-7z-wasm'
import { buildChmDocument, type ChmDocument, type ChmTopic } from '@/lib/chm-reader'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { cn } from '@/lib/utils'

interface ChmPreviewProps {
  readonly src: string
  readonly name: string
  readonly className?: string
}

function topicMatches(topic: ChmTopic, needle: string): boolean {
  if (!needle) return true
  return `${topic.title}\n${topic.path}\n${topic.text}`.toLowerCase().includes(needle)
}

/** CHM 帮助文档预览：复用随站 7zz WASM 解出归档，再以纯文本安全渲染目录与正文。 */
export function ChmPreview({ src, name, className }: ChmPreviewProps) {
  const [doc, setDoc] = React.useState<ChmDocument | null>(null)
  const [selectedPath, setSelectedPath] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setDoc(null)
    setSelectedPath('')
    setQuery('')
    setError(null)
    setLoading(true)
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const files = await decodeArchiveWithWasm(bytes, name)
        if (disposed || controller.signal.aborted) return
        const parsed = buildChmDocument(files)
        setDoc(parsed)
        setSelectedPath(parsed.defaultPath)
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'CHM 帮助文档解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [src, name])

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase()
    return doc ? doc.topics.filter((topic) => topicMatches(topic, needle)) : []
  }, [doc, query])
  const activeTopic =
    doc?.topics.find((topic) => topic.path === selectedPath) ??
    doc?.topics.find((topic) => topic.path === doc.defaultPath) ??
    doc?.topics[0] ??
    null

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted/30 p-6',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">正在解包并解析 CHM 帮助文档…</p>
      </div>
    )
  }

  if (error || !doc) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted/30 p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">CHM 帮助文档解析失败</p>
        <p className="max-w-md text-label text-muted-foreground">
          {error ?? '文件可能已损坏或不是有效的 CHM 帮助文档'}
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

  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted/20 p-4', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <FileSearch className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="rounded bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
          CHM 帮助文档
        </span>
        <span className="font-medium text-foreground">{name}</span>
        <span className="ml-auto">只读文本渲染 · 不执行脚本 · 不加载外部资源</span>
      </div>
      <div className="grid gap-3 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="flex max-h-[560px] flex-col gap-2 rounded-md border border-line-container bg-background p-2.5">
          <SearchInput
            variant="bare"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="筛选主题标题或正文关键词"
            aria-label="筛选 CHM 帮助主题"
            wrapperClassName="w-full"
          />
          <div className="flex flex-col gap-1 overflow-auto">
            {filtered.length === 0 ? (
              <p className="px-2 py-6 text-center text-label text-muted-foreground">
                没有匹配的帮助主题
              </p>
            ) : (
              filtered.map((topic) => (
                <Button
                  key={topic.path}
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => setSelectedPath(topic.path)}
                  className={cn(
                    'flex flex-col items-start justify-start gap-0.5 rounded-md px-2 py-1.5 text-left text-label transition-colors',
                    topic.path === activeTopic?.path
                      ? 'bg-primary/10 font-medium text-primary'
                      : 'text-foreground hover:bg-muted/60',
                  )}
                >
                  <span className="line-clamp-2">{topic.title}</span>
                  <span className="truncate text-label font-normal text-muted-foreground">
                    {topic.path}
                  </span>
                </Button>
              ))
            )}
          </div>
        </aside>
        <section className="flex max-h-[560px] min-h-[320px] flex-col gap-3 overflow-auto rounded-md border border-line-container bg-background p-4">
          {activeTopic ? (
            <>
              <div className="flex flex-col gap-1 border-b border-line-container/70 pb-2">
                <h3 className="text-heading font-medium text-foreground">{activeTopic.title}</h3>
                <p className="truncate text-label text-muted-foreground">{activeTopic.path}</p>
              </div>
              {activeTopic.text ? (
                <pre className="whitespace-pre-wrap break-words font-sans text-body leading-6 text-foreground">
                  {activeTopic.text}
                </pre>
              ) : (
                <p className="text-body text-muted-foreground">
                  该帮助主题没有可提取的正文文本（可能由脚本动态生成或仅为图片页面）。
                </p>
              )}
            </>
          ) : (
            <p className="text-body text-muted-foreground">请从左侧选择一个帮助主题。</p>
          )}
        </section>
      </div>
      <p className="text-label text-muted-foreground">{doc.note}</p>
    </div>
  )
}
