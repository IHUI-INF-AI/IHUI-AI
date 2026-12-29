// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { X } from 'lucide-react'

import { useErrorBannerStore } from '@/stores/error-banner'
import { droppedNotice } from '@/lib/bounded-append'
import { Button } from '@ihui/ui-react'

/**
 * GlobalErrorBanner — 全局错误通知条(2026-08-01 立)。
 *
 * 设计目标(用户需求):
 * - 错误提示从页面顶部滑下来(translate-y -100% → 0)
 * - 常驻直到用户关闭或错误解决(不自动消失)
 * - 多条错误堆叠,每条可独立关闭
 * - 错误消息自动中文化(由 error-banner store 的 toUserFriendlyMessage 处理)
 *
 * 挂载位置:MainShell 工作区卡片内 <main> 之前,固定在卡片顶部不随内容滚动。
 *
 * 配套动画:globals.css 的 @keyframes error-slide-down
 */
export function GlobalErrorBanner() {
  const t = useTranslations('errors')
  const errors = useErrorBannerStore((s) => s.errors)
  const dropped = useErrorBannerStore((s) => s.dropped)
  const clearError = useErrorBannerStore((s) => s.clearError)
  const clearAll = useErrorBannerStore((s) => s.clearAll)

  if (errors.length === 0) return null

  return (
    <div className="flex flex-col gap-1.5 px-3 pt-2" role="region" aria-label={t('region')}>
      {errors.map((err) => (
        <div
          key={err.id}
          className="animate-error-slide-down flex items-start gap-2 form-error"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span className="flex-1 break-words">{toUserFriendlyMessage(err)}</span>
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            onClick={() => clearError(err.id)}
            className="flex-shrink-0 transition-colors hover:bg-destructive/20"
            aria-label={t('dismiss')}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
      {dropped > 0 ? (
        // G-641:溢出丢弃必须可见 —— 残缺的错误列表不得伪装成完整,计数行随列表同现
        <div
          data-testid="error-banner-dropped"
          className="text-label text-muted-foreground"
          role="status"
        >
          {droppedNotice(dropped)}
        </div>
      ) : null}
      {errors.length > 1 ? (
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={clearAll}
          className="self-end text-label text-muted-foreground transition-colors hover:text-foreground"
        >
          {t('clearAll')}
        </Button>
      ) : null}
    </div>
  )
}

export default GlobalErrorBanner
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
