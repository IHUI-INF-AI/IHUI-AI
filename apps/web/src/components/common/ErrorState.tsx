// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  EMPTY_GAP_PX,
  EMPTY_ICON_BOX_PX,
  EMPTY_ICON_PX,
  EMPTY_ICON_RADIUS_TIER,
  EMPTY_PADDING_Y_PX,
  EMPTY_DESC_TIER,
  EMPTY_TITLE_TIER,
} from '@ihui/shared/ui/empty-state-spec'

/**
 * Web 错误态唯一出口(2026-12-15 立,「多端同步一致」批次)。
 *
 * 与 RN `packages/app/src/components/ScreenStates.tsx` 的 `ErrorState` 同一份几何:
 * RN 的错误态复用空态的 `stateWrap / stateGlyphCircle / stateTitle`(64 图标砖 + 2xl 圆角 +
 * 标题 title 档),本组件把同一组档接到 `@ihui/shared/ui/empty-state-spec`,两端因此同形。
 *
 * 两档:
 *  - 整屏档(默认):图标砖 + 标题 + 说明 + 实底重试按钮 —— 页面级请求失败
 *  - `dense`:紧凑档(图标 20 + 一行文案 + 文字重试)—— 卡片/设置块内请求失败,
 *    与既有 `OverviewError` 逐像素同形(该组件已改为本件的薄壳,4 个调用点零改动)。
 *
 * 类名字面量留在这里是 Tailwind 扫描面的要求;档与类名的对应关系由跨端覆盖率门
 * `scripts/check-cross-end-spec-coverage.mjs`(empty-state 原子)间接受约束。
 */
const PAD_Y_CLASS: Record<number, string> = { 32: 'py-8' }
const GAP_CLASS: Record<number, string> = { 12: 'gap-3' }
const BOX_CLASS: Record<number, string> = { 64: 'h-16 w-16' }
const RADIUS_CLASS: Record<typeof EMPTY_ICON_RADIUS_TIER, string> = { '2xl': 'rounded-2xl' }
const ICON_CLASS: Record<number, string> = { 32: 'h-8 w-8' }
const TITLE_CLASS: Record<typeof EMPTY_TITLE_TIER, string> = { title: 'text-base font-medium' }
const DESC_CLASS: Record<typeof EMPTY_DESC_TIER, string> = {
  body: 'text-body text-muted-foreground',
}

interface ErrorStateProps {
  /** 主标题(错误说明),默认「加载失败」。 */
  message?: string
  /** 补充说明(可选),失败详情;紧凑档与整屏档均展示。 */
  hint?: string
  /** 重试回调;不传则不渲染重试按钮。 */
  onRetry?: () => void
  /** 重试按钮文案,默认「重试」。 */
  retryLabel?: string
  /** 额外操作(如「让 AI 排查」),与重试按钮同一操作区展示。 */
  actions?: ReactNode
  /** 紧凑档:卡片/设置块内使用(图标 20 + 一行文案 + 文字重试)。 */
  dense?: boolean
  className?: string
}

export function ErrorState({
  message = '加载失败',
  hint,
  onRetry,
  retryLabel = '重试',
  actions,
  dense = false,
  className,
}: ErrorStateProps) {
  if (dense) {
    return (
      <div
        role="alert"
        aria-live="assertive"
        className={cn('flex flex-col items-center gap-2 py-4 text-center', className)}
      >
        <AlertTriangle className="h-5 w-5 text-destructive" />
        <p className="text-body text-muted-foreground">{message}</p>
        {hint ? (
          <p className="max-w-full break-words text-label text-muted-foreground">{hint}</p>
        ) : null}
        {onRetry || actions ? (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            {onRetry ? (
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={onRetry}
                className="flex items-center gap-1 rounded-md text-body font-medium text-primary transition-colors hover:text-primary/80"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {retryLabel}
              </Button>
            ) : null}
            {actions}
          </div>
        ) : null}
      </div>
    )
  }
  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      className={cn(
        'flex flex-col items-center justify-center text-center',
        PAD_Y_CLASS[EMPTY_PADDING_Y_PX],
        GAP_CLASS[EMPTY_GAP_PX],
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center bg-muted',
          BOX_CLASS[EMPTY_ICON_BOX_PX],
          RADIUS_CLASS[EMPTY_ICON_RADIUS_TIER],
        )}
      >
        <AlertTriangle className={cn(ICON_CLASS[EMPTY_ICON_PX], 'text-destructive')} />
      </div>
      <div className="space-y-1">
        <h3 className={TITLE_CLASS[EMPTY_TITLE_TIER]}>{message}</h3>
        {hint ? <p className={DESC_CLASS[EMPTY_DESC_TIER]}>{hint}</p> : null}
      </div>
      {onRetry || actions ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {onRetry ? (
            <Button type="button" variant="default" onClick={onRetry}>
              <RefreshCw className="h-4 w-4" />
              <span>{retryLabel}</span>
            </Button>
          ) : null}
          {actions}
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
