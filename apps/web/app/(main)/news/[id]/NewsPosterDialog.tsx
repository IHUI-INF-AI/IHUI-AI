// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Check, Download, ImageDown, Copy } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import type { NewsArticleDetail } from '@ihui/shared/news'
import { loadIhuiProjectFonts } from '@ihui/shared/design/static-html-fonts'
import { drawNewsPoster } from './news-reader-poster'
import { copyTextToClipboard } from './news-reader'

type PosterStatus = 'idle' | 'copied' | 'downloaded' | 'error'

export function NewsPosterDialog({
  open,
  onOpenChange,
  article,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  article: NewsArticleDetail
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const [ready, setReady] = React.useState(false)
  const [status, setStatus] = React.useState<PosterStatus>('idle')

  React.useEffect(() => {
    if (!open) return
    setStatus('idle')
    setReady(false)
    let cancelled = false
    let frame = 0
    const draw = async () => {
      try {
        const fontSample = [
          article.title,
          article.summary ?? '',
          article.recommendReason ?? '',
          article.categoryName ?? '',
          ...(article.topicTags ?? []),
        ]
          .join('\n')
          .slice(0, 16000)
        await loadIhuiProjectFonts(fontSample, ['400', '500', '600', '700'])
      } catch {
        if (!cancelled) setStatus('error')
        return
      }
      if (cancelled) return
      frame = window.requestAnimationFrame(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        setReady(drawNewsPoster(canvas, article))
      })
    }
    void draw()
    return () => {
      cancelled = true
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [open, article])

  const handleDownload = () => {
    const canvas = canvasRef.current
    if (!canvas || !ready) return
    const filename = `ihui-news-poster-${article.id.replace(/[^\w-]+/g, '-')}.png`
    const triggerDownload = (href: string, revoke: boolean) => {
      const link = document.createElement('a')
      link.href = href
      link.download = filename
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      if (revoke) window.setTimeout(() => URL.revokeObjectURL(href), 1000)
    }
    try {
      canvas.toBlob((blob) => {
        if (blob) {
          triggerDownload(URL.createObjectURL(blob), true)
        } else {
          triggerDownload(canvas.toDataURL('image/png'), false)
        }
        setStatus('downloaded')
      }, 'image/png')
    } catch {
      setStatus('error')
    }
  }

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(`${article.title}\n${article.summary ?? ''}`.trim())
    setStatus(ok ? 'copied' : 'error')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-1 max-h-[90vh] max-w-2xl overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageDown className="h-4 w-4" aria-hidden />
            分享海报
          </DialogTitle>
          <DialogDescription>
            本地实时生成 1080×1440 海报，包含标题、摘要、AI
            评分与站内阅读地址，可离线下载或直接发群。
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl bg-muted-soft p-3">
          <canvas
            ref={canvasRef}
            width={1080}
            height={1440}
            role="img"
            aria-label={`${article.title} 分享海报预览`}
            className="mx-auto block max-h-[56vh] w-auto max-w-full rounded-lg bg-card"
          />
          {!ready && (
            <p className="mt-2 text-center text-caption text-muted-foreground">正在绘制海报预览…</p>
          )}
        </div>

        <p role="status" aria-live="polite" className="min-h-5 text-caption text-muted-foreground">
          {status === 'downloaded' && '海报已下载为 PNG 文件。'}
          {status === 'copied' && '标题与摘要已复制。'}
          {status === 'error' && '当前浏览器不允许导出，请重试或直接截图保存。'}
        </p>

        <DialogFooter>
          <Button type="button" variant="tertiary" size="sm" onClick={() => void handleCopy()}>
            {status === 'copied' ? (
              <Check className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden />
            )}
            复制标题与摘要
          </Button>
          <Button type="button" size="sm" onClick={handleDownload} disabled={!ready}>
            <Download className="h-3.5 w-3.5" aria-hidden />
            下载海报 PNG
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
