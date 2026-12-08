// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent

/**
 * 无障碍注入（Android 被控端，2026-12-05）。
 *
 * 手机上不存在鼠标指针，电脑发来的鼠标事件必须翻译成触摸手势：
 *   左键按下→记住落点，移动→更新落点，抬起→位移小算点击、位移大算滑动；
 *   右键→长按（等同呼出上下文菜单）；滚轮→竖向快滑。
 * 所有坐标都按 0..1 归一化传入，这里再乘真实屏幕像素，和电脑端窗口大小无关。
 *
 * 限制（必须在 UI 上说清，不能假装支持）：普通 App 没有权限注入按键事件，
 * 键盘输入要靠输入法通道，本版不提供；无障碍手势也有最小滑动时长，极短拖拽会退化成点击。
 */
class TouchInjector private constructor() {

  @Volatile private var service: AccessibilityService? = null
  private val main = Handler(Looper.getMainLooper())

  private var downAt = -1L
  private var downX = 0f
  private var downY = 0f
  private var curX = 0f
  private var curY = 0f
  private var pressing = false

  fun attach(s: AccessibilityService) {
    service = s
  }

  fun detach() {
    service = null
  }

  val ready: Boolean get() = service != null

  /** 返回 true 表示这次事件被处理（或至少被理解），false 表示这种输入本端做不到。 */
  fun handle(event: org.json.JSONObject): Boolean {
    val s = service ?: return false
    val w = s.resources.displayMetrics.widthPixels.toFloat()
    val h = s.resources.displayMetrics.heightPixels.toFloat()
    when (event.optString("type")) {
      "mouse_move" -> {
        curX = (event.optDouble("x", 0.5).toFloat() * w)
        curY = (event.optDouble("y", 0.5).toFloat() * h)
        return true
      }
      "mouse_button" -> {
        val button = event.optString("button")
        val down = event.optBoolean("down")
        if (button == "right") {
          if (!down) longPress(s, curX, curY)
          return true
        }
        if (button != "left") return false
        if (down) {
          pressing = true
          downAt = System.currentTimeMillis()
          downX = curX
          downY = curY
        } else {
          if (!pressing) return true
          pressing = false
          val dx = curX - downX
          val dy = curY - downY
          val dist = Math.hypot(dx.toDouble(), dy.toDouble()).toFloat()
          val held = System.currentTimeMillis() - downAt
          if (dist < w * 0.012f && held < 420) {
            tap(s, downX, downY)
          } else {
            // 最长 900ms：无障碍手势是异步注入的，拖太久会积压
            val duration = Math.min(900L, Math.max(60L, held))
            swipe(s, downX, downY, curX, curY, duration)
          }
        }
        return true
      }
      "mouse_wheel" -> {
        val delta = event.optDouble("delta", 0.0)
        val dir = if (delta > 0) -1f else 1f
        val span = h * 0.32f
        swipe(s, curX, curY, curX, (curY + dir * span).coerceIn(0f, h), 180L)
        return true
      }
      else -> return false
    }
  }

  private fun tap(s: AccessibilityService, x: Float, y: Float) {
    val path = Path().apply { moveTo(x, y) }
    dispatch(s, path, 0L, 1L)
  }

  private fun longPress(s: AccessibilityService, x: Float, y: Float) {
    val path = Path().apply { moveTo(x, y) }
    dispatch(s, path, 0L, 600L)
  }

  private fun swipe(
    s: AccessibilityService,
    x1: Float,
    y1: Float,
    x2: Float,
    y2: Float,
    duration: Long,
  ) {
    val path = Path().apply {
      moveTo(x1, y1)
      lineTo(x2, y2)
    }
    dispatch(s, path, 0L, duration)
  }

  private fun dispatch(s: AccessibilityService, path: Path, start: Long, duration: Long) {
    try {
      val gesture = GestureDescription.Builder()
        .addStroke(GestureDescription.StrokeDescription(path, start, duration))
        .build()
      main.post { s.dispatchGesture(gesture, null, null) }
    } catch (_: Throwable) {
      // 手势被系统拒绝（例如正在输入法动画中）时静默丢弃，不打断推流
    }
  }

  companion object {
    val instance: TouchInjector by lazy { TouchInjector() }
  }
}

/** 无障碍服务本体：只做两件事——把自己登记进注入器、保证 canPerformGestures 生效。 */
class RemoteControlService : AccessibilityService() {
  override fun onServiceConnected() {
    super.onServiceConnected()
    TouchInjector.instance.attach(this)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    // 只借通道注入手势，不读取屏幕内容
  }

  override fun onInterrupt() {
  }

  override fun onDestroy() {
    TouchInjector.instance.detach()
    super.onDestroy()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
