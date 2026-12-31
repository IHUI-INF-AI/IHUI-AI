// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { Loading } from '@ihui/ui-react'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { prepareFontBytes } from '@/lib/font-collection'
import { cn } from '@/lib/utils'

interface FontPreviewProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
}

const SAMPLE_CN = '永远相信美好的事情即将发生 · 智汇AI 字体预览'
const SAMPLE_EN = 'The quick brown fox jumps over the lazy dog'
const SAMPLE_DIGITS = '0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz'
const SAMPLE_PUNCT = '，。！？；：“”‘’（）【】《》、—…￥·'

/**
 * 字体文件预览(ttf/otf/woff/woff2):走浏览器原生 FontFace 加载字节并注册临时 family,
 * 只用于当前预览容器渲染字形,不安装到系统、不写盘。
 */
export function FontPreview({ src, name, ext, className }: FontPreviewProps) {
  const [family, setFamily] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    const controller = new AbortController()
    let face: FontFace | null = null
    let disposed = false
    setFamily(null)
    setError(null)
    setLoading(true)
    const familyName = `ihui-preview-font-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const prepared = prepareFontBytes(ext, bytes)
        const copy = new Uint8Array(prepared.byteLength)
        copy.set(prepared)
        const loaded = new FontFace(familyName, copy.buffer as ArrayBuffer)
        face = await loaded.load()
        if (disposed || controller.signal.aborted) return
        document.fonts.add(face)
        setFamily(familyName)
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : '字体加载失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()

    return () => {
      disposed = true
      controller.abort()
      if (face) document.fonts.delete(face)
    }
  }, [src, ext])

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">正在加载字体 {name}…</p>
      </div>
    )
  }

  if (error || !family) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">字体解析失败</p>
        <p className="max-w-md text-label text-muted-foreground">
          {error ?? '该字体文件可能损坏、受密码保护或不是受支持的字体格式'}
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

  const fontFamily = `"${family}", sans-serif`
  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted-soft p-4', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <span className="rounded bg-muted-soft px-1.5 py-0.5 font-medium text-primary">
          {ext.toUpperCase()} 字体
        </span>
        <span className="truncate">{name}</span>
        <span className="ml-auto">
          {ext === 'ttc' || ext === 'otc'
            ? '已提取字体集合中的首个字体 · FontFace 渲染'
            : ext === 'eot'
              ? '已提取 EOT 内嵌字体 · FontFace 渲染'
              : 'FontFace 原样渲染 · 仅预览，不安装到系统'}
        </span>
      </div>
      <div
        className="flex max-h-[520px] flex-col gap-5 overflow-auto rounded-md border border-line-container bg-background p-5"
        style={{ fontFamily }}
      >
        <p className="break-words text-hero-sm leading-tight">智汇AI 字体预览</p>
        <div className="flex flex-col gap-1 border-t border-line-container pt-4">
          <span className="font-sans text-label text-muted-foreground">中文 24px</span>
          <p className="break-words text-display leading-relaxed">{SAMPLE_CN}</p>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label text-muted-foreground">English 20px</span>
          <p className="break-words text-heading leading-relaxed">{SAMPLE_EN}</p>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label text-muted-foreground">字母与数字 16px</span>
          <p className="break-words text-title leading-relaxed">{SAMPLE_DIGITS}</p>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label text-muted-foreground">标点与符号 16px</span>
          <p className="break-words text-title leading-relaxed">{SAMPLE_PUNCT}</p>
        </div>
        <p className="break-words text-label leading-relaxed text-muted-foreground">
          如果上面的文字与系统默认字体一致，说明该字体缺少对应字符集字形，浏览器会自动回退到默认字体显示。
        </p>
      </div>
    </div>
  )
}
