// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 样式定义 (mobile-rn 端)
 * 2026-12-18 李总「底部菜单栏区域的上下左右透明,页面内容滚到下面时也能看到;
 * 顶部标题栏跟底部菜单栏做项目统一的悬浮起来的效果」:
 * - 外层 root/wrapper 一律透明且 `pointerEvents="box-none"`,不铺页面底色、不留实底垫片;
 * - 底部 `BottomFadeMask` 只在胶囊顶沿往上铺 24px 页底色渐隐带,胶囊下方与四周保持透明,
 *   滚动内容可透出;滚动内容柔和过渡不硬切;
 * - 只有胶囊本身是实底 `surface.card` + 中性描边,并与顶栏共用 `FLOATING_BAR_ELEVATION`
 *   悬浮投影(数值出自 ELEVATION_STEPS 唯一源,投影与裁剪分层不互裁);
 * - 滚动内容在渐隐区以上从胶囊四周自然可见,末项让位仍由 tabBarScrollReserve 保证。
 * 5 Tab 等宽布局;选中态用强调档,未选中用中性灰。
 */
import { Dimensions, PixelRatio, StyleSheet } from 'react-native'
import type { ViewStyle, TextStyle } from 'react-native'
import { currentRnTheme, tokens as tk } from '../theme/active-tokens'
import { FONT_WEIGHTS, rnSpacing, rnRadiusFor } from '@ihui/design-tokens'
import {
  floatingBarFace,
  floatingBarOutline,
  floatingBarShell,
  floatingBarThicknessBase,
} from '@ihui/ui-native'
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
export const TAB_BAR_RADIUS = rnRadiusFor.panel

/**
 * 内容区底部预留(给悬浮胶囊让出滚动空间,内容可滚到胶囊底下若隐若现):
 * 胶囊高 + 顶隙 + 底隙 + 16dp 呼吸余量。safe-area 部分由各屏按 useSafeAreaInsets 追加
 * (App.tsx 的 SafeAreaView 只包 top 边,底部 inset 未全局占用)。
 */
export const TAB_BAR_FLOAT_RESERVE =
  TAB_BAR_HEIGHT + TAB_BAR_FLOAT_GAP_TOP + TAB_BAR_FLOAT_GAP_BOTTOM_MIN + rnSpacing.lg

/**
 * 胶囊底距(px)。2026-12-09 恢复「有导航 inset 就整段抬走」:
 * 安卓两键导航的返回三角会压在胶囊左端,按 inset 一半抬升只让出 24,三角仍盖住菜单;
 * 完整 inset + 小间距(悬浮 4 / 停靠 8)才真正避让。无 inset 时用最小间距兜底。
 */
export function tabBarFloatGap(insetsBottom: number, docked = false): number {
  // 2026-12-09 真机:手势横条区域约 24dp,系统 inset 只报 10dp 左右,按 inset 抬升后
  // 胶囊底沿仍压在手势条上(截屏里标签被横条切住)。这里给手势区一个最小净空 24dp,
  // 有更大 inset(三键导航)时仍按完整 inset + 小间距抬走。
  const minGap = rnSpacing['2xl']
  if (insetsBottom <= 0) return minGap
  return Math.max(minGap, insetsBottom + (docked ? rnSpacing.sm : rnSpacing.xs))
}

/**
 * 各屏滚动内容区的底部预留(px):内容滚到底时末项仍完整露在胶囊之上,
 * 继续滚动则内容钻到胶囊底下被实底遮住。insetsBottom 传 useSafeAreaInsets().bottom;
 * 底部无安全区的屏传 0。
 */
export function tabBarScrollReserve(
  insetsBottom: number,
  fontScale: number = PixelRatio.getFontScale(),
): number {
  return (
    tabBarHeightFor(fontScale) +
    TAB_BAR_FLOAT_GAP_TOP +
    tabBarFloatGap(insetsBottom, true) +
    rnSpacing.lg
  )
}

/**
 * 停靠区(HomeScreen 底部 InputArea + TabBar 整块面板)内给悬浮胶囊让位的 spacer 高度:
 * 胶囊自身高 + 与上方输入区的间隙 + 底部安全区悬浮量。停靠区高度 = 输入区高度 + 本值。
 */
export function tabBarDockSpacer(
  insetsBottom: number,
  fontScale: number = PixelRatio.getFontScale(),
): number {
  return tabBarHeightFor(fontScale) + TAB_BAR_FLOAT_GAP_TOP + tabBarFloatGap(insetsBottom)
}

/*
 * 2026-12-14 李总「本项目彻底不用液态玻璃了」:模糊半径常量已随材质一并摘除,
 * 顶栏与底栏现在共用 `theme/bar-surface.ts` 的不透明 `surface.card` 停靠面。
 */

/**
 * 选中态底托内凹阴影(效果性内阴影,不是悬浮投影档位):
 * 2026-12-19 李总「凹下去的深度不够 不自然」——在「白底干净 + 棱角分明」基础上补足真实凹槽体积:
 * - 1dp 实边内圈(spread 1 / blur 0):沿圆角一圈收出清晰按键边界,不晕开、不发脏;
 * - 1dp 上缘实唇 + 6dp/10dp 主内影:上内壁明显压暗并向下自然渐隐,占按钮上半纵深,不是一条死线;
 * - 左内壁 2dp/5dp 轻遮蔽:补上侧壁环境遮蔽,光从左上打下来更自然;
 * - 2dp/3dp 下缘亮唇:底边收出锅底反光,暗档尤其明显;亮档只做贴边高光不抢白底。
 * 底托面仍取干净卡面 tk.surface.card(亮纯白 / 暗深底),不用灰底或压暗层,深浅全由光走。
 * 豁免类别:效果性内阴影(inset 凹槽质感,不占悬浮投影档位)。
 */
const TAB_BACKDROP_INSET_SHADOW: NonNullable<ViewStyle['boxShadow']> =
  currentRnTheme() === 'dark'
    ? [
        {
          offsetX: 0,
          offsetY: 1,
          blurRadius: 0,
          spreadDistance: 0,
          color: 'rgba(0,0,0,0.55)',
          inset: true,
        },
        {
          offsetX: 0,
          offsetY: 6,
          blurRadius: 10,
          spreadDistance: 0,
          color: 'rgba(0,0,0,0.58)',
          inset: true,
        },
        {
          offsetX: 2,
          offsetY: 0,
          blurRadius: 5,
          spreadDistance: 0,
          color: 'rgba(0,0,0,0.45)',
          inset: true,
        },
        {
          offsetX: 0,
          offsetY: -2,
          blurRadius: 3,
          spreadDistance: 0,
          color: 'rgba(255,255,255,0.24)',
          inset: true,
        },
        {
          offsetX: 0,
          offsetY: 0,
          blurRadius: 0,
          spreadDistance: 1,
          color: 'rgba(255,255,255,0.12)',
          inset: true,
        },
      ]
    : [
        {
          offsetX: 0,
          offsetY: 1,
          blurRadius: 0,
          spreadDistance: 0,
          color: 'rgba(0,0,0,0.10)',
          inset: true,
        },
        {
          offsetX: 0,
          offsetY: 6,
          blurRadius: 10,
          spreadDistance: 0,
          color: 'rgba(0,0,0,0.22)',
          inset: true,
        },
        {
          offsetX: 2,
          offsetY: 0,
          blurRadius: 5,
          spreadDistance: 0,
          color: 'rgba(0,0,0,0.07)',
          inset: true,
        },
        {
          offsetX: 0,
          offsetY: -2,
          blurRadius: 3,
          spreadDistance: 0,
          color: 'rgba(255,255,255,0.95)',
          inset: true,
        },
        {
          offsetX: 0,
          offsetY: 0,
          blurRadius: 0,
          spreadDistance: 1,
          color: 'rgba(0,0,0,0.11)',
          inset: true,
        },
      ]

export const tabBarStyles = {
  /**
   * 透明定位根:负责以屏幕底为基准叠放渐隐遮罩与悬浮胶囊,自身不设底色、不设高度、
   * 不透传点击(`pointerEvents="box-none"` 写在 TabBar.tsx)。
   */
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
  } satisfies ViewStyle,

  /** 透明胶囊定位层:bottom 由 TabBar.tsx 按 safe-area 注入,自身不铺底色。 */
  wrapper: {
    position: 'absolute',
    left: TAB_BAR_FLOAT_MARGIN_H,
    right: TAB_BAR_FLOAT_MARGIN_H,
    bottom: 0,
  } satisfies ViewStyle,

  /**
   * 悬浮胶囊外框:与顶栏共用 `@ihui/ui-native` 的厚度壳几何(圆角 + 实体厚度底座 +
   * 同弧描边)+ `FLOATING_BAR_ELEVATION` 悬浮投影。投影只写在容器层;裁剪在子层 `clip`,
   * 外层不再画描边,避免描边与厚度底座在圆角处错位。
   */
  container: {
    height: TAB_BAR_HEIGHT,
    ...floatingBarShell(tk, TAB_BAR_RADIUS),
  } satisfies ViewStyle,

  /** 内容裁剪层:与顶栏同一份圆角卡面,底部让出 2dp 实体厚度层。 */
  clip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    ...floatingBarFace(tk, TAB_BAR_RADIUS),
  } satisfies ViewStyle,

  /** 实体厚度底座:同宽同圆角下移 2dp,露出的下沿连续包住下圆角。 */
  thicknessBase: floatingBarThicknessBase(tk, TAB_BAR_RADIUS),

  /** 外轮廓描边:罩住卡面 + 厚度并集,下圆角描边与厚度共用同一条圆弧。 */
  outline: floatingBarOutline(tk, TAB_BAR_RADIUS),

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
    position: 'relative',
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
   * 选中区分由「整项中性灰底托 + 三色无外圈轻立体图标 + 纯墨加粗标签 + 字号 +1」承担。
   * 2026-12-14:位图 Image 档(icon/iconCompact)随图标语言统一退役,槽宽高保持不变。
   */
  iconSlot: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  } satisfies ViewStyle,

  /**
   * 选中态整项底托(2026-12-19 李总定案扩大;同日二次定案「背景统一浅灰/深灰适配主题,
   * 颜色只在图标上」;三次定案「做一点稍微凹陷、像按下去了似的」;四次定案「凹下去背景也得白,
   * 不要压灰发脏」):
   * 铺满选中项并包住图标 + 标签,上下比胶囊外框内缩 xs(4dp),
   * 圆角与外框同心(panel 12 − 4 = card 8)。整栏只此一枚,left/width 由 TabBar 用
   * 弹簧动画在 Tab 间平滑滑动;底托面取干净卡面 tk.surface.card(亮纯白 / 暗深底),
   * 只用白面上的内向阴影收出凹槽,不压灰、不描外框。
   * 豁免类别:效果性内阴影(inset 凹槽质感,不占悬浮投影档位)。
   */
  itemBackdrop: {
    position: 'absolute',
    top: rnSpacing.xs,
    bottom: rnSpacing.xs,
    borderRadius: rnRadiusFor.card,
    backgroundColor: tk.surface.card,
    overflow: 'hidden',
    boxShadow: TAB_BACKDROP_INSET_SHADOW,
  } satisfies ViewStyle,

  /** 矮屏（手机横屏）图标槽：22 够装缩一号的图标，横排下给标签让宽度 */
  iconSlotCompact: {
    width: 22,
    height: 22,
  } satisfies ViewStyle,

  /**
   * 选中态文字指示条(2026-12-09 停用):保留样式定义给守门/回归对照,
   * 渲染处已删 —— 3px 实色横杠会溢出胶囊圆角,画成一条浮在面板外的蓝线。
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
   * 选中态文字(2026-12-19 李总定案):纯墨主文字色(text.primary,亮 #0A0A0A / 暗 #FAFAFA)
   * + 粗体 700 + 字号 +1,不再走灰蓝强调档;不加文字投影(小字号投影会糊边发脏)。
   * 彩色与 3D 表达集中在图标上,文字保持利落高对比。
   */
  labelActive: {
    color: tk.text.primary,
    fontWeight: FONT_WEIGHTS.bold,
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
