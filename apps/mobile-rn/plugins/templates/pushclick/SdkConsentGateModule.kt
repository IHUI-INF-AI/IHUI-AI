// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‌​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌​‍‍‌‌​​​‌‌​‍‍​‌​​‌​​‌‍‍​​‌‌​​‌‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.push

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.firebase.FirebaseApp
import com.google.mlkit.common.sdkinternal.MlKitContext
import com.huawei.agconnect.AGConnectInstance
import com.huawei.hms.aaid.init.AutoInitHelper
import java.util.concurrent.atomic.AtomicBoolean

/**
 * 三方 SDK 隐私同意门(2026-12-29 立)。
 *
 * 清单层已摘除 Firebase / ML Kit / HMS Push / AGConnect 的启动期自动初始化 Provider;
 * 本模块只在用户点击隐私政策「同意并继续」后由 JS 调一次 activate(),依次显式初始化。
 * 单次语义由 AtomicBoolean 保证;单家失败不阻断其它家,统一收集到 errors 返回给 JS 打日志。
 *
 * 注意:必须编译期直接 import 调用。曾试过反射字符串调用,release 包经 R8 混淆后
 * FirebaseApp / MlKitContext 被重命名为 D7.a / e8.d,反射找不到原方法(真机实测)。
 * 对应的编译期依赖由 withThirdPartySdkConsentGate.cjs 注入 app/build.gradle。
 */
class SdkConsentGateModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  private val activated = AtomicBoolean(false)

  override fun getName(): String = NAME

  @ReactMethod
  fun activate(promise: Promise) {
    if (!activated.compareAndSet(false, true)) {
      val repeated = Arguments.createMap()
      repeated.putBoolean("ok", true)
      repeated.putBoolean("alreadyActivated", true)
      repeated.putArray("errors", Arguments.createArray())
      promise.resolve(repeated)
      return
    }
    val ctx = reactApplicationContext.applicationContext
    val errors = ArrayList<String>()
    try {
      if (FirebaseApp.getApps(ctx).isEmpty()) {
        FirebaseApp.initializeApp(ctx)
      }
    } catch (t: Throwable) {
      errors.add("firebase:" + t.javaClass.simpleName + ":" + (t.message ?: ""))
    }
    try {
      AGConnectInstance.initialize(ctx)
    } catch (t: Throwable) {
      errors.add("agconnect:" + t.javaClass.simpleName + ":" + (t.message ?: ""))
    }
    try {
      AutoInitHelper.setAutoInitEnabled(ctx, true)
    } catch (t: Throwable) {
      errors.add("hms-push:" + t.javaClass.simpleName + ":" + (t.message ?: ""))
    }
    try {
      MlKitContext.initializeIfNeeded(ctx)
    } catch (t: Throwable) {
      errors.add("mlkit:" + t.javaClass.simpleName + ":" + (t.message ?: ""))
    }
    // React Native 旧架构的 Promise.resolve 只认 WritableMap,直接传 Kotlin Map 会被
    // "Cannot convert argument of type class java.util.LinkedHashMap" 拒绝(真机实测)。
    val result = Arguments.createMap()
    result.putBoolean("ok", errors.isEmpty())
    val errorArray = Arguments.createArray()
    for (e in errors) errorArray.pushString(e)
    result.putArray("errors", errorArray)
    promise.resolve(result)
  }

  companion object {
    private const val NAME = "SdkConsentGateModule"
  }
}