// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 被控端体检浮层(2026-12-09 从 RemoteConsole 拆出)。
 *
 * 拆出来的理由:RemoteConsole 已经到 1150 行,单文件行数守门阈值 800;
 * 这个面板是「打开才显示」的独立浮层,与主页面状态耦合只有 7 个值,最划算拆。
 *
 * 展示口径:一项一行,绿=不用管、黄=可一键修、红=要人工处理。
 * 「一键优化」只在存在 fixable 黄项时可用 —— 没有待修项时禁用比允许重复写更诚实。
 */

import { createPortal } from 'react-dom'
import { useTranslations } from 'next-intl'
import { Shield, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { workspacePortalHost } from '@/lib/workspace-fixed-layer'
import { Button } from '@ihui/ui-react'

/** 被控端体检项(/remote/tuneup 返回):一项一条结论,前端只负责画颜色 */
interface TuneupItem {
  id: string
  label: string
  level: 'ok' | 'warn' | 'bad'
  detail: string
  /** 是否在「一键优化」覆盖范围内(只有编码/提示符/快速编辑可自动改) */
  fixable?: boolean
}

export interface TuneupState {
  hostname: string
  user: string
  items: TuneupItem[]
}

interface Props {
  open: boolean
  hostname?: string
  state: TuneupState | null
  loading: boolean
  applying: boolean
  error: string | null
  onClose: () => void
  onRefresh: () => void
  onApply: () => void
}

export function RemoteTuneupPanel({
  open,
  hostname,
  state,
  loading,
  applying,
  error,
  onClose,
  onRefresh,
  onApply,
}: Props) {
  const t = useTranslations('remote')
  // 体检面板属于工作区浮层:portal 进工作区卡片(封闭画框),right/top 相对卡片算、层级只在卡内比较。
  const host = workspacePortalHost()
  if (!open || !host) return null

  const hasFixable = Boolean(state?.items.some((i) => i.fixable && i.level !== 'ok'))

  return createPortal(
    <>
      <div className="fixed inset-0 z-sticky" onClick={onClose} aria-hidden />
      <div className="fixed right-6 top-[120px] z-overlay max-h-[calc(100%-9rem)] w-[480px] max-w-[calc(100%-3rem)] overflow-y-auto rounded-xl border border-line-container bg-card p-3 shadow-elevation-lg">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex min-w-0 items-center gap-1.5 text-body font-medium text-foreground">
            <Shield className="h-4 w-4 shrink-0 text-muted-foreground" />
            {t('tuneupTitle')}
            {hostname ? (
              <span className="font-[weight:inherit] truncate text-label text-muted-foreground">
                {hostname}
              </span>
            ) : null}
          </span>
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            onClick={onClose}
            className="flex items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label={t('closeTuneupAria')}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
        <p className="mb-2 text-size-caption leading-4 text-muted-foreground">{t('tuneupDesc')}</p>

        {error && (
          <p className="mb-2 rounded-md bg-destructive/10 px-2 py-1.5 text-size-caption text-destructive">
            {error}
          </p>
        )}

        {loading && !state && (
          <p className="mb-2 rounded-md bg-muted/40 px-2 py-1.5 text-size-caption text-muted-foreground">
            {t('tuneupLoading')}
          </p>
        )}

        {state && (
          <div className="space-y-1">
            {state.items.map((it) => (
              <div
                key={it.id}
                className="flex items-start gap-2 rounded-md bg-muted/40 px-2 py-1.5"
              >
                <span
                  className={cn(
                    'mt-1 h-2 w-2 shrink-0 rounded-full',
                    it.level === 'ok'
                      ? 'bg-emerald-500'
                      : it.level === 'warn'
                        ? 'bg-amber-500'
                        : 'bg-destructive',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-[weight:inherit] flex items-center gap-1.5 text-label text-foreground">
                    {it.label}
                    {it.fixable && it.level !== 'ok' && (
                      <span className="rounded-md bg-amber-500/10 px-1 text-size-badge text-amber-600">
                        {t('fixable')}
                      </span>
                    )}
                  </div>
                  <p className="text-size-caption leading-4 text-muted-foreground">{it.detail}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-2 flex items-center gap-2">
          <Button
            variant="outline"
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="font-[weight:inherit] rounded-md border border-line-container px-2.5 py-1.5 text-label text-foreground hover:bg-accent disabled:opacity-50"
          >
            {loading ? t('checking') : t('recheck')}
          </Button>
          <Button
            type="button"
            onClick={onApply}
            disabled={applying || !hasFixable}
            className="flex-1 rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {applying ? t('applying') : t('optimize')}
          </Button>
        </div>
        <p className="mt-1.5 text-size-badge leading-4 text-muted-foreground">
          {t('tuneupFootnote')}
        </p>
      </div>
    </>,
    host,
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
