// © 2026 IHUI AI（智汇AI）· 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
package zh.ai.sq.glassblur

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * 底栏透明区真背景模糊(Android 本地 Expo 模块)。
 *
 * JS 侧经 `requireNativeViewManager('IHUIGlassBlur', 'GlassBlurView')` 取用;
 * 视图实现见 [GlassBlurView]。
 */
class GlassBlurModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("IHUIGlassBlur")

    View(GlassBlurView::class) {
      Name("GlassBlurView")

      Prop("blurRadius") { view: GlassBlurView, value: Float ->
        view.setBlurRadiusDp(value)
      }
    }
  }
}