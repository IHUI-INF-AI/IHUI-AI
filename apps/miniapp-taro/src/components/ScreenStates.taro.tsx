// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { CSSProperties } from 'react'
import { View, Text } from '@tarojs/components'
import { GLYPH_BOX_SIZES, rnRadius, taroType } from '@ihui/design-tokens'
import {
  SCREEN_STATES_STATE_BTN_PAD_X_PX,
  SCREEN_STATES_STATE_MIN_HEIGHT_PX,
} from '@ihui/shared/ui/screen-states-spec'
import LineIcon, { type IconName } from './LineIcon'
import { Button } from '@ihui/ui-native'
import './ScreenStates.taro.css'

/**
 * ScreenStates 小程序(Taro)镜像件 —— 对齐 RN 端 packages/app/src/components/ScreenStates.tsx。
 *
 * 换算口径(与仓内既有镜像页一致,见 pkg-content/activity/index.tsx 头注):
 *   RN raw dp × 2 = rpx(750 设计稿基准)。toRpx 的入参一律是**RN 端 StyleSheet 的 px 原值**
 *   (函数内部 ×2 落 rpx),因此骨架块尺寸与 RN 同数:44/12/10/92,不得再自行折半。
 * 取档一律走 packages/design-tokens 的**同一份档位表**,不在本文件里重写数值:
 *   rnSpacing{lg:16,md:12,sm:8} → 32/24/16 rpx;rnRadius{md:6,lg:8,2xl:16} → 12/16/32 rpx(4px 档已于 2026-11-26 删除)。
 * 颜色一律引用 app.css 语义变量(暗色经 ThemeRoot .dark 自动适配),与 RN tk.* 一一映射。
 *
 * 平台差异如实登记:**触感(haptics)在小程序端无对应能力**,故不提供该 prop;
 * 其余三件(骨架/空态/错误态)与 RN 端同结构、同档位、同文案键。
 */

const toRpx = (px: number): string => `${px * 2}rpx`
/** 状态按钮横向内边距与 RN 同取 spec token(18 逻辑 px ⇒ 36rpx);竖向 9px 仍由 CSS 的 18rpx 承担。 */
const stateBtnPadXStyle: CSSProperties = {
  paddingLeft: toRpx(SCREEN_STATES_STATE_BTN_PAD_X_PX),
  paddingRight: toRpx(SCREEN_STATES_STATE_BTN_PAD_X_PX),
}

type Scheme = 'light' | 'dark'

/* ────────────── 档位常量:Rpackage/design-tokens 的档位表在此落地为 rpx ────────────── */
const SP = { lg: 16, md: 12, sm: 8 } as const // rnSpacing(端内仅有该三档,非圆角常量)

/** 圆角一律取 packages/design-tokens 的 rnRadius 单源,本文件不再自持 *_RADIUS 副本。 */
const blockBase = (): CSSProperties => ({
  backgroundColor: 'var(--color-muted)',
  borderRadius: toRpx(rnRadius.md),
})

/* ────────────────────────── 1. 骨架屏 ────────────────────────── */

interface ScreenSkeletonProps {
  variant?: 'list' | 'card' | 'grid'
  count?: number
  colorScheme?: Scheme
}

export function ScreenSkeleton({
  variant = 'list',
  count = 4,
  colorScheme = 'light',
}: ScreenSkeletonProps) {
  const blocks = Array.from({ length: Math.max(1, count) }, (_, i) => i)
  const key = `sk-${variant}-${colorScheme}`

  if (variant === 'grid') {
    return (
      <View className="ihui-sk-wrap" style={{ padding: toRpx(SP.lg), gap: toRpx(SP.md) }}>
        <View
          style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: toRpx(SP.md) }}
        >
          {blocks.map((i) => (
            <View
              key={`${key}-${i}`}
              style={{ width: '47%', display: 'flex', flexDirection: 'column', gap: toRpx(SP.sm) }}
            >
              <View
                className="ihui-sk-shimmer"
                style={{
                  ...blockBase(),
                  height: toRpx(92),
                  width: '100%',
                  borderRadius: toRpx(rnRadius.md),
                }}
              />
              <View
                className="ihui-sk-shimmer"
                style={{ ...blockBase(), height: toRpx(10), width: '70%' }}
              />
            </View>
          ))}
        </View>
      </View>
    )
  }

  return (
    <View className="ihui-sk-wrap" style={{ padding: toRpx(SP.lg), gap: toRpx(SP.md) }}>
      {blocks.map((i) => (
        <View
          key={`${key}-${i}`}
          className={variant === 'card' ? 'ihui-sk-card' : 'ihui-sk-row'}
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: variant === 'card' ? 'flex-start' : 'center',
            gap: toRpx(SP.md),
            padding: variant === 'card' ? toRpx(SP.lg) : toRpx(SP.md + 2),
            borderRadius: toRpx(rnRadius.lg),
            backgroundColor: 'var(--color-card)',
          }}
        >
          <View
            className="ihui-sk-shimmer"
            style={{
              width: toRpx(44),
              height: toRpx(44),
              borderRadius: toRpx(rnRadius.md),
              ...blockBase(),
            }}
          />
          <View style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: toRpx(SP.sm) }}>
            <View
              className="ihui-sk-shimmer"
              style={{ ...blockBase(), height: toRpx(12), width: '80%' }}
            />
            <View
              className="ihui-sk-shimmer"
              style={{ ...blockBase(), height: toRpx(10), width: '50%' }}
            />
          </View>
        </View>
      ))}
    </View>
  )
}

/* ────────────────────────── 2. 空状态 ────────────────────────── */

interface EmptyStateProps {
  /** 顶部真图标名(见 LineIcon/icons.ts)。只接受已注册图标名,不接受 Unicode 字符,
   *  关闭「字符当图标」通道(AGENTS §4)。不传则用默认中性图标(圆圈)。 */
  icon?: IconName
  title: string
  desc?: string
  actionLabel?: string
  onAction?: () => void
  colorScheme?: Scheme
}

export function EmptyState({
  icon = 'circle',
  title,
  desc,
  actionLabel,
  onAction,
  colorScheme = 'light',
}: EmptyStateProps) {
  return (
    <View
      className={`ihui-state ${colorScheme === 'dark' ? 'ihui-state-dark' : ''}`}
      style={{ minHeight: toRpx(SCREEN_STATES_STATE_MIN_HEIGHT_PX) }}
    >
      <View className="ihui-state-glyph-circle">
        {/* 图标尺寸走字形盒单源 GLYPH_BOX_SIZES.sm(26px),与 RN 端 stateGlyph 同值;
            原先写死 52rpx 是第二份真值,门读 RN 的常量引用读不到 ⇒ 长期报「仅小程序 26」 */}
        <LineIcon name={icon} size={toRpx(GLYPH_BOX_SIZES.sm)} color="var(--color-text-tertiary)" />
      </View>
      {/* 标题字号/行高同 RN 端 rnType.strong —— 两端共同消费 TYPE_STEPS 单源,端内不再手写 */}
      <Text
        className="ihui-state-title"
        style={{ fontSize: taroType.strong.fontSize, lineHeight: taroType.strong.lineHeight }}
      >
        {title}
      </Text>
      {desc ? <Text className="ihui-state-desc">{desc}</Text> : null}
      {actionLabel && onAction ? (
        <Button
          variant="ghost"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          style={{ ...stateBtnPadXStyle, height: 'auto' }}
          onClick={onAction}
        >
          <Text className="ihui-state-btn-text">{actionLabel}</Text>
        </Button>
      ) : null}
    </View>
  )
}

/* ────────────────────── 3. 错误态 + 重试 ────────────────────── */

interface ErrorStateProps {
  message: string
  onRetry?: () => void
  retryLabel?: string
  colorScheme?: Scheme
}

export function ErrorState({
  message,
  onRetry,
  retryLabel = '重试',
  colorScheme = 'light',
}: ErrorStateProps) {
  return (
    <View
      className={`ihui-state ${colorScheme === 'dark' ? 'ihui-state-dark' : ''}`}
      style={{ minHeight: toRpx(SCREEN_STATES_STATE_MIN_HEIGHT_PX) }}
    >
      <View className="ihui-state-glyph-circle">
        <Text className="ihui-state-glyph">!</Text>
      </View>
      <Text
        className="ihui-state-title"
        style={{ fontSize: taroType.strong.fontSize, lineHeight: taroType.strong.lineHeight }}
      >
        {message}
      </Text>
      {onRetry ? (
        <Button
          variant="ghost"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          style={{ ...stateBtnPadXStyle, height: 'auto' }}
          onClick={onRetry}
        >
          <Text className="ihui-state-btn-text">{retryLabel}</Text>
        </Button>
      ) : null}
    </View>
  )
}

/* ────────────────── 4. 按压卡片(小程序端无触感能力,故无 haptics prop) ────────────────── */

interface PressableCardProps {
  children?: unknown
  onClick?: () => void
  colorScheme?: Scheme
  style?: CSSProperties
  className?: string
}

export function PressableCard({
  children,
  onClick,
  colorScheme = 'light',
  style,
  className,
}: PressableCardProps) {
  return (
    <Button
      variant="bare"
      className={`ihui-press-card ${colorScheme === 'dark' ? 'ihui-press-card-dark' : ''} ${className ?? ''} flex-col items-stretch justify-start`}
      hoverClass="opacity-60"
      onClick={onClick}
      style={style}
    >
      {children as never}
    </Button>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
