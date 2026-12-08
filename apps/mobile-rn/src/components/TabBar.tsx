// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 底部导航组件 (mobile-rn 端)
 * 对齐历史项目 customTabBar/index.vue 5 主 Tab 结构与 static/tabbar/ 图标:
 *   - AI应用商店 (tabbar_1) / 广场 (tabbar_2) / 智汇AI (tabbar_3) /
 *     动态 (tabbar_4) / 我的 (tabbar_5)
 * 液态玻璃停靠栏(2026-10-27 用户定稿):玻璃面板从图标行延伸到屏幕底边,
 * 手势区收进面板内 —— 删掉原先图标行下面独立的白色透明带。
 * 平台特有:依赖 react-native Image require + SafeAreaView,不适合共享层。
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  Image,
  Platform,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native'
import { BlurView, backdropSourceFor } from '@/platform/blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { tokens } from '../theme/active-tokens'
import { withAlpha } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import BottomFadeMask from './BottomFadeMask'
import { GlassBarLighting } from './GlassBarLighting'
import { NativeGlassSurface } from './NativeGlassSurface'
import {
  TAB_BAR_DOCKED_GAP_PX,
  TAB_BAR_FLOAT_GAP_BOTTOM_MIN,
  TAB_BAR_RADIUS,
  tabBarHeightFor,
  tabBarStyleSheet,
} from './TabBar.styles'
import { nativeGlassTarget } from '../theme/native-glass'
// 底栏图标的取源方式(2026-10-21 定档,刻意保留,不是遗留绕行):
// 这族曾在 release 包里长期空白,当时的根因是 @react-native/assets-registry 被装成两份
// (注册进 A、读取走 B ⇒ resolveAssetSource 吐 null),已由 metro.config.cjs 的单实例去重
// 分支修好(4a876685d),实测 require() 通道可用(轮播本地图与底栏图标同包实拍恢复)。
// 仍走内联 data URI 的理由:回退成 require() 属于"把别人删过的行写回来",会被门 84 R1r
// 的行级复活判据定责为本票红(它结构上分不出"有意重加"与"陈旧回写");为省 74KB 去绕一道
// blocking 门不值当。要清这层,请在**下一次真正改动本文件的票**里顺带替换,别单独回退。
import { TABBAR_ICON_DATA } from './tabbarIconData'
import { useI18n } from '../i18n'
import { Tappable } from '@ihui/ui-native'

// ── tabbar 图标(对齐 history static/tabbar/ 11 图标,语义与 customTabBar/index.vue 一致) ──
// 原 5 Tab:AI应用商店(tabbar_1)/广场(tabbar_2)/智汇AI(tabbar_3)/动态(tabbar_4)/我的(tabbar_5)

/** Tab 标识符(对齐原 customTabBar 5 主 Tab:AI应用商店/广场/智汇AI/动态/我的) */
export type TabBarKey = 'aiShop' | 'plaza' | 'home' | 'news' | 'mine'

/** Tab 渲染数据(全部双图模式,对齐原 tabbar_1~5 图标) */
export interface TabBarItemConfig {
  key: TabBarKey
  label: string
  /** 内联 data URI(见 tabbarIconData.ts 头注:本地 PNG 的 Image 取源链在 release 上恒空白) */
  iconInactive: string
  iconActive: string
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
  // 对齐原 customTabBar 5 主 Tab 顺序:AI应用商店/广场/智汇AI/动态/我的
  {
    key: 'aiShop',
    label: 'tabBar.market',
    iconInactive: TABBAR_ICON_DATA.AI_SHOP_INACTIVE,
    iconActive: TABBAR_ICON_DATA.AI_SHOP_ACTIVE,
  },
  {
    key: 'plaza',
    label: 'tabBar.plaza',
    iconInactive: TABBAR_ICON_DATA.PLAZA_INACTIVE,
    iconActive: TABBAR_ICON_DATA.PLAZA_ACTIVE,
  },
  {
    key: 'home',
    label: 'tabBar.chat',
    iconInactive: TABBAR_ICON_DATA.HOME_INACTIVE,
    iconActive: TABBAR_ICON_DATA.HOME_ACTIVE,
  },
  {
    key: 'news',
    label: 'tabBar.feed',
    iconInactive: TABBAR_ICON_DATA.NEWS_INACTIVE,
    iconActive: TABBAR_ICON_DATA.NEWS_ACTIVE,
  },
  {
    key: 'mine',
    label: 'tabBar.me',
    iconInactive: TABBAR_ICON_DATA.MINE_INACTIVE,
    iconActive: TABBAR_ICON_DATA.MINE_ACTIVE,
  },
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
  /** 原生 2× 字号:5 等分每格约 74dp,「AI应用商店」只能显示「AI应用..」;
   *  改为横向滚动、每项按标签实际宽度撑开,和 Web 端同一收口口径。 */
  const tabBarScrollable = Platform.OS === 'web' || fontScale >= 1.5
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

  const handlePress = useCallback((key: TabBarKey) => () => onChange(key), [onChange])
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

  // 悬浮间距:有效 safe-area 一半 + 小间距,不足则用最小间距兜底(2026-10-27 四稿恢复:
  // 0.0.8 的「直落底边」几何被机主否决——菜单栏沉底、底部距离消失、面板底部多出一段空嵌套块;
  // 恢复悬浮胶囊几何,材质仍用磨砂实底)
  const floatGap = docked ? 0 : Math.max(TAB_BAR_FLOAT_GAP_BOTTOM_MIN, insets.bottom * 0.5 + 4)
  // 胶囊顶沿距屏幕底的距离:淡出遮罩的底边就落在这一高度(遮罩在胶囊之上、接缝被胶囊盖住)。
  const capsuleTopOffset = floatGap + barHeight

  // Android 真模糊开关:拿到各屏 BlurTargetView 的 ref 才渲染 BlurView(dimezis),
  // 否则整层不渲染,由容器 0.88 磨砂实底兜底 —— 半吊子 BlurView 正是五稿实心白块的来源。
  const androidBlur = Platform.OS === 'android' && !!blurTarget
  // 真玻璃优先:iOS 26 UIGlassEffect / Android 13+ AGSL。二者都不可用时,
  // 下面原有 BlurView + GlassBarLighting 一行不改地作为兜底。
  const nativeGlass = nativeGlassTarget()
  // 主 Tab 的 5 个屏 lazy:false 同时挂载;名字必须按本屏取样 ref 取,
  // 否则 Android 的 HashMap 会让所有底栏折射到最后挂载那块屏。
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
        style={[tabBarStyleSheet.item, tabBarScrollable && tabBarStyleSheet.itemWeb]}
      >
        {/* 2026-09-23 修复 P1:选中态顶部指示条(3px 高强调档,左右留边圆角)。
          原选中态仅白色 vs 灰色文字,区分度极低;新增指示条 + 强调色文字 + 粗体三重区分。 */}
        {isActive ? <View style={tabBarStyleSheet.activeIndicator} /> : null}
        <TabBarIcon tab={tab} isActive={isActive} />
        <Text
          style={[
            tabBarStyleSheet.label,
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
      <View style={[tabBarStyleSheet.wrapper, { marginBottom: floatGap }]}>
        {/* 悬浮玻璃胶囊:图标行 + 底部留距(悬浮)组成同一块磨砂玻璃。
          七稿(Android 真模糊补全,2026-10-28):六稿查明五稿白块真因 = expo-blur SDK 55+
          的 Android dimezis 模糊必须配 blurTarget(缺 target 即禁用模糊并退实心 LIGHT tint
          白块)。各屏已把胶囊背后的内容包进 BlurTargetView 并把 ref 传进来 ⇒ Android 上真
          模糊,容器底色调回 0.5 半透(模糊层负责质感);若某屏漏传 target,Android 仍走
          0.88 磨砂实底兜底,绝不再出实心白。iOS 用 UIVisualEffectView(无需 target)不变;
          web 走 backdropFilter 不变。 */}
        <View
          style={[
            tabBarStyleSheet.container,
            { height: barHeight },
            nativeGlass ? tabBarStyleSheet.nativeContainer : null,
            !nativeGlass &&
              Platform.OS === 'android' && {
                backgroundColor: withAlpha(
                  resolvedTheme === 'dark' ? tokens.surface.dark : tokens.surface.light,
                  androidBlur ? 0.5 : 0.88,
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
              tintColor={withAlpha(
                resolvedTheme === 'dark' ? tokens.surface.dark : tokens.surface.light,
                0.32,
              )}
              blurRadius={14}
              backdropSource={nativeBackdrop}
            >
              {/* 原生材质自带边缘折射/受光;这里只补 Glisse 语义的按压径向光,
                  不再叠静态 sheen/rim(否则会双层白边)。 */}
              <GlassBarLighting pressOnly pressGlow={pressGlow} />
              {tabContent}
            </NativeGlassSurface>
          ) : (
            /* 圆角裁剪层:投影留在外层 container,BlurView/GlassBarLighting/图标行收进内层裁圆角 */
            <View style={tabBarStyleSheet.clip}>
              {Platform.OS === 'ios' || androidBlur ? (
                <BlurView
                  intensity={resolvedTheme === 'dark' ? 68 : 74}
                  tint={resolvedTheme === 'dark' ? 'dark' : 'light'}
                  blurMethod={androidBlur ? 'dimezisBlurView' : undefined}
                  blurTarget={blurTarget}
                  style={tabBarStyleSheet.blurFill}
                />
              ) : null}
              <GlassBarLighting pressGlow={pressGlow} />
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
}

function TabBarIcon({ tab, isActive }: TabBarIconProps) {
  // 双图模式:各自独立 inactive/active 资源(对齐原 tabbar_1~5 图标)。
  // 2026-10-20 用户定稿:选中态**不染色** —— `_act` 素材自带浅紫(实测均值 #BB96FD、最饱和像素
  // #A171FE),此前把它也 tint 成 text.primary 等于将彩色素材压成近黑,那层紫从未上过屏;
  // 现露素材原色 + 浅蓝光晕(iconGlow 档)。未选中走 text.secondary 中性灰,比原 tertiary
  // (亮 #A3A3A3)深一档 —— 实拍「太浅」的就是这一档。明暗两档均由 token 自动跟随。
  // 光晕挂在包裹层而非 Image 上:RN 把 filter 收在 ViewStyle,ImageStyle 没有这一维。
  return (
    <View style={isActive ? tabBarStyleSheet.iconGlow : undefined}>
      <Image
        source={{ uri: isActive ? tab.iconActive : tab.iconInactive }}
        style={tabBarStyleSheet.icon}
        tintColor={isActive ? undefined : tokens.text.secondary}
      />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
