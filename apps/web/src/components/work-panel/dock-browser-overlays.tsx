// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ShieldCheck, X, FileCode2, Copy, Check } from 'lucide-react'
import { TapTarget, Button } from '@ihui/ui-react'
import type { DockPermissionRequest } from '@/lib/tauri-bridge'
import { useDockDialogFocus } from './use-dock-dialog-focus'

type Translate = (key: string, values?: Record<string, string | number>) => string

interface DockPermissionPromptProps {
  request: DockPermissionRequest
  permissionLabel: string
  t: Translate
  busy?: boolean
  onDecide: (decision: 'allow-once' | 'always' | 'deny') => void
}

/** 站点权限请求条：页面请求尚未记忆的权限时，由用户显式选择放行或拒绝。 */
export function DockPermissionPrompt({
  request,
  permissionLabel,
  t,
  busy,
  onDecide,
}: DockPermissionPromptProps) {
  const title = t('permissionRequestTitle', { permission: permissionLabel })
  const promptRef = React.useRef<HTMLDivElement>(null)
  const baseId = React.useId().replace(/:/g, '')
  const descId = `${baseId}-permission-desc`
  useDockDialogFocus(promptRef)
  return (
    <div
      ref={promptRef}
      tabIndex={-1}
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      aria-describedby={descId}
      data-testid="dock-permission-prompt"
      className="absolute left-1/2 top-3 z-[1350] flex w-[min(600px,92%)] -translate-x-1/2 items-start gap-3 rounded-xl border border-line-container-strong bg-shell-panel p-3 shadow-elevation-lg"
    >
      <span
        aria-hidden="true"
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted-soft text-brand"
      >
        <ShieldCheck className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-label font-medium text-foreground">{title}</div>
        <div id={descId} className="font-[weight:inherit] mt-0.5 break-all text-label text-muted-foreground">
          {t('permissionRequestDesc', { origin: request.origin, permission: permissionLabel })}
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5">
          <Button
            type="button"
            size="xs"
            variant="tertiary"
            disabled={busy}
            onClick={() => onDecide('deny')}
          >
            {t('permissionDeny')}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="secondary"
            disabled={busy}
            onClick={() => onDecide('allow-once')}
          >
            {t('permissionAllowOnce')}
          </Button>
          <Button type="button" size="xs" disabled={busy} onClick={() => onDecide('always')}>
            {t('permissionAllowAlways')}
          </Button>
        </div>
      </div>
    </div>
  )
}

interface DockSourceModalProps {
  source: string
  url: string
  t: Translate
  onCopy: () => boolean | void | Promise<boolean | void>
  onClose: () => void
}

/** 查看网页源码浮层：展示渲染后的 HTML 并支持一键复制。 */
export function DockSourceModal({ source, url, t, onCopy, onClose }: DockSourceModalProps) {
  const panelRef = React.useRef<HTMLDivElement>(null)
  const [copied, setCopied] = React.useState(false)
  useDockDialogFocus(panelRef)
  React.useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])
  const handleCopy = async () => {
    const result = await onCopy()
    if (result !== false) setCopied(true)
  }
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 遮罩点击关闭的鼠标辅助层；面板内已有键盘可达的关闭按钮
    <TapTarget asChild><div
      className="absolute inset-0 z-[1200] flex items-start justify-center bg-black/25 p-4 pt-10"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('pageSourceTitle')}
        data-testid="dock-source-modal"
        className="flex max-h-[min(76vh,100%)] w-[min(900px,95%)] flex-col overflow-hidden rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2 text-label font-medium text-foreground">
            <FileCode2 aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="shrink-0">{t('pageSourceTitle')}</span>
            <span className="truncate text-label font-normal text-muted-foreground">{url}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              size="xs"
              variant="tertiary"
              onClick={() => void handleCopy()}

            >
              {copied ? (
                <Check aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              {copied ? t('pageSourceCopied') : t('pageSourceCopy')}
            </Button>
            <span role="status" className="sr-only">
              {copied ? t('pageSourceCopied') : ''}
            </span>
            <Button
              type="button"
              size="icon-xs"
              variant="icon-muted"
              aria-label={t('pageSourceClose')}
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>
        {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- 源码滚动区需支持键盘方向键滚动 */}
        <pre
          tabIndex={0}
          aria-label={t('pageSourceTitle')}
          data-testid="dock-source-text"
          className="hover-scroll min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-all bg-muted-soft p-3 font-mono text-size-caption leading-relaxed text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-line-focus"
        >
          {source}
        </pre>
        {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
      </div>
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
