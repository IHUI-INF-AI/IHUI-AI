// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { Copy, Download, QrCode, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { useDockDialogFocus } from './use-dock-dialog-focus'

type Translate = (key: string, values?: Record<string, string | number>) => string

export interface DockQrDialogProps {
  url: string
  title?: string
  t: Translate
  onCopy: () => Promise<boolean>
  onSaveImage: (dataUrl: string) => Promise<void> | void
  onClose: () => void
}

/**
 * 网页二维码分享弹层：把当前网页链接编成二维码供手机扫码打开，
 * 同时支持复制链接与把二维码保存为 PNG 图片。
 */
export function DockQrDialog({ url, title, t, onCopy, onSaveImage, onClose }: DockQrDialogProps) {
  const panelRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [saving, setSaving] = React.useState(false)
  const [copying, setCopying] = React.useState(false)
  useDockDialogFocus(panelRef)

  const handleCopy = async () => {
    if (copying) return
    setCopying(true)
    try {
      await onCopy()
    } finally {
      setCopying(false)
    }
  }

  const handleSave = async () => {
    if (saving) return
    const canvas = canvasRef.current
    if (!canvas) return
    setSaving(true)
    try {
      await onSaveImage(canvas.toDataURL('image/png'))
    } finally {
      setSaving(false)
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 遮罩点击关闭的鼠标辅助层；面板内已有键盘可达的关闭按钮
    <div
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
        aria-label={t('qrDialogTitle')}
        aria-describedby="dock-qr-hint"
        data-testid="dock-qr-dialog"
        className="flex max-h-[82vh] w-[min(420px,94%)] flex-col overflow-hidden rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line-container px-4 py-3">
          <div className="flex min-w-0 items-center gap-2 text-label font-medium text-foreground">
            <QrCode aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('qrDialogTitle')}</span>
          </div>
          <Button
            type="button"
            size="icon-2xs"
            variant="icon-muted"
            aria-label={t('qrDialogClose')}
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <div className="hover-scroll min-h-0 flex-1 overflow-y-auto p-4">
          <p id="dock-qr-hint" className="text-center text-label text-muted-foreground">
            {t('qrDialogHint')}
          </p>
          {title ? (
            <div
              className="mt-3 truncate text-center text-label font-medium text-foreground"
              title={title}
            >
              {title}
            </div>
          ) : null}
          <div className="mt-3 flex justify-center">
            <div className="rounded-xl border border-line-container bg-white p-2">
              <QRCodeCanvas
                ref={canvasRef}
                value={url}
                size={208}
                level="M"
                marginSize={2}
                bgColor="#FFFFFF"
                fgColor="#111111"
                title={t('qrDialogTitle')}
                data-testid="dock-qr-canvas"
                className="block h-[208px] w-[208px] rounded-md"
              />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-[10px] font-medium text-muted-foreground">
              {t('qrDialogUrlLabel')}
            </div>
            <div
              data-testid="dock-qr-url"
              className="mt-1 max-h-16 select-all overflow-y-auto break-all rounded-md border border-line-container bg-background px-3 py-2 text-[11px] leading-relaxed text-foreground"
            >
              {url}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 border-t border-line-container px-4 py-3">
          <Button
            type="button"
            size="sm"
            variant="tertiary"
            disabled={copying}
            onClick={() => void handleCopy()}
          >
            <Copy aria-hidden="true" className="h-3.5 w-3.5" />
            {t('qrDialogCopyLink')}
          </Button>
          <Button type="button" size="sm" disabled={saving} onClick={() => void handleSave()}>
            <Download aria-hidden="true" className="h-3.5 w-3.5" />
            {t('qrDialogSaveImage')}
          </Button>
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
