// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { CSSProperties } from 'react'
import { View, Text } from '@tarojs/components'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
  taroSpacing,
  taroType,
} from '@ihui/design-tokens'
import {
  EMPTY_ASK_GAP_PX,
  EMPTY_BARE_PADDING_Y_PX,
  EMPTY_DENSE_GAP_PX,
  EMPTY_DENSE_GLYPH_PX,
  EMPTY_DENSE_PADDING_PX,
  EMPTY_DESC_TIER,
  EMPTY_GAP_PX,
  EMPTY_ICON_BOX_PX,
  EMPTY_ICON_PX,
  EMPTY_ICON_RADIUS_TIER,
  EMPTY_ICON_STROKE_WIDTH_PX,
  EMPTY_PADDING_Y_PX,
  EMPTY_TITLE_TIER,
} from '@ihui/shared/ui/empty-state-spec'
import {
  SCREEN_STATES_STATE_BTN_PAD_X_PX,
  SCREEN_STATES_STATE_BTN_PAD_Y_PX,
  SCREEN_STATES_STATE_MIN_HEIGHT_PX,
} from '@ihui/shared/ui/screen-states-spec'
import {
  SKELETON_AVATAR_PX,
  SKELETON_GRID_LINE_WIDTH_PCT,
  SKELETON_GRID_THUMB_HEIGHT_PX,
  SKELETON_LINE_GAP_PX,
  SKELETON_LINE_LG_HEIGHT_PX,
  SKELETON_LINE_SM_HEIGHT_PX,
  SKELETON_RADIUS_TIER,
  SKELETON_ROW_GAP_PX,
  SKELETON_SECTION_PADDING_PX,
} from '@ihui/shared/ui/skeleton-spec'
import LineIcon, { type IconName } from './LineIcon'
import { Button } from '@ihui/ui-native'
import './ScreenStates.taro.css'

/**
 * ScreenStates 小程序(Taro)镜像件 —— 对齐 RN 端 packages/app/src/components/ScreenStates.tsx。
 *
 * 换算口径(与仓内既有镜像页一致,见 pkg-content/activity/index.tsx 头注):
 *   RN raw dp × 2 = rpx(750 设计稿基准)。toRpx 的入参一律是**RN 端 StyleSheet 的 px 原值**
 *   (函数内部 ×2 落 rpx),骨架几何、空态图标砖与按钮盒均直接消费共享 spec,不再端内手写。
 * 取档一律走 packages/design-tokens 的**同一份档位表**,不在本文件里重写数值:
 *   rnSpacing / rnSpacingFor / rnRadius / rnRadiusFor / rnType 与 RN 端同源同值。
 * 颜色一律引用 app.css 语义变量(暗色经 ThemeRoot .dark 自动适配),与 RN tk.* 一一映射。
 *
 * 平台差异如实登记:**触感(haptics)在小程序端无对应能力**,故不提供该 prop;
 * 其余三件(骨架/空态/错误态)与 RN 端同结构、同档位、同文案键。
 */

const toRpx = (px: number): string => `${px * 2}rpx`
/** 状态按钮内边距与 RN 同取 spec token(纵向 10 / 横向 20 逻辑 px)。 */
const stateBtnBoxStyle: CSSProperties = {
  paddingLeft: toRpx(SCREEN_STATES_STATE_BTN_PAD_X_PX),
  paddingRight: toRpx(SCREEN_STATES_STATE_BTN_PAD_X_PX),
  paddingTop: toRpx(SCREEN_STATES_STATE_BTN_PAD_Y_PX),
  paddingBottom: toRpx(SCREEN_STATES_STATE_BTN_PAD_Y_PX),
}
const STATE_BTN_TEXT_STYLE: CSSProperties = {
  fontSize: taroType.body.fontSize,
  lineHeight: taroType.body.lineHeight,
}
/** 「问 AI」按钮与 RN stateAskBtn/stateAskText 同取间距/字号单一源,小程序用 taroSpacing/taroType 已折 rpx 档。 */
const stateAskBtnStyle: CSSProperties = {
  marginTop: taroSpacing['xs-loose'],
  gap: toRpx(EMPTY_ASK_GAP_PX),
  backgroundColor: 'var(--color-master-soft)',
}
const STATE_ASK_TEXT_STYLE: CSSProperties = {
  fontSize: taroType.strong.fontSize,
  lineHeight: taroType.strong.lineHeight,
  fontWeight: FONT_WEIGHTS.semibold,
  color: 'var(--color-master-ink)',
}

type Scheme = 'light' | 'dark'
type BareSize = 'caption' | 'bodySm' | 'body' | 'label'
type BareTone = 'medium' | 'secondary'
type BarePadding = 'none' | 'sm' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl'

/** 圆角一律取 packages/design-tokens 的 rnRadius 单源,本文件不再自持 *_RADIUS 副本。 */
const blockBase = (): CSSProperties => ({
  backgroundColor: 'var(--color-muted)',
  borderRadius: toRpx(rnRadius[SKELETON_RADIUS_TIER]),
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
      <View
        className="ihui-sk-wrap"
        style={{
          padding: toRpx(SKELETON_SECTION_PADDING_PX),
          gap: toRpx(rnSpacingFor.cardGap),
        }}
      >
        <View
          style={{
            display: 'flex',
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: toRpx(SKELETON_ROW_GAP_PX),
          }}
        >
          {blocks.map((i) => (
            <View
              key={`${key}-${i}`}
              style={{
                width: '47%',
                display: 'flex',
                flexDirection: 'column',
                gap: toRpx(SKELETON_LINE_GAP_PX),
              }}
            >
              <View
                className="ihui-sk-shimmer"
                style={{
                  backgroundColor: 'var(--color-muted)',
                  borderRadius: toRpx(rnRadiusFor.popover),
                  height: toRpx(SKELETON_GRID_THUMB_HEIGHT_PX),
                  width: '100%',
                }}
              />
              <View
                className="ihui-sk-shimmer"
                style={{
                  ...blockBase(),
                  height: toRpx(SKELETON_LINE_SM_HEIGHT_PX),
                  width: `${SKELETON_GRID_LINE_WIDTH_PCT}%`,
                }}
              />
            </View>
          ))}
        </View>
      </View>
    )
  }

  return (
    <View
      className="ihui-sk-wrap"
      style={{
        padding: toRpx(SKELETON_SECTION_PADDING_PX),
        gap: toRpx(rnSpacingFor.cardGap),
      }}
    >
      {blocks.map((i) => (
        <View
          key={`${key}-${i}`}
          className={variant === 'card' ? 'ihui-sk-card' : 'ihui-sk-row'}
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: variant === 'card' ? 'flex-start' : 'center',
            gap: toRpx(rnSpacing.md),
            padding: toRpx(variant === 'card' ? rnSpacing.lg : rnSpacing['md-loose']),
            borderRadius: toRpx(rnRadiusFor.card),
            backgroundColor: 'var(--color-card)',
          }}
        >
          <View
            className="ihui-sk-shimmer"
            style={{
              width: toRpx(SKELETON_AVATAR_PX),
              height: toRpx(SKELETON_AVATAR_PX),
              borderRadius: toRpx(rnRadius[SKELETON_RADIUS_TIER]),
              ...blockBase(),
            }}
          />
          <View
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: toRpx(SKELETON_LINE_GAP_PX),
            }}
          >
            <View
              className="ihui-sk-shimmer"
              style={{
                ...blockBase(),
                height: toRpx(SKELETON_LINE_LG_HEIGHT_PX),
                width: '80%',
              }}
            />
            <View
              className="ihui-sk-shimmer"
              style={{
                ...blockBase(),
                height: toRpx(SKELETON_LINE_SM_HEIGHT_PX),
                width: '50%',
              }}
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
  /** 「问 AI」按钮文案与回调(与 RN EmptyState 同名同义;不传则不渲染) */
  askAiLabel?: string
  onAskAi?: () => void
  colorScheme?: Scheme
  /** 紧凑档(列表格/面板内用):不 flex、内边距一档、圆底 44、标题走 bodySm。 */
  dense?: boolean
  /** 极简档:只渲染一行居中文字,不画图标圆、不渲染描述/按钮。 */
  bare?: boolean
  bareSize?: BareSize
  bareTone?: BareTone
  barePadding?: BarePadding
}

const stateWrapStyle = (dense: boolean): CSSProperties =>
  dense
    ? {
        padding: toRpx(EMPTY_DENSE_PADDING_PX),
        gap: toRpx(EMPTY_DENSE_GAP_PX),
        minHeight: 0,
      }
    : {
        padding: toRpx(EMPTY_PADDING_Y_PX),
        gap: toRpx(EMPTY_GAP_PX),
        minHeight: toRpx(SCREEN_STATES_STATE_MIN_HEIGHT_PX),
      }

const stateGlyphBoxStyle = (dense: boolean): CSSProperties => {
  const box = dense ? EMPTY_DENSE_GLYPH_PX : EMPTY_ICON_BOX_PX
  return {
    width: toRpx(box),
    height: toRpx(box),
    borderRadius: toRpx(rnRadius[EMPTY_ICON_RADIUS_TIER]),
  }
}

export function EmptyState({
  icon = 'inbox',
  title,
  desc,
  actionLabel,
  onAction,
  askAiLabel,
  onAskAi,
  colorScheme = 'light',
  dense = false,
  bare = false,
  bareSize = 'bodySm',
  bareTone = 'medium',
  barePadding,
}: EmptyStateProps) {
  if (bare) {
    const pad = barePadding ? rnSpacing[barePadding] : EMPTY_BARE_PADDING_Y_PX
    return (
      <Text
        style={{
          display: 'block',
          textAlign: 'center',
          paddingTop: toRpx(pad),
          paddingBottom: toRpx(pad),
          fontSize: taroType[bareSize].fontSize,
          lineHeight: taroType[bareSize].lineHeight,
          color:
            bareTone === 'secondary'
              ? 'var(--color-text-tertiary)'
              : 'var(--color-muted-foreground)',
        }}
      >
        {title}
      </Text>
    )
  }

  return (
    <View
      className={`ihui-state ${colorScheme === 'dark' ? 'ihui-state-dark' : ''}`}
      style={stateWrapStyle(dense)}
    >
      <View className="ihui-state-glyph-circle" style={stateGlyphBoxStyle(dense)}>
        <LineIcon
          name={icon}
          size={toRpx(dense ? ICON_SIZES.xl : EMPTY_ICON_PX)}
          strokeWidth={EMPTY_ICON_STROKE_WIDTH_PX}
          color="var(--color-master-gold)"
        />
      </View>
      <Text
        className="ihui-state-title"
        style={
          dense
            ? {
                fontSize: taroType.bodySm.fontSize,
                lineHeight: taroType.bodySm.lineHeight,
                fontWeight: FONT_WEIGHTS.medium,
              }
            : {
                fontSize: toRpx(rnType[EMPTY_TITLE_TIER].size),
                lineHeight: toRpx(rnType[EMPTY_TITLE_TIER].lineHeight),
                fontWeight: FONT_WEIGHTS.medium,
              }
        }
      >
        {title}
      </Text>
      {desc && !dense ? (
        <Text
          className="ihui-state-desc"
          style={{
            fontSize: toRpx(rnType[EMPTY_DESC_TIER].size),
            lineHeight: toRpx(rnType[EMPTY_DESC_TIER].lineHeight),
          }}
        >
          {desc}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          size="auto"
          variant="default"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          style={{ ...stateBtnBoxStyle }}
          onClick={onAction}
        >
          <Text className="ihui-state-btn-text" style={STATE_BTN_TEXT_STYLE}>
            {actionLabel}
          </Text>
        </Button>
      ) : null}
      {askAiLabel && onAskAi ? (
        <Button
          variant="ghost"
          size="auto"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          style={{ ...stateAskBtnStyle }}
          onClick={onAskAi}
        >
          <LineIcon name="sparkles" size={toRpx(ICON_SIZES.md)} color="var(--color-master-gold)" />
          <Text style={STATE_ASK_TEXT_STYLE}>{askAiLabel}</Text>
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
  askAiLabel?: string
  onAskAi?: () => void
  colorScheme?: Scheme
  dense?: boolean
}

export function ErrorState({
  message,
  onRetry,
  retryLabel = '重试',
  askAiLabel,
  onAskAi,
  colorScheme = 'light',
  dense = false,
}: ErrorStateProps) {
  return (
    <View
      className={`ihui-state ${colorScheme === 'dark' ? 'ihui-state-dark' : ''}`}
      style={stateWrapStyle(dense)}
    >
      <View className="ihui-state-glyph-circle" style={stateGlyphBoxStyle(dense)}>
        <LineIcon
          name="triangle-alert"
          size={toRpx(dense ? ICON_SIZES.xl : EMPTY_ICON_PX)}
          strokeWidth={EMPTY_ICON_STROKE_WIDTH_PX}
          color="var(--color-danger)"
        />
      </View>
      <Text
        className="ihui-state-title"
        style={
          dense
            ? {
                fontSize: taroType.bodySm.fontSize,
                lineHeight: taroType.bodySm.lineHeight,
                fontWeight: FONT_WEIGHTS.medium,
              }
            : {
                fontSize: toRpx(rnType[EMPTY_TITLE_TIER].size),
                lineHeight: toRpx(rnType[EMPTY_TITLE_TIER].lineHeight),
                fontWeight: FONT_WEIGHTS.medium,
              }
        }
      >
        {message}
      </Text>
      {onRetry ? (
        <Button
          size="auto"
          variant="default"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          style={{ ...stateBtnBoxStyle }}
          onClick={onRetry}
        >
          <Text className="ihui-state-btn-text" style={STATE_BTN_TEXT_STYLE}>
            {retryLabel}
          </Text>
        </Button>
      ) : null}
      {askAiLabel && onAskAi ? (
        <Button
          variant="ghost"
          size="auto"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          style={{ ...stateAskBtnStyle }}
          onClick={onAskAi}
        >
          <LineIcon name="sparkles" size={toRpx(ICON_SIZES.md)} color="var(--color-master-gold)" />
          <Text style={STATE_ASK_TEXT_STYLE}>{askAiLabel}</Text>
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
