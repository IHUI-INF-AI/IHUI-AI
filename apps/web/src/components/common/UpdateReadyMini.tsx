// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { RotateCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { UPDATE_PROMPT } from '@ihui/design-tokens'
import { useUpdateMini } from '@ihui/shared/stores/update-mini-store'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

/**
 * 更新就绪后点「一会再说」保留的重启胶囊（桌面侧边栏底部用户行内右侧）。
 *
 * 2026-12-18 李总纠偏：不再单独占一排做高饱和渐变方钮；改为嵌在用户行右侧的轻量胶囊，
 * 软蓝底 + 蓝前景、无渐变/无扫光/无落影。外观参数只从 UPDATE_PROMPT.mini 取，
 * 状态来自 Web/RN 共用的 update-mini-store；折叠条 60px 档退化为同档 36×36 图标钮。
 */
export function UpdateReadyMini({
  collapsed = false,
  wrapperClassName,
}: {
  collapsed?: boolean
  /**
   * 仅在确实要显示重启胶囊时包一层布局容器。
   * 折叠条按列排布，若调用点常驻空 wrapper，即使组件返回 null 它也会作为 flex 子项吃掉一档 gap，
   * 把相邻按钮间距从 4px 撑成 8px（2026-12-30 实测修复）。
   */
  wrapperClassName?: string
}) {
  const t = useTranslations('common.update')
  const { visible, compact, onRestart } = useUpdateMini()
  if (!visible || !onRestart) return null

  const mini = UPDATE_PROMPT.mini
  const iconOnly = collapsed || compact
  const iconOnlyPx = collapsed ? mini.iconOnlySize : mini.compactSize
  const buttonStyle: React.CSSProperties & Record<`--${string}`, string> = {
    '--update-mini-height': `${mini.height}px`,
    '--update-mini-radius': `${mini.radius}px`,
    '--update-mini-padding-x': `${mini.paddingX}px`,
    '--update-mini-gap': `${mini.gap}px`,
    '--update-mini-font-size': `${mini.fontSize}px`,
    '--update-mini-font-weight': String(mini.fontWeight),
    '--update-mini-bg': mini.bg,
    '--update-mini-bg-hover': mini.bgHover,
    '--update-mini-fg': mini.fg,
    '--update-mini-bg-dark': mini.bgDark,
    '--update-mini-bg-hover-dark': mini.bgHoverDark,
    '--update-mini-fg-dark': mini.fgDark,
    ...(iconOnly
      ? {
          width: `${iconOnlyPx}px`,
          height: `${iconOnlyPx}px`,
          padding: 0,
          borderRadius: `${mini.radius}px`,
        }
      : null),
  }

  const content = (
    <Tooltip content={t('readyRestart')}>
      <Button
        variant="bare"
        size="auto"
        type="button"
        data-testid="update-ready-mini"
        data-collapsed={collapsed ? 'true' : undefined}
        data-compact={compact ? 'true' : undefined}
        onClick={onRestart}
        aria-label={t('readyRestart')}
        className="update-mini-restart inline-flex shrink-0 items-center justify-center align-middle focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
        style={buttonStyle}
      >
        <span className="update-mini-content inline-flex items-center justify-center">
          <RotateCw
            width={mini.iconSize}
            height={mini.iconSize}
            strokeWidth={mini.iconStroke}
            className="pointer-events-none block shrink-0"
            aria-hidden
          />
          {!iconOnly && <span>{t('readyRestart')}</span>}
        </span>
      </Button>
    </Tooltip>
  )
  return wrapperClassName ? <div className={wrapperClassName}>{content}</div> : content
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
