// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import {
  FONT_WEIGHTS,
  TYPE_TRACKING,
  ICON_SIZES,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import type { AppIcon } from '@ihui/types'
import {
  floatingBarFace,
  floatingBarOutline,
  floatingBarShell,
  floatingBarThicknessBase,
} from '@ihui/ui-native'
import { getTokens } from '../theme/tokens'
import { useAppColorScheme } from '../theme/color-scheme'
import {
  HEADER_SIDE_INSET_PX,
  resolveHeaderSideInsets,
  type HeaderActionBox,
  type HeaderSideGeometry,
  type HeaderSideInsets,
} from './page-header-side-inset'

export { HEADER_SIDE_INSET_PX }

/** 首帧(尚未量到两侧动作)时用的避让:两侧都是下限值。 */
const DEFAULT_SIDE_INSETS: HeaderSideInsets = {
  left: HEADER_SIDE_INSET_PX,
  right: HEADER_SIDE_INSET_PX,
}

/**
 * 只取页头标题真正消费的字段。
 * 不能直接用 `TextProps`:小程序端把 react-native 别名到 Taro 组件,
 * 那套 `TextProps` 没有 style/numberOfLines,整包 tsc 会在这里断。
 */
interface PageHeaderTextProps {
  style?: StyleProp<TextStyle>
  numberOfLines?: number
  children?: ReactNode
}

/** 页头圆角/高度/留白常量(名字沿用历史,当前为纯色模式)。 */
export const HEADER_INSET_PX = rnSpacingFor.pagePadX
export const HEADER_HEIGHT_PX = 56
// 标题列的最小左右避让与实测推导都在 page-header-side-inset.ts 里,页头只消费。

export interface PageHeaderProps extends Omit<ViewProps, 'style' | 'children'> {
  children?: ReactNode
  /** 显式圆角;不传时取 style 里的圆角,再退回 0。 */
  borderRadius?: number
  /**
   * 页面明暗。不传时从第一个带 `colorScheme` 的子节点(通常是 BackChevron)推断,
   * 再退回系统值 —— App 内手动切主题时,系统值和页面主题可能相反。
   */
  colorScheme?: 'light' | 'dark'
  /** 页头距屏幕左右的留边(px),默认与页面留白同一档。 */
  inset?: number
  /**
   * 第二行插槽:页签条、筛选条等(2026-12-14,李总「所有页面都得统一」)。
   *
   * 与标题行共用同一个容器 —— 页签条不再单独铺在正文上,整个头是一个
   * 悬浮容器,正文从它背后穿过。
   */
  footer?: ReactNode
}

/**
 * 统一页头外壳:只负责背景色/描边/圆角,不决定行内布局。
 *
 * 2026-12-14 李总「本项目彻底不用液态玻璃了…给我设置为纯色」:
 * 原实现是一枚玻璃面(取样源 + 受光层 + 冷调染色 + 顶缘白线 + 底缘暗线 + 投影)。
 * 取样/模糊/受光层全部摘除,现在就是一块纯色面:`surface.card` + 一条 `line.container`
 * 细描边。
 *
 * 2026-12-18 李总「顶部标题栏跟底部菜单栏要做项目统一的悬浮起来的效果」:
 * 顶栏外框与底栏胶囊共用 `FLOATING_BAR_ELEVATION` 投影档(数值仍出自 ELEVATION_STEPS 唯一源),
 * 四周不再铺页面底色板 —— 滚动正文从圆角外沿与留白处可见,只剩卡片自身悬浮在内容之上。
 *
 * 描边档 2026-12-14 由 `line.divider`(6%) 提到 `line.container`(10%):
 * 纯色化后 #FFFFFF 面与 #F5F5F5 页底只有 4% 亮度差,6% 描边在真机上几乎看不见;
 * 与底栏 `BAR_SURFACE`(theme/bar-surface.ts) 同档,顶底一致。
 */
export interface HeaderSurfaceProps extends Omit<ViewProps, 'style' | 'children'> {
  children?: ReactNode
  borderRadius?: number
  style?: StyleProp<ViewStyle>
  colorScheme?: 'light' | 'dark'
  /** 容器距父容器左右的留边(px);默认 0,共享页由 PageHeader 传页面留白。 */
  inset?: number
}

export function HeaderSurface({
  children,
  borderRadius,
  style,
  colorScheme,
  inset = 0,
  ...rest
}: HeaderSurfaceProps) {
  const systemScheme = useAppColorScheme()
  const scheme = colorScheme ?? (systemScheme === 'dark' ? 'dark' : 'light')
  const tk = getTokens(scheme)
  const shellRadius = borderRadius ?? rnRadius.xl

  // 2026-12-18 李总:顶栏与底栏统一悬浮效果 —— 外框负责投影与圆角底(Android elevation
  // 需要外框自身有底色才能投出轮廓影);同圆角厚度底座下移 3dp(露出 2dp 灰唇 + 1dp 描边)
  // 包住下圆角,内容面只做圆角裁剪,外轮廓描边罩住卡面+厚度并集。投影与裁剪刻意分两层,
  // 避免外散阴影被圆角硬切。
  return (
    <View
      {...rest}
      testID={rest.testID ?? 'header-surface-shadow-host'}
      style={[
        styles.shadowHost,
        floatingBarShell(tk, shellRadius),
        inset > 0 && { marginHorizontal: inset },
      ]}
    >
      {/* 实体厚度底座在卡面之后、同圆角下移:底边与下圆角连续收圆,不再用直角条硬裁。 */}
      <View
        pointerEvents="none"
        testID="header-surface-thickness-base"
        style={floatingBarThicknessBase(tk, shellRadius)}
      />
      {/* nested-surface-exempt: Android elevation 投影外框需自身铺卡面,内容面只负责圆角裁剪 */}
      <View style={[styles.surface, floatingBarFace(tk, shellRadius), style]}>{children}</View>
      {/* 外轮廓描边罩住卡面 + 厚度并集,下圆角描边与厚度共用同一条圆弧。 */}
      <View
        pointerEvents="none"
        testID="header-surface-outline"
        style={floatingBarOutline(tk, shellRadius)}
      />
    </View>
  )
}

/**
 * 页头统一结构:返回键 + 标题区 + 右侧动作。
 *
 * 调用方历史样式不参与布局 —— 200+ 个页面各写一份 padding / 字号是视觉漂移的根因。
 * 文本节点自动收进中间列:第一个 Text 是标题,其余是副标题;非文本节点保持原顺序,
 * 首个前导节点(返回键)只清掉页面遗留的 marginBottom,避免行内错位。
 * 标题/副标题**不合并页面传进来的 style**:页面残留的 flex:1、品牌色、旧字号
 * 会让同一个页头在不同屏上再次漂移,甚至把标题压成 0 宽或染成与玻璃同色。
 * 标题列绝对居中(左右各留 64):页头标题全端统一在栏中,右侧动作单独贴右,
 * 不再受页面传入的 flex:1 影响(2026-12-06 用户实报标题跑到左边/竖直偏上)。
 */
function normalizeHeaderChildren(
  children: ReactNode,
  colors: { title: string; subtitle: string },
  side: {
    inset: HeaderSideInsets
    onLeadingLayout: (box: HeaderActionBox) => void
    onTrailingLayout: (box: HeaderActionBox) => void
  },
): ReactNode {
  const nodes = Children.toArray(children)
  const contentIndex = nodes.findIndex((node) => isTextNode(node) || isTitleContainer(node))
  if (contentIndex < 0) return nodes

  const leading = nodes.slice(0, contentIndex)
  const contentNode = nodes[contentIndex] as
    | ReactElement<PageHeaderTextProps>
    | ReactElement<{ style?: StyleProp<ViewStyle>; children?: ReactNode }>
  if (!isValidElement(contentNode)) return nodes
  const rest = nodes.slice(contentIndex + 1)
  const subtitles = rest.filter(isTextNode)
  const trailing = rest.filter((node) => !isTextNode(node))

  const normalizedLeading = leading.map((node, index) => {
    if (index !== 0 || !isValidElement(node)) return node
    const back = node as ReactElement<{ style?: StyleProp<ViewStyle> }>
    return cloneElement(back, {
      style: [back.props.style, styles.back],
    })
  })

  // 标题可能是直接 Text,也可能是页面自己的 View(图标 + 标题、标题 + 副标题)。
  // 后者不进 trailing,否则会被贴到右边;收进中心列并把里面文本统一居中。
  let titleNode: ReactNode
  if (isTextNode(contentNode)) {
    const title = contentNode
    titleNode = cloneElement(title, {
      style: [styles.title, { color: colors.title }] as StyleProp<TextStyle>,
      numberOfLines: title.props.numberOfLines ?? 1,
    })
  } else {
    const container = contentNode as ReactElement<{
      style?: StyleProp<ViewStyle>
      children?: ReactNode
    }>
    titleNode = cloneElement(container, {
      style: [container.props.style, styles.titleContainer],
      children: centerTitleTexts(container.props.children),
    })
  }

  return [
    leading.length > 0 ? (
      <View
        key="page-header-leading"
        style={styles.leading}
        onLayout={(e) => {
          const { x, width } = e.nativeEvent.layout
          side.onLeadingLayout({ x, width })
        }}
      >
        {normalizedLeading}
      </View>
    ) : null,
    <View
      key="page-header-text"
      pointerEvents="none"
      style={[styles.textGroup, { left: side.inset.left, right: side.inset.right }]}
    >
      {titleNode}
      {subtitles.map((subtitle, index) =>
        cloneElement(subtitle, {
          key: subtitle.key ?? `page-header-subtitle-${index}`,
          style: [styles.subtitle, { color: colors.subtitle }] as StyleProp<TextStyle>,
          numberOfLines: subtitle.props.numberOfLines ?? 1,
        }),
      )}
    </View>,
    trailing.length > 0 ? (
      <View
        key="page-header-trailing"
        style={styles.trailing}
        onLayout={(e) => {
          const { x, width } = e.nativeEvent.layout
          side.onTrailingLayout({ x, width })
        }}
      >
        {trailing}
      </View>
    ) : null,
  ]
}

function isTextNode(node: ReactNode): node is ReactElement<PageHeaderTextProps> {
  if (!isValidElement(node)) return false
  // 不能只比 `node.type === Text`:NativeWind 的 css-interop 会把 Text 包成
  // `CssInterop.Text`(displayName 带前缀,真机日志实证),身份与显示名都不等于 `Text`,
  // 页头就会退回“返回键+标题”行内布局,标题永远靠左。按显示名后缀兜底。
  const type = node.type as unknown as { displayName?: string; name?: string }
  const displayName = type?.displayName ?? type?.name ?? ''
  return (
    node.type === Text ||
    node.type === 'Text' ||
    displayName === 'Text' ||
    /(^|\.)Text$/.test(displayName)
  )
}

/** 标题被页面包进 View(图标 + 标题、标题 + 副标题)时,递归找文本。 */
function containsText(node: ReactNode): boolean {
  if (isTextNode(node)) return true
  if (!isValidElement(node)) return false
  const children = (node.props as { children?: ReactNode }).children
  return Children.toArray(children).some(containsText)
}

/** 带头部动作的 View 不能当标题容器,否则返回键/保存按钮会被收进中心列。 */
function containsPress(node: ReactNode): boolean {
  if (!isValidElement(node)) return false
  if (typeof (node.props as { onPress?: unknown }).onPress === 'function') return true
  const children = (node.props as { children?: ReactNode }).children
  return Children.toArray(children).some(containsPress)
}

function isTitleContainer(
  node: ReactNode,
): node is ReactElement<{ style?: StyleProp<ViewStyle>; children?: ReactNode }> {
  return isValidElement(node) && !isTextNode(node) && !containsPress(node) && containsText(node)
}

/** 标题容器里的所有 Text 统一居中;图标等非文本节点原样保留。 */
function centerTitleTexts(node: ReactNode): ReactNode {
  if (isTextNode(node)) {
    return cloneElement(node, {
      style: [node.props.style, { textAlign: 'center' }] as StyleProp<TextStyle>,
    })
  }
  if (Array.isArray(node)) return Children.toArray(node).map(centerTitleTexts)
  if (!isViewNode(node)) return node
  const children = Children.toArray((node.props as { children?: ReactNode }).children)
  return cloneElement(
    node as ReactElement<{ children?: ReactNode }>,
    undefined,
    ...children.map(centerTitleTexts),
  )
}

/**
 * 判断宿主 View。NativeWind 的 css-interop 会把 View 包成 `CssInterop.View`,
 * 只比 `node.type === View` 会让嵌在标题容器里的第二层 View 停止递归,
 * 里面的标题文本仍然靠左(真机日志同款问题)。
 */
function isViewNode(node: ReactNode): node is ReactElement<{ children?: ReactNode }> {
  if (!isValidElement(node)) return false
  if (node.type === View || node.type === 'View') return true
  const type = node.type as unknown as { displayName?: string; name?: string }
  const displayName = type?.displayName ?? type?.name ?? ''
  return displayName === 'View' || /(^|\.)View$/.test(displayName)
}

function isAppScheme(value: unknown): value is 'light' | 'dark' {
  return value === 'light' || value === 'dark'
}

/** 从页头子节点(通常是 BackChevron)推断页面明暗,避免手动主题与系统值相反。 */
function schemeFromChildren(children: ReactNode): 'light' | 'dark' | undefined {
  for (const node of Children.toArray(children)) {
    if (!isValidElement(node)) continue
    const scheme = (node.props as { colorScheme?: unknown }).colorScheme
    if (isAppScheme(scheme)) return scheme
  }
  return undefined
}

export interface PageHeaderTitleProps {
  /** 可选标题前导装饰(如头像):参与居中标题行,不承担按压动作。 */
  leading?: ReactNode
  /** 可选标题装饰图标:18dp、text.medium,只做识别不做动作(动作必须走 HeaderIconButton)。 */
  icon?: AppIcon
  children?: ReactNode
  colorScheme?: 'light' | 'dark'
}

/**
 * 页头标题区(可选装饰图标 + 标准标题文字)。
 *
 * 2026-12-19 立:此前页头标题带装饰图标时各页自拼 View/Text,Artifacts 的内层 Text
 * 甚至没套标准标题样式、FinanceAiHub 还让图标掉进左侧 leading 区紧贴返回键。
 * 统一走本组件后:标题容器由 PageHeader 识别并居中,图标尺寸/墨色与文字样式单一来源。
 */
export function PageHeaderTitle({
  leading,
  icon: Icon,
  children,
  colorScheme,
}: PageHeaderTitleProps) {
  const systemScheme = useAppColorScheme()
  const scheme = colorScheme ?? (systemScheme === 'dark' ? 'dark' : 'light')
  const tk = getTokens(scheme)
  return (
    <View style={styles.titleWithIcon}>
      {leading ?? null}
      {Icon ? <Icon size={ICON_SIZES.lg} color={tk.text.medium} /> : null}
      <Text style={[styles.title, { color: tk.text.primary }]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  )
}

export function PageHeader({
  children,
  footer,
  borderRadius,
  colorScheme,
  inset = HEADER_INSET_PX,
  ...rest
}: PageHeaderProps) {
  const systemScheme = useAppColorScheme()
  const scheme =
    colorScheme ?? schemeFromChildren(children) ?? (systemScheme === 'dark' ? 'dark' : 'light')
  const tk = getTokens(scheme)
  // 标题列的左右避让 = 各自一侧动作在标题行内容区里的**实际占位** + 一档间距,且不低于最小值。
  // 按侧分别算:动作特别宽时标题在剩余宽度里居中,宁可靠一侧也不与按钮叠字或被截断。
  // 量到之前先用最小值,避免首帧跳位。
  // 为什么记 x 而不是只记 width:2026-12-16 真机实测,右侧胶囊自身 100dp、但离内容区
  // 右缘还有 17dp 外层间距,只按 width 避让会压字 4dp;取左缘坐标反推才把外层间距算进去。
  const [sideInsets, setSideInsets] = useState<HeaderSideInsets>(DEFAULT_SIDE_INSETS)
  const geometry = useRef<HeaderSideGeometry>({ rowWidth: 0, leading: null, trailing: null })
  const syncSideInsets = useCallback(() => {
    const next = resolveHeaderSideInsets(geometry.current)
    setSideInsets((prev) => (prev.left === next.left && prev.right === next.right ? prev : next))
  }, [])
  const handleRowLayout = useCallback(
    (width: number) => {
      geometry.current = { ...geometry.current, rowWidth: width }
      syncSideInsets()
    },
    [syncSideInsets],
  )
  const handleLeadingLayout = useCallback(
    (box: HeaderActionBox) => {
      geometry.current = { ...geometry.current, leading: box }
      syncSideInsets()
    },
    [syncSideInsets],
  )
  const handleTrailingLayout = useCallback(
    (box: HeaderActionBox) => {
      geometry.current = { ...geometry.current, trailing: box }
      syncSideInsets()
    },
    [syncSideInsets],
  )
  const row = normalizeHeaderChildren(
    children,
    { title: tk.text.primary, subtitle: tk.text.secondary },
    {
      inset: sideInsets,
      onLeadingLayout: handleLeadingLayout,
      onTrailingLayout: handleTrailingLayout,
    },
  )
  return (
    <HeaderSurface
      {...rest}
      colorScheme={scheme}
      borderRadius={borderRadius}
      inset={inset}
      style={styles.hostStack}
    >
      <View
        style={styles.host}
        onLayout={(e) => {
          handleRowLayout(e.nativeEvent.layout.width)
        }}
      >
        {row}
      </View>
      {footer ?? null}
    </HeaderSurface>
  )
}

const styles = StyleSheet.create({
  /** 投影宿主:只承载外散投影与圆角底,绝不写 overflow:'hidden'。 */
  shadowHost: {
    position: 'relative',
  },
  surface: {
    position: 'relative',
    overflow: 'hidden',
  },
  host: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: HEADER_HEIGHT_PX,
    // 页头横线与页面内容/输入区/胶囊同一条垂直边线(2026-12-14 改判):
    // 此前写 rnSpacing.lg(16),而内容区主流写 10 ⇒ 每个页面标题比正文左边缘多 6dp。
    // 现统一引用页面留白角色,改档只改 spacing.ts 一处。
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingVertical: rnSpacing.sm,
    gap: rnSpacing.md,
  },
  /** 带第二行插槽时,壳自己不再加内边距:标题行仍用 host 原样,插槽自己控边距。 */
  hostStack: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  back: { marginBottom: 0, marginTop: 0 },
  leading: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  titleContainer: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textGroup: {
    position: 'absolute',
    top: rnSpacing.none,
    bottom: rnSpacing.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trailing: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  titleWithIcon: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  title: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    alignSelf: 'stretch',
    margin: 0,
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.subtitle.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    // 2026-12-17 美化细化:18px 页头标题轻收 0.2px 字距,字面重心更稳(字距单源 TYPE_TRACKING)
    letterSpacing: TYPE_TRACKING.title,
    textAlign: 'center',
  },
  subtitle: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    alignSelf: 'stretch',
    marginTop: rnSpacing['2xs'],
    fontSize: rnType.label.size,
    // 行高与字号档同源,中文副标题换行不再挤成一团
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.regular,
    textAlign: 'center',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
