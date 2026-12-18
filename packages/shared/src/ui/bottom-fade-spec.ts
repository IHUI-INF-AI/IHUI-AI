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

/** 旧「胶囊上方」形态渐变段默认高度(px): 2026-11-04 定稿几何,勿动 */
export const CAPSULE_FADE_HEIGHT_PX = 90

/** 旧形态停点比例:渐变段前 22% 完全透明(内容照常显示,含返回顶部按钮区) */
export const CAPSULE_FADE_CLEAR_UNTIL = 0.22

/** 旧形态停点比例:约 55% 处已达不透明度 0.7,无硬边地溶解进背景 */
export const CAPSULE_FADE_MID_AT = 0.55

/** 旧形态 55% 停点的不透明度 */
export const CAPSULE_FADE_MID_OPACITY = 0.7

/**
 * 透明悬浮栏四周柔光遮罩(2026-12-18 李总「那怎么不透明呢 还有顶部标题栏上下左右也得是啊」)。
 *
 * 顶栏/底栏的胶囊仍保持原样,遮罩只铺在胶囊四周:不再用 1.0 页底色把内容盖死,
 * 而是把页底色封顶在一档半透明浓度,内容滚到栏下仍看得见,只被柔化过渡。
 * 几何与旧胶囊遮罩完全同源(同一套 22% / 55% / 100% 停点),仅把不透明度从实底降为透明。
 *
 * 2026-12-18 晚李总「你这图哪来的遮罩啊 根本就没生效啊」:首版 0.42 浓度在浅色页底
 * (#F5F5F5)与白卡上只差几个灰阶,实拍几乎看不出来;上调到 0.68(仍保留约三成正文透出,
 * 不回到 1.0 实底盖死),并锁死可见度下限(≥0.6),避免再调回看不见的浓度。
 */
export const BAR_HALO_MAX_OPACITY = 0.68
export const BAR_HALO_MID_OPACITY = 0.42

/**
 * 顶/底悬浮栏「真背景模糊」参数(2026-12-18 李总「模糊呢?没模糊效果吗」)。
 *
 * 渐变遮罩只把内容"变淡",不会把内容"糊开"——李总要的是后者。Android 侧改用
 * `expo-blur` 的 BlurView 采样正文真的做高斯模糊,顶栏与底栏共用这两个数:
 *   · `intensity`:expo-blur 的强度(0~100)。Android 实现里它同时就是采样半径(px),
 *     dimezis 库上限 25,取 25 = 该库能做到的最强模糊,背景内容被真正糊开;
 *   · `reductionFactor`:半径缩减系数(radius = intensity / factor)。取 1 表示不做缩减,
 *     让顶栏与底栏完全同档,不存在"一边更糊"。
 *
 * 有真模糊之后页底色浓度保持 0.68 不变(李总上一轮已认定这一档"看得见"),两者叠加的
 * 观感 = 毛玻璃:模糊负责把背后内容涂抹开,底色负责让栏下文字仍然读得清。
 */
export const BAR_HALO_BLUR_INTENSITY = 25
export const BAR_HALO_BLUR_REDUCTION = 1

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
 * 透明底栏四周柔光遮罩的五停点(与旧胶囊形态同几何,最大不透明度封顶在
 * `BAR_HALO_MAX_OPACITY`,内容从遮罩下经过仍可见)。
 *
 * 从屏幕上方往下:前 22% 完全透明 → 55% 处 0.42 → 胶囊顶沿 0.68 → 一路保持 0.68
 * 到屏幕底(覆盖胶囊两侧与悬浮间距,不再有实底把内容盖死)。
 */
export function buildSoftCapsuleFadeStops(heightPx: number, offsetFromBottom: number): FadeStop[] {
  const total = heightPx + offsetFromBottom
  if (total <= 0) return [{ offsetPct: 0, opacity: 0 }]
  const pct = (px: number) => round4((px / total) * 100)
  return [
    { offsetPct: 0, opacity: 0 },
    { offsetPct: pct(heightPx * CAPSULE_FADE_CLEAR_UNTIL), opacity: 0 },
    { offsetPct: pct(heightPx * CAPSULE_FADE_MID_AT), opacity: BAR_HALO_MID_OPACITY },
    { offsetPct: pct(heightPx), opacity: BAR_HALO_MAX_OPACITY },
    { offsetPct: 100, opacity: BAR_HALO_MAX_OPACITY },
  ]
}

/**
 * 透明顶栏四周柔光遮罩(从屏幕顶端往下):页头胶囊高度内维持最大浓度,壳底往下
 * 以与底栏镜像对称的 55% / 22% 停点溶到 0,余下 22% 全透明;两侧与底部都透出正文。
 */
export function buildSoftTopBarFadeStops(
  barHeightPx: number,
  fadePx: number = CAPSULE_FADE_HEIGHT_PX,
): FadeStop[] {
  const total = barHeightPx + fadePx
  if (total <= 0) return [{ offsetPct: 0, opacity: 0 }]
  const pct = (px: number) => round4((px / total) * 100)
  return [
    { offsetPct: 0, opacity: BAR_HALO_MAX_OPACITY },
    { offsetPct: pct(barHeightPx), opacity: BAR_HALO_MAX_OPACITY },
    {
      offsetPct: pct(barHeightPx + fadePx * (1 - CAPSULE_FADE_MID_AT)),
      opacity: BAR_HALO_MID_OPACITY,
    },
    {
      offsetPct: pct(barHeightPx + fadePx * (1 - CAPSULE_FADE_CLEAR_UNTIL)),
      opacity: 0,
    },
    { offsetPct: 100, opacity: 0 },
  ]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
