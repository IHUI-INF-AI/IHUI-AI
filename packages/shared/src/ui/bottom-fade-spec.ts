// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 滚动边缘淡出遮罩(BottomFadeMask)的几何与停点单一源 —— RN 端与小程序端共用。
 *
 * 为什么抽这张表(2026-12-01 收口):
 *   `BottomFadeMask` 是移动双端 14 对同名组件里**唯一**两端都没走 `@ihui/shared` 的一对
 *   (其余 13 对早已各自消费 `*-spec`)。抽取前两端的数值是"各写一份、靠人肉对齐":
 *   - RN `apps/mobile-rn/src/components/BottomFadeMask.tsx`: `BOTTOM_FADE_HEIGHT_PX=90`、
 *     `EDGE_FADE_HEIGHT_PX=24`,停点比例 0.22 / 0.55 直接写在 `<Stop offset={stop(h*0.22)}>` 里;
 *   - 小程序 `apps/miniapp-taro/src/components/BottomFadeMask.tsx`: 同样 90/24,
 *     停点比例 0.22 / 0.55 直接拼进 `linear-gradient(...)` 字符串。
 *   任一端改一格,另一端不会红 —— 这正是"移动端一致靠人肉"的典型面。
 *
 * 只抽数值与停点,不抽渲染(两端通道根本不同,按本仓「数值对齐、通道各端保留」的既有裁决):
 *   - RN 不支持 CSS `mask-image`,用 `react-native-svg` 的 `<LinearGradient>` + `<Stop>`;
 *   - 小程序(微信)不解析 `var(--color-*)` 与斜杠 alpha,用 `linear-gradient()` 字符串 +
 *     hsl→rgba 手转,透明端必须是**同色 alpha 0**(防"透明黑"灰带)。
 *   因此本表只给「高度 / 百分比停点 / 不透明度」,两端各自渲染。
 *
 * 消费方式:子路径 `@ihui/shared/ui/bottom-fade-spec`(不挂根桶)。
 * 视觉零变化的硬约束:本表所有数值必须与抽取前逐字节相同(24 / 90 / 0.22 / 0.55 / 0.7)。
 */

/** 多端一致「边缘渐变覆盖层」默认高度(px): Web / RN / 小程序同值(2026-11-10 与 Web 端定稿同规格) */
export const EDGE_FADE_HEIGHT_PX = 24

/**
 * 底栏胶囊下方透明区「真背景模糊」半径(dp,2026-12-19 李总「底部透内容要有模糊啊」)。
 *
 * 只给胶囊底到屏幕底这条可见悬浮空隙用(顶栏与胶囊上方 24px 仍走现成边缘渐变);
 * 页面上不得另写浓度。实现走自研 Android 原生视图 `GlassBlurView`(见
 * apps/mobile-rn/modules/glass-blur):采样宿主根视图缩小位图后做盒式模糊放大回绘,
 * 半径即 1:1 的 dp 值(与旧的 expo-blur intensity/reduction 换算无关)。
 * 2026-12-19 李总真机实拍反馈 8dp「模糊数值有点大」,下调一档到 6dp:2x 屏、
 * 1/4 位图下是 3px 半径两遍盒式模糊,正文仍糊开但轮廓可辨、不再发灰雾。
 */
export const BOTTOM_BAR_BLUR_RADIUS_DP = 6

/** 旧「胶囊上方」形态渐变段默认高度(px): 2026-11-04 定稿几何,勿动 */
export const CAPSULE_FADE_HEIGHT_PX = 90

/** 旧形态停点比例:渐变段前 22% 完全透明(内容照常显示,含返回顶部按钮区) */
export const CAPSULE_FADE_CLEAR_UNTIL = 0.22

/** 旧形态停点比例:约 55% 处已达不透明度 0.7,无硬边地溶解进背景 */
export const CAPSULE_FADE_MID_AT = 0.55

/** 旧形态 55% 停点的不透明度 */
export const CAPSULE_FADE_MID_OPACITY = 0.7

/** 一个渐变停点:百分比位置 + 不透明度(0~1) */
export interface FadeStop {
  /** 沿渐变方向的百分比位置(0~100) */
  offsetPct: number
  /** 该停点的不透明度(0 = 完全透明,1 = 实底) */
  opacity: number
}

/** 百分比统一保留 4 位小数,避免浮点尾差在字符串里抖动(SVG 与 CSS 解析等价) */
function round4(n: number): number {
  return Number(n.toFixed(4))
}

/**
 * 边缘渐变(两停点、无平台):edge 一侧 100% 实底 → 内侧 0% 完全透明。
 * 与 Web `ScrollEdgeFades` 同规格;`edge='top'` 时方向反过来。
 *
 * 2026-12-18 李总「现成的左侧侧边栏上下都有渐变遮罩啊」:顶栏 / 底栏四周的遮罩
 * 一律回到这条现成的边缘渐变(`EDGE_FADE_HEIGHT_PX` + 本函数),与左侧侧边栏
 * (`ChatScrollFades` / `BottomFadeMask edge`)同一份停点;不再另画柔光停点或真模糊层。
 */
export function buildEdgeFadeStops(edge: 'top' | 'bottom'): FadeStop[] {
  return edge === 'top'
    ? [
        { offsetPct: 0, opacity: 1 },
        { offsetPct: 100, opacity: 0 },
      ]
    : [
        { offsetPct: 0, opacity: 0 },
        { offsetPct: 100, opacity: 1 },
      ]
}

/**
 * 旧「胶囊上方」形态的五停点(本体一路铺到屏幕底,把胶囊下方悬浮间距一并盖住)。
 *
 * `heightPx` 是渐变段高度,`offsetFromBottom` 是渐变段底边距屏幕底的距离(= 胶囊顶沿);
 * 总高 = 两者之和,停点按总高折算成百分比 —— 与 RN 端抽取前的 `stop(px) = px/total*100` 逐值相同。
 */
export function buildCapsuleFadeStops(heightPx: number, offsetFromBottom: number): FadeStop[] {
  const total = heightPx + offsetFromBottom
  if (total <= 0) return [{ offsetPct: 0, opacity: 0 }]
  const pct = (px: number) => round4((px / total) * 100)
  return [
    { offsetPct: 0, opacity: 0 },
    { offsetPct: pct(heightPx * CAPSULE_FADE_CLEAR_UNTIL), opacity: 0 },
    { offsetPct: pct(heightPx * CAPSULE_FADE_MID_AT), opacity: CAPSULE_FADE_MID_OPACITY },
    { offsetPct: pct(heightPx), opacity: 1 },
    { offsetPct: 100, opacity: 1 },
  ]
}

/**
 * 移动双端 BottomFadeMask 的公共 props 契约(单一真相源)。
 * 两端组件都直接以本接口约束 props,只把平台渲染通道(react-native-svg / CSS linear-gradient)
 * 留在各端薄适配里;位置、尺寸、圆角、安全区等语义一律走本契约的同名字段。
 *
 * mode:
 *   - 'capsule' 悬浮胶囊周边遮罩(默认):底栏胶囊顶沿往上渐隐 + 圆角实底,RN 可叠加真背景模糊;
 *   - 'edge' 滚动视口边缘纯渐变条:边缘实底色 → 内侧透明。
 */
export type BottomFadeMaskMode = 'capsule' | 'edge'

export interface BottomFadeMaskProps<TBlurTarget = unknown> {
  /** 形态:'capsule' 胶囊周边(默认) | 'edge' 纯渐变边缘条 */
  mode?: BottomFadeMaskMode
  /** edge 形态:贴哪条边,默认 'bottom' */
  edge?: 'top' | 'bottom'
  /** edge 形态:渐变高度(px),默认 EDGE_FADE_HEIGHT_PX(24) */
  heightPx?: number
  /** 底色覆盖;不传时用页面背景令牌 */
  color?: string
  /** 离底距离(px):capsule = 胶囊顶沿距底;edge='bottom' = 渐变条底边距底 */
  offsetFromBottom?: number
  /** 离顶距离(px):edge='top' 渐变条顶边距顶 */
  offsetFromTopPx?: number
  /** 左偏移(px),默认 0 */
  offsetLeftPx?: number
  /** 宽度(px),不传时贴满可用宽度 */
  widthPx?: number
  /** capsule:底部偏移是否叠加底部安全区 env(safe-area-inset-bottom) */
  respectSafeAreaBottom?: boolean
  /** capsule:胶囊左右留边(px) */
  capsuleInsetPx?: number
  /** capsule:胶囊圆角(px) */
  capsuleRadiusPx?: number
  /** capsule:真背景模糊带高度(px),不传退回 offsetFromBottomPx */
  blurStripHeightPx?: number
  /** capsule:背景模糊取样目标(无原生模糊通道的平台忽略) */
  blurTarget?: TBlurTarget | null
  /** capsule:取样目标就绪代次 */
  blurVersion?: number
  /** 层级,默认 40 */
  zIndex?: number
}


// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
