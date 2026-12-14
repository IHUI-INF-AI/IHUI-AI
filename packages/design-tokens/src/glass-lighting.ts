// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 玻璃受光token 唯一源(顶栏 / 底栏 / 提示弹窗共用,2026-12-14 李总定档)
//
// 立因:弹窗受光此前在 `GlassModalLighting` 里另写了一套角度(0.62,1)与一套透明度,
// 与顶栏 / 底栏 `GlassBarLighting` 的 0.85,1 不同源 —— 同一个界面里两块玻璃受光方向
// 不一致,改一处另一处不跟着动。李总原话:「必须共用一个 token,改一处都生效」。
// 现在角度、光斑、边缘高光、落光的全部取值只在本文件写一次;三处玻璃都读这一份,
// 任一数值改动自动同步到顶栏、底栏、提示弹窗。
//
// 只放几何与不透明度(白/黑两档),不放色相:颜色仍归 tokens.css 的 glass 令牌;
// 本文件也不认识 SVG,渲染由 `apps/mobile-rn/src/components/GlassBarLighting.tsx`
// 单点消费(RN 与 web 的玻璃面各自按自己的技术栈取同一份数值)。

/** 单个渐变色标:offset = 0..1,opacity = 该点白色的不透明度(范围 0..1)。 */
export interface GlassLightStop {
  offset: number
  opacity: number
}

/** 一层光的纸面定义:渐变方向在调用端固定,这里只给半径比例与色标。 */
export interface GlassLightLayer {
  /** 径向光的半径,相对容器短边/包围盒的比例 */
  radiusRatio: number
  stops: readonly GlassLightStop[]
}

export interface GlassLightTheme {
  /** 厚度灰:只给「介质厚度」,不携带色相 */
  tint: readonly GlassLightStop[]
  /** 斜向正面光:左上最亮 → 右下衰减 */
  sheen: readonly GlassLightStop[]
  /** 底缘内侧暗边:玻璃立在页面上的厚度阴影 */
  bottomShade: readonly GlassLightStop[]
  /** 左上角阳光入口(径向泛光) */
  bloom: GlassLightLayer
  /** 右下角阳光出口(径向落光) */
  exit: GlassLightLayer
  /** 右上角被挡住的背面,极淡压暗 */
  shadeTopRight: GlassLightLayer
  /** 左下角同理压暗,与左上泛光拉开明暗 */
  shadeBottomLeft: GlassLightLayer
  /** 贴边高光(不是全宽白线):顶边左段 / 左边上段 / 右下边上段 */
  edgeTop: readonly GlassLightStop[]
  edgeLeft: readonly GlassLightStop[]
  edgeRightBottom: readonly GlassLightStop[]
}

/**
 * 三处玻璃的受光总表。改这里 = 顶栏、底栏、提示弹窗同时生效。
 *
 * `angleDeg` 是所有玻璃的受光方向:光从左上角进来,以固定 33° 斜向右下,
 * 与容器宽高无关(调用端按实测宽高换算成 userSpace 坐标,宽条与方卡的实际
 * 斜率一致),弹窗不再另开一套角度。
 */
export const GLASS_LIGHTING = {
  /** 受光方向角:从水平向右起算,向下 33° */
  angleDeg: 33,
  /** 贴边高光的线宽(dp) */
  edgeWidth: 1.5,
  /** 贴边高光覆盖比例(相对各自边长):顶边只亮左段,不是横贯全宽 */
  edgeSpanTop: 0.36,
  edgeSpanLeft: 0.45,
  edgeSpanRightBottom: 0.34,
  /** 按压径向光(仅底栏触发,参数同源) */
  press: {
    radius: 180,
    stops: [
      { offset: 0, opacity: 0.07 },
      { offset: 0.5, opacity: 0.02 },
      { offset: 1, opacity: 0 },
    ] as const,
  },
  light: {
    tint: [
      { offset: 0, opacity: 0.035 },
      { offset: 0.55, opacity: 0.018 },
      { offset: 1, opacity: 0 },
    ],
    sheen: [
      { offset: 0, opacity: 0.3 },
      { offset: 0.45, opacity: 0.08 },
      { offset: 1, opacity: 0 },
    ],
    bottomShade: [
      { offset: 0, opacity: 0 },
      { offset: 0.68, opacity: 0.025 },
      { offset: 1, opacity: 0.1 },
    ],
    bloom: {
      radiusRatio: 0.85,
      stops: [
        { offset: 0, opacity: 0.5 },
        { offset: 0.32, opacity: 0.22 },
        { offset: 0.7, opacity: 0.05 },
        { offset: 1, opacity: 0 },
      ],
    },
    exit: {
      radiusRatio: 0.5,
      stops: [
        { offset: 0, opacity: 0.32 },
        { offset: 0.5, opacity: 0.11 },
        { offset: 1, opacity: 0 },
      ],
    },
    shadeTopRight: {
      radiusRatio: 0.42,
      stops: [
        { offset: 0, opacity: 0.08 },
        { offset: 0.55, opacity: 0.025 },
        { offset: 1, opacity: 0 },
      ],
    },
    shadeBottomLeft: {
      radiusRatio: 0.42,
      stops: [
        { offset: 0, opacity: 0.07 },
        { offset: 0.55, opacity: 0.02 },
        { offset: 1, opacity: 0 },
      ],
    },
    edgeTop: [
      { offset: 0, opacity: 0.72 },
      { offset: 0.16, opacity: 0.2 },
      { offset: 1, opacity: 0 },
    ],
    edgeLeft: [
      { offset: 0, opacity: 0.72 },
      { offset: 0.22, opacity: 0.2 },
      { offset: 0.5, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
    edgeRightBottom: [
      { offset: 0, opacity: 0.4 },
      { offset: 0.3, opacity: 0.2 },
      { offset: 0.62, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
  } satisfies GlassLightTheme,
  dark: {
    tint: [
      { offset: 0, opacity: 0.06 },
      { offset: 0.55, opacity: 0.03 },
      { offset: 1, opacity: 0 },
    ],
    sheen: [
      { offset: 0, opacity: 0.14 },
      { offset: 0.45, opacity: 0.05 },
      { offset: 1, opacity: 0 },
    ],
    bottomShade: [
      { offset: 0, opacity: 0 },
      { offset: 0.68, opacity: 0.06 },
      { offset: 1, opacity: 0.2 },
    ],
    bloom: {
      radiusRatio: 0.85,
      stops: [
        { offset: 0, opacity: 0.26 },
        { offset: 0.32, opacity: 0.1 },
        { offset: 0.7, opacity: 0.02 },
        { offset: 1, opacity: 0 },
      ],
    },
    exit: {
      radiusRatio: 0.5,
      stops: [
        { offset: 0, opacity: 0.18 },
        { offset: 0.5, opacity: 0.06 },
        { offset: 1, opacity: 0 },
      ],
    },
    shadeTopRight: {
      radiusRatio: 0.42,
      stops: [
        { offset: 0, opacity: 0.18 },
        { offset: 0.55, opacity: 0.05 },
        { offset: 1, opacity: 0 },
      ],
    },
    shadeBottomLeft: {
      radiusRatio: 0.42,
      stops: [
        { offset: 0, opacity: 0.16 },
        { offset: 0.55, opacity: 0.04 },
        { offset: 1, opacity: 0 },
      ],
    },
    edgeTop: [
      { offset: 0, opacity: 0.4 },
      { offset: 0.16, opacity: 0.12 },
      { offset: 1, opacity: 0 },
    ],
    edgeLeft: [
      { offset: 0, opacity: 0.4 },
      { offset: 0.22, opacity: 0.12 },
      { offset: 0.5, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
    edgeRightBottom: [
      { offset: 0, opacity: 0.28 },
      { offset: 0.3, opacity: 0.12 },
      { offset: 0.62, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
  } satisfies GlassLightTheme,
} as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
