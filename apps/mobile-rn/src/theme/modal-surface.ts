// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 弹层介质(**纯色模式**)。
 *
 * 2026-12-14 李总「本项目彻底不用液态玻璃了,给我设置为纯色,别给我留任何残留」:
 * 本文件此前是弹层玻璃介质(半透明卡面 + 受光层 + 轻遮罩,让背后内容透出来)。
 * 现在全部改成**不透明实底**:
 * - 卡面 = `surface.card`(不透明);
 * - 遮罩恢复通用档 `overlay.modal`(亮 0.4 / 暗 0.6)—— 弹层不透,遮罩就该压到位;
 * - 受光层返回全透明,调用方即使仍画两层也不产生任何光影。
 *
 * **必须是函数,不能是模块级常量**:`tokens` 是模块级可变单例,`apply('dark')` 在
 * 运行时改值(release 包不重载 JS),模块常量会在 import 那一刻把亮色档冻死 ——
 * 真机实测:暗色主题下弹窗仍是白面,而标题跟着主题翻成白字,直接看不见标题。
 */
import type { ViewStyle } from 'react-native'
import { rnDarkTokens, rnLightTokens, rnRadiusFor } from '@ihui/design-tokens'

type SurfaceTokens = Pick<typeof rnLightTokens, 'stroke' | 'overlay' | 'surface'>

function bag(dark: boolean): SurfaceTokens {
  return dark ? rnDarkTokens : rnLightTokens
}

/** 居中弹窗 / 模态卡:不透明卡面 + 描边。 */
export function modalGlassSurface(dark: boolean): ViewStyle {
  const tk = bag(dark)
  return {
    backgroundColor: tk.surface.card,
    borderRadius: rnRadiusFor.panel,
    borderWidth: 1,
    borderColor: tk.stroke.default,
  }
}

/** 底部上滑弹层:不透明卡面,下沿贴屏,只留上沿圆角。 */
export function sheetGlassSurface(dark: boolean): ViewStyle {
  const tk = bag(dark)
  return {
    backgroundColor: tk.surface.card,
    borderTopLeftRadius: rnRadiusFor.panel,
    borderTopRightRadius: rnRadiusFor.panel,
    borderWidth: 1,
    borderColor: tk.stroke.default,
  }
}

/** 模态遮罩:弹层不透,遮罩回到通用浓度,把背后压到不影响阅读。 */
export function modalScrim(dark: boolean): string {
  return bag(dark).overlay.modal
}

/**
 * 受光层(已撤销):返回全透明。
 * 保留函数签名只为不动调用方;任何调用方拿到的都是 `transparent`,不会画出一丝高光。
 */
export function modalSheen(_dark: boolean): { top: string; bottom: string } {
  return { top: 'transparent', bottom: 'transparent' }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
