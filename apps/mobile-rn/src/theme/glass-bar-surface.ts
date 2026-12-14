// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 顶栏 / 底栏共用的一枚玻璃停靠面(2026-11-24 用户定「整条顶部栏跟底部菜单栏同一套样式 token,改一处双方都生效」)。
 *
 * 单一源纪律:
 * - 颜色 = `tokens.glass.bg`(源头 tokens.css 的 `--color-glass-bg`);
 * - 圆角 = `rnRadiusFor.panel`(12);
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
import { ELEVATION_STEPS, withAlpha, rnRadiusFor } from '@ihui/design-tokens'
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
  // 2026-12-14 第七轮与顶栏同源(李总「要跟首页都一致」):
  // 暗档底栏原取白 12%,在 #242424 页底上叠出 #3A3A3A,比顶栏亮一大截 ——
  // 顶栏是真模糊 + tint="dark" 的深玻璃,底栏是浅灰板,两块材质对不上。
  // 现在底栏的面层只保留**极淡的一层**(暗档白 3%、亮档 6%),亮度交给 BlurView 的
  // tint 自己定,与顶栏走同一条路径;面层不再替玻璃"上色"。
  backgroundColor:
    currentRnTheme() === 'dark' ? withAlpha('#FFFFFF', 0.03) : tk.glass.bg,
  borderRadius: rnRadiusFor.panel,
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
  // 豁免类别:玻璃悬浮提示效果影(浓度减半)
  elevation: 10,
}

/**
 * 2026-12-12 玻璃回退：业务弹窗/弹层/提示条不再铺液态玻璃，统一回改造前实底卡，
 * 介质与遮罩见 `theme/modal-surface.ts`（SOLID_MODAL_SURFACE / SOLID_SHEET_SURFACE /
 * SOLID_MODAL_SCRIM）。本文件只保留导航壳（顶栏/底栏）与悬浮提示的玻璃材质。
 */

/**
 * 底栏玻璃在「有模糊」分支上再压的一层叠加底色(材质色)。
 *
 * 2026-12-13 去蓝(李总:「我不要蓝色,我就要液态玻璃」):亮色原 `rgba(217,231,246,0.55)`
 * 是冷蓝(蓝通道比红高 29 阶),整条底栏读成蓝塑料。改为中性近白 `rgba(247,248,249,0.55)`,
 * 只负责把高饱和横幅压成可读的浅灰,不再染色;原生分支的 tint 已直接取 `surface.light`,
 * 两分支同源中性,顶底也同色。暗色档保持中性黑 42%(原本就是中性)。
 */
export const GLASS_TAB_SCRIM_DARK = 'rgba(0,0,0,0.12)'
export const GLASS_TAB_SCRIM_LIGHT = 'rgba(247,248,249,0.55)'

/**
 * 玻璃面的圆角裁剪层:只裁内部 BlurView / GlassBarLighting / 图标，阴影由外层 `GLASS_BAR_SURFACE` 投。
 * 两者必须成对使用:直接给面层加 `overflow: hidden` 会把投影关回盒子里(本缺陷的起点)。
 */
export const GLASS_BAR_CLIP: ViewStyle = {
  borderRadius: rnRadiusFor.panel,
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
