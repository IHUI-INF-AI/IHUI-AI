// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 样式定义 (mobile-rn 端)
 * 液态玻璃停靠栏(2026-10-27 用户定稿「删掉底下单独的白底,菜单栏整体液态玻璃」):
 * 玻璃面板从图标行一直延伸到屏幕底边,把底部手势区收进面板 —— 图标行下面不再有
 * 独立的白色透明带;玻璃底(glass.bg 半透明 + web 预览 backdrop blur),下方内容若隐若现。
 * 5 Tab 等宽布局;选中态用强调档,未选中用中性灰。
 */
import { Dimensions, PixelRatio, StyleSheet } from 'react-native'
import type { ViewStyle, TextStyle } from 'react-native'
import { tokens as tk } from '../theme/active-tokens'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnRadiusFor } from '@ihui/design-tokens'
import {
  GLASS_BAR_CLIP,
  GLASS_BAR_NATIVE_OVERRIDE,
  GLASS_BAR_SURFACE,
} from '../theme/glass-bar-surface'
import {
  TAB_BAR_FONT_SIZE_ACTIVE_PX,
  TAB_BAR_FONT_SIZE_PX,
  TAB_BAR_GAP_BOTTOM_MIN_PX,
  TAB_BAR_GAP_TOP_PX,
  TAB_BAR_HEIGHT_PX,
  TAB_BAR_HEIGHT_SHORT_PX,
  TAB_BAR_ICON_SIZE_PX,
  TAB_BAR_INDICATOR_H_PX,
  TAB_BAR_INDICATOR_INSET_PX,
  TAB_BAR_MARGIN_H_PX,
  TAB_BAR_SHORT_VIEWPORT_DP,
} from '@ihui/shared/ui/tab-bar-spec'

/*
 * 下面这批同名量一律**转发** @ihui/shared/ui/tab-bar-spec —— 两端底部胶囊是同一个界面元素,
 * 尺子只许有一份(此前 RN 与小程序各写一份,靠两份头注互指维持,门 128 因文件名不同看不见这一族)。
 * 要改档,改 spec 那一处,不要在这里就地改数字。
 */
/** 胶囊高 = AI 输入框外壳静态档(2026-10-20 用户定稿「菜单栏的高宽应该跟 AI 输入框一致」) */
export const TAB_BAR_HEIGHT = TAB_BAR_HEIGHT_PX
/**
 * 2× 字号专用加高量：图标 24 + 标签行高 26 + 间距 2 + 垂直 padding 8 = 60dp，
 * 固定 62 高只剩 2dp 呼吸，视觉上会贴住上下内容。大字号把胶囊加高 12dp。
 */
const TAB_BAR_LARGE_TEXT_EXTRA_PX = 12
/** 占位式停靠时，内容视口与胶囊顶沿之间必须留出的实际空隙；只留 0 会让卡片被胶囊“切边”。 */
export const TAB_BAR_DOCKED_GAP_PX = 16

/**
 * 矮屏判定（2026-12-10）：窗口可视高 < 480dp。
 *
 * App 锁横屏，`Dimensions.get('window').height` 在横屏下即短边（360~400dp），
 * 无需订阅旋转事件；竖屏手机 640~900dp、平板 700+ dp 都不会落进此档。
 */
export function isTabBarShortViewport(): boolean {
  const h = Dimensions.get('window').height
  return h > 0 && h < TAB_BAR_SHORT_VIEWPORT_DP
}

/** 当前字体档下的胶囊高；矮屏优先收 48，大字号仍按 1.5× 加高 12。调用方无需再单独传 fontScale。 */
export function tabBarHeightFor(fontScale: number = PixelRatio.getFontScale()): number {
  if (fontScale >= 1.5) return TAB_BAR_HEIGHT + TAB_BAR_LARGE_TEXT_EXTRA_PX
  return isTabBarShortViewport() ? TAB_BAR_HEIGHT_SHORT_PX : TAB_BAR_HEIGHT
}
/**
 * 图标尺寸契约转发(24dp):几何仍与小程序同源,由 `tab-bar-spec-shape.test.ts` 钉住。
 * 2026-12-14 起底栏图标统一为 lucide 线稿,`Icon` 自身按此档传 `size` —— 不再由
 * ImageStyle 位图样式消费,但这一枚导出必须保留(跨端对账的转发点)。
 */
export const TAB_BAR_ICON_SIZE = TAB_BAR_ICON_SIZE_PX
export const TAB_BAR_FONT_SIZE = TAB_BAR_FONT_SIZE_PX
/** 选中态字号:比未选中大 1px(2026-10-20 用户定稿「选中时文字稍微放大加粗」) */
const TAB_BAR_FONT_SIZE_ACTIVE = TAB_BAR_FONT_SIZE_ACTIVE_PX
/** 胶囊左右留边(与两端输入栏同一条垂直边线) */
export const TAB_BAR_FLOAT_MARGIN_H = TAB_BAR_MARGIN_H_PX
/** 胶囊顶部与内容的间距 */
export const TAB_BAR_FLOAT_GAP_TOP = TAB_BAR_GAP_TOP_PX
/** 胶囊底部最小悬浮间距(无 safe-area 时兜底) */
export const TAB_BAR_FLOAT_GAP_BOTTOM_MIN = TAB_BAR_GAP_BOTTOM_MIN_PX
/** 胶囊圆角(小圆角悬浮卡,对齐钉钉风格;2026-09-22 用户定稿"小圆角";原 14,R1 吸附至 xl(12)) */
export const TAB_BAR_RADIUS = rnRadius.xl

/**
 * 内容区底部预留(给悬浮胶囊让出滚动空间,内容可滚到胶囊底下若隐若现):
 * 胶囊高 + 顶隙 + 底隙 + 16dp 呼吸余量。safe-area 部分由各屏按 useSafeAreaInsets 追加
 * (App.tsx 的 SafeAreaView 只包 top 边,底部 inset 未全局占用)。
 */
export const TAB_BAR_FLOAT_RESERVE =
  TAB_BAR_HEIGHT + TAB_BAR_FLOAT_GAP_TOP + TAB_BAR_FLOAT_GAP_BOTTOM_MIN + 16

/**
 * 胶囊底距(px)。2026-12-09 恢复「有导航 inset 就整段抬走」:
 * 安卓两键导航的返回三角会压在胶囊左端,按 inset 一半抬升只让出 24,三角仍盖住菜单;
 * 完整 inset + 小间距(悬浮 4 / 停靠 8)才真正避让。无 inset 时用最小间距兜底。
 */
export function tabBarFloatGap(insetsBottom: number, docked = false): number {
  // 2026-12-09 真机:手势横条区域约 24dp,系统 inset 只报 10dp 左右,按 inset 抬升后
  // 胶囊底沿仍压在手势条上(截屏里标签被横条切住)。这里给手势区一个最小净空 24dp,
  // 有更大 inset(三键导航)时仍按完整 inset + 小间距抬走。
  const minGap = 24
  if (insetsBottom <= 0) return minGap
  return Math.max(minGap, insetsBottom + (docked ? 8 : 4))
}

/**
 * 各屏滚动内容区的底部预留(px):内容滚到底时末项仍完整露在胶囊之上,
 * 继续滚动则内容钻到胶囊底下被玻璃半透出。insetsBottom 传 useSafeAreaInsets().bottom;
 * 底部无安全区的屏传 0。
 */
export function tabBarScrollReserve(
  insetsBottom: number,
  fontScale: number = PixelRatio.getFontScale(),
): number {
  return (
    tabBarHeightFor(fontScale) + TAB_BAR_FLOAT_GAP_TOP + tabBarFloatGap(insetsBottom, true) + 16
  )
}

/**
 * 玻璃停靠区(HomeScreen 底部 InputArea + TabBar 整块玻璃)内给悬浮胶囊让位的 spacer 高度:
 * 胶囊自身高 + 与上方输入区的间隙 + 底部安全区悬浮量。停靠区高度 = 输入区高度 + 本值。
 */
export function tabBarDockSpacer(
  insetsBottom: number,
  fontScale: number = PixelRatio.getFontScale(),
): number {
  return tabBarHeightFor(fontScale) + TAB_BAR_FLOAT_GAP_TOP + tabBarFloatGap(insetsBottom)
}

/**
 * 液态玻璃模糊半径(px)。web 预览(react-native-web)原生支持 View 的 backdropFilter,
 * 零依赖真模糊;原生端暂不引入 expo-blur,退化为 glass.bg 半透明底(仍"若隐若现",无模糊)。
 * 与 miniapp custom-tab-bar 的 backdrop-blur-xl(24px)同值,两端观感一致。
 *
 * 2026-11-24 起本段并入 `theme/glass-bar-surface.ts`:顶栏与底栏共用同一枚玻璃面,
 * 模糊半径/背景/描边/圆角/阴影不再各写一份。
 */

export const tabBarStyles = {
  /**
   * 外层定位容器:绝对定位浮在内容之上,左右留边,底部贴齐后再由运行时注入
   * marginBottom 悬浮(marginBottom = 有效 safe-area 一半 + 4,见 TabBar.tsx 四稿)。
   */
  /** 全宽定位根:悬浮胶囊与底部淡出遮罩的共同定位上下文(贴屏幕底部,横跨整屏宽) */
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  } satisfies ViewStyle,

  wrapper: {
    position: 'absolute',
    left: TAB_BAR_FLOAT_MARGIN_H,
    right: TAB_BAR_FLOAT_MARGIN_H,
    bottom: 0,
  } satisfies ViewStyle,

  /**
   * 液态玻璃胶囊外框:高度 + 背景/描边/圆角/**四向投影**。
   * 2026-11-27 投影修复:外框不再 `overflow:hidden`(那会把投影裁在盒子里);
   * 圆角裁内容下沉到 `clip` 子层,BlurView/GlassBarLighting 仍被 12 圆角收住。
   */
  container: {
    height: TAB_BAR_HEIGHT,
    // 背景 / 描边 / 圆角 / 阴影 / web 模糊与顶栏共用同一枚玻璃面(theme/glass-bar-surface.ts)
    ...GLASS_BAR_SURFACE,
  } satisfies ViewStyle,

  /** 内容裁剪层:玻璃圆角内裁 BlurView/GlassBarLighting/图标行,投影仍由外层 container 投出 */
  clip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    // 与顶栏同一枚圆角裁剪;不得把 overflow 写回 container
    ...GLASS_BAR_CLIP,
  } satisfies ViewStyle,

  /**
   * 真玻璃外框:背景/描边由原生材质(AndroidGlassView / GlassView)自己画,
   * 这里只保留圆角与投影,避免 GLASS_BAR_SURFACE 的半透明底把折射层盖住。
   */
  nativeContainer: {
    ...GLASS_BAR_SURFACE,
    ...GLASS_BAR_NATIVE_OVERRIDE,
  } satisfies ViewStyle,

  /**
   * 真玻璃内容层:圆角由原生材质承担,不再用 overflow:hidden ——
   * 那会把 iOS 玻璃的边缘折射/高光一起裁掉。行布局与 clip 保持一致。
   */
  nativeClip: {
    flex: 1,
    flexDirection: 'column',
    borderRadius: TAB_BAR_RADIUS,
  } satisfies ViewStyle,

  /** 原生玻璃内的图标行:固定 barHeight,下方由真实子节点补满手势区 */
  nativeTabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  } satisfies ViewStyle,

  /** 真背景模糊层(expo-blur BlurView 的 absolute fill,仅 iOS 端渲染,置于图标行之下) */
  blurFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  } satisfies ViewStyle,

  item: {
    flex: 1,
    // 由裁剪层拉满实际内容高(外框 62 含上下 hairline,内层约 60);
    // 不再写死 62,否则选中态顶部指示条会被圆角裁剪掉一截。
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rnSpacing.xs,
  } satisfies ViewStyle,

  /**
   * 矮屏（手机横屏）紧凑项：改「图标左·标签右」横排一条，40 高胶囊里
   * 22 图标槽 + 4 间距 + 13 标签行 = 22 高内容，上下各 9dp 呼吸。
   * 竖排压扁会把 11 号字贴到图标底边，故这里改布局而不是仅缩 padding
   * （2026-12-10 李总批准「激进重设计允许改布局」）。
   */
  itemCompact: {
    flexDirection: 'row',
    gap: rnSpacing.xs,
    paddingVertical: 0,
  } satisfies ViewStyle,

  /**
   * Web 端 200% 字号:5 个 Tab 不能继续等宽硬分。
   * flexBasis auto 让每项按标签实际宽度撑开,整行由横向 ScrollView 承接;
   * 原生端仍走 item 的 flex:1 等宽,不受影响。
   */
  itemWeb: {
    flexBasis: 'auto',
    flexShrink: 0,
    minWidth: 64,
    paddingHorizontal: rnSpacing['2xs'],
  } satisfies ViewStyle,

  webScroll: {
    flex: 1,
    width: '100%',
  } satisfies ViewStyle,

  webContent: {
    flexGrow: 1,
    minWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: rnSpacing.sm,
  } satisfies ViewStyle,

  /**
   * 选中态图标槽(2026-10-20 定稿;2026-12-09 二次返修)。
   *
   * 历史:原实现给包裹层挂 `filter: drop-shadow` 想做出发光 —— 安卓 Fabric 把阴影
   * 栅格化后错位糊在图标左侧(李总截图那团灰黑斑);改两层几何圆后,真机又出现
   * "选中图标顶上一截 44×6px 的实色蓝条"(圆被父级裁剪后的残片)。两次都是
   * "叠几何发光"这条路在安卓上不可控,故彻底停用,槽内只留图标本体。
   * 选中区分由"图标与标签同取 brandAccent.deep + 标签加粗 + 字号 +1"承担。
   * 2026-12-14:位图 Image 档(icon/iconCompact)随图标语言统一退役,槽宽高保持不变。
   */
  iconSlot: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  } satisfies ViewStyle,

  /** 矮屏（手机横屏）图标槽：22 够装缩一号的图标，横排下给标签让宽度 */
  iconSlotCompact: {
    width: 22,
    height: 22,
  } satisfies ViewStyle,

  /**
   * 选中态文字指示条(2026-12-09 停用):保留样式定义给守门/回归对照,
   * 渲染处已删 —— 3px 实色横杠会溢出胶囊圆角,画成一条浮在玻璃外的蓝线。
   */
  activeIndicator: {
    position: 'absolute',
    top: 0,
    left: TAB_BAR_INDICATOR_INSET_PX,
    right: TAB_BAR_INDICATOR_INSET_PX,
    height: TAB_BAR_INDICATOR_H_PX,
    borderRadius: rnRadiusFor.tiny,
    backgroundColor: tk.brandAccent.deep,
  } satisfies ViewStyle,

  label: {
    fontSize: TAB_BAR_FONT_SIZE,
    marginTop: rnSpacing['2xs'],
    lineHeight: TAB_BAR_FONT_SIZE + 2,
  } satisfies TextStyle,

  /** 矮屏横排：取消竖排的上间距，由 itemCompact 的 gap 接管横向间距 */
  labelCompact: {
    marginTop: 0,
  } satisfies TextStyle,

  /**
   * 选中态文字:浅蓝强调档(brandAccent.deep,亮 #4a7a96 / 暗 #a3c4d6)+ 粗体。
   * 2026-10-20 用户定稿:选中图标改用素材自带的浅紫 + 浅蓝发光,文字与指示条随强调档,
   * 「色 + 重」双重区分(此前整栏走深色中性,把彩色素材压成了近黑)。
   */
  labelActive: {
    color: tk.brandAccent.deep,
    fontWeight: FONT_WEIGHTS.semibold,
    fontSize: TAB_BAR_FONT_SIZE_ACTIVE,
    lineHeight: TAB_BAR_FONT_SIZE_ACTIVE + 2,
  } satisfies TextStyle,

  /** 未选中态文字:中性灰(text.secondary,亮 #666666 / 暗 #A3A3A3)—— 比原 tertiary 深一档 */
  labelInactive: {
    color: tk.text.secondary,
  } satisfies TextStyle,
} as const

/**
 * StyleSheet.create 包装 — 运行时仍走 RN StyleSheet 注册,保留 transform 优化。
 * 类型提示保留对象字面量结构,避免 StyleSheet.create 把所有键 union 化。
 */
export const tabBarStyleSheet = StyleSheet.create(tabBarStyles)

export type TabBarStyles = typeof tabBarStyles
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
