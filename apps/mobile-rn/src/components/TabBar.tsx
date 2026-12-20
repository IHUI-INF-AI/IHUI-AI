// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 底部导航组件 (mobile-rn 端)
 * 对齐历史项目 customTabBar/index.vue 5 主 Tab 结构，现行顺序:
 *   - AI应用 / 社区 / 公司 / 资讯 / 我的
 * 2026-12-18 李总「底部菜单栏区域的上下左右透明,页面内容滚到下面时也能看到;
 * 顶部标题栏跟底部菜单栏做项目统一的悬浮起来的效果」:
 * 停靠态不再占位、不再铺 16dp 实底空隙;无论 docked 与否都是绝对悬浮覆盖层(盒内只画胶囊),
 * 胶囊与顶栏共用统一悬浮投影。随后李总追问「底部菜单栏上下左右的模糊遮罩为啥弄没了」:
 * 在胶囊上方补回现成的 24px 边缘渐隐过渡(与左侧侧边栏同一套 stop),胶囊下方与四周
 * 保持透明,滚动内容可透出(李总「底部菜单栏的下方能透吗」)。2026-12-19 李总
 * 「底部透内容要有模糊啊」:透出区再垫一层真背景模糊(正文取样 ref 经 TabBar →
 * BottomFadeMask → BarHaloBlurLayer),内容仍可透出但被糊开;顶栏与胶囊上方 24px
 * 仍走现成边缘渐变。
 * 主屏内容底部已用 tabBarScrollReserve 让位。
 * 平台特有:依赖 react-native Image require + SafeAreaView,不适合共享层。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native'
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

import { ICON_SIZES } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import BottomFadeMask from './BottomFadeMask'
import type { BarHaloBlurTargetRef } from '@ihui/rn-app'
import {
  isTabBarShortViewport,
  tabBarFloatGap,
  tabBarHeightFor,
  tabBarStyleSheet,
  TAB_BAR_FLOAT_MARGIN_H,
  TAB_BAR_RADIUS,
} from './TabBar.styles'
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
   * 历史停靠档位(保留兼容调用方):2026-12-18 起无论 docked 与否,底栏一律为
   * 透明绝对悬浮覆盖层,内容可滚到胶囊下方并从四周透明留白可见;docked 只保留
   * 有底部安全区时胶囊底距多 4dp 的差异(tabBarFloatGap),不再占布局高度、不铺实底。
   */
  docked?: boolean
  /**
   * 本屏正文取样目标(2026-12-19 底栏透明区真背景模糊)。
   *
   * 传入即让胶囊下方/四周透出的滚动内容被真模糊(毛玻璃):正文需包在
   * `<BarHaloBlurTarget>` 里(本屏有正文取样宿主才启用);原生模糊带只采样胶囊底到
   * 屏幕底的空隙,不会把胶囊本身采进模糊源。
   * 不传则只留胶囊上方 24px 现成边缘渐变。
   */
  blurTarget?: BarHaloBlurTargetRef | null
  /** 取样目标就绪代次(变化即重建模糊层完成绑定) */
  blurVersion?: number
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
  docked = false,
  blurTarget = null,
  blurVersion = 0,
}: TabBarProps) {
  const { t } = useI18n()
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

  // 悬浮间距:有导航 inset 就整段抬走 + 小间距(见 tabBarFloatGap),不足则最小间距兜底。
  // 2026-12-18 起 docked 与普通态同为透明悬浮覆盖层,只保留这枚底距差异。
  const floatGap = tabBarFloatGap(insets.bottom, docked)
  // 胶囊顶沿距屏幕底的距离:渐隐遮罩的底边落在这条线上,渐变段在胶囊之前淡入页底色,
  // 以下平台区由遮罩铺满 —— 滚到胶囊附近的内容柔和消失,不会在胶囊上沿/下沿硬切。
  const capsuleTopOffset = floatGap + barHeight

  const tabItems = TABS.map((tab) => {
    const isActive = tab.key === activeTab
    return (
      <Tappable
        key={tab.key}
        accessibilityRole="button"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={t(tab.label)}
        onPress={handlePress(tab.key)}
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
    <View pointerEvents="box-none" testID="tabbar-root" style={tabBarStyleSheet.root}>
      {/* 底部遮罩:跨全宽,由两段组成——胶囊顶沿往上 24px 走现成的边缘渐变
          (共享 bottom-fade-spec / buildEdgeFadeStops,与左侧侧边栏同一套);胶囊底到
          屏幕底的可见悬浮空隙垫真背景模糊(blurStripHeightPx=floatGap,只对这条带取样,
          不把胶囊拍进模糊源),滚到胶囊下方的内容被糊开而不是生硬露出。
          层级在内容之上、胶囊之下(先挂遮罩再挂 wrapper),pointerEvents 穿透不挡交互。 */}
      <BottomFadeMask
        offsetFromBottom={capsuleTopOffset}
        blurStripHeightPx={floatGap}
        capsuleInsetPx={TAB_BAR_FLOAT_MARGIN_H}
        capsuleRadiusPx={TAB_BAR_RADIUS}
        blurTarget={blurTarget}
        blurVersion={blurVersion}
      />
      {/* 透明悬浮定位层:只负责把胶囊按 floatGap 抬离屏幕底,自身不铺任何底色。
          wrapper 内只有胶囊本体,不再有 16dp 实底空隙/手势区实底/圆角垫底。 */}
      <View
        pointerEvents="box-none"
        testID="tabbar-wrapper"
        style={[tabBarStyleSheet.wrapper, { bottom: floatGap }]}
      >
        {/* 悬浮胶囊:与顶栏共用共享厚度壳几何 + 统一悬浮投影(FLOATING_BAR_ELEVATION,
            见 TabBar.styles container);投影在容器层,裁剪在子层 clip,阴影不被圆角硬切。 */}
        <View
          pointerEvents="box-none"
          testID="tabbar-capsule"
          style={[tabBarStyleSheet.container, { height: barHeight }]}
        >
          {/* 实体厚度底座放在卡面之后、同圆角下移:底边与下圆角连续收圆,不再用直角条硬裁。 */}
          <View
            pointerEvents="none"
            testID="tabbar-thickness-base"
            style={tabBarStyleSheet.thicknessBase}
          />
          <View style={tabBarStyleSheet.clip}>{tabContent}</View>
          {/* 外轮廓描边罩住卡面 + 厚度并集,下圆角描边与厚度共用同一条圆弧。 */}
          <View pointerEvents="none" testID="tabbar-outline" style={tabBarStyleSheet.outline} />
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
      {isActive ? (
        <View
          pointerEvents="none"
          testID="tabbar-active-backdrop"
          style={[tabBarStyleSheet.iconBackdrop, compact && tabBarStyleSheet.iconBackdropCompact]}
        />
      ) : null}
      <Animated.View style={{ transform: [{ scale }] }}>
        <GlyphIcon
          size={compact ? ICON_SIZES.xl : ICON_SIZES['2xl']}
          color={isActive ? tokens.brandAccent.deep : tokens.text.secondary}
          strokeWidth={1.9}
        />
      </Animated.View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
