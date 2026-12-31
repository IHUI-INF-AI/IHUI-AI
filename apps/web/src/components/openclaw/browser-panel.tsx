// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Image from 'next/image'
import { toast } from '@/components/common'
import { Globe, Camera, Wrench, Download, MessageSquare } from 'lucide-react'

import { Loading, Button, Input, Label, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { listOpenclawTools, executeBrowserTool, type OpenclawToolItem } from '@/lib/openclaw-api'
import { triggerAnchorDownload } from '@/lib/download'
// CSP img-src 收窄后,所有外部 http(s) 图片必须走同源代理 /api/media/image,否则被 CSP 拦
import { toMediaImageUrl } from '@/lib/media-proxy'

const BROWSER_KEYWORDS = ['browser', 'navigate', 'screenshot', 'click', 'input', 'page', 'web']

function isBrowserTool(tool: OpenclawToolItem): boolean {
  const haystack = `${tool.name} ${tool.description ?? ''} ${tool.category ?? ''}`.toLowerCase()
  return BROWSER_KEYWORDS.some((k) => haystack.includes(k))
}

export function BrowserPanel() {
  const t = useTranslations('floatingChat.openclaw')

  const [url, setUrl] = React.useState('')
  const [screenshot, setScreenshot] = React.useState<string | null>(null)

  const toolsQuery = useQuery({
    queryKey: ['openclaw', 'tools'],
    queryFn: listOpenclawTools,
  })

  const navigateMutation = useMutation({
    mutationFn: (target: string) => executeBrowserTool('browser_navigate', { url: target }),
    onSuccess: () => {
      toast.success(t('browserNavigateSuccess'))
    },
    onError: () => toast.error(t('browserNavigateError')),
  })

  const screenshotMutation = useMutation({
    mutationFn: () => executeBrowserTool('browser_screenshot', {}),
    onSuccess: (data) => {
      if (data && typeof data.screenshot === 'string') {
        setScreenshot(data.screenshot)
      }
      toast.success(t('browserScreenshotSuccess'))
    },
    onError: () => toast.error(t('browserScreenshotError')),
  })

  const handleNavigate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!url.trim()) {
      toast.error(t('browserUrlRequired'))
      return
    }
    navigateMutation.mutate(url.trim())
  }

  const handleScreenshot = () => {
    screenshotMutation.mutate()
  }

  const handleDownload = () => {
    if (!screenshot) return
    if (typeof window !== 'undefined') {
      const href = screenshot.startsWith('data:')
        ? screenshot
        : `data:image/png;base64,${screenshot}`
      triggerAnchorDownload(href, `screenshot-${Date.now()}.png`)
      toast.success(t('browserDownloadSuccess'))
    }
  }

  const allTools: OpenclawToolItem[] = toolsQuery.data ?? []
  const browserTools = allTools.filter(isBrowserTool)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4" />
            {t('browserQuickActions')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleNavigate} className="space-y-2">
            <Label htmlFor="browser-url">{t('browserUrlPlaceholder')}</Label>
            <div className="flex gap-2">
              <Input
                id="browser-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={t('browserUrlPlaceholder')}
              />
              <Button type="submit" variant="outline" disabled={navigateMutation.isPending}>
                {navigateMutation.isPending ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                {t('browserOpen')}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleScreenshot}
                disabled={screenshotMutation.isPending}
              >
                {screenshotMutation.isPending ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                {t('browserScreenshot')}
              </Button>
            </div>
          </form>

          {screenshot && (
            <div className="space-y-2">
              <p className="text-body font-medium">{t('browserView')}</p>
              <div className="relative h-80 overflow-hidden rounded-md bg-background">
                <Image
                  src={toMediaImageUrl(
                    screenshot.startsWith('data:')
                      ? screenshot
                      : `data:image/png;base64,${screenshot}`,
                  )}
                  alt={t('browserCurrentPage')}
                  fill
                  className="object-contain"
                />
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-3.5 w-3.5" />
                {t('browserDownloadScreenshot')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wrench className="h-4 w-4" />
            {t('browserBackendTools')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-body text-muted-foreground">{t('browserPanelIntro')}</p>
          {toolsQuery.isLoading ? (
            <div className="flex items-center justify-center py-6 text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            </div>
          ) : browserTools.length === 0 ? (
            <p className="rounded-md bg-muted-soft px-3 py-6 text-center text-body text-muted-foreground">
              {t('noBrowserTools')}
            </p>
          ) : (
            <ul className="space-y-2">
              {browserTools.map((tool) => (
                <li
                  key={tool.name}
                  className="flex items-start gap-3 rounded-md border border-line-container bg-background px-3 py-2"
                >
                  <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-body font-medium">{tool.name}</p>
                    {tool.description && (
                      <p className="break-words text-label text-muted-foreground">
                        {tool.description}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="flex items-center gap-2 rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground">
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            <span>{t('browserPanelEmptyHint')}</span>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

export default BrowserPanel
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
