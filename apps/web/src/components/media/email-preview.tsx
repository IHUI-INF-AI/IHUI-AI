// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import DOMPurify from 'dompurify'
import { Mail, Paperclip } from 'lucide-react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Loading, Button } from '@ihui/ui-react'
import { TruncatedText } from '@/components/common/TruncatedText'
import { parseEml, type ParsedEmail } from '@/lib/eml-parser'
import { parseMsg } from '@/lib/msg-parser'
import { blobForBytes, fetchPreviewBytes, formatPreviewBytes } from '@/lib/preview-source'
import { cn } from '@/lib/utils'

interface EmailPreviewProps {
  readonly src: string
  readonly name: string
  readonly className?: string
}

function sanitizeHtmlBody(html: string): string {
  if (typeof document === 'undefined') return ''
  const clean = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_ATTR: ['title'],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'meta', 'base', 'link', 'style'],
  })
  const container = document.createElement('div')
  container.innerHTML = clean
  for (const anchor of Array.from(container.querySelectorAll('a'))) {
    const href = anchor.getAttribute('href') ?? ''
    anchor.removeAttribute('href')
    if (href) anchor.setAttribute('data-tooltip', href)
  }
  // 邮件正文里的远程资源(图片/CSS url/背景图)会泄露阅读状态与真实 IP:一律不发外部请求。
  for (const el of Array.from(container.querySelectorAll('*'))) {
    const style = el.getAttribute('style')
    if (style && /url\s*\(|@import/i.test(style)) el.removeAttribute('style')
    if (el.hasAttribute('background')) el.removeAttribute('background')
    if (el.tagName === 'SOURCE') el.remove()
  }
  for (const img of Array.from(container.querySelectorAll('img'))) {
    img.removeAttribute('srcset')
    const src = img.getAttribute('src') ?? ''
    if (/^https?:/i.test(src) || src.startsWith('//')) {
      const placeholder = document.createElement('span')
      placeholder.className =
        'inline-block rounded border border-dashed border-line-container px-2 py-0.5 text-label text-muted-foreground'
      placeholder.textContent = img.getAttribute('alt') || '远程图片已屏蔽'
      img.replaceWith(placeholder)
    }
  }
  return container.innerHTML
}

/** 邮件档(.eml / Outlook .msg)只读预览:主题/发件人/收件人/时间、HTML 与纯文本切换、附件下载与本地图片。 */
export function EmailPreview({ src, name, className }: EmailPreviewProps) {
  const [email, setEmail] = React.useState<ParsedEmail | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [mode, setMode] = React.useState<'html' | 'text'>('text')

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setEmail(null)
    setError(null)
    setLoading(true)
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        if (disposed || controller.signal.aborted) return
        const parsed = /\.msg$/i.test(name) ? parseMsg(bytes) : parseEml(bytes)
        setEmail(parsed)
        setMode(parsed.html ? 'html' : 'text')
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : '邮件解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [src, name])

  const safeHtml = React.useMemo(
    () => (email?.html && mode === 'html' ? sanitizeHtmlBody(email.html) : ''),
    [email, mode],
  )

  const attachmentLinks = React.useMemo(() => {
    if (!email || typeof window === 'undefined') return []
    return email.attachments.map((file) => {
      const dot = file.filename.lastIndexOf('.')
      const ext = dot >= 0 ? file.filename.slice(dot + 1) : ''
      return { file, url: URL.createObjectURL(blobForBytes(file.data, ext)) }
    })
  }, [email])

  React.useEffect(() => {
    return () => {
      for (const item of attachmentLinks) URL.revokeObjectURL(item.url)
    }
  }, [attachmentLinks])

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted/30 p-6',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">正在解析邮件 {name}…</p>
      </div>
    )
  }

  if (error || !email) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted/30 p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">邮件打开失败</p>
        <p className="max-w-md text-label text-muted-foreground">
          {error ?? '该文件可能不是有效的邮件（支持 EML / Outlook MSG）'}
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

  const hasHtml = Boolean(email.html)
  const hasText = Boolean(email.text)
  const metaRows: { label: string; value: string }[] = [
    { label: '发件人', value: email.from || '（未填写）' },
    { label: '收件人', value: email.to || '（未填写）' },
    ...(email.cc ? [{ label: '抄送', value: email.cc }] : []),
    ...(email.replyTo ? [{ label: '回复至', value: email.replyTo }] : []),
    { label: '时间', value: email.date || '（未填写）' },
  ]
  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted/20 p-4', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="text-body font-semibold text-foreground">
          {email.subject || '（无主题）'}
        </span>
        <span className="ml-auto">{name}</span>
      </div>
      <dl className="grid gap-1 rounded-md border border-line-container bg-background p-3 text-label">
        {metaRows.map((row) => (
          <div key={row.label} className="flex gap-2">
            <dt className="w-14 shrink-0 text-muted-foreground">{row.label}</dt>
            <dd className="min-w-0 break-all text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>
      {(hasHtml && hasText) || hasHtml ? (
        <div className="flex items-center gap-1.5">
          {hasHtml ? (
            <Button
              type="button"
              size="2xs"
              variant={mode === 'html' ? 'secondary' : 'ghost'}
              onClick={() => setMode('html')}
            >
              HTML 版本
            </Button>
          ) : null}
          {hasText ? (
            <Button
              type="button"
              size="2xs"
              variant={mode === 'text' ? 'secondary' : 'ghost'}
              onClick={() => setMode('text')}
            >
              纯文本
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="max-h-[480px] min-h-[180px] overflow-auto rounded-md border border-line-container bg-background p-4 text-body leading-relaxed break-words">
        {mode === 'html' && safeHtml ? (
          <div
            className="[&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-line-container [&_blockquote]:pl-3 [&_img]:h-auto [&_img]:max-w-full [&_p]:my-2 [&_table]:max-w-full"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        ) : email.text ? (
          <pre className="whitespace-pre-wrap break-words font-sans text-body leading-relaxed">
            {email.text}
          </pre>
        ) : (
          <p className="text-label text-muted-foreground">（邮件正文为空）</p>
        )}
      </div>
      {attachmentLinks.length > 0 ? (
        <div className="flex flex-col gap-1.5 rounded-md border border-line-container bg-background p-3">
          <p className="flex items-center gap-1.5 text-label font-medium text-muted-foreground">
            <Paperclip className="h-4 w-4" aria-hidden="true" />
            附件（{attachmentLinks.length}）
          </p>
          {attachmentLinks.map(({ file, url }, index) => (
            <div key={`${index}:${file.filename}`} className="flex items-center gap-2 text-body">
              <TruncatedText value={file.filename} className="min-w-0 flex-1" />
              <span className="shrink-0 text-label text-muted-foreground">
                {formatPreviewBytes(file.size)}
              </span>
              <a
                className="shrink-0 text-label text-primary underline underline-offset-4"
                href={url}
                download={file.filename}
              >
                下载
              </a>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
