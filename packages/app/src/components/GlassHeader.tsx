// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  type ReactElement,
  type ReactNode,
  type RefObject,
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
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { getTokens } from '../theme/tokens'
import { useAppColorScheme } from '../theme/color-scheme'
import { useGlassScreenSource } from './GlassScreen'

/**
 * 只取页头标题真正消费的字段。
 * 不能直接用 `TextProps`:小程序端把 react-native 别名到 Taro 组件,
 * 那套 `TextProps` 没有 style/numberOfLines,整包 tsc 会在这里断。
 */
interface GlassHeaderTextProps {
  style?: StyleProp<TextStyle>
  numberOfLines?: number
  children?: ReactNode
}

/**
 * 共享屏页头的玻璃插槽(2026-12-06,二级页边界第二批)。
 *
 * `packages/app` 要同时跑 Web / 小程序,不能直接依赖 iOS / Android 原生玻璃包;
 * 这里只留一个渲染插槽:RN 宿主在根部注入真玻璃,Web / 小程序没有注入就是普通 View。
 * 页头自己一行布局不动,插槽只往它背后铺绝对定位的背景层。
 *
 * 2026-12-06 第二刀:页头布局收成单一事实源。
 * 全仓 200+ 个调用点都传 `style={styles.header}`,各页 padding / 字体 / 是否换行
 * 各写一套,视觉永远追不齐。这里不再合并调用方的内边距、背景和圆角,统一成
 * 一条 56 高的行:返回键 + 标题区(标题 18/600,副标题 12) + 右侧动作。
 * 调用方不再能传 style —— 想改页头只改本文件。
 */
export interface GlassHeaderBackdropProps {
  /** 页头圆角;共享屏默认 rnRadius.xl(12),通栏页头由 GlassScreen 显式覆盖。 */
  borderRadius?: number
  /** Android 13–16 页面级取样源名;有它时玻璃折射真实正文,不再吃环境光兜底。 */
  backdropSource?: string
  /**
   * Android 真模糊取样目标(expo-blur 的 BlurTargetView ref)。
   * 只有"内容会滚到页头背后"的悬浮页头需要传;二级页不传,继续走静态玻璃面。
   */
  blurTarget?: RefObject<unknown>
}

export type GlassHeaderBackdropRenderer = (props: GlassHeaderBackdropProps) => ReactNode

const GlassHeaderContext = createContext<GlassHeaderBackdropRenderer | null>(null)

/**
 * 玻璃页头统一左右留边(px)。
 *
 * 与原生 `TAB_BAR_MARGIN_H_PX`(input-area 容器 10)同值:原生 NavBar 页、
 * 共享 GlassScreen 页、普通 GlassHeader 页的玻璃壳都必须离屏幕左右各 10,
 * 不再出现「关于我们贴边、搜索页有边」的分叉(2026-12-06 用户实报)。
 */
export const GLASS_HEADER_INSET_PX = 10

/**
 * 玻璃页头统一高度(px)。
 *
 * 共享 `<GlassHeader>` 与原生 `<NavChrome>` 必须同高:原生 `NavBar` 的内容行
 * 仍是 44(标题/副标题各自的既有行高),由 `NavChrome` 在玻璃壳内垂直居中,
 * 玻璃壳本身统一撑到 56 —— 用户看到的是同一根页头,不是两套壳。
 */
export const GLASS_HEADER_HEIGHT_PX = 56

export interface GlassHeaderProviderProps {
  renderBackdrop: GlassHeaderBackdropRenderer
  children: ReactNode
}

export function GlassHeaderProvider({ renderBackdrop, children }: GlassHeaderProviderProps) {
  return (
    <GlassHeaderContext.Provider value={renderBackdrop}>{children}</GlassHeaderContext.Provider>
  )
}

export interface GlassHeaderProps extends Omit<ViewProps, 'style' | 'children'> {
  children?: ReactNode
  /** 显式圆角;不传时取 style 里的圆角,再退回 0。 */
  borderRadius?: number
  /** 页面级取样源名;由 GlassScreen 自动注入,页面不手写。 */
  backdropSource?: string
  /**
   * expo-blur 取样源 ref(2026-12-14);由 GlassScreen 自动注入,页面不手写。
   * AGSL 折射被拒时,页头玻璃靠它做真模糊取样。
   */
  blurTarget?: RefObject<unknown>
  /**
   * 页面明暗。不传时从第一个带 `colorScheme` 的子节点(通常是 BackChevron)推断,
   * 再退回系统值 —— App 内手动切主题时,系统值和页面主题可能相反。
   */
  colorScheme?: 'light' | 'dark'
  /**
   * 玻璃壳距屏幕左右的安全留边(px),默认 10 —— 与原生 NavChrome 的
   * TAB_BAR_MARGIN_H_PX 同值。页面父容器自己已经有 10 左右内边距时传 0,
   * 避免双层边距;0 仍表示“玻璃壳贴父容器”,不是贴屏幕。
   */
  inset?: number
  /**
   * 第二行插槽:页签条、筛选条等(2026-12-14,李总「所有页面都得统一」)。
   *
   * 与标题行共用同一块玻璃壳 —— 页签条不再单独铺在正文上,整个头是一个
   * 悬浮玻璃容器,正文从它背后穿过,受光仍沿这一个壳的圆角走。
   */
  footer?: ReactNode
}

/**
 * 统一玻璃壳:只负责玻璃背景/描边/圆角与取样源,不决定行内布局。
 *
 * `GlassHeader` 用它铺共享屏页头;RN 的 `NavChrome` 也用它铺原生导航行。
 * 两套页面因此共用同一枚玻璃面,不再各画一套 NativeGlassSurface。
 */
export interface GlassHeaderSurfaceProps extends Omit<ViewProps, 'style' | 'children'> {
  children?: ReactNode
  borderRadius?: number
  backdropSource?: string
  blurTarget?: RefObject<unknown>
  style?: StyleProp<ViewStyle>
  colorScheme?: 'light' | 'dark'
  /** 玻璃壳距父容器左右的留边(px);默认 0,共享页由 GlassHeader 传 10。 */
  inset?: number
}

export function GlassHeaderSurface({
  children,
  borderRadius,
  backdropSource,
  blurTarget,
  style,
  colorScheme,
  inset = 0,
  ...rest
}: GlassHeaderSurfaceProps) {
  const renderBackdrop = useContext(GlassHeaderContext)
  const systemScheme = useAppColorScheme()
  const scheme = colorScheme ?? (systemScheme === 'dark' ? 'dark' : 'light')
  const tk = getTokens(scheme)
  const glassRadius = borderRadius ?? rnRadius.xl
  // 没注入原生玻璃的宿主(Web / 小程序 / Expo Go / 旧二进制)给一层同 token 的玻璃底:
  // 页头迁移后页面自己那块背景已经被删,透明头会让标题直接浮在正文上。
  const fallbackGlass = !renderBackdrop

  return (
    <View
      {...rest}
      style={[
        styles.surface,
        {
          borderRadius: glassRadius,
          // 2026-12-09 二次实拍修正:连 hairline 也去掉。安卓 3x 屏上 hairline 就是一条
          // 1px 实线,绕一圈仍旧是"描边卡片"。边界改由下面的受光层负责:整块冷调染色
          // 定"介质",顶缘白线/底缘暗线定厚度,圆角由裁剪层保证。
          // 显式 0:防止任何上游宿主把 border 透传进来(真机实测 1dp rgba(0,0,0,.16) 线)。
          borderWidth: 0,
          borderColor: 'transparent',
        },
        inset > 0 && { marginHorizontal: inset },
        fallbackGlass && styles.fallbackGlass,
        fallbackGlass && { backgroundColor: tk.glass.bg },
        style,
      ]}
    >
      {renderBackdrop ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {renderBackdrop({ borderRadius: glassRadius, backdropSource, blurTarget })}
        </View>
      ) : null}
      {/* 玻璃受光层(纯 View,Web/小程序/RN 三端同渲染):
          - 冷调染色:品牌冷蓝极淡一层,让白底页也能读出"介质"而不是"白卡";
          - 顶缘受光:1px 近白线,左右各缩 10,不把圆角切出直边;
          - 底缘暗边:1px 近黑线,给下沿一点厚度,页头不再"贴"在正文上。
          2026-12-13 材质单源(李总:「圆角都没统一」):原生玻璃宿主(renderBackdrop 已注入,
          RN 的 GlassHeaderBackdrop)自己会叠 GlassBarLighting —— 那套是中性黑厚度 + 贴合圆角的
          1px 白 rim。此处在有宿主时再画一层冷蓝 0.02 + 直边白/黑线,顶栏就比底栏多出一层
          「冷调 + 两条直边」,顶底读成两种材质。故本层只留给 fallback(Web/小程序/Expo Go,
          没有原生玻璃宿主时的兜底介质),有宿主时一律交给宿主那一套,顶底同源。 */}
      {fallbackGlass ? (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: tk.brandAccent.deep,
              opacity: scheme === 'dark' ? 0.12 : 0.02,
            },
          ]}
        />
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 10,
            right: 10,
            height: StyleSheet.hairlineWidth,
            backgroundColor: tk.surface.light,
            opacity: 0.5,
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 10,
            right: 10,
            height: StyleSheet.hairlineWidth,
            backgroundColor: tk.text.primary,
            opacity: 0.06,
          }}
        />
      </View>
      ) : null}
      {children}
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
): ReactNode {
  const nodes = Children.toArray(children)
  const contentIndex = nodes.findIndex((node) => isTextNode(node) || isTitleContainer(node))
  if (contentIndex < 0) return nodes

  const leading = nodes.slice(0, contentIndex)
  const contentNode = nodes[contentIndex] as
    | ReactElement<GlassHeaderTextProps>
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
    ...normalizedLeading,
    <View key="glass-header-text" pointerEvents="none" style={styles.textGroup}>
      {titleNode}
      {subtitles.map((subtitle, index) =>
        cloneElement(subtitle, {
          key: subtitle.key ?? `glass-header-subtitle-${index}`,
          style: [styles.subtitle, { color: colors.subtitle }] as StyleProp<TextStyle>,
          numberOfLines: subtitle.props.numberOfLines ?? 1,
        }),
      )}
    </View>,
    trailing.length > 0 ? (
      <View key="glass-header-trailing" style={styles.trailing}>
        {trailing}
      </View>
    ) : null,
  ]
}

function isTextNode(node: ReactNode): node is ReactElement<GlassHeaderTextProps> {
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

export function GlassHeader({
  children,
  footer,
  borderRadius,
  backdropSource,
  blurTarget,
  colorScheme,
  inset = GLASS_HEADER_INSET_PX,
  ...rest
}: GlassHeaderProps) {
  const systemScheme = useAppColorScheme()
  const scheme =
    colorScheme ?? schemeFromChildren(children) ?? (systemScheme === 'dark' ? 'dark' : 'light')
  const tk = getTokens(scheme)
  const inheritedSource = useGlassScreenSource()
  const row = normalizeHeaderChildren(children, {
    title: tk.text.primary,
    subtitle: tk.text.secondary,
  })
  return (
    <GlassHeaderSurface
      {...rest}
      colorScheme={scheme}
      borderRadius={borderRadius}
      backdropSource={backdropSource ?? inheritedSource}
      blurTarget={blurTarget}
      inset={inset}
      style={footer ? styles.hostStack : styles.host}
    >
      {footer ? (
        <>
          <View style={styles.host}>{row}</View>
          {footer}
        </>
      ) : (
        row
      )}
    </GlassHeaderSurface>
  )
}

const styles = StyleSheet.create({
  surface: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    // 2026-12-14 厚度:外投影让壳从页面上"立"起来。
    // 前几轮只有内含的受光边,没有落影,顶栏读成"贴纸"而不是"一片玻璃"。
    // overflow:hidden 裁的是子节点,不裁自己的阴影,所以两者可以共存。
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 6,
  },
  host: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: GLASS_HEADER_HEIGHT_PX,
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
  fallbackGlass: {
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
  } as ViewStyle,
  back: { marginBottom: 0, marginTop: 0 },
  titleContainer: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textGroup: {
    position: 'absolute',
    left: 64,
    right: 64,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trailing: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
  title: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    alignSelf: 'stretch',
    margin: 0,
    fontSize: rnType.subtitle.size,
    fontWeight: FONT_WEIGHTS.semibold,
    textAlign: 'center',
  },
  subtitle: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    alignSelf: 'stretch',
    marginTop: rnSpacing['2xs'],
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.regular,
    textAlign: 'center',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
