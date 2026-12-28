// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useState,
  type ReactElement,
  type ReactNode,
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
import { rnSpacingFor, rnSpacing } from '@ihui/design-tokens'
import { useAppColorScheme } from '../theme/color-scheme'
import { getTokens } from '../theme/tokens'
import { BarHaloMask } from './BarHaloMask'
import { BarHaloBlurTarget, type BarHaloBlurTargetRef } from './bar-halo-blur'
import { HEADER_INSET_PX } from './PageHeader'

/**
 * PageFrame —— 共享屏页头悬浮布局(2026-12-06;2026-12-18 统一透明悬浮)。
 *
 * 解决的问题:PageHeader 原来在普通流里,正文从页头下方开始,页头背后只有页面底色。
 * 这里把页头改成绝对悬浮层,再给唯一的滚动子节点补 paddingTop = 页头高度,正文
 * 才能滚到页头后方;页头高度由 onLayout 实测,不写死 44/56。
 *
 * 2026-12-14 李总「本项目彻底不用液态玻璃了」:取样源 / BlurTargetView /
 * 模糊 ref 注入全部摘除,页头样式改为纯色卡面。
 *
 * 2026-12-18 李总「顶部标题栏跟底部菜单栏要做项目统一的悬浮起来的效果」:
 * 页头图层保持完全透明,不再铺页面底色板;层次由 HeaderSurface 自身的描边 + 统一
 * 悬浮投影(FLOATING_BAR_ELEVATION)给出,与底部 TabBar 同一套悬浮语言。
 *
 * 2026-12-18 李总「那怎么不透明呢 还有顶部标题栏上下左右也得是啊」→「现成的左侧侧边栏
 * 上下都有渐变遮罩啊」:页头四周遮罩走现成的边缘渐变(`BarHaloMask` = 页底色实底托住
 * 页头整块 + `EdgeFadeMask` 24px 壳底渐隐,与左侧侧边栏同一份 `bottom-fade-spec`)。
 *
 * 页头之后、主滚动体之前的搜索条 / 标签条 / 错误条不会被绝对定位的页头盖住:
 * 它们与主滚动体一起进入固定顶部区,再按实测页头高度整体下移;滚动体仍吃满
 * 剩余高度,视觉与原来“页头在流内”一致。
 *
 * 横向 ScrollView / FlatList 只当页内标签条,不是页面主滚动体,不会被拉成
 * flex:1,也不会被补页头内边距。
 */
export interface PageFrameProps {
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
  /**
   * 页头悬浮层的附加底色(可选,2026-12-18 起默认透明)。
   *
   * 默认不再铺任何底色:顶栏自身以 HeaderSurface 卡面 + 统一悬浮投影浮在正文之上,
   * 滚动内容从左右留白与圆角外沿可见。仅沉浸页/特殊场景显式传非 'transparent' 色值
   * 时才铺色(兼容旧调用口径)。
   */
  headerLayerBackground?: string
  /**
   * 嵌入型整屏(2026-12-16 第九轮):children 本身是自带页面级留白(自己消费
   * pagePadX/pagePadTop/pageBottom)的共享整屏(如会话历史/自动化/工作流),不是
   * 裸 ScrollView。此时 PageFrame 只负责页头让位(实测页头高度),不再叠一份 gut/
   * pagePadTop/pageBottom —— 否则外层 16+20+32 与内层角色叠成 32 水平 / 96 顶部 /
   * 64 底部,同页页头与正文错位。裸屏不要开这个开关。
   */
  embedded?: boolean
  /**
   * 可选:调用屏提供的正文取样 ref(2026-12-19 底栏透明区真背景模糊)。
   *
   * PageShell 页型的屏(TabBar 在 PageShell 外层)把正文取样 ref 交给骨架,PageFrame
   * 才把正文包进 `BarHaloBlurTarget`;同一个 ref 再给底栏 TabBar,让胶囊下方透出的
   * 内容被真模糊。不传则不包取样容器,无底栏的页面零额外原生层。
   */
  contentBlurRef?: BarHaloBlurTargetRef
  /** 可选:取样容器就绪回调;配对 contentBlurRef,驱动底栏 TabBar 的 blurVersion 代次。 */
  onContentBlurReady?: () => void
  testID?: string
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

/**
 * 取原 contentContainerStyle 的底部内边距(2026-12-16,与 topPaddingOf 对称)。
 *
 * 用于"屏内更大值保留":TabBar 遮挡预留这类屏级大留白(96 等)不能被骨架兜底值冲掉,
 * 但没自己写的屏一律取 `rnSpacingFor.pageBottom`,页面底部不再出现 32 / 96 多派值。
 */
function bottomPaddingOf(style: StyleProp<ViewStyle>): number {
  const flatten = (
    StyleSheet as typeof StyleSheet & {
      flatten?: (value: StyleProp<ViewStyle>) => ViewStyle
    }
  ).flatten
  const flat = flatten ? flatten(style) : undefined
  if (!flat) return 0
  if (typeof flat.paddingBottom === 'number') return flat.paddingBottom
  if (typeof flat.paddingVertical === 'number') return flat.paddingVertical
  if (typeof flat.padding === 'number') return flat.padding
  return 0
}

export function PageFrame({
  header,
  children,
  style,
  headerStyle,
  gutter,
  headerLayerBackground,
  embedded = false,
  contentBlurRef,
  onContentBlurReady,
  testID,
}: PageFrameProps) {
  // 页头悬浮层默认透明(2026-12-18 统一透明悬浮);仅显式传非 'transparent' 色值时铺色。
  const layerBg =
    headerLayerBackground && headerLayerBackground !== 'transparent'
      ? headerLayerBackground
      : undefined
  const scheme = useAppColorScheme() === 'dark' ? 'dark' : 'light'
  const haloColor = getTokens(scheme).surface.bg
  // 页面水平留白:默认走唯一角色,页面不再各写一份(见 gutter 注释)。
  const gut = gutter ?? rnSpacingFor.pagePadX
  // 允许显式不显示页头:此时正文不预留 56,沉浸页/宿主自带导航栏的页不会被顶出一条空白。
  const hasHeader = header !== null && header !== undefined && header !== false
  // 初值取统一页头的 minHeight,避免首帧内容先顶到屏幕顶端再跳下 56;实测有变化再覆盖。
  const [headerHeight, setHeaderHeight] = useState(hasHeader ? 56 : 0)
  const effectiveHeaderHeight = hasHeader ? headerHeight : 0

  const onHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height)
    setHeaderHeight((prev) => (prev === next ? prev : next))
  }, [])

  // 页头与正文之间的呼吸:让位 = 实测页头高度 + 唯一角色 headerGap(2026-12-15 李总实测
  // 「余额卡贴上标题栏」、同日第二次实测「设置页页头底到首卡只剩 2dp」)。
  //
  // 口径(2026-12-19 李总「这个数值必须所有页都统一」):有页头时所有页统一锁死为
  // `effectiveHeaderHeight + rnSpacingFor.pagePadTop`,屏内 contentContainerStyle 里
  // 写更大的 baseTop 也不再覆写 —— 改 spacing.ts 一处,所有页面顶部呼吸同步。
  // 回归锁:packages/app/tests/page-frame-spacing-roles.test.tsx。
  const headerGap = rnSpacingFor.pagePadTop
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
    // 底部留白统一归角色(2026-12-16):屏内写了更大值(TabBar 遮挡预留 96 等)保留,
    // 没写的屏取 pageBottom —— 页面底部不再出现 32/96 多派值。
    const baseBottom = bottomPaddingOf(child.props.contentContainerStyle)
    // 有固定顶部区时,让位量已经由外层 paddingTop 提供,不能再给滚动内容重复补,
    // 否则正文会多空出一条页头高度。
    // 无页头时也不补呼吸:header=null / hideHeader 的屏正文必须贴到 0
    // (page-frame-before 与 page-shell-render 各有专门用例钉这一条)。
    // 有页头且无固定顶部区时一律锁死为「页头高 + pagePadTop」,屏内 baseTop 不再放大
    // 顶部呼吸(2026-12-19 全页统一唯一数值)。
    const lockedTop =
      index === scrollIndex && before.length === 0 && hasHeader
        ? effectiveHeaderHeight + headerGap
        : baseTop
    return cloneElement(child, {
      style: [child.props.style, styles.scroll],
      contentContainerStyle: [
        child.props.contentContainerStyle,
        // paddingHorizontal 放在最后:水平留白由骨架统一,页面旧值不再生效(过渡期兜底),
        // 避免「骨架 16 + 页面 10」叠成 26 这类二次错位。
        {
          paddingTop: lockedTop,
          paddingHorizontal: gut,
          paddingBottom: Math.max(baseBottom, rnSpacingFor.pageBottom),
        },
      ],
    })
  })

  // 有滚动体时把让位量加进 contentContainerStyle,正文才能从玻璃背后穿过;
  // 没有滚动体的页(表单/静态页)退回整块下移,至少不会被页头压住。
  const body = hasScrollable ? (
    <>
      {before.length > 0 ? (
        <View
          style={[
            styles.fixedTop,
            {
              paddingTop: effectiveHeaderHeight + (hasHeader ? headerGap : 0),
            },
          ]}
        >
          {/* 固定顶部区(搜索条/分类条/错误条)与主滚动体共用同一水平留白 gut:
              2026-12-16 真机实测「我的订单」分类钮贴边、搜索框 10dp、卡片 16dp 三套边距,
              根因是这层没吃 gut 而各屏自己写 margin(10/12/16 不等)。现在固定区统一由骨架
              给 paddingHorizontal: gut,屏内页级区块一律不再自带水平外边距。
              主滚动体自己通过 contentContainerStyle 的 paddingHorizontal: gut 留白,
              所以这里只包固定区元素,不给滚动体再叠一层。 */}
          {before.map((child, index) => (
            <View key={index} style={{ paddingHorizontal: gut }}>
              {child}
            </View>
          ))}
          {content[scrollIndex]}
        </View>
      ) : (
        content[scrollIndex]
      )}
      {content.slice(scrollIndex + 1)}
    </>
  ) : (
    <View
      style={[
        styles.content,
        // 非直接滚动体(children 不是 ScrollView/FlatList 本身,例如共享屏外面还包了一层)
        // 走这条整块下移的兜底分支,同样要带页头下沿呼吸 —— 否则「余额卡贴上标题栏」在
        // 这类屏上照旧复现(2026-12-15 真机 30000118 实证:只补滚动体分支不见效)。
        // 底部同样取唯一角色 pageBottom(2026-12-16),非滚动页也不贴底。
        {
          // 嵌入型共享整屏自带页面级三留白:这里只让出页头高度,不再叠 gut/pagePadTop/pageBottom。
          paddingTop: effectiveHeaderHeight + (hasHeader && !embedded ? headerGap : 0),
          paddingHorizontal: embedded ? 0 : gut,
          paddingBottom: embedded ? 0 : rnSpacingFor.pageBottom,
        },
      ]}
    >
      {content}
    </View>
  )
  const headerNode =
    hasHeader && isValidElement(header) ? (header as ReactElement<Record<string, unknown>>) : null
  // 遮罩与页头壳同宽:PageHeader 默认左右各留 HEADER_INSET_PX,但不少共享屏显式传
  // inset={0}(页头通栏),遮罩留边必须跟着页头实际 inset 走,否则圆角外缺口又被盖住。
  const headerInsetProp = headerNode?.props?.inset
  const headerHaloInset =
    typeof headerInsetProp === 'number' ? Math.max(0, headerInsetProp) : HEADER_INSET_PX
  // 底栏透明区真背景模糊(2026-12-19):只有调用屏显式提供取样 ref 才包一层取样容器,
  // 让外层 TabBar 的模糊层能采到本屏正文;无底栏的页面不增加任何原生容器。
  const bodyNode = contentBlurRef ? (
    <BarHaloBlurTarget targetRef={contentBlurRef} onReady={onContentBlurReady}>
      {body}
    </BarHaloBlurTarget>
  ) : (
    body
  )

  return (
    <View style={[styles.root, style]} testID={testID}>
      {bodyNode}
      {headerNode && !layerBg ? (
        <BarHaloMask
          anchor="top"
          color={haloColor}
          barPx={effectiveHeaderHeight}
          sideInset={headerHaloInset}
          style={styles.headerHalo}
          testID="page-header-halo"
        />
      ) : null}
      {headerNode ? (
        <View
          pointerEvents="box-none"
          testID="page-header-layer"
          style={[styles.headerLayer, layerBg ? { backgroundColor: layerBg } : null, headerStyle]}
          onLayout={onHeaderLayout}
        >
          {headerNode}
        </View>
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
    top: rnSpacing.none,
    left: rnSpacing.none,
    right: rnSpacing.none,
    zIndex: 10,
  },
  /** 页头四周透明柔光遮罩:压在正文之上、页头图层(10)之下。 */
  headerHalo: {
    zIndex: 9,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
