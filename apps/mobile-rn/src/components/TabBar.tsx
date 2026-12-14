// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 底部导航组件 (mobile-rn 端)
 * 对齐历史项目 customTabBar/index.vue 5 主 Tab 结构，现行顺序:
 *   - AI应用 / 社区 / 公司 / 资讯 / 我的
 * 液态玻璃停靠栏(2026-10-27 用户定稿):玻璃面板从图标行延伸到屏幕底边,
 * 手势区收进面板内 —— 删掉原先图标行下面独立的白色透明带。
 * 平台特有:依赖 react-native Image require + SafeAreaView,不适合共享层。
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native'
import { BlurView, backdropSourceFor } from '@/platform/blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Building2,
  FileText,
  ShoppingCart,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react-native'
import * as Haptics from 'expo-haptics'

import { tokens } from '../theme/active-tokens'
import { withAlpha } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import BottomFadeMask from './BottomFadeMask'
import { GlassBarLighting } from './GlassBarLighting'
import { NativeGlassSurface } from './NativeGlassSurface'
import {
  TAB_BAR_DOCKED_GAP_PX,
  TAB_BAR_RADIUS,
  isTabBarShortViewport,
  tabBarFloatGap,
  tabBarHeightFor,
  tabBarStyleSheet,
} from './TabBar.styles'
import { nativeGlassTarget } from '../theme/native-glass'
// 玻璃材质色(冷蓝底)只从材质文件取,本文件不再散写色值
import { GLASS_TAB_SCRIM_DARK, GLASS_TAB_SCRIM_LIGHT } from '../theme/glass-bar-surface'
// 底栏图标(2026-12-14 图标语言统一,李总点名「图标与配色不统一」):
// 原实现混用两套素材 —— AI应用/我的走内联 PNG 位图(data URI),社区/公司/资讯走 lucide
// 线稿;选中态更是三色并存:位图自带浅紫、线稿染 brand.DEFAULT 纯黑、标签文字取
// brandAccent.deep 深青。同一排底栏出现三种图标语言与三种强调色,读不出同一套设计。
// 现统一为 lucide 矢量线稿,选中态图标与文字同取 brandAccent.deep(既有文字档,不动基调)。
// 上一版注释已写明「要清这层,请在**下一次真正改动本文件的票**里顺带替换」——本票即那次,
// 位图产物与生成器随之退役(tabbarIconData.ts / gen-mobile-tabbar-icon-data.mjs)。
import { useI18n } from '../i18n'
import { Tappable } from '@ihui/ui-native'

// ── tabbar 图标(对齐 history static/tabbar/ 11 图标,语义与 customTabBar/index.vue 一致) ──
// 旧 5 Tab(AI应用商店/广场/智汇AI/动态/我的)→ 2026-12-09 统一为 AI应用/社区/公司/资讯/我的

/** Tab 标识符(2026-12-09 三端统一:AI应用/社区/公司/资讯/我的) */
export type TabBarKey = 'aiShop' | 'home' | 'company' | 'news' | 'mine'

/** Tab 渲染数据(2026-12-14 起统一矢量线稿,不再持有双图 data URI) */
export interface TabBarItemConfig {
  key: TabBarKey
  label: string
  /** 底栏图标:lucide 矢量线稿;选中/未选中只换颜色,不换素材 */
  glyph: LucideIcon
}

export interface TabBarProps {
  /** 当前激活 Tab;不传或 undefined 表示无高亮(用于课程/直播等非主 Tab 内容页,TabBar 常驻可切换) */
  activeTab?: TabBarKey
  onChange: (tab: TabBarKey) => void
  /** 覆盖默认标签(i18n 注入);未提供则用 TABS 内置默认值 */
  labels?: Partial<Record<TabBarKey, string>>
  /**
   * Android 真模糊必需(expo-blur SDK 55+):把胶囊背后的页面内容包进 BlurTargetView,
   * 其 ref 从此传入。缺省时 Android 退 0.88 磨砂实底兜底(不出五稿那种实心白块);
   * iOS/web 忽略此 prop(iOS UIVisualEffectView 无需 target,web 走 backdropFilter)。
   * 每个宿屏都必须传;覆盖测试 tests/tab-bar-blur-target-coverage.test.ts。
   */
  blurTarget: RefObject<View | null>
  /**
   * 占位式停靠(2026-11-30 用户实拍点名「标签栏容器与下方内容贴死/覆盖」):
   * 为 true 时胶囊不再绝对浮在内容上,而是占一条底部布局高度,内容视口止于
   * 胶囊上沿;主 Tab 屏用此模式。HomeScreen 的输入区停靠仍走默认悬浮模式。
   */
  docked?: boolean
}

const TABS: readonly TabBarItemConfig[] = [
  // 2026-12-09 三端统一顺序:AI应用/社区/公司/资讯/我的
  // 2026-12-14 图标语言统一:五个 tab 全取 lucide 矢量线稿,语义与小程序在册名
  // (shopping-cart / users / building-2 / file-text / user)逐一对应,不再有位图插画。
  { key: 'aiShop', label: 'tabBar.market', glyph: ShoppingCart },
  { key: 'home', label: 'tabBar.chat', glyph: Users },
  { key: 'company', label: 'tabBar.company', glyph: Building2 },
  { key: 'news', label: 'tabBar.feed', glyph: FileText },
  { key: 'mine', label: 'tabBar.me', glyph: User },
] as const

export default function TabBar({
  activeTab,
  onChange,
  labels,
  blurTarget,
  docked = false,
}: TabBarProps) {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  /** 原生 2× 字号:5 等分每格约 74dp,「AI应用」已比旧「AI应用商店」短;
   *  改为横向滚动、每项按标签实际宽度撑开,和 Web 端同一收口口径。 */
  const tabBarScrollable = Platform.OS === 'web' || fontScale >= 1.5
  // 矮屏（手机横屏 <480dp）：胶囊收到 50、图标槽 30、item 垂直 padding 归零。
  // 大字号档优先保字号，不吃紧凑档（那是无障碍刚需）。
  const compact = fontScale < 1.5 && isTabBarShortViewport()
  // 2× 字号下胶囊同步加高,避免标签/图标贴住上下边;内容避让由 tabBarScrollReserve 同源放大。
  const barHeight = tabBarHeightFor(fontScale)

  /**
   * 2× 下 5 个标签总宽超过可视区,横向滚动初始位停在 0 会把最右「我的」截掉一半。
   * 记录每项实际布局 + 可视宽度,激活项变化时把它滚到可视区中心(不改变字号与项宽)。
   */
  const scrollRef = useRef<ScrollView | null>(null)
  const itemLayoutsRef = useRef<Partial<Record<TabBarKey, { x: number; width: number }>>>({})
  const [scrollViewportWidth, setScrollViewportWidth] = useState(0)
  // 按压径向受光:坐标相对底栏裁剪层左上角。Glisse 的 .lg-glass:after 是 240px 径向,
  // 这里按 180px 收敛;只在本屏不横向滚动时取 locationX,避免滚动偏移把光打偏。
  const [pressGlow, setPressGlow] = useState<{ x: number; y: number } | null>(null)

  const scrollToActive = useCallback(() => {
    if (!tabBarScrollable || !activeTab) return
    const layout = itemLayoutsRef.current[activeTab]
    if (!layout || !scrollViewportWidth) return
    const target = Math.max(0, layout.x + layout.width / 2 - scrollViewportWidth / 2)
    scrollRef.current?.scrollTo({ x: target, animated: false })
  }, [activeTab, tabBarScrollable, scrollViewportWidth])

  useEffect(() => {
    const timer = setTimeout(scrollToActive, 0)
    return () => clearTimeout(timer)
  }, [scrollToActive])

  const handlePress = useCallback(
    (key: TabBarKey) => () => {
      // 2026-12-09 iOS 原生感(李总定案:克制动效):切换 Tab 只给最轻一档 selection 触感,
      // 是"打到表盘"的回执而不是报警;expo-haptics 在本机到位,失败静默不影响切换。
      void Haptics.selectionAsync().catch(() => {})
      onChange(key)
    },
    [onChange],
  )
  const handlePressIn = useCallback(
    (key: TabBarKey) => (event: GestureResponderEvent) => {
      if (tabBarScrollable) return
      const layout = itemLayoutsRef.current[key]
      if (!layout) return
      setPressGlow({
        x: layout.x + event.nativeEvent.locationX,
        y: event.nativeEvent.locationY,
      })
    },
    [tabBarScrollable],
  )
  const handlePressOut = useCallback(() => setPressGlow(null), [])

  // 悬浮间距:有导航 inset 就整段抬走 + 小间距(见 tabBarFloatGap),不足则最小间距兜底。
  // 2026-12-09 修正:停靠态也必须吃到这枚底距 —— 原来 docked 直接给 0,胶囊贴死屏幕底,
  // 标签被系统手势条切住(真机截图可见)。停靠态的 gap 由 root 高度统一预留。
  const floatGap = tabBarFloatGap(insets.bottom, docked)
  // 胶囊顶沿距屏幕底的距离:淡出遮罩的底边就落在这一高度(遮罩在胶囊之上、接缝被胶囊盖住)。
  const capsuleTopOffset = floatGap + barHeight

  // Android 13+ 恢复原生 RenderEffect 真取样：原先把 AGSL 整组停用后，只能靠
  // expo-blur 叠高不透明冷蓝底，白底页上就变成一条发白的塑料。这里只关掉折
  // 射（refraction=false），保留原生 blur + 淡蓝 tint，再用受光层补边缘。
  const nativeTarget = nativeGlassTarget()
  const androidBlur = Platform.OS === 'android' && !!blurTarget
  const nativeGlass =
    Platform.OS === 'android'
      ? nativeTarget === 'android' && androidBlur
        ? 'android'
        : null
      : nativeTarget
  // 主 Tab 的 5 个屏 lazy:false 同时挂载;名字必须按本屏取样 ref 取,
  // 否则 Android 的 HashMap 会让所有底栏折射到最后挂载那块屏。
  //
  // 2026-12-13 第六轮定谳（李总：「液态玻璃样式咋没了？不要蓝色，就要液态玻璃」）：
  // 恢复显式取样。第四轮为压「背后容器」把取样摘成 FLAT，副作用是玻璃退化成一块平涂
  // 色卡 —— 模糊没了、厚度没了、边缘受光只剩一圈描边，正是李总说的「液态玻璃没了」。
  // 几何问题（圆角外露白卡直角）已由 container 层铺不透明页底解决，不靠牺牲取样；
  // 取样源仍取本屏 BlurTargetView：正文滚到胶囊背后会被 blurRadius 24 糊成色块，
  // 这是液态玻璃的本体特征，与「背后容器」的直角边界是两件事。
  const nativeBackdrop = nativeGlass ? backdropSourceFor(blurTarget) : undefined

  const tabItems = TABS.map((tab) => {
    const isActive = tab.key === activeTab
    return (
      <Tappable
        key={tab.key}
        accessibilityRole="button"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={t(tab.label)}
        onPress={handlePress(tab.key)}
        onPressIn={handlePressIn(tab.key)}
        onPressOut={handlePressOut}
        onLayout={(event) => {
          itemLayoutsRef.current[tab.key] = {
            x: event.nativeEvent.layout.x,
            width: event.nativeEvent.layout.width,
          }
        }}
        style={[
          tabBarStyleSheet.item,
          compact && tabBarStyleSheet.itemCompact,
          tabBarScrollable && tabBarStyleSheet.itemWeb,
        ]}
      >
        {/* 2026-12-09 移除选中态顶部蓝条:液态玻璃胶囊里一条 3px 实色横杠会画在
            圆角外沿(真机截图可见"胶囊左上角一条蓝色浮线"),且与玻璃材质不搭。
            选中态已由"图标光晕 + 强调色加粗标签 + 字号 +1"三重区分,足够清晰。 */}
        <TabBarIcon tab={tab} isActive={isActive} compact={compact} />
        <Text
          style={[
            tabBarStyleSheet.label,
            compact && tabBarStyleSheet.labelCompact,
            isActive ? tabBarStyleSheet.labelActive : tabBarStyleSheet.labelInactive,
          ]}
          numberOfLines={1}
        >
          {labels?.[tab.key] ?? t(tab.label)}
        </Text>
      </Tappable>
    )
  })

  const tabContent = tabBarScrollable ? (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={tabBarStyleSheet.webScroll}
      contentContainerStyle={tabBarStyleSheet.webContent}
      onLayout={(event) => {
        const width = event.nativeEvent.layout.width
        setScrollViewportWidth((prev) => (prev === width ? prev : width))
      }}
      onContentSizeChange={scrollToActive}
    >
      {tabItems}
    </ScrollView>
  ) : (
    tabItems
  )

  return (
    <View
      style={[
        tabBarStyleSheet.root,
        docked && {
          position: 'relative',
          height: barHeight + floatGap + TAB_BAR_DOCKED_GAP_PX,
          flexShrink: 0,
        },
      ]}
    >
      {/* 占位式停靠：内容视口止于 root 顶；这 16dp 实底空隙把“内容容器”和“胶囊”隔开，
          不再出现卡片圆角/文字被胶囊顶沿切住。 */}
      {docked ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: TAB_BAR_DOCKED_GAP_PX,
            backgroundColor: tokens.surface.bg,
          }}
        />
      ) : null}
      {/* 底部平滑淡出遮罩:内容接近胶囊前无硬边地溶解进背景(层级在内容之上、胶囊之下)。
          占位式停靠时内容已止于胶囊上沿,不再需要这层遮罩。 */}
      {docked ? null : <BottomFadeMask offsetFromBottom={capsuleTopOffset} />}
      {/* 2026-12-09 真玻璃重做：胶囊不再悬浮在一条白垫上。
          玻璃面板向下吃掉 floatGap 一直到屏幕底边，图标行仍停在原来的高度，
          手势区收进玻璃里 —— 李总看到的“白色垫层”随之消失。 */}
      <View style={tabBarStyleSheet.wrapper}>
        {/* 2026-12-12:floatGap 手势区铺页底色(不透明)+ 胶囊只包图标行。
            两层原因:① 各屏滚动容器是 absoluteFill 全屏,此处透明会让正文从胶囊下方透出
            (实测"未命名对话/时间"直接压在手势区);② 页底色与页面同源,读不出边界,
            不会重演 2026-12-09 被否掉的"垫层"—— 那里的垫是一整块带圆角的玻璃面板。 */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: floatGap,
            backgroundColor: tokens.surface.bg,
          }}
        />
        {/* 2026-12-13 第六轮定谳（李总：「我就要液态玻璃」）：这块矩形实底**必须留**，
            但它只负责几何、不参与玻璃成像。原因：玻璃容器自带 12dp 圆角，圆角之外
            不绘制底色 —— 主页白卡(surface.card #FFFFFF)滚到胶囊左/右下角时，
            那圈 2~8px 的缝隙会直接露白（v34 实测 (30,2310) 回到 255 纯白）。
            玻璃采的是 BlurTargetView（正文），不采自己脚下这层，所以垫底不影响
            模糊/厚度/受光 —— v34 实拍玻璃主体仍是 (500,2250)=234 的模糊色块。 */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: floatGap,
            height: barHeight,
            backgroundColor: tokens.surface.bg,
          }}
        />
        {/* 液态玻璃停靠栏:图标行 + 底部手势净空组成同一块玻璃。
          七稿(Android 真模糊补全,2026-10-28):六稿查明五稿白块真因 = expo-blur SDK 55+
          的 Android dimezis 模糊必须配 blurTarget(缺 target 即禁用模糊并退实心 LIGHT tint
          白块)。各屏已把胶囊背后的内容包进 BlurTargetView 并把 ref 传进来 ⇒ Android 上真
          模糊,容器底色调回 0.5 半透(模糊层负责质感);若某屏漏传 target,Android 仍走
          0.88 磨砂实底兜底,绝不再出实心白。iOS 用 UIVisualEffectView(无需 target)不变;
          web 走 backdropFilter 不变。 */}
        <View
          style={[
            tabBarStyleSheet.container,
            // 2026-12-12 修「底部菜单栏下面像还有一层容器」:玻璃面板原高度取 barHeight+floatGap
            // 且底部两角抹平贴屏 —— 手势区那 ~42dp 是一整块空玻璃,胶囊只占上半,读起来就是
            // 「胶囊 + 下面一块玻璃板」。改为只包图标行、恢复四面圆角 + 补 floatGap 底距保持悬空;
            // floatGap 区域不再铺任何 View,交还页底(那里没有边界,不会重演 2026-12-09 被否掉的"白垫层")。
            { height: barHeight, marginBottom: floatGap },
            nativeGlass ? tabBarStyleSheet.nativeContainer : null,
            // 2026-12-13 第六轮定谳：这一层是**几何兜底**，只负责圆角面板之外的页底
            // （左下/右下角那圈直角不会露出背后白卡），不负责玻璃成像 ——
            // 玻璃自己有 CAPTURE 真实取样，压住它就没「液态」可言。
            // 与页面同源的纯页底色：读不出边界，不会重演 2026-12-09 被否掉的"白垫层"。
            // 必须排在 nativeContainer 之后：那枚 override 的 backgroundColor:transparent
            // 会把同数组里更靠前的底色盖掉（v30 第一稿踩过）。
            nativeGlass && { backgroundColor: tokens.surface.bg },
            !nativeGlass &&
              Platform.OS === 'android' && {
                backgroundColor: withAlpha(
                  // 兜底分支（无原生模块）：同一枚中性白，不再用冷蓝；
                  // 暗色同样走白 12% 提亮（压暗档会让底栏比页底更黑，读成"一块黑面"）。
                  tokens.surface.light,
                  resolvedTheme === 'dark' ? 0.12 : androidBlur ? 0.78 : 0.92,
                ),
              },
          ]}
        >
          {/* 真玻璃优先:原生材质自带边缘折射/色散/受光。
              旧二进制、低版本 Android、Expo Go 没有对应 native module 时,
              下面原有 BlurView + GlassBarLighting 分支原样兜底。 */}
          {nativeGlass ? (
            <NativeGlassSurface
              style={tabBarStyleSheet.nativeClip}
              cornerRadius={TAB_BAR_RADIUS}
              variant="clear"
              // 2026-12-13 第六轮定谳（李总：「我不要蓝色，我就要液态玻璃」）：
              // ① 材质色换成中性白 —— 历史那枚冷蓝 #dbe9f6 在白底页上偏蓝 3~4 阶，
              //    整条底栏读成「一块蓝色塑料」；顶栏 12-11 已回归中性白，底栏这轮同源。
              // ② 亮色 0.5 白：比顶栏(0.38+0.35 双层)略实一点，保证 11 号标签在任何
              //    高饱和横幅经过时都可读；剩余一半透光交给 blurRadius 24 的真模糊，
              //    「看得见底下有东西在动」才是液态。
              // ③ 暗色取 surface.dark 压 42% —— 与顶栏 12-11 定谳完全同口径（顶底同调）；
              //    v36 实测白 10% 会让底栏在 #242424 页上抬到 118~137 的浅灰条，
              //    比顶栏(45~116)亮一整个档，顶底读成两种材质。
              tintColor={withAlpha(
                resolvedTheme === 'dark' ? tokens.surface.dark : tokens.surface.light,
                resolvedTheme === 'dark' ? 0.42 : 0.5,
              )}
              blurRadius={24}
              backdropSource={nativeBackdrop}
              // 2026-12-14:折射开回 —— 关掉后只剩取样模糊,真机上读成磨砂而不是液态玻璃;
              // 可读性由 tintColor(亮 0.5 / 暗 0.42)+ GlassBarLighting 兜。
              refraction
            >
              {/* 原生层负责真实取样 + 模糊；受光层补玻璃边缘的 1px 高光与底暗边。 */}
              <GlassBarLighting pressGlow={pressGlow} radius={TAB_BAR_RADIUS} />
              {/* 原生玻璃只铺满图标行:floatGap 的手势区不再补玻璃子节点,交还页底。 */}
              <View style={[tabBarStyleSheet.nativeTabRow, { height: barHeight }]}>{tabItems}</View>
            </NativeGlassSurface>
          ) : (
            /* 圆角裁剪层:投影留在外层 container,BlurView/GlassBarLighting/图标行收进内层裁圆角 */
            <View style={tabBarStyleSheet.clip}>
              {Platform.OS === 'ios' || androidBlur ? (
                <BlurView
                  // 2026-12-14 与顶栏同批提档(74→92 / 68→85):顶栏加强后底栏还是旧强度,
                  // 两块玻璃一厚一薄,观感对不上。
                  intensity={resolvedTheme === 'dark' ? 74 : 92}
                  // 2026-12-14 第七轮与顶栏同批:暗档必须 tint="dark"。
                  // expo-blur 的 Android dimezis 实现里 'default' / 'light' 都会往糊层掺白,
                  // 暗档实测直接变浅灰板;只有 'dark' 叠黑,才能既糊住内容又不抬亮度。
                  // 顶底现在走同一个 (intensity, tint) 组合,两块玻璃才是同一块材质。
                  tint={resolvedTheme === 'dark' ? 'dark' : 'default'}
                  blurMethod={androidBlur ? 'dimezisBlurView' : undefined}
                  blurTarget={blurTarget}
                  style={tabBarStyleSheet.blurFill}
                />
              ) : null}
              {androidBlur ? (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor:
                        resolvedTheme === 'dark' ? GLASS_TAB_SCRIM_DARK : GLASS_TAB_SCRIM_LIGHT,
                    },
                  ]}
                />
              ) : null}
              <GlassBarLighting pressGlow={pressGlow} radius={TAB_BAR_RADIUS} />
              {tabContent}
            </View>
          )}
        </View>
      </View>
    </View>
  )
}

interface TabBarIconProps {
  tab: TabBarItemConfig
  isActive: boolean
  /** 矮屏（手机横屏）紧凑档：图标槽 30 代替 32，给 50 高胶囊让出 2dp */
  compact?: boolean
}

function TabBarIcon({ tab, isActive, compact = false }: TabBarIconProps) {
  // 选中弹簧(0.96→1.03),用 RN 内置 Animated 走原生线程 ——
  // 真机 APK 尚未编译 reanimated 原生模块,直接引它会崩;内置 Animated 可热更新且等价。
  // 2026-12-14 图标语言统一:五个 tab 共用同一套 lucide 线稿,选中态图标与标签同取
  // brandAccent.deep;位图素材自带的浅紫与线稿的纯黑一并退役,tintColor 分支随之删除。
  const scale = useRef(new Animated.Value(isActive ? 1.03 : 0.96)).current
  useEffect(() => {
    Animated.spring(scale, {
      toValue: isActive ? 1.03 : 0.96,
      damping: 15,
      stiffness: 170,
      mass: 0.6,
      useNativeDriver: true,
    }).start()
  }, [isActive, scale])
  const GlyphIcon = tab.glyph
  return (
    <View style={[tabBarStyleSheet.iconSlot, compact && tabBarStyleSheet.iconSlotCompact]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <GlyphIcon
          size={compact ? 20 : 24}
          color={isActive ? tokens.brandAccent.deep : tokens.text.secondary}
          strokeWidth={1.9}
        />
      </Animated.View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
