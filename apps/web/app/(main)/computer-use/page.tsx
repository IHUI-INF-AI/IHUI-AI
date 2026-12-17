// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Computer Use 浏览器可视化驾驶舱(对齐 Claude Computer Use)。
// 通过后端 ai-service 的 /api/computer-use/* 端点族驱动真实 headless Chromium:
// URL 打开 → 交互元素快照 → 点击/输入 → 截图/提取文本/关闭。
// 注意:router 由 master 以 include_router(prefix="/api", tags=["computer-use"]) 挂载。

'use client'

import * as React from 'react'
import { Button, Textarea } from '@ihui/ui-react'
import {
  Camera,
  Check,
  CircleX,
  ExternalLink,
  FileText,
  Globe,
  Keyboard,
  Loader2,
  MousePointerClick,
  ScanSearch,
  XCircle,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import { fetchApi } from '@/lib/api'

interface SnapshotElement {
  ref: number
  tag: string
  role: string
  name: string
  x?: number
  y?: number
  width?: number
  height?: number
  disabled?: boolean
  checked?: boolean
}

interface OpenInfo {
  url: string
  title: string
  status: string
}

export default function ComputerUsePage() {
  const t = useTranslations('computerUse')
  const [url, setUrl] = React.useState('https://www.baidu.com')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')
  const [status, setStatus] = React.useState(t('statusClosed'))

  const [openInfo, setOpenInfo] = React.useState<OpenInfo | null>(null)
  const [elements, setElements] = React.useState<SnapshotElement[]>([])
  const [screenshot, setScreenshot] = React.useState('')
  const [fullPage, setFullPage] = React.useState(false)
  const [textResult, setTextResult] = React.useState('')

  const [selectedRef, setSelectedRef] = React.useState<number | null>(null)
  const [typeText, setTypeText] = React.useState('')
  const [typeClear, setTypeClear] = React.useState(true)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : t('opFailed'))
    } finally {
      setBusy(false)
    }
  }

  const body = <T,>(data: T) => ({ body: JSON.stringify(data) })

  const openPage = () =>
    run(async () => {
      const res = await fetchApi<OpenInfo>('/api/computer-use/open', {
        method: 'POST',
        ...body({ url: url.trim() }),
      })
      if (!res.success) {
        setError((res as { message?: string }).message || t('openFailed'))
        return
      }
      setOpenInfo(res.data)
      setStatus(t('opened', { title: res.data.title || res.data.url }))
      setScreenshot('')
      setTextResult('')
      await refreshSnapshot()
    })

  const refreshSnapshot = async () => {
    const res = await fetchApi<{ url: string; count: number; elements: SnapshotElement[] }>(
      '/api/computer-use/snapshot',
    )
    if (res.success && res.data) {
      setElements(res.data.elements || [])
      setStatus(t('snapshotSet', { count: res.data.count }))
    }
  }

  const takeScreenshot = () =>
    run(async () => {
      const res = await fetchApi<{ screenshot: string; full_page: boolean }>(
        `/api/computer-use/screenshot${fullPage ? '?full_page=true' : ''}`,
      )
      if (!res.success || !res.data?.screenshot) {
        setError((res as { message?: string }).message || t('screenshotFailed'))
        return
      }
      setScreenshot(`data:image/png;base64,${res.data.screenshot}`)
      setStatus(fullPage ? t('screenshotFull') : t('screenshotViewport'))
    })

  const extractText = () =>
    run(async () => {
      const res = await fetchApi<{ text: string; length: number }>(
        '/api/computer-use/extract-text',
        {
          method: 'POST',
          body: JSON.stringify({}),
        },
      )
      if (!res.success || !res.data) {
        setError((res as { message?: string }).message || t('extractFailed'))
        return
      }
      setTextResult(res.data.text || t('noText'))
      setStatus(t('extracted', { count: res.data.length }))
    })

  const closeBrowser = () =>
    run(async () => {
      const res = await fetchApi<{ ok: boolean }>('/api/computer-use/close', {
        method: 'POST',
        body: JSON.stringify({}),
      })
      setOpenInfo(null)
      setElements([])
      setScreenshot('')
      setTextResult('')
      setSelectedRef(null)
      setStatus(res.success ? t('browserClosed') : t('closeFailed'))
    })

  const clickElement = (el: SnapshotElement) =>
    run(async () => {
      const res = await fetchApi<{ ok: boolean }>('/api/computer-use/click', {
        method: 'POST',
        ...body({ ref: el.ref }),
      })
      if (!res.success) {
        setError((res as { message?: string }).message || t('clickFailed'))
        return
      }
      setStatus(t('clicked', { ref: el.ref }))
      await refreshSnapshot()
    })

  const typeIntoSelected = () =>
    run(async () => {
      if (selectedRef === null) {
        setError(t('selectHint'))
        return
      }
      if (!typeText.trim()) return
      const res = await fetchApi<{ ok: boolean }>('/api/computer-use/type', {
        method: 'POST',
        ...body({ ref: selectedRef, text: typeText, clear: typeClear }),
      })
      if (!res.success) {
        setError((res as { message?: string }).message || t('typeFailed'))
        return
      }
      setStatus(t('typed', { ref: selectedRef }))
      setTypeText('')
      await refreshSnapshot()
    })

  const selectRef = (ref: number) => {
    setSelectedRef((prev) => (prev === ref ? null : ref))
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-4">
      <div className="mb-6 flex items-center gap-2">
        <Globe className="h-5 w-5 text-primary" />
        <h1 className="text-display font-bold">{t('title')}</h1>
      </div>

      {/* 打开区 */}
      <div className="mb-6 rounded-xl border border-stroke-default p-3">
        <div className="flex items-center gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && openPage()}
            placeholder={t('urlPlaceholder')}
            className="flex-1 rounded-md border border-stroke-default bg-background px-3 py-2 text-body outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
          />
          <Button
            onClick={openPage}
            disabled={busy || !url.trim()}
            className="inline-flex items-center gap-2 rounded-md bg-cta px-4 py-2 text-body font-medium text-cta-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
            {t('open')}
          </Button>
        </div>

        {/* 状态 / 工具行 */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-body">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span
              className={
                openInfo
                  ? 'h-2 w-2 rounded-full bg-emerald-500'
                  : 'h-2 w-2 rounded-full bg-muted-foreground'
              }
            />
            {status}
          </span>
          <span className="ml-auto flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={takeScreenshot}
              disabled={busy || !openInfo}
              className="inline-flex items-center gap-1.5 rounded-md border border-stroke-field px-3 py-1.5 text-label font-medium transition hover:bg-accent disabled:opacity-40"
            >
              <Camera className="h-3.5 w-3.5" /> {t('screenshot')}
            </Button>
            <label className="flex items-center gap-1 text-label text-muted-foreground">
              <input
                type="checkbox"
                checked={fullPage}
                onChange={(e) => setFullPage(e.target.checked)}
              />
              {t('fullPage')}
            </label>
            <Button
              variant="outline"
              onClick={extractText}
              disabled={busy || !openInfo}
              className="inline-flex items-center gap-1.5 rounded-md border border-stroke-field px-3 py-1.5 text-label font-medium transition hover:bg-accent disabled:opacity-40"
            >
              <FileText className="h-3.5 w-3.5" /> {t('extractText')}
            </Button>
            <Button
              variant="outline"
              onClick={() => refreshSnapshot()}
              disabled={busy || !openInfo}
              className="inline-flex items-center gap-1.5 rounded-md border border-stroke-field px-3 py-1.5 text-label font-medium transition hover:bg-accent disabled:opacity-40"
            >
              <ScanSearch className="h-3.5 w-3.5" /> {t('refreshSnapshot')}
            </Button>
            <Button
              variant="outline"
              onClick={closeBrowser}
              disabled={busy || !openInfo}
              className="inline-flex items-center gap-1.5 rounded-md border border-stroke-danger/40 px-3 py-1.5 text-label font-medium text-destructive transition hover:bg-destructive/10 disabled:opacity-40"
            >
              <CircleX className="h-3.5 w-3.5" /> {t('close')}
            </Button>
          </span>
        </div>
        {openInfo && (
          <p className="mt-2 truncate text-label text-muted-foreground">
            <code>{openInfo.url}</code>
          </p>
        )}
        {error && (
          <p className="mt-2 flex items-center gap-1.5 text-body text-destructive">
            <XCircle className="h-4 w-4" /> {error}
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 截图预览 */}
        <div className="rounded-xl border border-stroke-default p-3">
          <h2 className="mb-2 flex items-center gap-2 section-title-sm">
            <Camera className="h-4 w-4" /> {t('screenshotTitle')}
          </h2>
          {screenshot ? (
            // eslint-disable-next-line @next/next/no-img-element -- 运行期截图是 base64 data URL,next/image 不适用
            <img
              src={screenshot}
              alt={t('screenshotTitle')}
              className="w-full rounded-lg border border-stroke-default bg-muted"
            />
          ) : (
            <div className="flex h-52 items-center justify-center rounded-lg border border-stroke-default border-dashed text-body text-muted-foreground">
              {t('screenshotHint')}
            </div>
          )}
        </div>

        {/* 输入操作 */}
        <div className="rounded-xl border border-stroke-default p-3">
          <h2 className="mb-3 flex items-center gap-2 section-title-sm">
            <Keyboard className="h-4 w-4" /> {t('inputTextTitle')}
          </h2>
          <p className="mb-3 text-label text-muted-foreground">
            {t('targetElement')}
            {selectedRef === null ? (
              <span className="text-muted-foreground"> {t('notSelected')}</span>
            ) : (
              <code className="ml-1 rounded bg-cta/10 px-1.5 py-0.5 font-semibold text-primary">
                ref={selectedRef}
              </code>
            )}
          </p>
          <Textarea
            value={typeText}
            onChange={(e) => setTypeText(e.target.value)}
            rows={3}
            placeholder={t('typePlaceholder')}
            className="w-full resize-y rounded-md border border-stroke-default bg-background p-3 text-body outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-label text-muted-foreground">
              <input
                type="checkbox"
                checked={typeClear}
                onChange={(e) => setTypeClear(e.target.checked)}
              />
              {t('clearBeforeType')}
            </label>
            <Button
              onClick={typeIntoSelected}
              disabled={busy || !openInfo || !typeText.trim()}
              className="ml-auto inline-flex items-center gap-2 rounded-md bg-cta px-4 py-2 text-body font-medium text-cta-foreground transition hover:opacity-90 disabled:opacity-40"
            >
              <Keyboard className="h-4 w-4" /> {t('type')}
            </Button>
          </div>
        </div>
      </div>

      {/* 快照列表 */}
      <div className="mt-6 rounded-xl border border-stroke-default p-3">
        <h2 className="mb-2 flex items-center gap-2 section-title-sm">
          <MousePointerClick className="h-4 w-4" /> {t('snapshotTitle', { count: elements.length })}
        </h2>
        {elements.length === 0 ? (
          <div className="flex h-28 items-center justify-center rounded-lg border border-stroke-default border-dashed text-body text-muted-foreground">
            {openInfo ? t('snapshotEmptyOpen') : t('snapshotEmptyClosed')}
          </div>
        ) : (
          <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
            {elements.map((el) => (
              <li
                key={el.ref}
                className={`flex items-center gap-2 rounded-lg border border-stroke-default px-3 py-2 text-body transition ${
                  selectedRef === el.ref
                    ? 'border-stroke-selected bg-primary/10'
                    : 'hover:bg-accent/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectRef(el.ref)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      selectRef(el.ref)
                    }
                  }}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                >
                  <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-label">
                    {el.ref}
                  </code>
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-label uppercase">
                    {el.tag || 'element'}
                  </span>
                  {el.role && (
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                      {el.role}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">
                    {el.name || t('noTextElement')}
                  </span>
                  {el.checked && (
                    <span className="shrink-0 text-label text-emerald-600">
                      <Check className="mr-0.5 inline-block h-3 w-3" />
                      {t('checked')}
                    </span>
                  )}
                  {el.disabled && (
                    <span className="shrink-0 text-label text-muted-foreground">
                      {t('disabled')}
                    </span>
                  )}
                </button>
                <Button
                  variant="bare"
                  onClick={(e) => {
                    e.stopPropagation()
                    clickElement(el)
                  }}
                  disabled={busy || el.disabled}
                  className="h-auto shrink-0 inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-label font-medium transition hover:bg-accent/80 disabled:opacity-40"
                >
                  <MousePointerClick className="h-3 w-3" /> {t('click')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 提取文本结果 */}
      {textResult && (
        <div className="mt-6 rounded-xl border border-stroke-default p-3">
          <h2 className="mb-2 flex items-center gap-2 section-title-sm">
            <FileText className="h-4 w-4" /> {t('extractedTextTitle')}
          </h2>
          <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-label leading-relaxed">
            {textResult}
          </pre>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
