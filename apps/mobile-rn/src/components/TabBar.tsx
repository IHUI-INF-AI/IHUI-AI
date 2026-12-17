// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 底部导航组件 (mobile-rn 端)
 * 对齐历史项目 customTabBar/index.vue 5 主 Tab 结构，现行顺序:
 *   - AI应用 / 社区 / 公司 / 资讯 / 我的
 * 停靠栏(2026-10-27 用户定稿;2026-12-14 起纯色化,液态玻璃整体下线):面板从图标行
 * 延伸到屏幕底边,手势区收进面板内 —— 删掉原先图标行下面独立的白色透明带。
 * 现行材质为不透明实底 + 中性描边,端内不再有任何模糊/透明取样。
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

import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'

import { ICON_SIZES } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import BottomFadeMask from './BottomFadeMask'
import {
  TAB_BAR_DOCKED_GAP_PX,
  isTabBarShortViewport,
  tabBarFloatGap,
  tabBarHeightFor,
  tabBarStyleSheet,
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

export default function TabBar({ activeTab, onChange, labels, docked = false }: TabBarProps) {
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
  // 2026-12-09 修正:停靠态也必须吃到这枚底距 —— 原来 docked 直接给 0,胶囊贴死屏幕底,
  // 标签被系统手势条切住(真机截图可见)。停靠态的 gap 由 root 高度统一预留。
  const floatGap = tabBarFloatGap(insets.bottom, docked)
  // 胶囊顶沿距屏幕底的距离:淡出遮罩的底边就落在这一高度(遮罩在胶囊之上、接缝被胶囊盖住)。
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
          停靠态同样要铺:占位空隙是实底,不铺这 24dp 就会在滚动内容与实底之间出现硬切线
          (2026-12-15 修复;高度取自共享层,与 Web 侧栏 ScrollEdgeFades 同一份档位)。 */}
      {docked ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: barHeight + floatGap + TAB_BAR_DOCKED_GAP_PX,
            height: EDGE_FADE_HEIGHT_PX,
          }}
        >
          <BottomFadeMask edge="bottom" heightPx={EDGE_FADE_HEIGHT_PX} />
        </View>
      ) : (
        <BottomFadeMask offsetFromBottom={capsuleTopOffset} />
      )}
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
        {/* 2026-12-13 定谳：这块矩形实底**必须留**，它只负责几何、不参与任何成像。
            原因：胶囊容器自带圆角，圆角之外不绘制底色 —— 主页白卡（surface.card）
            滚到胶囊左/右下角时，那圈 2~8px 的缝隙会直接露出页底外的空洞。
            现在是纯色模式（2026-12-14 李总叫停液态玻璃），垫底与胶囊同为 surface.bg /
            surface.card 两层纯色，不存在任何取样与模糊。 */}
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
        {/* 2026-12-14 纯色化(李总「本项目彻底不用液态玻璃了,给我设置为纯色」):
            原生材质 / expo-blur / 受光层 / scrim 全部摘除,取样链（BlurTargetView /
            backdropSource / blurTarget）也已在同批删除。
            底栏现在就是一块 surface.card 纯色胶囊 —— 圆角、位置、高度都不变,
            只是不再有任何模糊、透光、亮边、暗边与投影。 */}
        <View style={[tabBarStyleSheet.container, { height: barHeight, marginBottom: floatGap }]}>
          <View style={tabBarStyleSheet.clip}>{tabContent}</View>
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
