// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react'
import {
  FlatList,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { rnSpacingFor } from '@ihui/design-tokens'

/**
 * GlassScreen —— 共享屏页头悬浮布局(2026-12-06,二级页真折射第一批)。
 *
 * 解决的问题:GlassHeader 原来在普通流里,正文从页头下方开始,玻璃背后只有页面底色。
 * 这里把页头改成绝对悬浮层,再给唯一的滚动子节点补 paddingTop = 页头高度,正文
 * 才能滚到玻璃后方;页头高度由 onLayout 实测,不写死 44/56。
 *
 * 共享层不依赖原生玻璃包:页头由调用方传入,RN 宿主仍由 GlassHeaderProvider 注入
 * 真玻璃;Web / 小程序没有 Provider 时,页头保持原样,布局仍按悬浮条工作。
 *
 * 页头之后、主滚动体之前的搜索条 / 标签条 / 错误条不会被绝对定位的页头盖住:
 * 它们与主滚动体一起进入固定顶部区,再按实测页头高度整体下移;滚动体仍吃满
 * 剩余高度,视觉与原来“页头在流内”一致。
 *
 * 横向 ScrollView / FlatList 只当页内标签条,不是页面主滚动体,不会被拉成
 * flex:1,也不会被补页头内边距。
 */
export interface GlassScreenProps {
  /** 传 null 表示本屏当前不显示页头(如沉浸播放、宿主已带导航栏),正文不再预留页头高度。 */
  header?: ReactNode
  children: ReactNode
  /** 根容器样式;通常直接传原页面的 styles.container。 */
  style?: StyleProp<ViewStyle>
  /** 页头悬浮层附加样式(例如安全区顶部让位)。 */
  headerStyle?: StyleProp<ViewStyle>
  /**
   * 页面水平留白(dp),默认取页面留白角色 `rnSpacingFor.pagePadX`(2026-12-14)。
   *
   * 立因:此前骨架只管页头高度,水平留白留给每个屏自己写,实测页容器取值分成
   * 10/12/14/16 四派、页头又是 16 ⇒ 每个页面标题与正文差 6dp 且各屏互相对不齐。
   * 现在由骨架统一承担这一条横线:页面不再在根容器/主滚动体写 paddingHorizontal,
   * 改档只改 `packages/design-tokens/src/spacing.ts` 的 pagePadX 一处。
   *
   * 显式传 0 = 全宽/贴边页(沉浸播放、横滑图墙、宿主已带内边距的嵌入页)。
   * 传其他值需在交付说明里写明理由,守门只放行 0 与默认值。
   */
  gutter?: number
  testID?: string
}

/**
 * 宿主注入的“页面级取样源”渲染器。
 *
 * Android 13–16 的原生玻璃要折射真实正文,取样源必须包住正文、玻璃再作为它的
 * 兄弟层压在下面;共享层不能直接 import 原生包,所以由 RN 宿主在根部注入。
 */
export type GlassScreenBackdropRenderer = (props: {
  sourceId: string
  children: ReactNode
  /**
   * expo-blur 取样源 ref(2026-12-14,李总要「原生液态玻璃」)。
   *
   * AGSL 折射在 Android 13~16 被系统 hidden API 拒掉后,原生取样源拿不到像素;
   * 唯一还能落地的原生玻璃是 expo-blur 的 BlurTargetView → BlurView 真模糊。
   * 宿主把正文包进 BlurTargetView 并把这个 ref 回填,页头玻璃就能对真实内容取样。
   */
  blurTargetRef?: RefObject<View | null>
}) => ReactNode

const GlassScreenBackdropContext = createContext<GlassScreenBackdropRenderer | null>(null)
const GlassScreenSourceContext = createContext<string | undefined>(undefined)

/** 当前页面的取样源名;页头包装组件不用手抄 backdropSource,GlassHeader 直接读。 */
export function useGlassScreenSource(): string | undefined {
  return useContext(GlassScreenSourceContext)
}

export function GlassScreenBackdropProvider({
  renderBackdropSource,
  children,
}: {
  renderBackdropSource: GlassScreenBackdropRenderer
  children: ReactNode
}) {
  return (
    <GlassScreenBackdropContext.Provider value={renderBackdropSource}>
      {children}
    </GlassScreenBackdropContext.Provider>
  )
}

type ScrollableProps = {
  contentContainerStyle?: StyleProp<ViewStyle>
  style?: StyleProp<ViewStyle>
}

function isScrollable(node: ReactNode): node is ReactElement<ScrollableProps> {
  if (!isValidElement(node)) return false
  if (node.type !== ScrollView && node.type !== FlatList) return false
  // 横向 ScrollView/FlatList 是页内标签条、筛选条,不是页面主滚动体。
  // 把它当主滚动体会给它补 flex 和 paddingTop,整条标签栏被拉高、正文反而没让位。
  const horizontal = (node.props as { horizontal?: unknown }).horizontal
  return horizontal !== true
}

/** 取原 contentContainerStyle 的顶部内边距,叠加页头高度时不能把原 padding 丢掉。 */
function topPaddingOf(style: StyleProp<ViewStyle>): number {
  const flatten = (
    StyleSheet as typeof StyleSheet & {
      flatten?: (value: StyleProp<ViewStyle>) => ViewStyle
    }
  ).flatten
  const flat = flatten ? flatten(style) : undefined
  if (!flat) return 0
  if (typeof flat.paddingTop === 'number') return flat.paddingTop
  // 只写 paddingVertical 的滚动样式同样要计入;漏掉会让正文比原来少顶一条内边距。
  if (typeof flat.paddingVertical === 'number') return flat.paddingVertical
  if (typeof flat.padding === 'number') return flat.padding
  return 0
}

export function GlassScreen({
  header,
  children,
  style,
  headerStyle,
  gutter,
  testID,
}: GlassScreenProps) {
  // 页面水平留白:默认走唯一角色,页面不再各写一份(见 gutter 注释)。
  const gut = gutter ?? rnSpacingFor.pagePadX
  // 允许显式不显示页头:此时正文不预留 56,沉浸页/宿主自带导航栏的页不会被顶出一条空白。
  const hasHeader = header !== null && header !== undefined && header !== false
  // 初值取统一页头的 minHeight,避免首帧内容先顶到屏幕顶端再跳下 56;实测有变化再覆盖。
  const [headerHeight, setHeaderHeight] = useState(hasHeader ? 56 : 0)
  const effectiveHeaderHeight = hasHeader ? headerHeight : 0
  const renderBackdropSource = useContext(GlassScreenBackdropContext)
  const sourceId = `ihui-screen-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  // 正文取样源 ref:宿主(手机端)把正文包进 BlurTargetView 时回填,页头玻璃用它真模糊取样。
  const blurTargetRef = useRef<View | null>(null)

  const onHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height)
    setHeaderHeight((prev) => (prev === next ? prev : next))
  }, [])

  const items = Children.toArray(children)
  const scrollIndex = items.findIndex(isScrollable)
  const hasScrollable = scrollIndex >= 0
  // 页头之后、主滚动体之前还有搜索条/标签条/错误条的页面,不能把它们留在流里直
  // 接让滚动体上浮:那会被绝对定位的页头盖住。这里把它们和滚动体一起放进固定
  // 顶部区,再按实测页头高度整体下移;滚动体仍吃满剩余高度,视觉与原来的“页头
  // 在流内”一致,但页头已由统一组件接管。
  const before = hasScrollable ? items.slice(0, scrollIndex) : []
  const content = items.map((child, index) => {
    if (!isScrollable(child)) return child
    const baseTop = topPaddingOf(child.props.contentContainerStyle)
    // 有固定顶部区时,让位量已经由外层 paddingTop 提供,不能再给滚动内容重复补,
    // 否则正文会多空出一条页头高度。
    const extraTop = index === scrollIndex && before.length === 0 ? effectiveHeaderHeight : 0
    return cloneElement(child, {
      style: [child.props.style, styles.scroll],
      contentContainerStyle: [
        child.props.contentContainerStyle,
        // paddingHorizontal 放在最后:水平留白由骨架统一,页面旧值不再生效(过渡期兜底),
        // 避免「骨架 16 + 页面 10」叠成 26 这类二次错位。
        { paddingTop: baseTop + extraTop, paddingHorizontal: gut },
      ],
    })
  })

  // 有滚动体时把让位量加进 contentContainerStyle,正文才能从玻璃背后穿过;
  // 没有滚动体的页(表单/静态页)退回整块下移,至少不会被页头压住。
  const body = hasScrollable ? (
    <>
      {before.length > 0 ? (
        <View style={[styles.fixedTop, { paddingTop: effectiveHeaderHeight }]}>
          {content.slice(0, scrollIndex + 1)}
        </View>
      ) : (
        content[scrollIndex]
      )}
      {content.slice(scrollIndex + 1)}
    </>
  ) : (
    <View style={[styles.content, { paddingTop: effectiveHeaderHeight, paddingHorizontal: gut }]}>
      {content}
    </View>
  )
  const sourced = renderBackdropSource
    ? renderBackdropSource({ sourceId, children: body, blurTargetRef })
    : body
  const headerNode =
    hasHeader && isValidElement(header)
      ? cloneElement(
          header as ReactElement<{ backdropSource?: string; blurTarget?: RefObject<View | null> }>,
          {
            backdropSource: sourceId,
            blurTarget: blurTargetRef,
          },
        )
      : null

  return (
    <View style={[styles.root, style]} testID={testID}>
      {sourced}
      {hasHeader ? (
        <GlassScreenSourceContext.Provider value={sourceId}>
          <View
            pointerEvents="box-none"
            style={[styles.headerLayer, headerStyle]}
            onLayout={onHeaderLayout}
          >
            {headerNode}
          </View>
        </GlassScreenSourceContext.Provider>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fixedTop: { flex: 1 },
  scroll: { flex: 1 },
  content: { flex: 1 },
  headerLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
