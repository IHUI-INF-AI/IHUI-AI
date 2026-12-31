// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
package __PACKAGE__.remotehost

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

/**
 * 远控画面原生视图管理器（2026-12-21 预览；2026-12-31 扩展为全屏原生远控）。
 * JS 侧：
 *  - 预览小窗 apps/mobile-rn/src/components/remote/RemotePreview.tsx
 *  - 全屏远控 apps/mobile-rn/src/components/remote/NativeRemoteControlView.tsx
 */
@ReactModule(name = RemotePreviewViewManager.NAME)
class RemotePreviewViewManager : SimpleViewManager<RemotePreviewView>() {
  override fun getName(): String = NAME

  override fun createViewInstance(reactContext: ThemedReactContext): RemotePreviewView =
    RemotePreviewView(reactContext)

  @ReactProp(name = "previewUrl")
  fun setPreviewUrl(view: RemotePreviewView, url: String?) {
    view.setPreviewUrl(url)
  }

  @ReactProp(name = "active", defaultBoolean = false)
  fun setActive(view: RemotePreviewView, active: Boolean) {
    view.setActive(active)
  }

  @ReactProp(name = "interactive", defaultBoolean = false)
  fun setInteractive(view: RemotePreviewView, interactive: Boolean) {
    view.setInteractive(interactive)
  }

  @ReactProp(name = "streamWidth", defaultInt = 640)
  fun setStreamWidth(view: RemotePreviewView, width: Int) {
    view.setStreamWidth(width)
  }

  @ReactProp(name = "streamBitrateMbps", defaultFloat = 2.5f)
  fun setStreamBitrateMbps(view: RemotePreviewView, bitrateMbps: Float) {
    view.setStreamBitrateMbps(bitrateMbps.toDouble())
  }

  @ReactProp(name = "streamFps", defaultInt = 60)
  fun setStreamFps(view: RemotePreviewView, fps: Int) {
    view.setStreamFps(fps)
  }

  @ReactProp(name = "streamMonitor", defaultInt = 0)
  fun setStreamMonitor(view: RemotePreviewView, monitor: Int) {
    view.setStreamMonitor(monitor)
  }

  @ReactProp(name = "touchMode")
  fun setTouchMode(view: RemotePreviewView, mode: String?) {
    view.setTouchModeProp(mode)
  }

  @ReactProp(name = "command")
  fun setCommand(view: RemotePreviewView, command: String?) {
    view.handleCommand(command)
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
    mutableMapOf(
      "topPreviewStats" to mutableMapOf("registrationName" to "onPreviewStats"),
      "topControlEvent" to mutableMapOf("registrationName" to "onControlEvent"),
    )

  companion object {
    const val NAME = "IHUIRemotePreview"
  }
}
