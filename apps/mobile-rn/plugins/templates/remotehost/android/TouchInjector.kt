// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * 无障碍注入（Android 被控端，2026-12-05）。
 *
 * 手机上不存在鼠标指针，电脑发来的鼠标事件必须翻译成触摸手势：
 *   左键按下→记住落点，移动→更新落点，抬起→位移小算点击、位移大算滑动；
 *   右键→长按（等同呼出上下文菜单）；滚轮→竖向快滑。
 * 所有坐标都按 0..1 归一化传入，这里再乘真实屏幕像素，和电脑端窗口大小无关。
 *
 * 限制（必须在 UI 上说清，不能假装支持）：密码框不注入（读不到既有内容，写入会把已输密码清空）；
 * 组合键（Ctrl+A 之类）做不到，普通 App 没有系统级按键注入权限；无障碍手势也有最小滑动时长，
 * 极短拖拽会退化成点击。文本输入走无障碍 SET_TEXT 写焦点输入框（2026-12-13），不需要输入法。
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
    Log.i(TAG, "accessibility attached（手势注入与文字输入已就绪）")
  }

  fun detach() {
    service = null
    Log.i(TAG, "accessibility detached")
  }

  val ready: Boolean get() = service != null

  /** 返回 true 表示这次事件被处理（或至少被理解），false 表示这种输入本端做不到。 */
  fun handle(event: org.json.JSONObject): Boolean {
    val s = service ?: run {
      Log.w(TAG, "handle 丢弃：无障碍服务未连接（${event.optString("type")}）")
      return false
    }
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
      "text" -> return injectText(s, event.optString("text"))
      "key" -> {
        // 只在按下时动作，抬起不重复执行（Web 控制端成对发 down/up）
        if (!event.optBoolean("down", true)) return true
        return injectKey(s, event.optString("code"))
      }
      else -> return false
    }
  }

  /** 焦点输入框：先按 INPUT 焦点找，找不到再遍历所有可交互窗口的可编辑节点。 */
  private fun focusedInput(s: AccessibilityService): AccessibilityNodeInfo? {
    val direct = s.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
    if (direct != null && direct.isEditable) return direct
    for (win in s.windows) {
      val root = win.root ?: continue
      val hit = firstEditable(root, 0)
      if (hit != null) return hit
    }
    return null
  }

  private fun firstEditable(node: AccessibilityNodeInfo?, depth: Int): AccessibilityNodeInfo? {
    if (node == null || depth > 12) return null
    if (node.isEditable) return node
    for (i in 0 until node.childCount) {
      val hit = firstEditable(node.getChild(i), depth + 1)
      if (hit != null) return hit
    }
    return null
  }

  /** 把文本插到光标处（替换选中区），再把光标落到插入内容之后。 */
  private fun injectText(s: AccessibilityService, text: String): Boolean {
    if (text.isEmpty()) return true
    val node = focusedInput(s) ?: return false
    // 密码框读不到既有内容，写入等于清空已输密码 —— 宁可不做
    if (node.isPassword) return false
    val cur = node.text?.toString() ?: ""
    val start = node.textSelectionStart.takeIf { it in 0..cur.length } ?: cur.length
    val end = node.textSelectionEnd.takeIf { it in start..cur.length } ?: cur.length
    val next = cur.substring(0, start) + text + cur.substring(end)
    return setTextAt(node, next, start + text.length)
  }

  private fun injectKey(s: AccessibilityService, code: String): Boolean {
    when (code) {
      "Backspace" -> {
        val node = focusedInput(s) ?: return false
        if (node.isPassword) return false
        val cur = node.text?.toString() ?: return false
        val start = node.textSelectionStart.takeIf { it in 0..cur.length } ?: cur.length
        val end = node.textSelectionEnd.takeIf { it in start..cur.length } ?: cur.length
        val from = if (start != end) start else maxOf(0, start - 1)
        val to = if (start != end) end else start
        return setTextAt(node, cur.substring(0, from) + cur.substring(to), from)
      }
      "Enter", "Return" -> {
        val node = focusedInput(s) ?: return false
        return performImeEnter(node)
      }
      "Escape" -> {
        s.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK)
        return true
      }
      "Home" -> {
        s.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME)
        return true
      }
      else -> return false
    }
  }

  private fun performImeEnter(node: AccessibilityNodeInfo): Boolean {
    val ids = node.actionList.map { it.id }
    // ACTION_IME_ENTER 是 API 30 才加的 AccessibilityAction，编译期常量不一定在 SDK 里，
    // 反射取一次 id（取不到就是 -1，回落到点击提交）。
    if (imeEnterActionId >= 0 && ids.contains(imeEnterActionId)) {
      if (node.performAction(imeEnterActionId)) return true
    }
    // 搜索类输入框没有 IME_ENTER 时，点一下等同提交
    if (ids.contains(AccessibilityNodeInfo.ACTION_CLICK)) return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    return false
  }

  private fun setTextAt(node: AccessibilityNodeInfo, text: String, cursor: Int): Boolean {
    val args = Bundle().apply {
      putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
    }
    if (!node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)) return false
    if (cursor >= 0) {
      val selection = Bundle().apply {
        putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, cursor)
        putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, cursor)
      }
      node.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, selection)
    }
    return true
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
      main.post {
        // 回调把结果落日志：注入被系统拒绝时静默失败最难查（2026-12-13 真机定位用）
        val accepted = s.dispatchGesture(
          gesture,
          object : AccessibilityService.GestureResultCallback() {
            override fun onCompleted(description: GestureDescription?) {
              Log.d(TAG, "gesture completed")
            }

            override fun onCancelled(description: GestureDescription?) {
              Log.w(TAG, "gesture cancelled by system")
            }
          },
          null,
        )
        if (!accepted) Log.w(TAG, "dispatchGesture rejected")
      }
    } catch (e: Throwable) {
      // 手势被系统拒绝（例如正在输入法动画中）时静默丢弃，不打断推流
      Log.w(TAG, "gesture failed: ${e.message}")
    }
  }

  companion object {
    val instance: TouchInjector by lazy { TouchInjector() }
    const val TAG = "IhuiTouch"

    private val imeEnterActionId: Int by lazy {
      runCatching {
        val f = AccessibilityNodeInfo.AccessibilityAction::class.java.getDeclaredField("ACTION_IME_ENTER")
        (f.get(null) as AccessibilityNodeInfo.AccessibilityAction).id
      }.getOrNull() ?: -1
    }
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
