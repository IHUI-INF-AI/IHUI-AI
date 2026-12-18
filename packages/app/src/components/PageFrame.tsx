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
import { rnSpacingFor } from '@ihui/design-tokens'
import { useAppColorScheme } from '../theme/color-scheme'
import { getTokens } from '../theme/tokens'
import { EdgeFadeMask } from './EdgeFadeMask'

/**
 * PageFrame —— 共享屏页头悬浮布局(2026-12-06)。
 *
 * 解决的问题:PageHeader 原来在普通流里,正文从页头下方开始,页头背后只有页面底色。
 * 这里把页头改成绝对悬浮层,再给唯一的滚动子节点补 paddingTop = 页头高度,正文
 * 才能滚到页头后方;页头高度由 onLayout 实测,不写死 44/56。
 *
 * 2026-12-14 李总「本项目彻底不用液态玻璃了」:取样源 / BlurTargetView /
 * 模糊 ref 注入全部摘除。页头现在是不透明的纯色面 —— 悬浮布局保留,只负责
 * "页头钉在顶部 + 正文让位"。
 *
 * 2026-12-15 修正上一段的过度承诺:上一版写的是「正文不再从它背后穿过,滚动内容
 * 不会再透出」,那只在**页头卡自身**的矩形内成立。图层本身是透明容器,卡片上方留白、
 * 左右 pagePadX 留白、圆角外沿都能漏出正文(真机实证:设置页分组标题从卡片下沿
 * 半截露出来、白卡与白卡连成一片)。现在由 `headerLayerBackground` 给整层铺页面
 * 底色,滚动内容才真正被遮住。
 *
 * 2026-12-16 补页头底边渐隐(李总「顶部标题栏容器底边下方怎么没有跟底部菜单栏顶部
 * 一样的模糊遮罩」):整层纯色底的底边此前是一刀切,正文滚到那里直接消失,没有
 * 底栏停靠态顶部那层过渡。现在在图层底边下方贴一条 `EdgeFadeMask`(共享档
 * EDGE_FADE_HEIGHT_PX,页面底色 → 同色透明),高度与停点与底栏同一份 bottom-fade-spec;
 * 底色为 transparent 的沉浸页/无页头页不渲染,避免在正文上凭空压一条色带。
 *
 * 2026-12-16 第二版收口「遮罩只给真正穿过页头的滚动体」:真机逐屏核对后确认页框有
 * 两种正文形态,只有第一种需要过渡 ——
 * 1) 主滚动体是直接子节点(`before` 为空):滚动体铺满页框、让位内边距写在滚动内容里,
 *    正文会从页头背后穿过 ⇒ 在页头底边贴渐隐,静止时这段落在让位留白(页面底色)上看
 *    不出,滚动后才把穿过来的正文压淡;
 * 2) 正文外还包了一层(非直接滚动体),或前面有搜索条/标签条的固定顶部区:让位内边距
 *    写在外层,滚动体的上沿被容器裁在页头下方 ⇒ 正文根本到不了页头底边,压上去只会在
 *    静止态白白盖住首卡顶部一条,故不渲染。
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
   * 页头悬浮层的底色(2026-12-15,李总真机实证「滚动时列表从页头卡四周缝隙里穿出来」)。
   *
   * 立因:页头图层是 `position:'absolute'` + `pointerEvents:'box-none'` 的透明容器,页头卡本身
   * 不透明,但卡片上方留白、左右 16dp 留白、圆角外沿都是透明的。正文一滚,白卡与白卡直接连成
   * 一片,分组标题还会从页头卡下沿半截露出来 —— 看着就像「卡片贴上了标题栏」。
   * 现在给整层盖一层页面底色,正文滚到页头区域就被彻底遮住,不再漏边。
   *
   * 默认由 PageShell 按当前色档传 `surface.bg`;直接使用 PageFrame 的屏不传时,本组件
   * 会自己按系统色档取同一档底色兜底。传 'transparent' 可显式关掉(沉浸页)。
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
  testID,
}: PageFrameProps) {
  // 页头悬浮层的底色:不传就按系统色档取页面底色兜底(见 headerLayerBackground 注释)。
  const systemScheme = useAppColorScheme()
  const layerBg =
    headerLayerBackground === 'transparent'
      ? undefined
      : (headerLayerBackground ?? getTokens(systemScheme === 'dark' ? 'dark' : 'light').surface.bg)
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

  // 页头与正文之间的呼吸:让位 = 实测页头高度 + 至少 headerGap(2026-12-15 李总实测
  // 「余额卡贴上标题栏」、同日第二次实测「设置页页头底到首卡只剩 2dp」)。
  //
  // 口径(2026-12-16 第三版):顶部呼吸不再硬编码档位,改由唯一角色
  // `rnSpacingFor.pagePadTop` 提供 —— 改 spacing.ts 一处,所有页面顶部呼吸同步。
  // 让位仍取 max(baseTop, headerGap):屏内写了更大的 paddingTop 时保留(那是屏内
  // 额外上边距),没写的屏统一不低于角色值。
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
    const extraTop =
      index === scrollIndex && before.length === 0 && hasHeader
        ? effectiveHeaderHeight + Math.max(0, headerGap - baseTop)
        : 0
    return cloneElement(child, {
      style: [child.props.style, styles.scroll],
      contentContainerStyle: [
        child.props.contentContainerStyle,
        // paddingHorizontal 放在最后:水平留白由骨架统一,页面旧值不再生效(过渡期兜底),
        // 避免「骨架 16 + 页面 10」叠成 26 这类二次错位。
        {
          paddingTop: baseTop + extraTop,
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
  const sourced = body
  const headerNode =
    hasHeader && isValidElement(header)
      ? (header as ReactElement<Record<string, unknown>>)
      : null

  return (
    <View style={[styles.root, style]} testID={testID}>
      {sourced}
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
      {/* 页头底边渐隐:只在「主滚动体直接铺满页框」时挂(见文件头第二版说明),
          此时正文会从页头背后穿过,遮罩才有可过渡的像素。 */}
      {headerNode && layerBg && hasScrollable && before.length === 0 ? (
        <View
          pointerEvents="none"
          testID="page-header-fade"
          style={[styles.headerFade, { top: effectiveHeaderHeight }]}
        >
          <EdgeFadeMask edge="top" color={layerBg} />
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
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  /** 页头底边渐隐层:底边贴实测页头高度,压在正文之上、页头图层之下(10)。 */
  headerFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 9,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
