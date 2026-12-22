// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 卡片表面唯一档案(2026-12-14 立)。
 *
 * 立因:`<Card>` 组件曾几乎零消费(三根面实测 0 个文件 import;2026-12-23 起 `<Card>` 本身委托本函数,二者同源),
 * 屏里各写 `backgroundColor: surface.card + borderRadius: rnRadius.lg +
 * borderWidth:1 + borderColor: border.light` —— 光描边一项就有「有边/无边/透明边」
 * 三种写法并存,叠在一起就是李总说的「乱七八糟」。
 *
 * 本档只回答卡片表面三件事(与 buttonAppearance 同构):
 *   cardSurface(tk)        → 卡片底:surface.card + 卡片圆角档(无描边、无投影)
 *   cardSurfaceRaised(tk)  → 浮层/遮罩上才抬起可辨:卡片底 + 中性描边 line.container
 *   cardPadding            → 卡片内边距唯一档(12),需要另加行盒时再叠加
 *
 * 静息卡片不画描边是 2026-11-23 定档(与 Web <Card> 的 bg-card rounded-lg 一致),
 * 靠页底与卡面的色差分层的;叠在图片/画布上的浮层卡片才用 raised 档。
 * 2026-12-17 全仓收口:静息页面卡片(110 处调用 + 手写描边 26 处)统一改 cardSurface 去描边,
 * raised 仅保留给浮层/遮罩上的卡片(更新重启提示、安装确认模态、导入分析 sheet 选项行)。
 */
import type { ViewStyle } from 'react-native'
import {
  FLOATING_BAR_ELEVATION,
  STROKE_WIDTH,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'

/** 只取本档真正用到的色槽(结构性最小集) */
export interface CardSurfaceTokens {
  surface: { card: string }
  line?: { divider?: string; container?: string }
}

/** 卡片内边距唯一档(px):与 card-spec 的 CARD_PADDING_PX 同值,屏内不再写 12/14/16 */
export const CARD_PADDING = rnSpacingFor.cardPad

/**
 * 静息卡片表面:只是「一块卡片」,不描边、不投影。
 *
 * 2026-12-18 统一去投影:RN 的 elevation / shadow 会被紧包父容器与 ScrollView 的边界裁切,
 * 同一页里走 cardSurface 的卡片有影、没走 cardSurface 的块没影,视觉上就是「一会有一会没有」。
 * 静息卡片与 Web <Card> 对齐为纯色块(仅 surface.card + 卡片圆角),层次靠页底色差与间距。
 * 投影只留给真正悬浮在内容之上的非模态浮件,且投影层不得与 overflow:'hidden' 同层(否则自裁)。
 */
export function cardSurface(_tk: CardSurfaceTokens): ViewStyle {
  return {
    backgroundColor: _tk.surface.card,
    borderRadius: rnRadiusFor.card,
  }
}

/**
 * 顶栏 / 底栏悬浮卡片的实体厚度(2026-12-19 李总「稍微有点厚度的卡片」;
 * 2026-12-20 返修到满分:露出可见的浅灰唇边固定 2dp,外轮廓描边另占外侧 1dp,
 * 因此总下探量 = 2dp + 1dp = 3dp,圆角外轮廓不会再把厚度吃掉一半)。
 */
const FLOATING_BAR_THICKNESS_VISIBLE = rnSpacing['2xs']

/** 厚度底座相对卡面下移的总量:可见唇边 2dp + 外轮廓描边 1dp(描边压在最外 1dp 上)。 */
export const FLOATING_BAR_THICKNESS = FLOATING_BAR_THICKNESS_VISIBLE + STROKE_WIDTH.base

export interface FloatingBarThicknessTokens {
  surface: { card: string; muted: string }
  line: { container: string }
}

/**
 * 顶栏 / 底栏共用的卡片面层:白面铺满内容区,只负责圆角与裁剪;
 * 底部让出 `FLOATING_BAR_THICKNESS`(含外轮廓描边占的 1dp),露出的 2dp 灰唇由同圆角底座连续包住下圆角。
 */
export function floatingBarFace(tk: FloatingBarThicknessTokens, radius: number): ViewStyle {
  return {
    backgroundColor: tk.surface.card,
    borderRadius: radius,
    marginBottom: FLOATING_BAR_THICKNESS,
    overflow: 'hidden',
  }
}

/**
 * 顶栏 / 底栏共用的实体厚度底座(2026-12-20 李总「圆角处理差」返修):
 * 与卡面同宽、同圆角、同高,整体下移 `FLOATING_BAR_THICKNESS`;扣掉外轮廓描边压住的
 * 最外 1dp 后仍露出完整 2dp 浅灰唇边,并沿着下圆角连续收圆,不再是用直角矩形条贴在圆角
 * 里面被硬裁出断口。
 */
export function floatingBarThicknessBase(
  tk: FloatingBarThicknessTokens,
  radius: number,
): ViewStyle {
  return {
    position: 'absolute',
    left: 0,
    right: 0,
    top: FLOATING_BAR_THICKNESS,
    bottom: 0,
    backgroundColor: tk.surface.muted,
    borderRadius: radius,
  }
}

/**
 * 顶栏 / 底栏共用的外轮廓描边:罩在「卡面 + 厚度底座」的并集上,
 * 让下圆角描边与厚度唇边共用同一条圆弧,不再出现描边和厚度各走各的断角。
 */
export function floatingBarOutline(tk: FloatingBarThicknessTokens, radius: number): ViewStyle {
  return {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tk.line.container,
  }
}

/**
 * 顶栏 / 底栏共用的悬浮外框宿主:相对定位 + 圆角 + 卡面底色(Android elevation 需不透明底)
 * + 与全站统一的悬浮投影 `FLOATING_BAR_ELEVATION`。投影层与圆角裁剪面分属两层,
 * 外层不写 overflow:'hidden',阴影不会被自身圆角硬切。
 */
export function floatingBarShell(tk: FloatingBarThicknessTokens, radius: number): ViewStyle {
  return {
    position: 'relative',
    borderRadius: radius,
    backgroundColor: tk.surface.card,
    ...FLOATING_BAR_ELEVATION,
  }
}

/**
 * 需要与同底色浮层区分时才加中性描边;与 cardSurface 同口径不带投影。
 *
 * tone 只允许两档:default(10% 黑/12% 白,常用)、subtle(6% 黑/8% 白,极轻分隔)。
 * stress 原因:部分存量卡原本用 line.divider(更淡),直接换成 default 会整体变重,
 * 给一档显式选择,收编时保持原观感,而不是"统一成更重的那一档"。
 */
export function cardSurfaceRaised(
  tk: CardSurfaceTokens,
  tone: 'default' | 'subtle' = 'default',
): ViewStyle {
  return {
    ...cardSurface(tk),
    borderWidth: STROKE_WIDTH.base,
    borderColor: (tone === 'subtle' ? tk.line?.divider : tk.line?.container) ?? 'transparent',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
