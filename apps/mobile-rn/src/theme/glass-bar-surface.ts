// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 顶栏 / 底栏共用的一枚玻璃停靠面(2026-11-24 用户定「整条顶部栏跟底部菜单栏同一套样式 token,改一处双方都生效」)。
 *
 * 单一源纪律:
 * - 颜色 = `tokens.glass.bg`(源头 tokens.css 的 `--color-glass-bg`);
 * - 圆角 = `rnRadius.xl`(12);
 * - 阴影 = `ELEVATION_STEPS.lg` 的原语,浓度减半、模糊放大到 20、elevation 8(见下);
 * - web 模糊 = `TAB_BAR_GLASS_BLUR_PX`(与底部 TabBar 同一条模糊半径)。
 *
 * `TabBar.styles.ts` 的 container 只 spread 本对象;`NavChrome` 不自绘玻璃面,
 * 顶栏交给共享 `GlassHeaderSurface`(它内部再叠受光层),避免"外框 + 内框"双层卡片。
 *
 * 2026-11-27 四向投影修复(用户实拍:社区页顶栏下投影被页面层盖住,左右/上缘也被屏边裁掉):
 * - 阴影必须落在**不被内容裁剪的承载层**。`overflow: hidden` 会连盒阴影一起建立裁剪容器;
 *   页面正文又是不透明兄弟层,会盖住下投影。故把"玻璃面"与"圆角裁剪"拆成两枚对象:
 *   面层只负责背景/阴影,裁剪层 `GLASS_BAR_CLIP` 只负责圆角裁内容。
 */
import { Platform, type ViewStyle } from 'react-native'
import { ELEVATION_STEPS, rnRadius, withAlpha } from '@ihui/design-tokens'
import { TAB_BAR_GLASS_BLUR_PX } from '@ihui/shared/ui/tab-bar-spec'
import { tokens as tk, currentRnTheme } from './active-tokens'

/** web 预览的 backdrop blur;原生端没有 backdropFilter,只保留半透明玻璃底。 */
const glassBlurLayer: ViewStyle =
  Platform.OS === 'web'
    ? ({ backdropFilter: `blur(${TAB_BAR_GLASS_BLUR_PX}px)` } as unknown as ViewStyle)
    : {}

/**
 * 顶栏 / 底栏共用的玻璃面:背景、圆角、四向投影、web 模糊。不含内容裁剪。
 *
 * 2026-12-09 实拍修正(李总反馈「玻璃像白卡片」):去掉 hairline 单色描边。
 * 真玻璃没有"均匀一圈灰线"这种边界,白底页上 1px 灰线会把玻璃读成"描边纸卡"。
 * 边界改由受光层提供:顶部 1px 白 rim(受光)+ 底部内侧暗边(体积感)+ 外投影(浮起),
 * 三者合起来在白底上也能读出"一块厚玻璃",且不会画出卡片轮廓。
 */
export const GLASS_BAR_SURFACE: ViewStyle = {
  // 2026-12-11 与顶栏同口径回归液态玻璃(李总报「样式都丢了」):暗色页上
  // `tokens.glass.bg`(黑 0.6)会把底栏压到比 #242424 页底更暗(#191919),
  // 「玻璃」读成"一块更黑的面"。暗色档改取亮介质白 12%,让停靠条从页底浮起;
  // 亮色档沿用 tokens.glass.bg(白 0.6),与设计 token 同源。
  backgroundColor: currentRnTheme() === 'dark' ? withAlpha('#FFFFFF', 0.12) : tk.glass.bg,
  borderRadius: rnRadius.xl,
  ...glassBlurLayer,
}

/**
 * 悬浮提示(网络提示条 / 居中 Toast)的投影。**不再给停靠条用**:
 * 2026-12-09 真机实拍确认,安卓 elevation 8 在 3x 屏上会沿圆角画出一整圈均匀灰线,
 * 和 1px hairline 一样会被读成"描边纸卡"。停靠条改为纯受光层定边界;只有真正悬浮的
 * 提示才需要投影把它从内容上抬起来。
 */
export const GLASS_FLOAT_SHADOW: ViewStyle = {
  ...ELEVATION_STEPS.lg,
  shadowOpacity: 0.14,
  shadowRadius: 18,
  elevation: 10,
}

/**
 * 业务弹窗(居中说明卡 / 底部弹层)统一玻璃面(2026-12-09 李总要求「提示弹窗全部统一」)。
 *
 * 与顶栏/底栏同一枚 `tokens.glass.bg`,只按弹层语义换圆角与投影档:
 * - 圆角 `rnRadius['2xl']`(弹层比停靠条更大一级,避免"贴片感");
 * - 投影 `ELEVATION_STEPS.xl` 后被下面两行收成 24/16(模态比停靠条浮得更高);
 * - 描边只留 hairline 冷灰,不再用实底 `surface.card`;
 * - 仍需内嵌 `GlassBarLighting` 才有"玻璃受光"(顶部 rim + 底部暗边)。
 * 弹层必须自带遮罩(scrim),玻璃底是半透明的,没有遮罩会与页面内容糊在一起。
 */
/**
 * 弹层玻璃介质色(2026-12-11 真机定谳,AI 作业批改页「拍照/相册」弹层实拍)。
 *
 * 原来这里写死 `#eaf2fd @0.9`(恒定浅冷蓝),在**暗色主题**下弹层是浅色板,
 * 而内部文案取的是 `tokens.text.secondary` 暗档值(#A3A3A3)⇒ 浅灰字压浅灰底,
 * 实测对比度约 1.6:1,「点击下方 + 拍摄…」整段读不出来(截图 ac1-start.png)。
 * 介质色必须跟主题走:亮档沿用李总 2026-12-09 定的冷调玻璃,暗档换深冷玻璃。
 *
 * 用 getter 而不是常量:九个弹层组件都以 `{...GLASS_MODAL_SURFACE}` 展开,
 * 展开时求值 ⇒ 切主题后新挂载的弹层立刻拿到当前档,不必改任何调用点。
 */
export const modalSurfaceColor = (): string =>
  currentRnTheme() === 'dark' ? withAlpha('#0e1726', 0.92) : withAlpha('#eaf2fd', 0.9)

/** 弹层静态键(除介质色以外的全部几何/投影/模糊) */
const GLASS_MODAL_STATIC: ViewStyle = {
  borderRadius: rnRadius['2xl'],
  borderWidth: 0,
  borderColor: 'transparent',
  ...ELEVATION_STEPS.xl,
  shadowOpacity: 0.16,
  shadowRadius: 26,
  elevation: 14,
  ...glassBlurLayer,
}

export const GLASS_MODAL_SURFACE: ViewStyle = Object.defineProperties(
  { ...GLASS_MODAL_STATIC },
  {
    backgroundColor: {
      get: modalSurfaceColor,
      enumerable: true,
      configurable: true,
    },
  },
) as ViewStyle

/**
 * 底部弹层(从屏幕底边上滑的 sheet):同一枚玻璃,圆角只在上沿。
 * 下沿贴屏幕边,不留圆角 —— 否则底角会露出遮罩,像"悬空一块板"。
 */
export const GLASS_SHEET_SURFACE: ViewStyle = Object.defineProperties(
  {
    ...GLASS_MODAL_STATIC,
    borderTopLeftRadius: rnRadius['2xl'],
    borderTopRightRadius: rnRadius['2xl'],
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
  },
  {
    backgroundColor: {
      get: modalSurfaceColor,
      enumerable: true,
      configurable: true,
    },
  },
) as ViewStyle

/**
 * 弹层遮罩(2026-12-09 液态玻璃统一配套):玻璃是半透明介质,底下必须是**压暗过的页面**,
 * 否则内容会直接透到弹层上变成字叠字。0.46 比通用的 `tokens.overlay.modal`(0.4)再深一档,
 * 既保住页面的"还在那儿"的空间感,又把 10% 的透光压成真正读不出来的背景。
 */
export const GLASS_MODAL_SCRIM = 'rgba(3, 10, 22, 0.46)'

/**
 * 底栏玻璃的**亮色 tint**(冷蓝底,材质色不是语义色)。
 *
 * 为什么单列在这:它只在「原生玻璃 + 亮色主题」这一条分支里用,既不对应 surface/text/border
 * 任何语义档,也不随品牌色变化 —— 是玻璃材质本身的底色。放在材质文件里,别处不再散写这个值;
 * 暗色档取 `tokens.surface.dark`(比页底略亮一档,边界看得出来)。
 */
export const GLASS_TAB_TINT_LIGHT = '#dbe9f6'

/**
 * 底栏玻璃在「有模糊」分支上再压的一层叠加底色(材质色)。
 *
 * 暗色取页面底色压 42%(仍透一点背景),亮色取冷蓝压 55%(把高饱和横幅压成可读的灰蓝)。
 * 这两枚是玻璃叠加层的材质参数,不是语义色 —— 与上面的 tint 各自负责"另一条分支",
 * 值不同是有意的(一条给原生玻璃,一条给 BlurView 兜底)。
 */
export const GLASS_TAB_SCRIM_DARK = 'rgba(26,26,26,0.42)'
export const GLASS_TAB_SCRIM_LIGHT = 'rgba(217,231,246,0.55)'

/**
 * 玻璃面的圆角裁剪层:只裁内部 BlurView / GlassBarLighting / 图标，阴影由外层 `GLASS_BAR_SURFACE` 投。
 * 两者必须成对使用:直接给面层加 `overflow: hidden` 会把投影关回盒子里(本缺陷的起点)。
 */
export const GLASS_BAR_CLIP: ViewStyle = {
  borderRadius: rnRadius.xl,
  overflow: 'hidden',
}

/**
 * 真玻璃外框的覆盖层(2026-12-05):原生玻璃自己画背景/描边/边缘折射,
 * 外框必须把普通玻璃面的半透明底和 hairline 去掉,否则会盖住折射层。
 * 单独放在这里,避免端内各写一份 `backgroundColor:'transparent'`。
 */
export const GLASS_BAR_NATIVE_OVERRIDE: ViewStyle = {
  backgroundColor: 'transparent',
  borderWidth: 0,
  borderColor: 'transparent',
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
