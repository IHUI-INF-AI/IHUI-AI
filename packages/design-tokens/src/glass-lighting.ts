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
  /** 圆角弧高光(李总 2026-12-14 定档:高光线必须贴着圆角弧走,不能横竖贴边) */
  /** 左上圆角弧:光从左上射入,弧顶最亮,两端渐隐 */
  rimTopLeft: readonly GlassLightStop[]
  /** 右下圆角弧:光从右下射出,比入口弱一档 */
  rimBottomRight: readonly GlassLightStop[]
  /** 透镜外缘暗收口(读厚度):整圈,靠上最重、向下渐轻 */
  lensOuter: readonly GlassLightStop[]
  /** 透镜内壁亮线(读内表面反光):沿左上起、向右下渐隐 */
  lensInner: readonly GlassLightStop[]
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
  /** 圆角弧高光的线宽(dp) */
  /** 圆角弧高光线宽(dp)。2026-12-14:1.5→2.0,1.5dp 在 3 倍屏上只有 4.5px 且被面光冲淡,读不出弧 */
  edgeWidth: 2,
  /**
   * 透镜边(2026-12-14 第三轮:李总「没折射、没厚度」)。
   * 玻璃的厚度与折射在真机 Android 33-36 上拿不到真 backdrop(AGSL 被 hidden API 拒),
   * 只能用「沿圆角包一圈的光学边」把它读出来:外缘一道暗收口(厚玻璃全反射的暗边)、
   * 内侧一道亮内壁、两端各掺一丝色散(青 / 品红),宽度取 3~4dp 才像玻璃而不是描边。
   */
  lens: {
    /**
     * 暗收口线宽(dp)。
     * 2026-12-14 李总「也没厚度」:1.6dp 在 3x 屏上只是 4.8px 一根细线,读不出玻璃壁。
     * 加粗到 3.0dp,外缘才有一条读得出手感的"玻璃边"。
     */
    rimWidth: 3,
    /** 亮内壁线宽与内缩距离(dp)。同步加粗,内外两条边拉开层次才有厚度。 */
    innerWidth: 2.4,
    innerInset: 5,
    /** 色散带的线宽与不透明度(极淡,只给边缘一点分色)。加宽后分色才看得见。 */
    dispersionWidth: 3.6,
    dispersionOpacity: 0.18,
    dispersionCyan: '#7FE7FF',
    dispersionMagenta: '#FF9BE7',
  },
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
    // 2026-12-14 李总「自己看看 是真实液态玻璃的样吗」——不像。原因是整面光太多、
    // 边缘光太弱:bloom 半径 0.85×短边在 56dp 顶栏上近 48dp,几乎铺满整块;
    // sheen 起点 0.3 又是一条盖全宽的白。两层整面白光把 lens/rim 那圈边彻底淹没,
    // 读出来就是「一块均匀浅灰白薄膜」。
    // 真玻璃的结构恰恰相反:中间几乎全空,亮只留在边缘一圈和两个圆角弧上。
    // 本轮据此重配:面光降到近乎零,光斑收成小团,边缘与内壁拉到接近纯白。
    tint: [
      { offset: 0, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
    sheen: [
      { offset: 0, opacity: 0.06 },
      { offset: 0.4, opacity: 0.015 },
      { offset: 1, opacity: 0 },
    ],
    bottomShade: [
      { offset: 0, opacity: 0 },
      { offset: 0.7, opacity: 0.04 },
      { offset: 1, opacity: 0.14 },
    ],
    bloom: {
      radiusRatio: 0.22,
      stops: [
        { offset: 0, opacity: 0.42 },
        { offset: 0.35, opacity: 0.16 },
        { offset: 0.7, opacity: 0.03 },
        { offset: 1, opacity: 0 },
      ],
    },
    exit: {
      radiusRatio: 0.16,
      stops: [
        { offset: 0, opacity: 0.3 },
        { offset: 0.5, opacity: 0.08 },
        { offset: 1, opacity: 0 },
      ],
    },
    shadeTopRight: {
      radiusRatio: 0.28,
      stops: [
        { offset: 0, opacity: 0.09 },
        { offset: 0.55, opacity: 0.025 },
        { offset: 1, opacity: 0 },
      ],
    },
    shadeBottomLeft: {
      radiusRatio: 0.28,
      stops: [
        { offset: 0, opacity: 0.08 },
        { offset: 0.55, opacity: 0.02 },
        { offset: 1, opacity: 0 },
      ],
    },
    rimTopLeft: [
      { offset: 0, opacity: 0 },
      { offset: 0.12, opacity: 0.55 },
      { offset: 0.42, opacity: 0.95 },
      { offset: 0.78, opacity: 0.25 },
      { offset: 1, opacity: 0 },
    ],
    rimBottomRight: [
      { offset: 0, opacity: 0 },
      { offset: 0.22, opacity: 0.45 },
      { offset: 0.6, opacity: 0.1 },
      { offset: 1, opacity: 0 },
    ],
    lensOuter: [
      { offset: 0, opacity: 0.22 },
      { offset: 0.45, opacity: 0.1 },
      { offset: 1, opacity: 0.26 },
    ],
    lensInner: [
      { offset: 0, opacity: 0.85 },
      { offset: 0.4, opacity: 0.35 },
      { offset: 0.75, opacity: 0.08 },
      { offset: 1, opacity: 0 },
    ],
  } satisfies GlassLightTheme,
  dark: {
    // 2026-12-14 第四轮(暗档补光):上一轮把面光收到 0,暗档上玻璃整块读成均匀深灰,
    // 李总要的「左上阳光射入、右下射出」在暗色页上完全看不见。
    // 暗档不是把光调没,而是把光**限定在两个角** —— 面光仍是 0,光斑与弧光提亮。
    tint: [
      { offset: 0, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
    sheen: [
      { offset: 0, opacity: 0.18 },
      { offset: 0.45, opacity: 0.06 },
      { offset: 1, opacity: 0 },
    ],
    bottomShade: [
      { offset: 0, opacity: 0 },
      { offset: 0.68, opacity: 0.06 },
      { offset: 1, opacity: 0.2 },
    ],
    bloom: {
      radiusRatio: 0.3,
      stops: [
        { offset: 0, opacity: 0.48 },
        { offset: 0.35, opacity: 0.17 },
        { offset: 0.7, opacity: 0.03 },
        { offset: 1, opacity: 0 },
      ],
    },
    exit: {
      radiusRatio: 0.22,
      stops: [
        { offset: 0, opacity: 0.34 },
        { offset: 0.5, opacity: 0.09 },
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
    rimTopLeft: [
      { offset: 0, opacity: 0 },
      { offset: 0.12, opacity: 0.55 },
      { offset: 0.42, opacity: 0.95 },
      { offset: 0.78, opacity: 0.24 },
      { offset: 1, opacity: 0 },
    ],
    rimBottomRight: [
      { offset: 0, opacity: 0 },
      { offset: 0.22, opacity: 0.52 },
      { offset: 0.62, opacity: 0.12 },
      { offset: 1, opacity: 0 },
    ],
    lensOuter: [
      { offset: 0, opacity: 0.4 },
      { offset: 0.45, opacity: 0.26 },
      { offset: 1, opacity: 0.34 },
    ],
    lensInner: [
      { offset: 0, opacity: 0.8 },
      { offset: 0.4, opacity: 0.34 },
      { offset: 0.75, opacity: 0.08 },
      { offset: 1, opacity: 0 },
    ],
  } satisfies GlassLightTheme,
} as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
