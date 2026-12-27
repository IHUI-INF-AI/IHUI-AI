// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.util.Log

/**
 * 剪贴板同步（Android 被控端，2026-12-14 补）。
 *
 * 控制端（Web apps/web/app/(main)/remote/page.tsx）两条消息：
 *   clipboard_watch {on}  —— 开启/关闭监听；开启后本机剪贴板变化回推 {type:'clipboard', text}
 *   clipboard_set {text}  —— 把控制端剪贴板写进本机；回复 {type:'clipboard_ack', ok}
 *
 * Android 10+ 的硬限制（不是本实现偷懒）：后台应用读 primaryClip 会被系统判为
 * 无权限（只有默认输入法或持有焦点的应用能读）。被控端是前台服务，不是前台 Activity，
 * 所以**读方向是尽力而为** —— 读得到就推，读不到静默跳过，绝不伪造；**写方向不受限**，
 * 控制端复制的内容一定能落到本机剪贴板。
 */
class ClipboardController(private val context: Context) {
  private val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
  @Volatile private var watching = false
  private var lastPushed: String? = null

  /** 本机剪贴板变化时回调（只在 watch=true 且读得到时触发）。 */
  var onText: ((String) -> Unit)? = null

  private val listener = ClipboardManager.OnPrimaryClipChangedListener {
    if (!watching) return@OnPrimaryClipChangedListener
    val clip = try {
      cm.primaryClip
    } catch (_: Throwable) {
      null
    } ?: return@OnPrimaryClipChangedListener
    if (clip.itemCount <= 0) return@OnPrimaryClipChangedListener
    val text = try {
      clip.getItemAt(0)?.coerceToText(context)?.toString()?.trim()
    } catch (_: Throwable) {
      null
    } ?: return@OnPrimaryClipChangedListener
    if (text.isEmpty() || text == lastPushed) return@OnPrimaryClipChangedListener
    lastPushed = text
    onText?.invoke(text)
  }

  fun attach() {
    try {
      cm.addPrimaryClipChangedListener(listener)
    } catch (e: Throwable) {
      Log.w(TAG, "clipboard listener 注册失败: ${e.message}")
    }
  }

  fun detach() {
    try {
      cm.removePrimaryClipChangedListener(listener)
    } catch (_: Throwable) {
    }
    watching = false
    lastPushed = null
  }

  fun watch(on: Boolean) {
    watching = on
    if (!on) lastPushed = null
    Log.i(TAG, "clipboard watch=$on")
  }

  /** 写本机剪贴板；返回是否成功（写方向不受 Android 10+ 限制）。 */
  fun write(text: String): Boolean {
    return try {
      cm.setPrimaryClip(ClipData.newPlainText("IHUI", text))
      lastPushed = text
      true
    } catch (e: Throwable) {
      Log.w(TAG, "clipboard 写入失败: ${e.message}")
      false
    }
  }

  private companion object {
    const val TAG = "IhuiClipboard"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
