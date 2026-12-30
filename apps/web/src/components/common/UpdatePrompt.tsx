// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Download, RefreshCw, Sparkles } from 'lucide-react'
import {
  FONT_WEIGHTS,
  STROKE_WIDTH,
  UPDATE_PROMPT,
  formatUpdateBytes,
  formatUpdateEta,
  formatUpdateSpeed,
  formatUpdateTransfer,
} from '@ihui/design-tokens'
import { Button } from '@ihui/ui-react'
import { useUpdateReady } from '@/hooks/use-update-ready'
import { openExternalUrl } from '@/lib/tauri-bridge'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import { hideUpdateMini, showUpdateMini } from '@ihui/shared/stores/update-mini-store'

/**
 * 桌面更新提示（2026-11-30 跨端收口，第二版）。
 *
 * 与移动端共用 UPDATE_PROMPT 的几何/辉光契约，并把动作收进标题区：
 *  - 图标 40×40、圆角 10；卡圆角 12、内边距 12、纵向间距 10；
 *  - 标题 15/22、说明 12/16、动作按钮 36 高；
 *  - 进度 4px，填充走品牌强调色；下载包体/速率/剩余时间与更新说明都从同一张卡展示；
 *  - 桌面只保留“右下角 372px”这一平台位置差异，移动端是顶部横幅。
 *
 * 下载阶段不弹窗、不抢焦点、没有操作按钮；就绪阶段把“立即重启”放在标题区右侧，
 * 不再单独占一条底栏，正文与更新说明保持完整，不被按钮挤成省略号。
 */
export function UpdatePrompt() {
  const t = useTranslations('common.update')
  const {
    status,
    restarting,
    restart,
    deferAutoRestart,
    rollbackNotice,
    dismissRollbackNotice,
    downloadPercent,
    downloadBytes = 0,
    downloadTotalBytes = 0,
    downloadBytesPerSecond = 0,
  } = useUpdateReady()
  const bootstrap = Boolean(status.supported && status.requiresBootstrap && status.available)
  const visible = Boolean(status.supported && status.ready && status.available)
  const showProgress =
    Boolean(status.supported && !status.ready && status.available && !status.requiresBootstrap) &&
    typeof downloadPercent === 'number'

  // 下载过程中让紫辉光做 3.6 秒一轮的微弱呼吸：桌面没有独立光层，
  // 直接对卡片的 boxShadow 做 WAAPI 动画，避免再多一层 DOM 节点。
  const cardRef = React.useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    const card = cardRef.current
    if (!card || !showProgress || typeof card.animate !== 'function') return
    const pulse = UPDATE_PROMPT.halo.pulse
    const shadow = (alpha: number): string =>
      `0 0 0 1px rgba(${UPDATE_PROMPT.halo.rgb}, ${UPDATE_PROMPT.halo.softAlpha * alpha}), 0 8px ${UPDATE_PROMPT.halo.blur}px rgba(${UPDATE_PROMPT.halo.rgb}, ${UPDATE_PROMPT.halo.strongAlpha * alpha})`
    const animation = card.animate(
      [
        { boxShadow: shadow(pulse.minOpacity) },
        { boxShadow: shadow(pulse.maxOpacity) },
        { boxShadow: shadow(pulse.minOpacity) },
      ],
      { duration: pulse.periodMs, iterations: Infinity, easing: 'ease-in-out' },
    )
    return () => animation.cancel()
  }, [showProgress])

  // 2026-12-18 李总定稿：重启入口必须保留，桌面与 RN 统一嵌在左侧侧边栏底部用户行内右侧。
  // 点“一会再说”后卡片收起，把重启回调交给 UpdateReadyMini；新版本就绪/离开 ready 态时复位。
  const [minimized, setMinimized] = React.useState(false)
  const restartRef = React.useRef(restart)
  restartRef.current = restart
  React.useEffect(() => {
    if (!visible) {
      setMinimized(false)
      hideUpdateMini()
    }
  }, [visible])
  React.useEffect(() => {
    setMinimized(false)
    hideUpdateMini()
  }, [status.available])
  React.useEffect(() => () => hideUpdateMini(), [])
  const readyVisible = visible && !minimized
  const handleLater = React.useCallback(() => {
    deferAutoRestart?.()
    setMinimized(true)
    showUpdateMini(() => {
      void restartRef.current()
    })
  }, [deferAutoRestart])

  if (!readyVisible && !bootstrap && !rollbackNotice && !showProgress) return null

  const pct = typeof downloadPercent === 'number' ? clampPercent(Math.round(downloadPercent)) : 0
  const version = status.available ?? status.current
  const notes = status.notes?.trim() ?? ''

  const shellClass =
    'pointer-events-none fixed inset-x-4 bottom-5 z-[70] flex justify-end sm:inset-x-auto sm:right-6'
  const cardClass = 'pointer-events-auto flex w-full flex-col border border-line-container bg-card'
  const cardStyle: React.CSSProperties = {
    width: `min(${UPDATE_PROMPT.desktopWidth}px, calc(100vw - 2rem))`,
    borderRadius: UPDATE_PROMPT.card.radius,
    padding: UPDATE_PROMPT.card.padding,
    gap: UPDATE_PROMPT.card.gap,
    // 豁免类别: 更新提示光晕效果(halo 由 UPDATE_PROMPT 定档,非层级投影)
    boxShadow: `0 0 0 1px rgba(${UPDATE_PROMPT.halo.rgb}, ${UPDATE_PROMPT.halo.softAlpha}), 0 8px ${UPDATE_PROMPT.halo.blur}px rgba(${UPDATE_PROMPT.halo.rgb}, ${UPDATE_PROMPT.halo.strongAlpha})`,
  }
  const iconClass =
    'flex shrink-0 items-center justify-center bg-muted text-[var(--color-brand-accent-deep)]'
  const iconStyle: React.CSSProperties = {
    width: UPDATE_PROMPT.icon.size,
    height: UPDATE_PROMPT.icon.size,
    borderRadius: UPDATE_PROMPT.icon.radius,
  }
  const titleClass = 'truncate text-strong font-semibold leading-[22px] text-foreground'
  const bodyClass = 'text-xs leading-4 text-muted-foreground'
  const metaClass = 'mt-0.5 truncate text-caption leading-4 text-muted-foreground/90'
  const notesStyle: React.CSSProperties = {
    borderRadius: UPDATE_PROMPT.notes.radius,
    padding: `${UPDATE_PROMPT.notes.paddingY}px ${UPDATE_PROMPT.notes.paddingX}px`,
  }
  const actionClass =
    'flex shrink-0 items-center justify-center bg-cta text-cta-foreground transition-colors hover:bg-cta/90 disabled:cursor-default disabled:opacity-70'
  const actionStyle: React.CSSProperties = {
    height: UPDATE_PROMPT.action.height,
    borderRadius: UPDATE_PROMPT.action.radius,
    paddingInline: UPDATE_PROMPT.action.paddingX,
    gap: UPDATE_PROMPT.action.gap,
    fontSize: UPDATE_PROMPT.action.fontSize,
    fontWeight: FONT_WEIGHTS.medium,
  }
  const laterStyle: React.CSSProperties = {
    height: UPDATE_PROMPT.later.height,
    borderRadius: UPDATE_PROMPT.later.radius,
    paddingInline: UPDATE_PROMPT.later.paddingX,
    fontSize: UPDATE_PROMPT.later.fontSize,
    fontWeight: FONT_WEIGHTS.medium,
    borderWidth: STROKE_WIDTH.base,
    borderStyle: 'solid',
    borderColor: 'var(--color-line-container)',
    backgroundColor: 'rgba(127, 127, 127, 0.06)',
  }

  if (showProgress && !visible && !bootstrap && !rollbackNotice) {
    const totalBytes = Math.max(
      0,
      downloadTotalBytes || (typeof status.size === 'number' ? status.size : 0),
    )
    const downloadedBytes =
      downloadBytes > 0 ? downloadBytes : totalBytes > 0 ? Math.round((totalBytes * pct) / 100) : 0
    const transfer = formatUpdateTransfer(downloadedBytes, totalBytes)
    const speed = formatUpdateSpeed(downloadBytesPerSecond)
    const etaSeconds =
      downloadBytesPerSecond > 0 && totalBytes > downloadedBytes
        ? (totalBytes - downloadedBytes) / downloadBytesPerSecond
        : 0
    const eta = formatUpdateEta(etaSeconds)
    const meta = [transfer, speed, eta ? t('eta', { eta }) : ''].filter(Boolean).join(' · ')

    return (
      <div
        className={shellClass}
        data-testid="update-download-progress"
        role="status"
        aria-live="polite"
      >
        <div ref={cardRef} className={cardClass} style={cardStyle}>
          <div className="flex items-start gap-3">
            <span className={iconClass} style={iconStyle} aria-hidden>
              <Download
                style={{ width: UPDATE_PROMPT.icon.glyph, height: UPDATE_PROMPT.icon.glyph }}
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className={titleClass}>
                {t('available')} {version}
              </p>
              <p className={`mt-0.5 ${bodyClass}`}>
                {t('downloading')} {pct}%
              </p>
              <p className={metaClass}>{meta}</p>
            </div>
          </div>
          <div
            className="w-full overflow-hidden bg-muted"
            style={{
              height: UPDATE_PROMPT.progress.height,
              borderRadius: UPDATE_PROMPT.progress.radius,
            }}
          >
            <div
              className="h-full bg-[var(--color-brand-accent-deep)] transition-[width] duration-300"
              style={{ width: `${pct}%`, borderRadius: UPDATE_PROMPT.progress.radius }}
            />
          </div>
          {notes ? (
            <p
              className="line-clamp-3 bg-muted/50 text-caption leading-4 text-muted-foreground"
              style={notesStyle}
            >
              {notes}
            </p>
          ) : null}
        </div>
      </div>
    )
  }

  if (!visible && bootstrap && !rollbackNotice) {
    return (
      <div
        className={shellClass}
        data-testid="update-bootstrap-pill"
        role="status"
        aria-live="polite"
      >
        <div className={cardClass} style={cardStyle}>
          <div className="flex items-center gap-3">
            <span className={iconClass} style={iconStyle} aria-hidden>
              <Sparkles
                style={{ width: UPDATE_PROMPT.icon.glyph, height: UPDATE_PROMPT.icon.glyph }}
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-strong font-semibold leading-[22px] text-foreground`}>
                {t('bootstrapTitle')}
              </p>
              <p className={`mt-0.5 ${bodyClass}`}>{t('bootstrapBody')}</p>
            </div>
            <Button
              variant="bare"
              size="auto"
              type="button"
              onClick={() => void openExternalUrl('https://www.aizhs.top/')}
              className={actionClass}
              style={actionStyle}
            >
              {t('bootstrapAction')}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (rollbackNotice) {
    return (
      <div
        className={shellClass}
        data-testid="update-rollback-notice"
        role="status"
        aria-live="polite"
      >
        <div className={cardClass} style={cardStyle}>
          <div className="flex items-center gap-3">
            <span
              className="flex shrink-0 items-center justify-center bg-warning/10 text-warning-text"
              style={iconStyle}
              aria-hidden
            >
              <RefreshCw
                style={{ width: UPDATE_PROMPT.icon.glyph, height: UPDATE_PROMPT.icon.glyph }}
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className={titleClass}>{t('rollbackNoticeTitle')}</p>
              <p className={`mt-0.5 ${bodyClass}`}>
                {t('rollbackNoticeBody', { from: rollbackNotice.from, to: rollbackNotice.to })}
              </p>
            </div>
            <Button
              variant="bare"
              size="auto"
              type="button"
              onClick={dismissRollbackNotice}
              className="flex shrink-0 items-center justify-center border border-line-container text-foreground transition-colors hover:bg-muted"
              style={actionStyle}
            >
              {t('rollbackNoticeDismiss')}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const rollback = status.kind === 'rollback'
  const title = rollback ? t('readyRollbackTitle') : t('readyTitle')
  const body = rollback ? t('readyRollbackBody', { version }) : t('readyBody', { version })
  const action = restarting ? t('restarting') : rollback ? t('rollbackNow') : t('readyRestart')
  const sizeBytes = typeof status.size === 'number' ? status.size : 0

  return (
    <div className={shellClass} data-testid="update-ready-pill" role="status" aria-live="polite">
      <div className={cardClass} style={cardStyle}>
        <div className="flex items-start gap-3">
          <span className={iconClass} style={iconStyle} aria-hidden>
            <Sparkles
              style={{ width: UPDATE_PROMPT.icon.glyph, height: UPDATE_PROMPT.icon.glyph }}
            />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center">
              <p
                className={`min-w-0 flex-1 truncate text-strong font-semibold leading-[22px] text-foreground`}
              >
                {title}
              </p>
            </div>
            <p className={`mt-0.5 ${bodyClass}`}>{body}</p>
            {sizeBytes > 0 ? (
              <p className="mt-0.5 text-caption leading-4 text-muted-foreground/90">
                {t('packageSize', { size: formatUpdateBytes(sizeBytes) })}
              </p>
            ) : null}
            {status.mandatory && (
              <p className="font-[weight:inherit] mt-1 text-label leading-4 text-warning-text">
                {t('mandatoryHint')}
              </p>
            )}
          </div>
        </div>
        {notes ? (
          <p
            className="line-clamp-3 bg-muted/50 text-caption leading-4 text-muted-foreground"
            style={notesStyle}
          >
            {notes}
          </p>
        ) : null}
        <div className="flex items-center justify-end gap-2">
          {status.mandatory ? null : (
            <Button
              variant="bare"
              size="auto"
              type="button"
              onClick={handleLater}
              aria-label={t('later')}
              className="flex shrink-0 items-center justify-center transition-colors hover:bg-muted/60"
              style={laterStyle}
            >
              {t('later')}
            </Button>
          )}
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={() => void restart()}
            disabled={restarting}
            className={actionClass}
            style={actionStyle}
          >
            {restarting && (
              <RefreshCw className="animate-spin" style={{ width: 14, height: 14 }} aria-hidden />
            )}
            {action}
          </Button>
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
