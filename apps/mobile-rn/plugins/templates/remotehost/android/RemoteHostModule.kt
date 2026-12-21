// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * 被控端桥接（Android，2026-12-05）。JS 侧契约见 src/lib/remote-host.ts。
 *
 * start() 会先拉起系统"开始录制或投放"授权弹窗，用户点允许后才起前台服务；
 * 授权被拒时 resolve(false)，不抛异常——拒绝是用户权利，不是程序错误。
 */
class RemoteHostModule(private val ctx: ReactApplicationContext) :
  ReactContextBaseJavaModule(ctx), ActivityEventListener {

  private var pendingPromise: Promise? = null
  private var pendingWsUrl = ""
  private var pendingFps = 60
  private var pendingBitrate = 8_000_000

  init {
    ctx.addActivityEventListener(this)
  }

  override fun getName(): String = "RemoteHost"

  @ReactMethod
  fun start(wsUrl: String, fps: Int, bitrate: Int, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("no_activity", "当前没有可用的前台页面")
      return
    }
    if (RemoteHostService.running) {
      promise.resolve(true)
      return
    }
    pendingPromise = promise
    pendingWsUrl = wsUrl
    pendingFps = if (fps in 5..60) fps else 60
    pendingBitrate = if (bitrate >= 1_000_000) bitrate else 8_000_000
    try {
      val manager = ctx.getSystemService(MediaProjectionManager::class.java)
      // 2026-12-14：Android 14（API 34）起系统弹窗默认停在「共享一个应用」，
      // 用户不手动改成「共享整个屏幕」就只录得到一个 App，远控方看到的是别人手机的
      // 单个界面而不是桌面。用 createConfigForDefaultDisplay() 直接把范围钉死成整屏，
      // 弹窗里不再出现这个选择项，也就不可能误选（旧系统无此 API，仍走原弹窗）。
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        manager.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
      } else {
        manager.createScreenCaptureIntent()
      }
      activity.startActivityForResult(intent, REQUEST_CAPTURE)
    } catch (e: Throwable) {
      pendingPromise = null
      promise.reject("capture_intent_failed", e.message, e)
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    // 用户手动停止 = 关闭「后台常驻」，重启后不再自动提示恢复
    RemoteHostPrefs.setAutoHostEnabled(ctx, false)
    RemoteHostService.stop(ctx)
    promise.resolve(true)
  }

  @ReactMethod
  fun status(promise: Promise) {
    val map: WritableMap = Arguments.createMap()
    map.putBoolean("running", RemoteHostService.running)
    map.putString("text", RemoteHostService.statusText)
    map.putBoolean("accessibilityReady", TouchInjector.instance.ready)
    map.putBoolean("autoHost", RemoteHostPrefs.isAutoHostEnabled(ctx))
    promise.resolve(map)
  }

  /** 跳到系统无障碍设置页，让用户手动打开「智汇AI 远程控制」。 */
  @ReactMethod
  fun openAccessibilitySettings(promise: Promise) {
    try {
      val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      ctx.startActivity(intent)
      promise.resolve(true)
    } catch (e: Throwable) {
      promise.reject("settings_failed", e.message, e)
    }
  }

  /** 电量优化白名单：不申请的话部分机型会在息屏几分钟后掐掉前台服务。 */
  @ReactMethod
  fun openBatterySettings(promise: Promise) {
    try {
      val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      ctx.startActivity(intent)
      promise.resolve(true)
    } catch (e: Throwable) {
      try {
        ctx.startActivity(
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${ctx.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          },
        )
        promise.resolve(true)
      } catch (e2: Throwable) {
        promise.reject("settings_failed", e2.message, e2)
      }
    }
  }

  override fun onActivityResult(
    activity: Activity,
    requestCode: Int,
    resultCode: Int,
    data: Intent?,
  ) {
    if (requestCode != REQUEST_CAPTURE) return
    val promise = pendingPromise ?: return
    pendingPromise = null
    if (resultCode != Activity.RESULT_OK || data == null) {
      promise.resolve(false)
      return
    }
    RemoteHostService.fps = pendingFps
    RemoteHostService.bitrate = pendingBitrate
    // 用户已在系统弹窗确认屏幕共享：记住「后台常驻」，关闭界面后不自动收摊，重启后发通知一键恢复
    RemoteHostPrefs.setAutoHostEnabled(ctx, true)
    val intent = Intent(ctx, RemoteHostService::class.java).apply {
      action = RemoteHostService.ACTION_START
      putExtra(RemoteHostService.EXTRA_WS_URL, pendingWsUrl)
      putExtra(RemoteHostService.EXTRA_RESULT_CODE, resultCode)
      putExtra(RemoteHostService.EXTRA_RESULT_DATA, data)
    }
    try {
      if (Build.VERSION.SDK_INT >= 26) {
        ctx.startForegroundService(intent)
      } else {
        ctx.startService(intent)
      }
      promise.resolve(true)
    } catch (e: Throwable) {
      promise.reject("service_start_failed", e.message, e)
    }
  }

  override fun onNewIntent(intent: Intent) {
    // 被控端不走新 Intent 分发
  }

  override fun invalidate() {
    ctx.removeActivityEventListener(this)
    super.invalidate()
  }

  private companion object {
    const val REQUEST_CAPTURE = 4201
  }
}

/** RN 包注册入口，MainApplication 里 add(RemoteHostPackage())。 */
class RemoteHostPackage : com.facebook.react.ReactPackage {
  override fun createNativeModules(
    reactContext: ReactApplicationContext,
  ): List<com.facebook.react.bridge.NativeModule> = listOf(RemoteHostModule(reactContext))

  override fun createViewManagers(
    reactContext: ReactApplicationContext,
  ): List<com.facebook.react.uimanager.ViewManager<*, *>> = listOf(RemotePreviewViewManager())
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
