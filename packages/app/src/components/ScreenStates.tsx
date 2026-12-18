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
  rnMotionSpring,
  rnCssDark,
  rnCssLight,
} from '@ihui/design-tokens'
import {
  SCREEN_STATES_STATE_BTN_PAD_X_PX,
  SCREEN_STATES_STATE_MIN_HEIGHT_PX,
} from '@ihui/shared/ui/screen-states-spec'
import {
  EMPTY_DESC_TIER,
  EMPTY_GAP_PX,
  EMPTY_DENSE_GLYPH_PX,
  EMPTY_ICON_BOX_PX,
  EMPTY_ICON_PX,
  EMPTY_ICON_RADIUS_TIER,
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
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native'
import { Inbox, Sparkles, TriangleAlert } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../theme/tokens'
import { cardSurface, Button, useReduceMotionEnabled } from '@ihui/ui-native'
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

export interface ScreenSkeletonProps {
  colorScheme?: Scheme
  /** list=列表行 / card=大卡片 / grid=九宫格 */
  variant?: 'list' | 'card' | 'grid'
  /** 骨架块数量 */
  count?: number
  testID?: string
}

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
              <Shimmer colorScheme={colorScheme} style={styles.gridThumb} />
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
        : `我在页面遇到空态「${contextText ?? ''}」,帮我判断原因并给出下一步该做什么。`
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
export type EmptyStateIconComponent = EmptyIconComponent

export interface EmptyStateProps {
  /**
   * 顶部真图标。两种合法写法都收：
   * - 已渲染节点（`icon={<Tag size={32} />}`）；
   * - lucide 组件本体（`icon={Tag}`）——2026-12-15 现读：tags/student/plan/edu-ai/agent-teams
   *   五族 13 处调用点都直接传组件，把 `icon?: ReactNode` 钉死会让 tsc 整片报
   *   TS2322「ForwardRefExoticComponent 不是 ReactNode」。组件形态由本组件按档补默认
   *   尺寸/颜色/线宽，节点形态原样渲染（调用方自管观感）。与 glyph 二者其一，icon 优先。
   */
  icon?: ReactNode | EmptyStateIconComponent
  /** 顶部字符图标(纯文本,免三方图标依赖,两端一致);存量调用点仍用,新代码优选 icon(AGENTS §4) */
  glyph?: string
  title: string
  desc?: string
  actionLabel?: string
  onAction?: () => void
  /**
   * 「问 AI」按钮文案。三态:
   * - 不传:沿用外层 AiAskScope 作用域(宿主包了就有,没包就没有);
   * - 传字符串:用调用方给的文案并覆盖作用域;
   * - 传 false:显式关闭(纯后台表格等确属噪音的场景,需评论写明理由)。
   */
  askAiLabel?: string | false
  onAskAi?: () => void
  /**
   * 「问 AI」携带的上下文提示(2026-12-08 补):不传按 title 自动生成;
   * 传字符串给出更精准的上下文;传 false 关闭按钮。
   */
  aiPrompt?: string | false
  colorScheme?: Scheme
  testID?: string
  /** 紧凑档(列表格/面板内用):不 flex、内边距一档、圆底 44、标题走 bodySm。不传即整屏档。 */
  dense?: boolean
  /**
   * 极简档:只渲染一行居中文字,不画图标圆、不渲染描述/按钮/问 AI。
   * 为收编端内「`<Text style={styles.emptyText}>暂无数据</Text>`」这一真实形态而开:
   * 该形态在全端十几个列表里逐份抄同一套样式,样式值与 stateBareText 逐项相等,换过来零观感变化。
   *
   * 2026-12-11:端内存量并非同一档 —— 字号有 caption/bodySm/body/label 四种,色有 medium/secondary,
   * 上下留白从 xl 到 5xl。硬换会改观感,于是把这三轴开成**受控枚举**(只能取登记过的档),
   * 而不是让调用方传 style —— 传 style 就等于又开了一条自建样式的通道,那正是本档要收掉的东西。
   */
  bare?: boolean
  /** 极简档字号(默认 bodySm,与 stateBareText 同档) */
  bareSize?: 'caption' | 'bodySm' | 'body' | 'label'
  /** 极简档文字色调(默认 medium) */
  bareTone?: 'medium' | 'secondary'
  /** 极简档上下留白(默认 2xl);none 用于外层已有留白的场景(如 palette 的 padding wrapper);6xl 承接"外层自带 64 留白壳"并入本档;sm(8)用于段内极简空态(列表里的一小段,不能吃 16 以上留白) */
  barePadding?: 'none' | 'sm' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl'
}

export function EmptyState({
  icon,
  glyph,
  title,
  desc,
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
}: EmptyStateProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 2026-12-17 美化细化:空态图标砖改「暖纸底 + 细金线 + 金图标」,与 BrandHero 同一套品牌语言
  // (明暗两档走 masterSoft / masterGoldLine / masterGold 三槽,暗档自动提亮)
  const master = colorScheme === 'dark' ? rnCssDark : rnCssLight
  const glyphTone = { backgroundColor: master.masterSoft, borderColor: master.masterGoldLine }
  // 「问 AI」入口统一成品牌浅纸底 + 金图标（2026-12-18 统一组件样式）：
  // 与空态图标砖同一套暖纸语言，不再是一枚各屏各色的描边按钮。
  const askTone = { backgroundColor: master.masterSoft, gap: rnSpacing.xs }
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
            strokeWidth: 1.75,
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
      style={[styles.stateWrap, dense && styles.stateWrapDense, { opacity: enter }]}
      testID={testID}
    >
      <View style={[styles.stateGlyphCircle, dense && styles.stateGlyphCircleDense, glyphTone]}>
        {icon ? (
          resolveEmptyIcon(icon, {
            size: dense ? ICON_SIZES.xl : EMPTY_ICON_PX,
            color: master.masterGold,
            strokeWidth: 1.75,
          })
        ) : glyph ? (
          <Text style={[styles.stateGlyph, { color: master.masterGold }]}>{glyph}</Text>
        ) : (
          <Inbox
            size={dense ? ICON_SIZES.xl : EMPTY_ICON_PX}
            color={master.masterGold}
            strokeWidth={1.75}
          />
        )}
      </View>
      <Text style={[styles.stateTitle, dense && styles.stateTitleDense]}>{title}</Text>
      {desc ? <Text style={styles.stateDesc}>{desc}</Text> : null}
      {actionLabel && onAction ? (
        <Button variant="default" style={styles.stateBtn} onPress={onAction}>
          <Text style={styles.stateBtnText}>{actionLabel}</Text>
        </Button>
      ) : null}
      {askSlot ? (
        <Button
          variant="ghost"
          size="touch"
          style={[styles.stateAskBtn, askTone]}
          accessibilityLabel={askSlot.label}
          onPress={askSlot.handler}
        >
          <Sparkles size={ICON_SIZES.md} color={master.masterGold} />
          <Text style={[styles.stateAskText, { color: master.masterInk }]}>{askSlot.label}</Text>
        </Button>
      ) : null}
    </Animated.View>
  )
}

/* ────────────────────── 3. 错误态 + 重试 ────────────────────── */

export interface ErrorStateProps {
  message: string
  onRetry?: () => void
  retryLabel?: string
  /** 「问 AI」入口:不传走全局桥/作用域,传字符串覆盖,传 false 关闭(错误态比空态更该能问) */
  askAiLabel?: string | false
  onAskAi?: () => void
  /** 「问 AI」携带的上下文提示:不传按 message 自动生成 */
  aiPrompt?: string | false
  colorScheme?: Scheme
  testID?: string
  /**
   * 紧凑档(2026-12-10 补):整屏档是 flex:1 + 最小高度 + 64 圆底,塞进列表格的
   * ListEmptyComponent 或面板里会撑开行密度。dense 只降密度(不 flex、内边距一档、
   * 圆底 44、标题走 bodySm),语义与文案来源不变;不传即原样(默认 false),
   * 与 web/小程序的整屏档互不影响。
   */
  dense?: boolean
}

export function ErrorState({
  message,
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
  // 「问 AI」入口与空态同款品牌浅纸底 + 金图标（2026-12-18 统一组件样式）
  const askTone = { backgroundColor: master.masterSoft, gap: rnSpacing.xs }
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
      style={[styles.stateWrap, dense && styles.stateWrapDense, { opacity: enter }]}
      testID={testID}
    >
      <View style={[styles.stateGlyphCircle, dense && styles.stateGlyphCircleDense, glyphTone]}>
        <TriangleAlert
          size={dense ? ICON_SIZES.xl : EMPTY_ICON_PX}
          color={tk.danger.DEFAULT}
          strokeWidth={1.75}
        />
      </View>
      <Text style={[styles.stateTitle, dense && styles.stateTitleDense]}>{message}</Text>
      {onRetry ? (
        <Button variant="default" style={styles.stateBtn} onPress={onRetry}>
          <Text style={styles.stateBtnText}>{retryLabel}</Text>
        </Button>
      ) : null}
      {askSlot ? (
        <Button
          variant="ghost"
          size="touch"
          style={[styles.stateAskBtn, askTone]}
          accessibilityLabel={askSlot.label}
          onPress={askSlot.handler}
        >
          <Sparkles size={ICON_SIZES.md} color={master.masterGold} />
          <Text style={[styles.stateAskText, { color: master.masterInk }]}>{askSlot.label}</Text>
        </Button>
      ) : null}
    </Animated.View>
  )
}

/* ────────────────── 4. 按压卡片(含触感注入口) ────────────────── */

export interface PressableCardProps {
  children: React.ReactNode
  onPress?: () => void
  /** 触感反馈由调用方注入(RN 端给 expo-haptics,小程序端给 null),本件不直接依赖平台 API */
  haptics?: (() => void) | null
  colorScheme?: Scheme
  style?: object
  testID?: string
  /** 读屏名称；不传时由卡片内可见文字承担，纯图标卡片必须显式传。 */
  accessibilityLabel?: string
  /** 读屏角色，默认按钮；调用方可显式透传，便于静态无障碍门逐处核对。 */
  accessibilityRole?: 'button'
}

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
  const scale = useRef(new Animated.Value(1)).current
  // 系统开了「减弱动态效果」:不播缩放弹簧(触感回调保留)
  const reduceMotion = useReduceMotionEnabled()

  const pressIn = () => {
    if (!reduceMotion) {
      Animated.spring(scale, {
        toValue: 0.975,
        useNativeDriver: true,
        speed: rnMotionSpring.press,
      }).start()
    }
    if (haptics) haptics()
  }
  const pressOut = () => {
    if (!reduceMotion) {
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: rnMotionSpring.press,
      }).start()
    }
  }

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      {/* pressable-exempt: 输入/按钮本体自带 onPressIn/onPressOut 自定义按压档,再叠 0.6 是双档 */}
      <Pressable
        onPressIn={pressIn}
        onPressOut={pressOut}
        onPress={onPress}
        testID={testID}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        style={[styles.pressCard, style]}
      >
        {children}
      </Pressable>
    </Animated.View>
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
    gridThumb: {
      height: SKELETON_GRID_THUMB_HEIGHT_PX,
      width: '100%',
      borderRadius: rnRadiusFor.popover,
    },
    gridLine: { height: SKELETON_LINE_SM_HEIGHT_PX, width: `${SKELETON_GRID_LINE_WIDTH_PCT}%` },
    // 空态 / 错误态
    stateWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing['3xl'],
      // 纵向间距与 web 端 Empty(gap-3=12)同一档,取自 empty-state-spec(RN 原为 sm-loose=10)
      gap: EMPTY_GAP_PX,
      // 占位高台与小程序 .ihui-state 同取 SCREEN_STATES_STATE_MIN_HEIGHT_PX(防 loading 期塌零)
      minHeight: SCREEN_STATES_STATE_MIN_HEIGHT_PX,
    },
    stateGlyphCircle: {
      width: EMPTY_ICON_BOX_PX,
      height: EMPTY_ICON_BOX_PX,
      borderRadius: rnRadius[EMPTY_ICON_RADIUS_TIER], // 与 web Empty 图标砖(64 + rounded-2xl)同一档;写 50% 会让两端一个圆角方、一个正圆
      alignItems: 'center',
      justifyContent: 'center',
      // 2026-12-17 美化细化:图标砖底色/描边由组件按主题注入(暖纸底 masterSoft + 细金线 masterGoldLine);
      // 样式表内保留 token 基础描边色,避免 RN 未注色时回落黑色,并满足门 315 的描边宽度+基础色同源。
      borderColor: tk.stroke.subtle,
      borderWidth: STROKE_WIDTH.base,
    },
    // 紧凑档:只降密度,不改语义(列表格/面板内的空态与错误态)
    stateWrapDense: {
      flex: 0,
      minHeight: 0,
      padding: rnSpacing.xl,
      gap: rnSpacing.sm,
    },
    stateGlyphCircleDense: { width: EMPTY_DENSE_GLYPH_PX, height: EMPTY_DENSE_GLYPH_PX },
    stateTitleDense: { fontSize: rnType.bodySm.size },
    // 极简档:与端内存量 emptyText 样式逐项相等(居中 / 上下 2xl / bodySm / text.medium)
    stateBareText: {
      textAlign: 'center',
      paddingVertical: rnSpacing['2xl'],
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
    // 空态/错误态主钮:底色与圆角走共享 Button 默认档,这里只保留门 128 三端同脸几何(18/9)
    stateBtn: {
      marginTop: rnSpacing['xs-loose'],
      // 2026-11-25 三端同脸(真落地,门 128 几何维):小程序 `.ihui-state-btn` 是 `padding: 18 36 设计单位`
      // (=9/18px),web 早已落 18;此处此前压着 rnSpacing.xl(20) ⇒ 同一颗按钮手机端宽 2px,门 128 读成
      // "仅小程序档 18 / 仅 RN 档 20"。按上一版注释的本意落到 18/9(本文件既有风格即为裸数值:
      // fontSize 26 / width 64 / paddingVertical 9),三端同形。
      paddingHorizontal: SCREEN_STATES_STATE_BTN_PAD_X_PX,
      paddingVertical: rnSpacing['sm-loose'],
    },
    stateBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    // 「问 AI」按钮:外观走共享 Button(ghost/touch)+ 品牌暖纸底(askTone,见组件内),
    // 这里只留布局(上间距与图标-文字 gap),不写描边/内衬。
    stateAskBtn: {
      marginTop: rnSpacing['xs-loose'],
      gap: rnSpacing.xs,
    },
    stateAskText: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    // 按压卡片
    pressCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
