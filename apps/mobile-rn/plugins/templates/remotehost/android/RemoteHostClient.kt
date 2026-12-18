// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.util.Log
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.util.concurrent.TimeUnit

/**
 * 被控端 WebSocket 客户端（Android，2026-12-05）。
 *
 * 与 web 控制端的帧契约完全一致（见 apps/web/app/(main)/remote/page.tsx 与桌面端 transport.rs）：
 *   9 字节头：byte0 bit0 = 关键帧；byte1..8 = 小端 uint64 毫秒时间戳；其后是 AVCC 负载。
 * 控制消息为 JSON：host_ready / viewer_joined / start / stop / input。
 */
class RemoteHostClient(
  private val wsUrl: String,
  private val onStart: () -> Unit,
  private val onStop: () -> Unit,
  private val onInput: (JSONObject) -> Unit,
  private val onState: (String) -> Unit,
  /** 非主动断开时回调一次：没人看了就不该继续采集屏幕（2026-12-11 补）。 */
  private val onDisconnect: (() -> Unit)? = null,
  /** 断线后自动重连成功时回调：服务层据此重发 avcC 并恢复采集（2026-12-13 补）。 */
  private val onReconnected: (() -> Unit)? = null,
  // —— 剪贴板 / 终端 / 文件 / 声音（2026-12-14 补：Web 控制端早已有这些消息，被控端此前静默丢弃）——
  /** clipboard_watch {on}：开启/关闭本机剪贴板监听。 */
  private val onClipboardWatch: ((Boolean) -> Unit)? = null,
  /** clipboard_set {text}：把控制端内容写进本机剪贴板。 */
  private val onClipboardSet: ((String) -> Unit)? = null,
  /** term_run {command}：执行终端命令。 */
  private val onTermRun: ((String) -> Unit)? = null,
  /** file_begin {id,name,size}：开始接收控制端上传的文件。 */
  private val onFileBegin: ((String, String, Long) -> Unit)? = null,
  /** file_chunk {id,data}：接收文件分块（base64）。 */
  private val onFileChunk: ((String, String) -> Unit)? = null,
  /** file_end {id}：接收结束并落盘。 */
  private val onFileEnd: ((String) -> Unit)? = null,
  /** file_get {id,path}：控制端要取本机文件。 */
  private val onFileGet: ((String, String) -> Unit)? = null,
  /** audio_start：开始回传系统声音。 */
  private val onAudioStart: (() -> Unit)? = null,
  /** audio_stop：停止回传系统声音。 */
  private val onAudioStop: (() -> Unit)? = null,
  /** monitors_get：控制端要本机的显示器列表（2026-12-14 补）。 */
  private val onMonitorsGet: (() -> Unit)? = null,
) {
  /**
   * 最近一次 start 携带的显示器序号（2026-12-14 补）。
   *
   * Web 控制端切换显示器时不是发新消息，而是重发一条带 `monitor` 的 start
   * （见 page.tsx 的 applyMonitor → sendStart(true)）。所以这里把 start 里的
   * monitor 记下来，服务层在 onStart 里读它决定要不要换采集目标。
   * 默认 0 = 主屏，与 Web 端 `monitor` 初始值一致。
   */
  @Volatile
  var startMonitor: Int = 0
    private set
  private var ws: WebSocket? = null
  private val closedByUs = java.util.concurrent.atomic.AtomicBoolean(false)
  private val disconnectNotified = java.util.concurrent.atomic.AtomicBoolean(false)

  // —— 断线自动重连（2026-12-13）——
  // 以前 onFailure/onClosed 只置 open=false 就完事：网络抖动、服务端重启、手机换网
  // 都会让这台设备从「在线设备」列表里消失，用户必须回 App 手动重开屏幕共享。
  // 现在按 1/2/4/8/16/30 秒退避重连，直到主动 close()。
  private val main = android.os.Handler(android.os.Looper.getMainLooper())
  private val reconnectTask = Runnable {
    if (closedByUs.get()) return@Runnable
    Log.i(TAG, "开始第 $retry 次重连")
    connectInternal()
  }
  @Volatile private var retry = 0

  private fun notifyDisconnect() {
    if (closedByUs.get()) return
    if (!disconnectNotified.compareAndSet(false, true)) return
    onDisconnect?.invoke()
  }
  private val http = OkHttpClient.Builder()
    .connectTimeout(12, TimeUnit.SECONDS)
    .readTimeout(0, TimeUnit.MILLISECONDS)
    .pingInterval(20, TimeUnit.SECONDS)
    .build()

  @Volatile private var open = false

  private fun connectInternal() {
    if (closedByUs.get()) return
    val request = Request.Builder().url(wsUrl).build()
    ws = http.newWebSocket(request, listener)
  }

  /** 退避重连：1/2/4/8/16/30 秒封顶；主动 close() 后不再重连。 */
  private fun scheduleReconnect() {
    if (closedByUs.get()) return
    val delayMs = (1000L shl minOf(retry, 5)).coerceAtMost(30_000L)
    retry = minOf(retry + 1, 6)
    Log.i(TAG, "websocket 断开，${delayMs}ms 后重连")
    main.removeCallbacks(reconnectTask)
    main.postDelayed(reconnectTask, delayMs)
  }

  private val listener = object : WebSocketListener() {
    override fun onOpen(webSocket: WebSocket, response: Response) {
      open = true
      retry = 0
      val resumed = disconnectNotified.getAndSet(false)
      if (resumed) {
        Log.i(TAG, "websocket 已重连，恢复采集")
        onReconnected?.invoke()
      }
      onState(if (resumed) "已重连服务器，等待控制端接管" else "已连上服务器，等待控制端接管")
    }

    override fun onMessage(webSocket: WebSocket, text: String) {
      val msg = try {
        JSONObject(text)
      } catch (_: Throwable) {
        return
      }
      when (msg.optString("type")) {
        "start" -> {
          startMonitor = msg.optInt("monitor", 0)
          onStart()
        }
        "stop" -> onStop()
        "input" -> {
          val ev = msg.optJSONObject("event")
          Log.i(TAG, "recv input ${ev?.optString("type")}")
          ev?.let(onInput)
        }
        "host_ready" -> {
          val viewers = msg.optInt("viewers", 0)
          onState(if (viewers > 0) "控制端已进入" else "待命，等待控制端连接")
        }
        "viewer_joined" -> onState("控制端已进入")
        "viewer_left" -> onState("控制端已离开，画面暂停")
        // —— 剪贴板 / 终端 / 文件 / 声音（2026-12-14 补）——
        "clipboard_watch" -> onClipboardWatch?.invoke(msg.optBoolean("on", false))
        "clipboard_set" -> onClipboardSet?.invoke(msg.optString("text", ""))
        "term_run" -> onTermRun?.invoke(msg.optString("command", ""))
        "file_begin" -> onFileBegin?.invoke(
          msg.optString("id", ""),
          msg.optString("name", ""),
          msg.optLong("size", 0L),
        )
        "file_chunk" -> onFileChunk?.invoke(msg.optString("id", ""), msg.optString("data", ""))
        "file_end" -> onFileEnd?.invoke(msg.optString("id", ""))
        "file_get" -> onFileGet?.invoke(msg.optString("id", ""), msg.optString("path", ""))
        "audio_start" -> onAudioStart?.invoke()
        "audio_stop" -> onAudioStop?.invoke()
        "monitors_get" -> onMonitorsGet?.invoke()
      }
    }

    override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
      // 被控端不接收二进制
    }

    override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
      open = false
      Log.w(TAG, "连接断开: ${t.message}")
      onState("连接断开，正在重连…")
      notifyDisconnect()
      scheduleReconnect()
    }

    override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
      open = false
      if (closedByUs.get()) {
        onState("连接已关闭")
        return
      }
      Log.w(TAG, "连接被关闭 code=$code reason=$reason")
      onState("连接被关闭，正在重连…")
      notifyDisconnect()
      scheduleReconnect()
    }
  }

  fun connect() {
    closedByUs.set(false)
    retry = 0
    connectInternal()
  }

  /** 通用 JSON 发送（剪贴板/终端/文件/声音回执，2026-12-14 补）。 */
  fun sendJson(obj: JSONObject) {
    val socket = ws ?: return
    if (!open) return
    socket.send(obj.toString())
  }

  /**
   * 告诉控制端编码参数与 avcC，控制端据此 configure 解码器。
   *
   * caps 是这台被控端"能做哪些事"的自描述：控制端据此决定会话面板里哪些功能可以点，
   * 而不是让用户点下去等一个错误。新增能力时在这里追加，老控制端不认识会忽略。
   */
  fun sendReady(codec: String, avcCBase64: String) {
    val socket = ws ?: return
    if (!open) return
    val json = JSONObject()
      .put("type", "ready")
      .put("codec", codec)
      .put("description", avcCBase64)
      .put(
        "caps",
        JSONArray(
          listOf(
            "screen", // 屏幕推流
            "touch", // 触摸/滑动注入
            "keys", // 文字与按键注入（无障碍）
            "clipboard", // 剪贴板双向
            "term", // 命令执行
            "file", // 文件上下行
            "audio", // 被控端声音回传
            "monitors", // 显示器列表
          )
        )
      )
    socket.send(json.toString())
  }

  fun sendFrame(data: ByteArray, keyframe: Boolean, ptsMs: Long) {
    val socket = ws ?: return
    if (!open) return
    val buf = ByteBuffer.allocate(9 + data.size)
    buf.put(if (keyframe) 1 else 0)
    buf.putLong(ptsMs)
    buf.put(data)
    socket.send(ByteString.of(*buf.array()))
  }

  fun close() {
    closedByUs.set(true)
    open = false
    main.removeCallbacks(reconnectTask)
    try {
      ws?.close(1000, "bye")
    } catch (_: Throwable) {
    }
    ws = null
    try {
      http.dispatcher.executorService.shutdown()
    } catch (_: Throwable) {
    }
  }

  private companion object {
    const val TAG = "IhuiRemoteHost"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
