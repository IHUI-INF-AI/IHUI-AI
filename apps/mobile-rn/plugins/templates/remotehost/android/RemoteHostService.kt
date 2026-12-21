// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Point
import android.hardware.display.DisplayManager
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import android.view.Display
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.min

/**
 * Android 被控端前台服务（2026-12-05）。
 *
 * MediaProjection 在 Android 10+ 必须挂在前台服务上，所以采集、编码、推流三条命都归这里：
 *   onStartCommand(START) → 建通知 → 起 MediaProjection → ScreenEncoder → RemoteHostClient
 *   onStartCommand(STOP) / onDestroy → 全部释放
 *
 * 画面统一按短边 1080 编码（保持屏幕比例、宽高取偶数），既守住清晰度又不把中端机压垮；
 * 帧率与码率由调用方传入，默认 60fps / 8Mbps。
 */
class RemoteHostService : Service() {

  /** 空闲收摊计时：控制端断开后保留采集待命，超时才真正 stopSelf（2026-12-13）。 */
  private val idleHandler = Handler(Looper.getMainLooper())
  private val idleStop = Runnable {
    statusText = "空闲超时，已停止共享"
    Log.i(TAG, "idle timeout, stop self")
    running = false
    stopSelf()
  }

  private var projection: MediaProjection? = null
  private var encoder: ScreenEncoder? = null
  private var client: RemoteHostClient? = null
  private var projectionCallback: MediaProjection.Callback? = null
  // —— 剪贴板 / 终端 / 文件 / 声音（2026-12-14 补：Web 控制端早有这些消息，被控端此前静默丢弃）——
  private var clipboard: ClipboardController? = null
  private var terminal: TerminalController? = null
  private var fileTransfer: FileController? = null
  private var audio: AudioController? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        // 先置位再收摊：JS 侧 3 秒轮询读的是 running，晚置位会让按钮状态回跳
        idleHandler.removeCallbacks(idleStop)
        RemoteHostPrefs.setAutoHostEnabled(this, false)
        running = false
        statusText = "已停止共享"
        stopSelf()
        return START_NOT_STICKY
      }
      ACTION_START -> {
        val wsUrl = intent.getStringExtra(EXTRA_WS_URL) ?: return START_NOT_STICKY
        // 已在共享中又被拉一次（用户重复点开启 / JS 重试）：同一个 resultData 只有一次
        // getMediaProjection 机会，再走一遍必定抛 "Don't re-use the resultData"，直接把
        // 已经在跑的采集打掉。这里必须原地返回（2026-12-13 真机复现）。
        if (running && projection != null) {
          statusText = "共享中，等待控制端连接"
          return START_NOT_STICKY
        }
        val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, 0)
        val data = if (Build.VERSION.SDK_INT >= 33) {
          intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
        } else {
          @Suppress("DEPRECATION")
          intent.getParcelableExtra(EXTRA_RESULT_DATA)
        }
        startForegroundSafe()
        running = true
        statusText = "正在建立屏幕采集…"
        startCapture(wsUrl, resultCode, data)
        return START_NOT_STICKY
      }
    }
    return START_NOT_STICKY
  }

  private fun startForegroundSafe() {
    val manager = getSystemService(NotificationManager::class.java)
    if (Build.VERSION.SDK_INT >= 26) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "远程控制被控端",
        NotificationManager.IMPORTANCE_LOW,
      ).apply { description = "电脑接管这台手机时显示" }
      manager.createNotificationChannel(channel)
    }
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    val notification: Notification = builder
      .setContentTitle("智汇AI 远程控制")
      .setContentText("这台手机正在被同账号设备接管")
      .setSmallIcon(android.R.drawable.ic_menu_camera)
      .setOngoing(true)
      .build()
    if (Build.VERSION.SDK_INT >= 29) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun startCapture(wsUrl: String, resultCode: Int, data: Intent?) {
    if (data == null) {
      running = false
      statusText = "没有拿到屏幕授权，请重新点一次「允许被控制」"
      stopSelf()
      return
    }
    val manager = getSystemService(MediaProjectionManager::class.java)
    val mp = try {
      manager.getMediaProjection(resultCode, data)
    } catch (e: Throwable) {
      Log.w(TAG, "拿不到 MediaProjection: ${e.message}")
      null
    }
    if (mp == null) {
      running = false
      statusText = "屏幕授权已失效，请重新发起"
      stopSelf()
      return
    }
    projection = mp

    // —— 剪贴板 / 终端 / 文件 / 声音（2026-12-14 补）——
    // 剪贴板：读方向受 Android 10+ 限制（后台读 primaryClip 会拿到空），尽力而为；写方向不受限。
    val clip = ClipboardController(this).apply {
      onText = { text ->
        client?.sendJson(JSONObject().put("type", "clipboard").put("text", text))
      }
      attach()
    }
    clipboard = clip
    val term = TerminalController()
    terminal = term
    val files = FileController(this).apply {
      sendJson = { obj -> client?.sendJson(obj) }
    }
    fileTransfer = files
    val sound = AudioController(mp).apply {
      sendJson = { obj -> client?.sendJson(obj) }
      onError = { message ->
        client?.sendJson(JSONObject().put("type", "audio_error").put("message", message))
      }
    }
    audio = sound

    // 用户在系统弹窗里点「停止」时，整套必须跟着收摊，否则会留下吊销的投影对象
    val callback = object : MediaProjection.Callback() {
      override fun onStop() {
        // 系统状态栏/用户主动停止投屏 = 退出后台常驻
        RemoteHostPrefs.setAutoHostEnabled(this@RemoteHostService, false)
        statusText = "屏幕共享已被系统或用户停止"
        stopSelf()
      }
    }
    projectionCallback = callback
    mp.registerCallback(callback, null)

    val metrics = resources.displayMetrics
    val sw = metrics.widthPixels
    val sh = metrics.heightPixels
    val shortSide = min(sw, sh)
    val scale = if (shortSide > 1080) 1080f / shortSide else 1f
    val encW = ((sw * scale).toInt() / 2) * 2
    val encH = ((sh * scale).toInt() / 2) * 2

    val enc = ScreenEncoder(
      projection = mp,
      width = encW,
      height = encH,
      densityDpi = metrics.densityDpi,
      fps = fps,
      bitrate = bitrate,
      onReady = { codec, avcC ->
        client?.sendReady(codec, avcC)
        statusText = "画面已就绪 ${encW}×${encH}"
      },
      onFrame = { data, key, pts ->
        client?.sendFrame(data, key, pts)
      },
    )
    encoder = enc

    val c = RemoteHostClient(
      wsUrl = wsUrl,
      onStart = {
        // 控制端点了「开始」：编码器起不来就只报状态，不打断服务
        idleHandler.removeCallbacks(idleStop)
        // 控制端切显示器时会重发一条带 monitor 的 start（page.tsx 的 applyMonitor）。
        // Android 的 MediaProjection 只镜像主屏，非主屏的请求如实说不，不假装切成功。
        val wantMonitor = client?.startMonitor ?: 0
        if (wantMonitor != 0) {
          statusText = "Android 只允许共享主屏，已保持主屏画面"
          client?.sendJson(
            JSONObject()
              .put("type", "screen_error")
              .put("message", "Android 系统限制：MediaProjection 只能镜像主屏，无法切到第 ${wantMonitor + 1} 块屏"),
          )
        }
        try {
          // 2026-12-14 真机：采集已在跑（待命态）时新控制端加入，start() 走 resume 分支不会再发
          // ready（avcC/SPS-PPS），新控制端缺 description 只能停在「等待画面」。所以先补发一次。
          val readyResent = enc.resendReady()
          enc.start()
          if (wantMonitor == 0) {
            statusText = if (readyResent) "正在推流" else "正在推流（等待首个关键帧）"
          }
        } catch (e: Throwable) {
          Log.w(TAG, "启动编码失败: ${e.message}")
          statusText = "启动编码失败：${e.message}"
        }
      },
      onStop = {
        // 控制端点「停止观看」只暂停发帧，不拆 VirtualDisplay：同一 MediaProjection
        // 无法二次 createVirtualDisplay，拆了就只能重弹系统授权（2026-12-13 真机）。
        enc.pause()
        statusText = "待命，等待控制端连接"
      },
      onInput = { event ->
        val type = event.optString("type")
        val handled = TouchInjector.instance.handle(event)
        Log.i(TAG, "input type=$type handled=$handled a11y=${TouchInjector.instance.ready}")
        if (!handled) {
          statusText = when (type) {
            "text", "key" -> "没找到焦点输入框，或这里是密码框（密码与组合键不注入）"
            else -> "收到暂不支持的输入类型"
          }
        }
      },
      onState = { text -> statusText = text },
      onMonitorsGet = { reportMonitors() },
      // 控制端走掉/网络断掉后没人看：屏幕采集不能一直跑（白耗电 + 状态栏常亮），
      // 但也不能立刻拆 —— 拆 VirtualDisplay 就得重弹系统授权。折中是暂停采集发帧、
      // 保持待命；非后台常驻模式空闲 30 分钟没人连才真正收摊（2026-12-13 真机：断了再连必然黑屏）。
      // 2026-12-21：用户开启「后台常驻」后不再空闲收摊，保持永久待命，电脑随时可连。
      onDisconnect = {
        enc.pause()
        statusText = if (RemoteHostPrefs.isAutoHostEnabled(this@RemoteHostService)) {
          "待命，后台常驻等待控制端连接"
        } else {
          "待命，等待控制端连接"
        }
        idleHandler.removeCallbacks(idleStop)
        if (!RemoteHostPrefs.isAutoHostEnabled(this@RemoteHostService)) {
          idleHandler.postDelayed(idleStop, IDLE_STOP_MS)
        }
      },
      // 断线自动重连成功：控制端要重拿 avcC 才解得出画，采集同步恢复（2026-12-13）。
      onReconnected = {
        idleHandler.removeCallbacks(idleStop)
        val resent = enc.resendReady()
        try {
          enc.start()
        } catch (e: Throwable) {
          Log.w(TAG, "重连后恢复编码失败: ${e.message}")
        }
        statusText = if (resent) "已重连，画面已就绪" else "已重连，等待画面就绪"
      },
      // —— 剪贴板 / 终端 / 文件 / 声音（2026-12-14 补）——
      onClipboardWatch = { on -> clip.watch(on) },
      onClipboardSet = { text ->
        val ok = clip.write(text)
        client?.sendJson(JSONObject().put("type", "clipboard_ack").put("ok", ok))
      },
      onTermRun = { cmd -> term.run(cmd) { result -> client?.sendJson(result) } },
      onFileBegin = { id, name, size -> files.begin(id, name, size) },
      onFileChunk = { id, b64 -> files.chunk(id, b64) },
      onFileEnd = { id -> files.finish(id) },
      onFileGet = { id, path -> files.get(id, path) },
      onAudioStart = { sound.start() },
      onAudioStop = { sound.stop() },
    )
    client = c
    c.connect()
  }

  /**
   * 回报本机显示器列表（2026-12-14 补）。
   *
   * Web 控制端「会话面板」按这份列表画显示器按钮（`{type:'monitors', list:[{index,width,height,left,top}]}`）。
   * 以前被控端不认这条消息，面板永远停在「被控端还没回显示器列表（旧版被控端只有主屏）」。
   *
   * 三条如实原则：
   *  1. 用 DisplayManager 枚举真实显示屏，不编造数量；
   *  2. 排除自己建的镜像 VirtualDisplay（`mirrorDisplayId`），否则会出现「第 2 块屏是它自己」的递归；
   *  3. 只报「看得见、有尺寸」的屏：手机会始终只有 1 块内置屏，外接 HDMI/投屏时才会多出来，
   *     这种设备上多出来的那块同样报上去，让控制端知道存在，但切换由 onStart 里的系统限制说明兜住。
   */
  private fun reportMonitors() {
    val list = JSONArray()
    try {
      val dm = getSystemService(DisplayManager::class.java)
      val selfId = encoder?.mirrorDisplayId ?: -1
      var index = 0
      for (d in dm?.displays.orEmpty()) {
        if (d == null) continue
        if (d.displayId == selfId) continue
        // 只收「开着或本来就该有」的屏：关掉的副屏报上去只会让用户点出黑画面
        if (d.displayId != Display.DEFAULT_DISPLAY && d.state != Display.STATE_ON) continue
        val size = Point()
        try {
          @Suppress("DEPRECATION")
          d.getRealSize(size)
        } catch (_: Throwable) {
          continue
        }
        if (size.x <= 0 || size.y <= 0) continue
        list.put(
          JSONObject()
            .put("index", index)
            .put("width", size.x)
            .put("height", size.y)
            .put("left", 0)
            .put("top", 0),
        )
        index += 1
      }
    } catch (e: Throwable) {
      Log.w(TAG, "枚举显示器失败: ${e.message}")
    }
    Log.i(TAG, "report monitors count=${list.length()}")
    client?.sendJson(JSONObject().put("type", "monitors").put("list", list))
  }

  override fun onDestroy() {
    running = false
    idleHandler.removeCallbacks(idleStop)
    try {
      client?.close()
    } catch (_: Throwable) {
    }
    client = null
    try {
      encoder?.stop()
    } catch (_: Throwable) {
    }
    encoder = null
    try {
      audio?.stop()
    } catch (_: Throwable) {
    }
    audio = null
    try {
      clipboard?.detach()
    } catch (_: Throwable) {
    }
    clipboard = null
    terminal = null
    fileTransfer = null
    try {
      projectionCallback?.let { projection?.unregisterCallback(it) }
      projection?.stop()
    } catch (_: Throwable) {
    }
    projection = null
    projectionCallback = null
    instance = null
    try {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } catch (_: Throwable) {
    }
    super.onDestroy()
  }

  companion object {
    const val ACTION_START = "__PACKAGE__.remotehost.START"
    const val ACTION_STOP = "__PACKAGE__.remotehost.STOP"
    const val EXTRA_WS_URL = "wsUrl"
    const val EXTRA_RESULT_CODE = "resultCode"
    const val EXTRA_RESULT_DATA = "resultData"
    private const val CHANNEL_ID = "ihui-remote-host"
    private const val NOTIFICATION_ID = 4201
    /** 控制端断开后保留待命多久（毫秒）：30 分钟。 */
    private const val IDLE_STOP_MS = 30L * 60L * 1000L
    private const val TAG = "IhuiRemoteHost"

    @Volatile var running = false
    @Volatile var statusText = ""
    @Volatile var instance: RemoteHostService? = null

    var fps = 60
    var bitrate = 8_000_000

    fun stop(context: Context) {
      // 直接 stopService：onDestroy 一定会跑到，projection.stop() 才有保障。
      // 不用 startService(ACTION_STOP)——Android 8+ 后台起服务会抛异常被吞掉，
      // 停止请求静默失败、屏幕共享一直挂着只能 force-stop 才清（2026-12-11 实测）。
      val intent = Intent(context, RemoteHostService::class.java).setAction(ACTION_STOP)
      try {
        context.stopService(intent)
      } catch (_: Throwable) {
      }
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
