// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { CSSProperties } from 'react'
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  taroType,
} from '@ihui/design-tokens'
import {
  EMPTY_BARE_PADDING_Y_PX,
  EMPTY_DENSE_GAP_PX,
  EMPTY_DENSE_GLYPH_PX,
  EMPTY_DENSE_PADDING_PX,
  EMPTY_GAP_PX,
  EMPTY_ICON_BOX_PX,
  EMPTY_ICON_PX,
  EMPTY_ICON_RADIUS_TIER,
  EMPTY_ICON_STROKE_WIDTH_PX,
  EMPTY_PADDING_Y_PX,
} from '@ihui/shared/ui/empty-state-spec'
import { SCREEN_STATES_STATE_MIN_HEIGHT_PX } from '@ihui/shared/ui/screen-states-spec'
import type {
  EmptyStateContractProps,
  ErrorStateContractProps,
  PressableCardContractProps,
  ScreenSkeletonContractProps,
} from '@ihui/shared/ui/screen-states-contract'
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
import { Tappable, Button } from '@ihui/ui-native'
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
/** 骨架卡片/列表行内边距：模块级拆开两条到 toRpx 的单一调用，避免三元表达式让跨端几何尺子读不到档位。 */
const SKELETON_CARD_PADDING = toRpx(rnSpacing.lg)
const SKELETON_ROW_PADDING = toRpx(rnSpacing['md-loose'])
/** 空态图标砖两档边长：各自独立过换算器，三元只选已换算好的字符串。 */
const STATE_GLYPH_BOX_DENSE_PX = toRpx(EMPTY_DENSE_GLYPH_PX)
const STATE_GLYPH_BOX_REGULAR_PX = toRpx(EMPTY_ICON_BOX_PX)
const STATE_BTN_TEXT_STYLE: CSSProperties = {
  fontSize: taroType.body.fontSize,
  lineHeight: taroType.body.lineHeight,
}

/** 圆角一律取 packages/design-tokens 的 rnRadius 单源,本文件不再自持 *_RADIUS 副本。 */
const blockBase = (): CSSProperties => ({
  backgroundColor: 'var(--color-muted)',
  borderRadius: toRpx(rnRadius[SKELETON_RADIUS_TIER]),
})

/* ────────────────────────── 1. 骨架屏 ────────────────────────── */

interface ScreenSkeletonProps extends ScreenSkeletonContractProps {}

export function ScreenSkeleton({
  variant = 'list',
  count = 4,
  colorScheme = 'light',
  testID,
}: ScreenSkeletonProps) {
  const blocks = Array.from({ length: Math.max(1, count) }, (_, i) => i)
  const key = `sk-${variant}-${colorScheme}`

  if (variant === 'grid') {
    return (
      <View
        id={testID}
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
                className="ihui-sk-shimmer state-grid-thumb"
                style={{
                  backgroundColor: 'var(--color-muted)',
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
      id={testID}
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
            padding: variant === 'card' ? SKELETON_CARD_PADDING : SKELETON_ROW_PADDING,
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

interface EmptyStateProps extends EmptyStateContractProps {
  /** 顶部真图标名（LineIcon/icons.ts）；与 glyph 二者其一，icon 优先。 */
  icon?: IconName
}

const EMPTY_BARE_PADDING_Y_RPX = toRpx(EMPTY_BARE_PADDING_Y_PX)
const BARE_PADDING_RPX: Record<NonNullable<EmptyStateProps['barePadding']>, string> = {
  none: toRpx(rnSpacing.none),
  sm: toRpx(rnSpacing.sm),
  lg: toRpx(rnSpacing.lg),
  xl: toRpx(rnSpacing.xl),
  '2xl': toRpx(rnSpacing['2xl']),
  '3xl': toRpx(rnSpacing['3xl']),
  '4xl': toRpx(rnSpacing['4xl']),
  '5xl': toRpx(rnSpacing['5xl']),
  '6xl': toRpx(rnSpacing['6xl']),
}

const stateGlyphBoxStyle = (dense: boolean): CSSProperties => ({
  width: dense ? STATE_GLYPH_BOX_DENSE_PX : STATE_GLYPH_BOX_REGULAR_PX,
  height: dense ? STATE_GLYPH_BOX_DENSE_PX : STATE_GLYPH_BOX_REGULAR_PX,
  borderRadius: toRpx(rnRadius[EMPTY_ICON_RADIUS_TIER]),
})

export function EmptyState({
  icon,
  glyph,
  title,
  desc,
  children,
  actionLabel,
  onAction,
  askAiLabel,
  onAskAi,
  aiPrompt,
  colorScheme = 'light',
  testID,
  dense = false,
  bare = false,
  bareSize = 'bodySm',
  bareTone = 'medium',
  barePadding,
  appearance = 'default',
}: EmptyStateProps) {
  const askDisabled = askAiLabel === false || aiPrompt === false
  const askHandler =
    onAskAi ??
    (() => {
      const prompt =
        typeof aiPrompt === 'string'
          ? aiPrompt
          : `我在小程序里遇到空态「${title}」,帮我判断原因并给出下一步该做什么。`
      void Taro.navigateTo({ url: `/pkg-ai/ai/chat?prompt=${encodeURIComponent(prompt)}` })
    })
  if (appearance === 'inline') {
    const askLabel = askDisabled ? null : typeof askAiLabel === 'string' ? askAiLabel : '问 AI'
    return (
      <View
        id={testID}
        className="flex flex-col items-center justify-center"
        style={{ paddingTop: toRpx(EMPTY_PADDING_Y_PX), paddingBottom: toRpx(EMPTY_PADDING_Y_PX) }}
      >
        <Text className="text-body text-muted-foreground">{title}</Text>
        {askLabel ? (
          <Button
            size="xs"
            variant="outline"
            className="mt-md"
            hoverClass="opacity-60"
            onClick={askHandler}
          >
            <Text className="text-label text-brand">{askLabel}</Text>
          </Button>
        ) : null}
      </View>
    )
  }
  if (bare) {
    const pad = barePadding ? BARE_PADDING_RPX[barePadding] : EMPTY_BARE_PADDING_Y_RPX
    return (
      <Text
        style={{
          display: 'block',
          textAlign: 'center',
          paddingTop: pad,
          paddingBottom: pad,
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
      id={testID}
      className={`ihui-state ${colorScheme === 'dark' ? 'ihui-state-dark' : ''}`}
      style={{
        padding: dense ? toRpx(EMPTY_DENSE_PADDING_PX) : toRpx(EMPTY_PADDING_Y_PX),
        gap: dense ? toRpx(EMPTY_DENSE_GAP_PX) : toRpx(EMPTY_GAP_PX),
        minHeight: dense ? 0 : toRpx(SCREEN_STATES_STATE_MIN_HEIGHT_PX),
      }}
    >
      <View className="ihui-state-glyph-circle" style={stateGlyphBoxStyle(dense)}>
        {icon ? (
          <LineIcon
            name={icon}
            size={toRpx(dense ? ICON_SIZES.xl : EMPTY_ICON_PX)}
            strokeWidth={EMPTY_ICON_STROKE_WIDTH_PX}
            color="var(--color-master-gold)"
          />
        ) : glyph ? (
          <Text className="ihui-state-glyph" style={{ color: 'var(--color-master-gold)' }}>
            {glyph}
          </Text>
        ) : (
          <LineIcon
            name="inbox"
            size={toRpx(dense ? ICON_SIZES.xl : EMPTY_ICON_PX)}
            strokeWidth={EMPTY_ICON_STROKE_WIDTH_PX}
            color="var(--color-master-gold)"
          />
        )}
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
                fontSize: taroType.title.fontSize,
                lineHeight: taroType.title.lineHeight,
                fontWeight: FONT_WEIGHTS.medium,
              }
        }
      >
        {title}
      </Text>
      {desc ? (
        <Text
          className="ihui-state-desc"
          style={{
            fontSize: taroType.body.fontSize,
            lineHeight: taroType.body.lineHeight,
          }}
        >
          {desc}
        </Text>
      ) : null}
      {children ? <View style={{ alignSelf: 'stretch' }}>{children}</View> : null}
      {actionLabel && onAction ? (
        <Button
          size="default"
          variant="default"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          onClick={onAction}
        >
          <Text className="ihui-state-btn-text" style={STATE_BTN_TEXT_STYLE}>
            {actionLabel}
          </Text>
        </Button>
      ) : null}
      {!askDisabled && (onAskAi || typeof askAiLabel === 'string') ? (
        <Button
          variant="secondary"
          size="xs"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          onClick={askHandler}
        >
          <LineIcon name="sparkles" size={toRpx(ICON_SIZES.md)} color="var(--color-master-gold)" />
          {typeof askAiLabel === 'string' ? askAiLabel : '问 AI'}
        </Button>
      ) : null}
    </View>
  )
}

/* ────────────────────── 3. 错误态 + 重试 ────────────────────── */

interface ErrorStateProps extends ErrorStateContractProps {}

export function ErrorState({
  message,
  desc,
  onRetry,
  retryLabel = '重试',
  askAiLabel,
  onAskAi,
  aiPrompt,
  colorScheme = 'light',
  testID,
  dense = false,
}: ErrorStateProps) {
  const askLabel =
    askAiLabel === false || aiPrompt === false
      ? null
      : onAskAi
        ? typeof askAiLabel === 'string'
          ? askAiLabel
          : '问 AI'
        : null
  const askHandler =
    onAskAi ??
    (() => {
      const prompt =
        typeof aiPrompt === 'string'
          ? aiPrompt
          : `我在小程序里遇到错误「${message}」,帮我判断原因并给出下一步该做什么。`
      void Taro.navigateTo({ url: `/pkg-ai/ai/chat?prompt=${encodeURIComponent(prompt)}` })
    })
  return (
    <View
      id={testID}
      className={`ihui-state ${colorScheme === 'dark' ? 'ihui-state-dark' : ''}`}
      style={{
        padding: dense ? toRpx(EMPTY_DENSE_PADDING_PX) : toRpx(EMPTY_PADDING_Y_PX),
        gap: dense ? toRpx(EMPTY_DENSE_GAP_PX) : toRpx(EMPTY_GAP_PX),
        minHeight: dense ? 0 : toRpx(SCREEN_STATES_STATE_MIN_HEIGHT_PX),
      }}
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
                fontSize: taroType.title.fontSize,
                lineHeight: taroType.title.lineHeight,
                fontWeight: FONT_WEIGHTS.medium,
              }
        }
      >
        {message}
      </Text>
      {desc && !dense ? (
        <Text
          className="ihui-state-desc"
          style={{ fontSize: taroType.body.fontSize, lineHeight: taroType.body.lineHeight }}
        >
          {desc}
        </Text>
      ) : null}
      {onRetry ? (
        <Button
          size="default"
          variant="default"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          onClick={onRetry}
        >
          <Text className="ihui-state-btn-text" style={STATE_BTN_TEXT_STYLE}>
            {retryLabel}
          </Text>
        </Button>
      ) : null}
      {askLabel ? (
        <Button
          variant="secondary"
          size="xs"
          className="ihui-state-btn"
          hoverClass="opacity-60"
          onClick={askHandler}
        >
          <LineIcon name="sparkles" size={toRpx(ICON_SIZES.md)} color="var(--color-master-gold)" />
          {askLabel}
        </Button>
      ) : null}
    </View>
  )
}

/* ────────────────── 4. 按压卡片(小程序端无触感能力,故无 haptics prop) ────────────────── */

interface PressableCardProps extends PressableCardContractProps {
  style?: CSSProperties
}

export function PressableCard({
  children,
  onPress,
  colorScheme = 'light',
  style,
  testID,
  accessibilityLabel,
}: PressableCardProps) {
  return (
    <Tappable
      id={testID}
      aria-label={accessibilityLabel}
      className={`press-card ${colorScheme === 'dark' ? 'press-card-dark' : ''} flex-col items-stretch justify-start`}
      hoverClass="opacity-60"
      onClick={onPress}
      style={style}
    >
      {children as never}
    </Tappable>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
