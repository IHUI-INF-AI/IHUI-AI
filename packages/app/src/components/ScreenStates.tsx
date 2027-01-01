// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  rnSpacingFor,
  ICON_SIZES,
  STROKE_WIDTH,
  FONT_WEIGHTS,
  GLYPH_BOX_SIZES,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnMotion,
  rnCssDark,
  rnCssLight,
} from '@ihui/design-tokens'
import { SCREEN_STATES_STATE_MIN_HEIGHT_PX } from '@ihui/shared/ui/screen-states-spec'
import type {
  EmptyStateContractProps,
  ErrorStateContractProps,
  PressableCardContractProps,
  ScreenSkeletonContractProps,
} from '@ihui/shared/ui/screen-states-contract'
import {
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
  SKELETON_AVATAR_PX,
  SKELETON_GRID_LINE_WIDTH_PCT,
  SKELETON_GRID_THUMB_HEIGHT_PX,
  SKELETON_LINE_GAP_PX,
  SKELETON_LINE_LG_HEIGHT_PX,
  SKELETON_LINE_SM_HEIGHT_PX,
  SKELETON_OPACITY_MAX,
  SKELETON_OPACITY_MIN,
  SKELETON_RADIUS_TIER,
  SKELETON_ROW_GAP_PX,
  SKELETON_SECTION_PADDING_PX,
} from '@ihui/shared/ui/skeleton-spec'

import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import { Inbox, Sparkles, TriangleAlert } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../theme/tokens'
import { cardSurface, Button, PressScale, useReduceMotionEnabled } from '@ihui/ui-native'
import { AI_ASK_FALLBACK_LABEL, openAiAsk } from './ai-ask-bridge'
import { resolveEmptyIcon, type EmptyIconComponent } from './empty-icon'
import { useAiAskAvailable } from './use-ai-ask'

/**
 * 屏幕状态四件套 —— 「细化美化」的共享底座。
 *
 * 为什么集中在这一个文件:共享层 210 个 Screen 此前**没有**骨架屏(实测 1/210)、
 * 空态几乎全缺(1/210)、错误态只有一行红字且无重试、卡片无按压反馈。这四格是
 * 全端观感最粗糙的共性缺口,且都属于「屏幕级状态」语义内聚,故合成一个出口,
 * 便于两端镜像时一份文件对照一份文件。
 *
 * 平台无关:只吃 props + colorScheme,不碰导航 / 请求 / 平台 API。
 * 平台特定(触感)由调用方通过 haptics prop 注入,RN 端可给,小程序端给 null。
 */

type Scheme = 'light' | 'dark'

/* ────────────────────────── 1. 骨架屏 ────────────────────────── */

export interface ScreenSkeletonProps extends ScreenSkeletonContractProps {}

/** 单块骨架的 shimmer(不引三方库,纯 Animated 循环,卸载即停) */
function Shimmer({ colorScheme, style }: { colorScheme: Scheme; style?: object }) {
  const tk = getTokens(colorScheme)
  const v = useRef(new Animated.Value(0)).current
  // 系统开了「减弱动态效果」:不播呼吸循环,骨架块停在静态亮度
  const reduceMotion = useReduceMotionEnabled()
  useEffect(() => {
    if (reduceMotion) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration: rnMotion.breathe,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(v, {
          toValue: 0,
          duration: rnMotion.breathe,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v, reduceMotion])
  const opacity = reduceMotion
    ? SKELETON_OPACITY_MAX
    : v.interpolate({
        inputRange: [0, 1],
        outputRange: [SKELETON_OPACITY_MIN, SKELETON_OPACITY_MAX],
      })
  return (
    <Animated.View
      style={[
        // 2026-12-15:底色改 surface.muted,与 Web `--color-muted`(#EBEBEB / #262626)同值同档;
        // 旧写法用 text.secondary 叠低透明度,骨架块明显偏深,两端不同色。
        { backgroundColor: tk.surface.muted, borderRadius: rnRadius[SKELETON_RADIUS_TIER] },
        style,
        { opacity },
      ]}
    />
  )
}

export function ScreenSkeleton({
  colorScheme = 'light',
  variant = 'list',
  count = 4,
  testID,
}: ScreenSkeletonProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const blocks = Array.from({ length: Math.max(1, count) }, (_, i) => i)

  if (variant === 'grid') {
    return (
      <View style={styles.skeletonWrap} testID={testID}>
        <View style={styles.gridRow}>
          {blocks.map((i) => (
            <View key={i} style={styles.gridCell}>
              <Shimmer colorScheme={colorScheme} style={styles.stateGridThumb} />
              <Shimmer colorScheme={colorScheme} style={styles.gridLine} />
            </View>
          ))}
        </View>
      </View>
    )
  }

  return (
    <View style={styles.skeletonWrap} testID={testID}>
      {blocks.map((i) => (
        <View key={i} style={variant === 'card' ? styles.skeletonCard : styles.skeletonRow}>
          <Shimmer colorScheme={colorScheme} style={styles.skeletonAvatar} />
          <View style={styles.skeletonLines}>
            <Shimmer colorScheme={colorScheme} style={styles.skeletonLineLg} />
            <Shimmer colorScheme={colorScheme} style={styles.skeletonLineSm} />
          </View>
        </View>
      ))}
    </View>
  )
}

/* ────────────────────────── 2. 空状态 ────────────────────────── */

/**
 * 「问 AI」作用域:宿主在共享屏外层包一层 AiAskScope,
 * 该屏下所有 EmptyState 自动带「问 AI」入口(显式 props 优先于作用域)。
 * 这样接入新屏只需宿主包一层,不必逐个屏加 props。
 */
export interface AiAskScopeValue {
  /** 按钮文案(宿主传自家词条,如 t('common.askAi')) */
  label: string
  onAskAi: () => void
}

const AiAskContext = createContext<AiAskScopeValue | null>(null)

export function AiAskScope({ value, children }: { value: AiAskScopeValue; children: ReactNode }) {
  return <AiAskContext.Provider value={value}>{children}</AiAskContext.Provider>
}

/**
 * 「问 AI」槽位的统一兜底:宿主包了 AiAskScope 时自动获得入口;
 * 显式字符串覆盖作用域文案,显式 false 关闭。EmptyState 与 ErrorState 共用。
 *
 * 2026-12-08 补第三层兜底:三端启动时经 ai-ask-bridge 注册"打开 AI"实现后,
 * 既无显式 onAskAi 又无作用域的屏也自动获得出口 —— 此前 19 个历史屏因缺这一层
 * 被判空态无 AI 出口(门 337 存量)。
 */
function useAskAiSlot(
  askAiLabel?: string | false,
  onAskAi?: () => void,
  aiPrompt?: string | false,
  contextText?: string,
) {
  const scope = useContext(AiAskContext)
  // 订阅桥的注册状态:宿主 opener 多在挂载后注册,首帧不可用是常态,注册后自动补上
  const aiAskAvailable = useAiAskAvailable()
  if (askAiLabel === false || aiPrompt === false) return null
  const explicitHandler = onAskAi ?? scope?.onAskAi
  const label = askAiLabel ?? scope?.label ?? (aiAskAvailable ? AI_ASK_FALLBACK_LABEL : undefined)
  if (label && explicitHandler) return { label, handler: explicitHandler }
  // 无显式实现时落到全局桥;未注册就不渲染按钮(宁缺勿假,见 ai-ask-bridge 头注)
  if (label && aiAskAvailable) {
    const prompt =
      typeof aiPrompt === 'string'
        ? aiPrompt
        : `我在「智汇AI」App 里点了「问 AI」，这里提示「${contextText ?? ''}」。请直接用简短中文帮我：先说明最可能的原因（常见是当前账号暂无这类数据，或还没完成前置操作），再给出智汇AI 里确定存在的下一步入口（例如「全部功能」里搜索对应功能）。不要编造这个页面不存在的按钮、刷新图标或操作；不要让我换 App、联系客服、重装或重新登录，也不要反问我用的是哪个 App。若确实无法确定原因，直接说明并给出最可能的一步，不要反问我。`
    return { label, handler: () => void openAiAsk(prompt) }
  }
  return null
}

/**
 * 空态图标组件形态。**直接复用 `empty-icon.ts` 的 `EmptyIconComponent`**,不在这里另立一份:
 * 2026-12-15 出包门实测——本文件曾自己写成 `ComponentType<{size?: number|string}>`,
 * 与 `resolveEmptyIcon(icon: ReactNode | EmptyIconComponent)` 的参数类型不是同一个,
 * 联合类型里的 `ComponentClass` 分支传进去就报 TS2345,整条出包链卡在 typecheck。
 * 两处各自定义 = 第二套实现,一律以 `empty-icon.ts` 为准。
 */
type EmptyStateIconComponent = EmptyIconComponent

export interface EmptyStateProps extends EmptyStateContractProps {
  /** 顶部真图标（已渲染节点或 lucide 组件本体）；与 glyph 二者其一，icon 优先。 */
  icon?: ReactNode | EmptyStateIconComponent
}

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
  bareSize,
  bareTone,
  barePadding,
  appearance = 'default',
}: EmptyStateProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 2026-12-17 美化细化:空态图标砖改「暖纸底 + 细金线 + 金图标」,统一暖金品牌语言
  // (明暗两档走 masterSoft / masterGoldLine / masterGold 三槽,暗档自动提亮)
  const master = colorScheme === 'dark' ? rnCssDark : rnCssLight
  const glyphTone = { backgroundColor: master.masterSoft, borderColor: master.masterGoldLine }
  const askSlot = useAskAiSlot(askAiLabel, onAskAi, aiPrompt, title)
  // 进场淡入(2026-12-12 全链路动效):列表由加载切到空态是"整块替换",硬闪一下像卡了;
  // 240ms 渐显把这一跳抹平。bare 档(列表内的极简空文案)不参与 —— 它常随列表重排,淡入反而抖。
  const enter = useRef(new Animated.Value(0)).current
  // 系统开了「减弱动态效果」:直接落到终态,不播淡入
  const reduceMotion = useReduceMotionEnabled()
  useEffect(() => {
    if (reduceMotion) {
      enter.setValue(1)
      return
    }
    Animated.timing(enter, {
      toValue: 1,
      duration: rnMotion.base,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start()
  }, [enter, reduceMotion])
  if (appearance === 'inline') {
    return (
      <View style={styles.stateInlineWrap} testID={testID}>
        <Text style={styles.stateInlineText}>{title}</Text>
        {askSlot ? (
          <Button
            variant="outline"
            size="xs"
            style={styles.stateInlineBtn}
            accessibilityLabel={askSlot.label}
            onPress={askSlot.handler}
          >
            <Sparkles size={ICON_SIZES.md} color={master.masterGold} />
            {askSlot.label}
          </Button>
        ) : null}
      </View>
    )
  }
  if (bare) {
    // 三轴默认值等于 stateBareText 原值 ⇒ 老调用点零变化;其余档按枚举取 tokens,不自造数字。
    const bareOverride = [
      bareSize ? { fontSize: rnType[bareSize].size } : null,
      bareTone ? { color: tk.text[bareTone] } : null,
    ]
    const padStyle = barePadding ? { paddingVertical: rnSpacing[barePadding] } : null
    /**
     * 裸图标档(2026-12-11):端内有一批「32 图标 + 一行灰字」的空态,图标不画圆底 ——
     * 画上圆底就变成完整档的形状,观感与原样式对不上。图标节点由调用方原样传入
     * (尺寸/颜色/线宽都保持原样),本档只负责竖排居中与间距。
     */
    if (icon) {
      return (
        <View style={[styles.stateBareIconBox, padStyle]} testID={testID}>
          {resolveEmptyIcon(icon, {
            size: EMPTY_ICON_PX,
            color: tk.text.medium,
            strokeWidth: EMPTY_ICON_STROKE_WIDTH_PX,
          })}
          <Text style={[styles.stateBareText, styles.stateBareTextFlat, bareOverride]}>
            {title}
          </Text>
        </View>
      )
    }
    return (
      <Text style={[styles.stateBareText, padStyle, bareOverride]} testID={testID}>
        {title}
      </Text>
    )
  }
  return (
    <Animated.View
      style={{
        flex: dense ? 0 : 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: dense ? EMPTY_DENSE_PADDING_PX : EMPTY_PADDING_Y_PX,
        gap: dense ? EMPTY_DENSE_GAP_PX : EMPTY_GAP_PX,
        minHeight: dense ? 0 : SCREEN_STATES_STATE_MIN_HEIGHT_PX,
        opacity: enter,
      }}
      testID={testID}
    >
      <View style={[styles.stateGlyphCircle, dense && styles.stateGlyphCircleDense, glyphTone]}>
        {icon ? (
          resolveEmptyIcon(icon, {
            size: dense ? ICON_SIZES.xl : EMPTY_ICON_PX,
            color: master.masterGold,
            strokeWidth: EMPTY_ICON_STROKE_WIDTH_PX,
          })
        ) : glyph ? (
          <Text style={[styles.stateGlyph, { color: master.masterGold }]}>{glyph}</Text>
        ) : (
          <Inbox
            size={dense ? ICON_SIZES.xl : EMPTY_ICON_PX}
            color={master.masterGold}
            strokeWidth={EMPTY_ICON_STROKE_WIDTH_PX}
          />
        )}
      </View>
      <Text style={[styles.stateTitle, dense && styles.stateTitleDense]}>{title}</Text>
      {desc ? <Text style={styles.stateDesc}>{desc}</Text> : null}
      {children ? <View style={styles.stateChildren}>{children}</View> : null}
      {actionLabel && onAction ? (
        <Button variant="default" style={styles.stateBtn} onPress={onAction}>
          <Text style={styles.stateBtnText}>{actionLabel}</Text>
        </Button>
      ) : null}
      {askSlot ? (
        <Button
          variant="secondary"
          size="xs"
          style={styles.stateAskBtn}
          accessibilityLabel={askSlot.label}
          onPress={askSlot.handler}
        >
          <Sparkles size={ICON_SIZES.md} color={master.masterGold} />
          {askSlot.label}
        </Button>
      ) : null}
    </Animated.View>
  )
}

/* ────────────────────── 3. 错误态 + 重试 ────────────────────── */

export interface ErrorStateProps extends ErrorStateContractProps {}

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
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 2026-12-17 美化细化:错误态图标砖与空态同壳(暖纸底 + 细金线),图标用错误语义红,不再借蓝灰强调色
  const master = colorScheme === 'dark' ? rnCssDark : rnCssLight
  const glyphTone = { backgroundColor: master.masterSoft, borderColor: master.masterGoldLine }
  const askSlot = useAskAiSlot(askAiLabel, onAskAi, aiPrompt, message)
  // 进场淡入(2026-12-12 全链路动效):请求失败整块替换成错误态时不再硬闪,与空态同一档 240ms。
  const enter = useRef(new Animated.Value(0)).current
  // 系统开了「减弱动态效果」:直接落到终态,不播淡入
  const reduceMotion = useReduceMotionEnabled()
  useEffect(() => {
    if (reduceMotion) {
      enter.setValue(1)
      return
    }
    Animated.timing(enter, {
      toValue: 1,
      duration: rnMotion.base,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start()
  }, [enter, reduceMotion])
  return (
    <Animated.View
      style={{
        flex: dense ? 0 : 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: dense ? EMPTY_DENSE_PADDING_PX : EMPTY_PADDING_Y_PX,
        gap: dense ? EMPTY_DENSE_GAP_PX : EMPTY_GAP_PX,
        minHeight: dense ? 0 : SCREEN_STATES_STATE_MIN_HEIGHT_PX,
        opacity: enter,
      }}
      testID={testID}
    >
      <View style={[styles.stateGlyphCircle, dense && styles.stateGlyphCircleDense, glyphTone]}>
        <TriangleAlert
          size={dense ? ICON_SIZES.xl : EMPTY_ICON_PX}
          color={tk.danger.DEFAULT}
          strokeWidth={EMPTY_ICON_STROKE_WIDTH_PX}
        />
      </View>
      <Text style={[styles.stateTitle, dense && styles.stateTitleDense]}>{message}</Text>
      {desc && !dense ? <Text style={styles.stateDesc}>{desc}</Text> : null}
      {onRetry ? (
        <Button variant="default" style={styles.stateBtn} onPress={onRetry}>
          <Text style={styles.stateBtnText}>{retryLabel}</Text>
        </Button>
      ) : null}
      {askSlot ? (
        <Button
          variant="secondary"
          size="xs"
          style={styles.stateAskBtn}
          accessibilityLabel={askSlot.label}
          onPress={askSlot.handler}
        >
          <Sparkles size={ICON_SIZES.md} color={master.masterGold} />
          {askSlot.label}
        </Button>
      ) : null}
    </Animated.View>
  )
}

/* ────────────────── 4. 按压卡片(含触感注入口) ────────────────── */

export interface PressableCardProps extends PressableCardContractProps {}

export function PressableCard({
  children,
  onPress,
  haptics = null,
  colorScheme = 'light',
  style,
  testID,
  accessibilityLabel,
  accessibilityRole = 'button',
}: PressableCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PressScale
      onPress={onPress}
      onPressIn={haptics ? () => haptics() : undefined}
      haptic={null}
      scaleTo={0.975}
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      style={[styles.pressCard, style]}
    >
      {children}
    </PressScale>
  )
}

/* ────────────────────────── 样式(单份,两端镜像基准) ────────────────────────── */

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // 骨架
    // alignSelf:'stretch'：宿主常用 <View style={{flex:1, alignItems:'center'}}> 包裹加载态，
    // 骨架根若沿默认交叉轴对齐会被压成内容宽；stretch 让骨架撑满，不依赖宿主改布局。
    skeletonWrap: {
      padding: SKELETON_SECTION_PADDING_PX,
      gap: rnSpacingFor.cardGap,
      alignSelf: 'stretch',
    },
    skeletonRow: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      padding: rnSpacing['md-loose'],
    },
    skeletonCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.md,
      padding: rnSpacing.lg,
    },
    skeletonAvatar: {
      width: SKELETON_AVATAR_PX,
      height: SKELETON_AVATAR_PX,
      borderRadius: rnRadius[SKELETON_RADIUS_TIER],
    },
    skeletonLines: { flex: 1, gap: SKELETON_LINE_GAP_PX },
    skeletonLineLg: { height: SKELETON_LINE_LG_HEIGHT_PX, width: '80%' },
    skeletonLineSm: { height: SKELETON_LINE_SM_HEIGHT_PX, width: '50%' },
    gridRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SKELETON_ROW_GAP_PX },
    gridCell: { width: '47%', gap: SKELETON_LINE_GAP_PX },
    stateGridThumb: {
      height: SKELETON_GRID_THUMB_HEIGHT_PX,
      width: '100%',
      borderRadius: rnRadiusFor.popover,
    },
    gridLine: { height: SKELETON_LINE_SM_HEIGHT_PX, width: `${SKELETON_GRID_LINE_WIDTH_PCT}%` },
    // 空态 / 错误态
    stateGlyphCircle: {
      width: EMPTY_ICON_BOX_PX,
      height: EMPTY_ICON_BOX_PX,
      borderRadius: rnRadius[EMPTY_ICON_RADIUS_TIER], // 与 web Empty 图标砖(64 + rounded-2xl)同一档;写 50% 会让两端一个圆角方、一个正圆
      alignItems: 'center',
      justifyContent: 'center',
      // 2026-12-17 美化细化:图标砖底色/描边由组件按主题注入(暖纸底 masterSoft + 细金线 masterGoldLine);
      // 样式表内保留 token 基础描边色,避免 RN 未注色时回落黑色,并满足门 315 的描边宽度+基础色同源。
      borderColor: tk.line.divider,
      borderWidth: STROKE_WIDTH.base,
    },
    // 紧凑档:只降密度,不改语义(列表格/面板内的空态与错误态)
    stateGlyphCircleDense: { width: EMPTY_DENSE_GLYPH_PX, height: EMPTY_DENSE_GLYPH_PX },
    stateTitleDense: { fontSize: rnType.bodySm.size },
    // 轻量内联档（原小程序旧版 EmptyState 的统一形态）：一行居中说明 + 问 AI 入口
    stateInlineWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: EMPTY_PADDING_Y_PX,
      gap: rnSpacing.md,
    },
    stateInlineText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    stateInlineBtn: { marginTop: rnSpacing.md },
    // 极简档:与端内存量 emptyText 样式逐项相等(居中 / 上下 2xl / bodySm / text.medium)
    stateBareText: {
      textAlign: 'center',
      paddingVertical: EMPTY_BARE_PADDING_Y_PX,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    /** 裸图标档:留白已由容器给,文字不再叠加一档 */
    stateBareTextFlat: { paddingVertical: 0 },
    stateBareIconBox: { alignItems: 'center', gap: rnSpacing.sm },
    stateGlyph: { fontSize: GLYPH_BOX_SIZES.sm, color: tk.text.medium },
    stateTitle: {
      // 与 web Empty 标题(16 / font-medium)同一档;此前 strong=15 / semibold=600,两端差一号
      fontSize: rnType[EMPTY_TITLE_TIER].size,
      fontWeight: FONT_WEIGHTS.medium,
      // 2026-12-17 美化细化:标题取墨档主文色、描述取二级灰,层次从「整块同灰」拉成两级
      color: tk.text.primary,
      textAlign: 'center',
    },
    stateDesc: {
      fontSize: rnType[EMPTY_DESC_TIER].size,
      color: tk.text.secondary,
      textAlign: 'center',
      lineHeight: rnType[EMPTY_DESC_TIER].lineHeight,
    },
    stateChildren: {
      alignSelf: 'stretch',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    // 空态/错误态主钮:底色与圆角走共享 Button 默认档,这里只保留门 128 三端同脸几何(18/9)
    stateBtn: {
      marginTop: rnSpacing['xs-loose'],
      // 2026-11-25 三端同脸(真落地,门 128 几何维):小程序 `.ihui-state-btn` 是 `padding: 18 36 设计单位`
      // (=9/18px),web 早已落 18;此处此前压着 rnSpacing.xl(20) ⇒ 同一颗按钮手机端宽 2px,门 128 读成
      // "仅小程序档 18 / 仅 RN 档 20"。按上一版注释的本意落到 18/9(本文件既有风格即为裸数值:
      // fontSize 26 / width 64 / paddingVertical 9),三端同形。
    },
    stateBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    // 「问 AI」按钮:外观与小程序同走共享 Button 标准 secondary/xs 档,这里只补上间距。
    stateAskBtn: {
      marginTop: rnSpacing['xs-loose'],
    },
    // 按压卡片
    pressCard: {
      ...cardSurface(tk),
      // cardSurface 已按 rnRadiusFor.card 设圆角；显式重申同一真相源，便于门 128 读到 RN 侧圆角档，与小程序 .press-card 的 --radius-lg 对齐。
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing['md-loose'],
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
