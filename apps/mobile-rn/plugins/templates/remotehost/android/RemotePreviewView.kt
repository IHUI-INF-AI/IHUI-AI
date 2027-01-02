// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
package __PACKAGE__.remotehost

import android.content.Context
import android.graphics.PixelFormat
import android.graphics.SurfaceTexture
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.media.MediaFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.Process
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import android.view.MotionEvent
import android.view.Surface
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.TextureView
import android.view.View
import android.widget.FrameLayout
import org.json.JSONArray
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import com.oney.WebRTCModule.WebRTCModule
import org.webrtc.PeerConnectionFactory
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.util.ArrayDeque
import java.util.concurrent.TimeUnit

/**
 * 手机端远控总览页的实时预览小窗（Android 原生，2026-12-21）。
 *
 * 走与 web 控制端完全相同的 AVCC 帧协议：
 *   ws URL（role=viewer, deviceId=...）→ 发 start（60fps / 640 宽 / 2.5Mbps / avcc）
 *   → 收 ready（avcC 配置）→ 收二进制帧（9 字节头 + AVCC 负载）→ MediaCodec 硬解到 TextureView。
 *
 * 60fps 的关键：解码在独立线程上持续跑、输入队列留足 4 秒缓冲吸收公网隧道的突发抖动（与 Web 端一致），
 * 只有真正持续积压时才丢到最近的关键帧；输出直接渲染到 Surface，不经过 JS 桥，也不依赖 WebView。
 * （2026-12-21 修：此前队列上限仅 3 帧且一溢出就丢到下一个关键帧，而编码每秒才一个关键帧，
 * 轻微抖动就会把实际画面压成 1fps 个位数。）
 */
class RemotePreviewView(private val reactCtx: ReactContext) :
  FrameLayout(reactCtx), TextureView.SurfaceTextureListener, SurfaceHolder.Callback {

  companion object {
    private const val TAG = "IHUIRemotePreview"
    private const val TARGET_FPS = 60
    // 原生远控支持 90 帧：手机屏幕支持的刷新率含 90Hz 时自动以 90 帧运行（60Hz 屏回落 60 帧）。
    private const val MAX_STREAM_FPS = 90
    private const val PREVIEW_WIDTH = 640
    private const val PREVIEW_BITRATE_MBPS = 2.5
    private const val FALLBACK_WIDTH = 1280
    private const val FALLBACK_HEIGHT = 720
    private const val MAX_QUEUE_FRAMES = 240
    // 低延迟队列水位（对齐开源串流的最小缓冲思路）：积压超过 6 帧（约 100ms）就只解码不上屏，
    // 压回 1 帧（约 17ms）再显示；不再允许 18 帧（300ms）旧画面挂在队列里拖慢操作响应。
    private const val LATENCY_HIGH_FRAMES = 6
    private const val LATENCY_LOW_FRAMES = 1
    // 端到端 pong RTT 连续 3 次（约 6 秒）高于 600ms 判定传输通道僵死/严重积压：
    // 典型场景是 Wi-Fi↔5G 切换后旧 TCP 连接半死或中继缓冲积压，帧仍在慢慢到达所以卡流看门狗不会触发，
    // 但画面会一直落后 1 秒。主动换一条干净连接，由共享屏按退避重新取票重连。
    private const val HIGH_LATENCY_RECONNECT_MS = 600
    private const val HIGH_LATENCY_RECONNECT_STREAK = 3

    private val http: OkHttpClient by lazy {
      OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        // 公网中继拥塞/边缘预热时 pong 可能排在视频帧后十几秒，15 秒会误杀健康流并触发重连；
        // 放宽到 30 秒，同时仍能兜底发现真正僵死的连接（流中断另有 10 秒卡流看门狗）。
        .pingInterval(30, TimeUnit.SECONDS)
        .build()
    }
  }

  private data class Frame(
    val payload: ByteArray,
    val offset: Int,
    val key: Boolean,
    val ptsUs: Long,
  )

  private val main = Handler(Looper.getMainLooper())
  // 列表预览/小窗继续用 TextureView（可随列表滚动、圆角裁剪正常）；
  // 全屏原生远控（interactive=true）切到 SurfaceView：画面由 SurfaceFlinger 硬件合成层直接送屏，
  // 绕过 TextureView 的额外 GPU 纹理拷贝与合成缓冲池（2027-01-02 真机日志 BufferPoolAccessor 8/9 used、
  // hwcomposer fps 跌到 1.99 的背压根源），降低缓冲占用与显示延迟。
  private val texture = TextureView(reactCtx)
  private val surfaceView = SurfaceView(reactCtx)
  private var usingSurfaceView = false
  private var textureSurface: Surface? = null
  private var surfaceViewSurface: Surface? = null

  private val lock = Object()
  private val queue = ArrayDeque<Frame>()
  private var decodeRunning = false
  private var decodeThread: Thread? = null
  private var surface: Surface? = null
  // 旧 Surface 不能在主线程直接 release：解码线程可能仍持有以它配置的 MediaCodec。
  // 销毁/替换时先入队，由解码线程先停掉 codec 再释放，避免原生层访问已释放 Surface 闪退。
  private val staleSurfaces = ArrayList<Surface>()
  private var surfaceReady = false
  private var surfaceSerial = 0L
  private var cfgSps: ByteArray? = null
  private var cfgPps: ByteArray? = null
  private var cfgW = 0
  private var cfgH = 0
  private var cfgSerial = 0L
  private var dropUntilKey = true
  private var nextPtsUs = 0L
  private var decodeEpoch = 0L

  @Volatile private var wsUrl = ""
  @Volatile private var active = false
  @Volatile private var connectionGen = 0
  @Volatile private var ws: WebSocket? = null

  // —— P2P 直连通道（2027-01-02）：中继必须绕服务器两个来回，公网物理下限就是 48ms 左右；
  // 网页端已有 WebRTC 打洞直连，手机原生此前只走 WS 中继。这里复用 App 已打包的
  // react-native-webrtc 原生库（不新建工厂）建立 DataChannel，直连成功就切帧/输入/RTT
  // 到 UDP，失败静默回落中继。p2pLink 用于 HUD 显示「直连 / 中继」。 ——
  @Volatile private var p2pLink = "relay"
  @Volatile private var lastEmittedLink = ""
  @Volatile private var p2pInstance: RemoteP2P? = null
  private val webRtcFactory: PeerConnectionFactory? by lazy { resolveWebRtcFactory() }
  private val p2pCallback = object : RemoteP2P.Callback {
    override fun onP2POffer(nonce: String, sdp: String, fast: Boolean) {
      val sock = ws ?: return
      try {
        val json = JSONObject()
          .put("type", "p2p_offer")
          .put("nonce", nonce)
          .put("sdp", sdp)
        if (fast) json.put("fast", true)
        sock.send(json.toString())
        Log.i(TAG, "p2p offer sent fast=$fast nonce=${nonce.take(8)}")
      } catch (e: Throwable) {
        Log.w(TAG, "p2p offer send failed: ${e.message}")
      }
    }

    override fun onP2PState(state: String, detail: String) {
      if (state == "p2p") {
        p2pLink = "p2p"
        Log.i(TAG, "p2p link up detail=$detail")
        main.post {
          val sock = ws ?: return@post
          if (p2pLink != "p2p") return@post
          lastLatencyMs = -1
          latencySeq += 1
          highLatencyStreak = 0
          val now = SystemClock.elapsedRealtime()
          synchronized(lock) {
            queue.clear()
            dropUntilKey = true
            nextPtsUs = 0L
            rxLastFrameAtMs = 0L
            rxMaxGapMs = 0L
            rxFramesInWindow = 0
            lastRenderedAt = now
            lastKeyframeReqAt = 0L
            stallRecoveryAt = 0L
            lock.notifyAll()
          }
          try {
            sendStart(sock, true)
          } catch (_: Throwable) {
          }
          requestKeyframeFromAnyThread(0L)
          emit(lastState.ifEmpty { "streaming" }, lastFps.coerceAtLeast(0), true)
        }
      } else if (state == "relay") {
        val wasP2p = p2pLink == "p2p"
        p2pLink = "relay"
        if (!wasP2p) return
        Log.i(TAG, "p2p fallback to relay: $detail")
        main.post {
          if (p2pLink == "p2p") return@post
          val sock = ws ?: return@post
          lastLatencyMs = -1
          latencySeq += 1
          highLatencyStreak = 0
          val now = SystemClock.elapsedRealtime()
          synchronized(lock) {
            queue.clear()
            dropUntilKey = true
            nextPtsUs = 0L
            rxLastFrameAtMs = 0L
            rxMaxGapMs = 0L
            rxFramesInWindow = 0
            lastRenderedAt = now
            lastKeyframeReqAt = 0L
            stallRecoveryAt = 0L
            lock.notifyAll()
          }
          try {
            sendStart(sock, true)
          } catch (_: Throwable) {
          }
          requestKeyframeFromAnyThread(0L)
          emit(lastState.ifEmpty { "streaming" }, lastFps.coerceAtLeast(0), true)
          main.removeCallbacks(pingTick)
          main.postDelayed(pingTick, 1_500)
        }
      }
    }

    override fun onP2PVideo(payload: ByteArray) {
      lastInboundAt = SystemClock.elapsedRealtime()
      handleBinary(ByteString.of(*payload))
    }

    override fun onP2PFrameGap(missing: Int) {
      // 无序不可靠通道丢片时立即补要 IDR（优先走 P2P input 通道直达被控端），
      // 避免丢参考帧后花屏一直拖到 4 秒一次的帧内刷新周期；1 秒最多补一次，防止连续丢包放大 IDR 突发。
      requestKeyframeFromAnyThread(1_000L)
    }

    override fun onP2PPong(rttMs: Int) {
      if (p2pLink != "p2p") return
      lastLatencyMs = rttMs
      latencySeq += 1
      highLatencyStreak = 0
      if (!streamErrored) {
        main.post { emit(lastState.ifEmpty { "streaming" }, lastFps.coerceAtLeast(0), true) }
      }
    }
  }

  // —— 全屏原生远控扩展（2026-12-31）：与预览同一解码/WS 管线，只多开交互与画质参数 ——
  // interactive=true 时接管触摸事件、发 input 事件、按画质参数发送 start；false 保持原预览行为。
  @Volatile private var interactive = false
  @Volatile private var streamWidth = PREVIEW_WIDTH
  @Volatile private var streamBitrateMbps = PREVIEW_BITRATE_MBPS
  @Volatile private var streamFps = TARGET_FPS
  @Volatile private var streamMonitor = 0
  // 本连接最近一次成功发出的 start 参数：用于区分「纯码率变化」（原地换编码器，不清解码队列）
  // 与「分辨率/帧率/显示器/交互模式变化」（需要重建管线并等待新 ready）。全部在 sendStart/重置处同步更新。
  private var lastSentFps = -1
  private var lastSentWidth = -1
  private var lastSentMonitor = -1
  private var lastSentInteractive = false
  private var lastSentBitrateMbps = -1.0
  @Volatile private var lastSentViewHeight = -1
  // 原生视图短边像素（横竖屏都是 720 这类屏幕短边）：传给被控端收紧编码高度，
  // 避免手机 720p 屏白白编解码 1080p 再缩回 720p 显示。
  @Volatile private var viewShortSide = 0
  @Volatile private var touchMode = "direct"
  @Volatile private var lastLatencyMs = -1
  @Volatile private var latencySeq = 0
  @Volatile private var highLatencyStreak = 0
  @Volatile private var highRefreshChecked = false
  @Volatile private var highRefreshOk = false
  // 切档/等被控端重建管线、被控端离线期间为 true：旧解码线程每秒的 streaming(0) 不能把
  // 共享屏刚设的 waiting 又翻回 streaming（否则 HUD 冻帧冒充已连接、ABR 预热也被提前启动）。
  @Volatile private var awaitingReady = false
  // 已连上被控端 WS，但对方还没有发 ready（冷启动导入媒体库实测 15~31 秒，满负载可达 35 秒）：
  // 等 ready 的宽限必须覆盖冷启动，只有 ready 已到却迟迟没有首帧时才用较短的首帧超时。
  @Volatile private var hostOffline = false
  @Volatile private var readyConfigured = false
  // 同一套 SPS/PPS 的重复 ready（例如服务端补发 start）不清 codec，靠这个标志让首帧上屏时
  // 立即补发 streaming，不用等下一次整秒帧率上报。
  @Volatile private var pendingStreamingSignal = false
  // 视图从窗口摘掉（导航离屏/组件卸载）只断连接，不把用户期望的 active 改掉；重新挂回仍按 active 恢复。
  @Volatile private var attached = false
  // OkHttp 回调可能早于主线程把 ws=socket 落盘：记录本代连接是否已经终止，避免死 socket 覆盖 ws 字段。
  @Volatile private var terminalGen = 0

  // 视频在容器里的实际绘制矩形：等比居中（contain），用于触摸归一化到被控端 0..1 坐标
  private var videoLeft = 0f
  private var videoTop = 0f
  private var videoRight = 0f
  private var videoBottom = 0f

  // 触摸手势（对齐 web use-remote-gestures 的 direct/trackpad/vpointer 三模式核心行为）
  private var touchStartX = 0f
  private var touchStartY = 0f
  private var touchLastY = 0f
  private var touchDownAt = 0L
  private var touchMoved = false
  private var touchHolding = false
  private var touchMaxPointers = 1
  private var pointerNormX = 0.5f
  private var pointerNormY = 0.5f
  private var scrollAccum = 0f
  private var twoStartAt = 0L
  private var twoStartCenterY = 0f
  private var twoLastCenterY = 0f
  private var twoMoved = false
  private var twoScrollAccum = 0f
  private var lastTouchUpAt = 0L
  private val holdRunnable = Runnable {
    if (interactive && !touchMoved && touchMaxPointers == 1) {
      touchHolding = true
      sendInput(JSONObject().put("type", "mouse_move").put("x", pointerNormX.toDouble()).put("y", pointerNormY.toDouble()))
      sendInput(JSONObject().put("type", "mouse_button").put("button", "left").put("down", true))
    }
  }

  private val touchSlopPx: Float by lazy { 6f * resources.displayMetrics.density }
  private val scrollStepPx: Float by lazy { 26f * resources.displayMetrics.density }
  private val twoFingerSlopPx: Float by lazy { 10f * resources.displayMetrics.density }

  // 卡流看门狗（2026-12-22，2027-01-01 公网中继恢复改造）：被控端停发/代理丢帧/解码线程卡死时 WS 不会报错，
  // 旧画面会一直冻在最后一帧。以「解码上屏时间」而非收包时间为准，网络照常来包但解码不出画面也能识别。
  // 广域网 2~3 秒突发停顿并不代表连接已死：超过 2.5 秒没上屏先向
  // 被控端请求强制关键帧原地恢复（与 Web 端 use-remote-video-receiver 同一协议），只有持续 10 秒仍无帧
  // 才上报 error 让 JS 重新取票重连，避免一次短暂拥塞就拆掉 WS 与解码器。
  @Volatile private var lastRenderedAt = 0L
  @Volatile private var readyAtMs = 0L
  @Volatile private var stallReported = false
  // 看门狗已经上报 error 后，每秒 0 帧统计必须闭嘴：否则共享屏刚排上的重连定时器
  // 会被下一条 streaming(0fps) 当成「画面晚到已恢复」取消，冻结画面永远不重连。
  @Volatile private var streamErrored = false
  @Volatile private var stallRecoveryAt = 0L
  @Volatile private var lastKeyframeReqAt = 0L
  private val keyframeReqLock = Any()
  private val STALL_KEYFRAME_AFTER_MS = 2500L
  private val STALL_RECONNECT_AFTER_MS = 10000L
  private val KEYFRAME_REQ_INTERVAL_MS = 1000L
  // 等关键帧期间每来一帧非关键帧就补一次请求（250ms 节流，与 Web 端一致）：
  // 被控端 keepalive 管线重连后不重建，只补发 ready；若只等约 4 秒一次的周期 IDR，重连后要黑屏几秒。
  private val WAIT_KEYFRAME_REQ_INTERVAL_MS = 250L
  // 被控端冷启动要先导入媒体大库再回 ready（满负载实测可达 31~35 秒）：8 秒就报错会让控制端
  // 发 stop 掐掉正在导入的管线，重连又从零冷启动，陷入永远起不来。ready 到的宽限 45 秒；
  // ready 已下发却一直没有首帧超过 12 秒才重连（此时被控端自己的 12 秒看门狗也会自愈）。
  private val READY_TIMEOUT_MS = 45000L
  private val FIRST_FRAME_TIMEOUT_MS = 12000L
  private val CONNECT_TIMEOUT_MS = 12000L
  // 电脑离线时服务端每 15 秒发一条 keepalive：45 秒一条都没到说明链路已静默断开，
  // 不能因为「电脑离线不跑 ready 超时」就一直挂在等待页，要报错让共享屏重新取票重连。
  private val OFFLINE_LINK_TIMEOUT_MS = 45000L
  @Volatile private var wsOpened = false
  @Volatile private var lastInboundAt = 0L
  // 收包节奏诊断（受 lock 保护）：区分「链路/中继到包缺口」与「解码器或本机停顿」。
  private var rxFramesInWindow = 0
  private var rxLastFrameAtMs = 0L
  private var rxMaxGapMs = 0L

  private var lastState = ""
  private var lastFps = -1

  // 原生预览是纯下行流：OkHttp/WS 协议级 ping 不被 Cloudflare 当作数据帧，
  // 约 100 秒就会被断开。每 10 秒补一条应用层文本保活并由服务端回执。
  private val keepaliveTick = object : Runnable {
    override fun run() {
      val gen = connectionGen
      val sock = ws
      if (!active || sock == null || gen != connectionGen) return
      try {
        sock.send("{\"type\":\"viewer_keepalive\",\"t\":${System.currentTimeMillis()}}")
      } catch (_: Throwable) {
        // 单次发送失败不能把保活定时器停掉：链路恢复后要继续发，真断了交给看门狗重连。
        if (active && gen == connectionGen) main.postDelayed(this, 10_000)
        return
      }
      main.postDelayed(this, 10_000)
    }
  }

  // 交互远控每 2 秒 ping 一次由被控端回 pong，换算成面板显示的往返延迟；
  // P2P 直连时改由 DataChannel 自带探针测真实 UDP 往返，不再发这条中继 ping。
  private val pingTick = object : Runnable {
    override fun run() {
      val gen = connectionGen
      val sock = ws
      if (!active || !interactive || sock == null || gen != connectionGen) return
      if (p2pLink == "p2p") {
        main.postDelayed(this, 2_000)
        return
      }
      val now = SystemClock.elapsedRealtime()
      try {
        sock.send("{\"type\":\"ping\",\"t\":$now}")
      } catch (_: Throwable) {
        if (active && gen == connectionGen) main.postDelayed(this, 2_000)
        return
      }
      main.postDelayed(this, 2_000)
    }
  }

  /**
   * 进入等待被控端 ready 的统一入口：清掉旧管线残留帧、重置看门狗宽限并如实上报等待态。
   * 切档重建、被控端重启接管（paired/host_online）、电脑离线都用同一套，避免旧帧/旧时间戳在
   * 等待期间触发看门狗误重连，或每秒 streaming(0) 把等待态翻回已连接。
   */
  private fun beginAwaitingReady() {
    awaitingReady = true
    readyConfigured = false
    synchronized(lock) {
      queue.clear()
      dropUntilKey = true
      nextPtsUs = 0L
      lastRenderedAt = 0L
      readyAtMs = SystemClock.elapsedRealtime()
      stallReported = false
      stallRecoveryAt = 0L
      lastKeyframeReqAt = 0L
      lock.notifyAll()
    }
    emitFromAny("waiting", 0)
  }

  /** 被控端重新上线/重连接管时刷新等待宽限，但保留已排队的帧与解码配置，避免已到达的 ready/首帧被清掉。 */
  private fun refreshAwaitingReadyGrace() {
    synchronized(lock) {
      readyAtMs = SystemClock.elapsedRealtime()
      stallReported = false
      stallRecoveryAt = 0L
      lock.notifyAll()
    }
  }

  /** 卡流处理唯一判据（主线程看门狗与解码线程共用）：先请求关键帧原地恢复，超时才报错重连。 */
  @Synchronized
  private fun checkFrameStall(now: Long) {
    if (stallReported) return
    // 电脑明确离线时不跑 ready 超时，改为用服务端 15 秒 keepalive 判链路生死：
    // 45 秒没有任何入站消息说明手机网络/代理已静默断开，必须报错重连，不能无限停在等待页。
    if (hostOffline) {
      val seen = lastInboundAt
      if (seen > 0L && now - seen > OFFLINE_LINK_TIMEOUT_MS) {
        stallReported = true
        streamErrored = true
        Log.w(TAG, "preview offline link timed out: no server keepalive for ${now - seen}ms")
        emitFromAny("error", 0)
      }
      return
    }
    val last = lastRenderedAt
    val ref = if (last > 0L) last else readyAtMs
    if (ref <= 0L) return
    val idle = now - ref
    if (last <= 0L) {
      // 等 ready/首帧期间同样先索要 IDR 原地恢复（250ms 补要由收包侧负责、这里每秒一次兜底）。
      if (idle > STALL_KEYFRAME_AFTER_MS) {
        if (stallRecoveryAt == 0L) {
          stallRecoveryAt = now
          Log.w(TAG, "preview waiting first frame for ${idle}ms, requesting keyframe")
        }
        requestKeyframeFromAnyThread(KEYFRAME_REQ_INTERVAL_MS)
      }
      val timeout = if (readyConfigured) FIRST_FRAME_TIMEOUT_MS else READY_TIMEOUT_MS
      if (idle > timeout) {
        stallReported = true
        streamErrored = true
        if (readyConfigured) {
          Log.w(TAG, "preview first frame timeout: ready but no frames for ${idle}ms")
        } else {
          Log.w(TAG, "preview ready timeout: host not ready for ${idle}ms")
        }
        emitFromAny("error", 0)
      }
      return
    }
    if (idle <= STALL_KEYFRAME_AFTER_MS) return
    if (stallRecoveryAt == 0L) {
      stallRecoveryAt = now
      Log.w(TAG, "preview stalled: no frames for ${idle}ms, requesting keyframe")
    }
    requestKeyframeFromAnyThread(KEYFRAME_REQ_INTERVAL_MS)
    if (idle > STALL_RECONNECT_AFTER_MS) {
      stallReported = true
      streamErrored = true
      Log.w(TAG, "preview stalled: keyframe recovery timed out after ${idle}ms")
      emitFromAny("error", 0)
    }
  }

  /** 向被控端索要下一帧 IDR，节流跨主线程/解码线程/WS 线程安全；发送失败留给看门狗/重连兜底。 */
  private fun requestKeyframeFromAnyThread(minIntervalMs: Long): Boolean {
    val now = SystemClock.elapsedRealtime()
    synchronized(keyframeReqLock) {
      if (lastKeyframeReqAt > 0L && now - lastKeyframeReqAt < minIntervalMs) return false
      lastKeyframeReqAt = now
    }
    // P2P 直连时关键帧请求走 input DataChannel 直达被控端，省掉绕服务器一圈（约 50ms 中继延迟）。
    if (p2pLink == "p2p") {
      val engine = p2pInstance
      if (engine != null) {
        try {
          if (engine.sendInput(JSONObject().put("type", "__keyframe_req"))) return true
        } catch (_: Throwable) {
          // 回落 WS 请求
        }
      }
    }
    val sock = ws ?: return false
    try {
      sock.send("{\"type\":\"keyframe_req\"}")
      return true
    } catch (_: Throwable) {
      return false
    }
  }

  // 交互远控独立卡流看门狗：解码线程若卡在 MediaCodec 里，也不能让旧画面一直冻住不重连。
  private val stallTick = object : Runnable {
    override fun run() {
      val gen = connectionGen
      if (!active || !interactive || ws == null || gen != connectionGen) return
      checkFrameStall(SystemClock.elapsedRealtime())
      main.postDelayed(this, 1_000)
    }
  }

  // WebSocket 握手看门狗：TCP/TLS 或升级响应被弱网黑洞时 OkHttp 可能迟迟不回调，
  // 不能一直停在「正在连接」；超过 12 秒仍未 onOpen 就按连接错误交给共享屏重连/降码率。
  private val connectTimeoutTick = object : Runnable {
    override fun run() {
      if (wsOpened || ws == null) return
      Log.w(TAG, "preview websocket connect timeout")
      val dead = ws
      disconnect(false)
      try {
        dead?.cancel()
      } catch (_: Throwable) {
        // 已经取消
      }
      if (active) emitFromAny("error", 0) else emitFromAny("idle", 0)
    }
  }

  // 画质/帧率/显示器一组参数通常同帧变化：合并 160ms 再向被控端补一条 start。
  // 纯码率变化（ABR 降档/抬档）走原地换编码器：不清解码队列、不进入等待态、不重置看门狗宽限，
  // 只有分辨率/帧率/显示器/交互模式变化才 beginAwaitingReady + rebuild。
  private val restartTick = Runnable {
    val sock = ws
    if (!interactive || !active || sock == null || !wsOpened) return@Runnable
    val sentFps: Int
    val sentWidth: Int
    val sentMonitor: Int
    val sentInteractive: Boolean
    val sentBitrate: Double
    val sentViewHeight: Int
    synchronized(this) {
      sentFps = lastSentFps
      sentWidth = lastSentWidth
      sentMonitor = lastSentMonitor
      sentInteractive = lastSentInteractive
      sentBitrate = lastSentBitrateMbps
      sentViewHeight = lastSentViewHeight
    }
    // 本连接 onOpen 还没发出首条 start：交给 onOpen 用最新参数发，不能再清队列/重置等待。
    if (sentFps < 0) return@Runnable
    val sameShape = sentFps == effectiveStreamFps() && sentWidth == streamWidth &&
      sentMonitor == streamMonitor && sentInteractive == interactive &&
      sentViewHeight == currentViewHeight()
    val bitrateChanged = sentBitrate > 0.0 && kotlin.math.abs(sentBitrate - streamBitrateMbps) > 0.001
    if (!sameShape) {
      beginAwaitingReady()
      sendStart(sock, true)
    } else if (bitrateChanged) {
      if (readyConfigured && !awaitingReady && !hostOffline) {
        Log.i(TAG, "in-place bitrate switch ${sentBitrate}Mbps -> ${streamBitrateMbps}Mbps")
        sendStart(sock, true)
      } else {
        // 还在等 ready/离线恢复中：只把新码率带给被控端，不重置等待计时，也不清已排队的帧。
        sendStart(sock, true)
      }
    }
  }

  init {
    setBackgroundColor(0xFF0B0D12.toInt())
    texture.surfaceTextureListener = this
    addView(texture, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    surfaceView.holder.setFormat(PixelFormat.OPAQUE)
    surfaceView.holder.addCallback(this)
    surfaceView.visibility = View.GONE
    addView(surfaceView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  fun setPreviewUrl(url: String?) {
    val next = url?.trim().orEmpty()
    if (next == wsUrl) return
    wsUrl = next
    if (active && attached) {
      // 换票据/重试不向被控端发 stop：旧 WS 关闭后服务端会通知 viewer_left 并留 15 秒宽限，
      // 新连接很快挂回同一房间时取消停流并沿用已热好的采集/编码管线，避免每次重试都冷启动。
      disconnect(false)
      if (wsUrl.isNotEmpty()) connect()
    }
  }

  fun setActive(value: Boolean) {
    if (active == value) return
    active = value
    // 预览/全屏远控激活时保持屏幕常亮：否则 10 分钟系统息屏会直接掐断 WebSocket/解码。
    keepScreenOn = value
    if (value) {
      if (wsUrl.isNotEmpty() && attached) {
        disconnect(false)
        connect()
      }
    } else {
      // 用户主动退出/页面失焦才立刻通知被控端停流，及时释放被控端 GPU 与采集。
      disconnect(true)
    }
  }

  fun setInteractive(value: Boolean) {
    if (interactive == value) return
    interactive = value
    isClickable = value
    isFocusable = value
    usingSurfaceView = value
    main.post {
      syncSurfaceViews()
      requestLayout()
      applyVideoLayout()
    }
    if (value) {
      scheduleRestart()
      maybeStartP2P()
    } else {
      stopP2P()
      p2pLink = "relay"
    }
  }

  /** 全屏远控用 SurfaceView、其余场景用 TextureView；切换时旧表面由统一生命周期回调安全释放。 */
  private fun syncSurfaceViews() {
    if (usingSurfaceView) {
      if (texture.visibility != View.GONE) texture.visibility = View.GONE
      if (surfaceView.visibility != View.VISIBLE) surfaceView.visibility = View.VISIBLE
    } else {
      if (surfaceView.visibility != View.GONE) surfaceView.visibility = View.GONE
      if (texture.visibility != View.VISIBLE) texture.visibility = View.VISIBLE
    }
  }

  fun setStreamWidth(value: Int) {
    val next = value.coerceAtLeast(0)
    if (streamWidth == next) return
    streamWidth = next
    scheduleRestart()
  }

  fun setStreamBitrateMbps(value: Double) {
    val next = if (value > 0) value else PREVIEW_BITRATE_MBPS
    if (streamBitrateMbps == next) return
    streamBitrateMbps = next
    Log.i(TAG, "adaptive bitrate -> ${next}Mbps")
    scheduleRestart()
  }

  fun setStreamFps(value: Int) {
    val next = value.coerceIn(15, MAX_STREAM_FPS)
    if (streamFps == next) return
    streamFps = next
    scheduleRestart()
  }

  /** 手机屏幕是否支持 90Hz 刷新：只支持 60Hz 的机型自动按 60 帧起流，不空转 90 帧。 */
  private fun supportsHighRefresh(): Boolean {
    if (highRefreshChecked) return highRefreshOk
    var ok = false
    try {
      val d = display ?: if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) reactCtx.display else null
      if (d != null) {
        for (m in d.supportedModes) {
          if (m.refreshRate >= 89f) {
            ok = true
            break
          }
        }
      }
    } catch (_: Throwable) {
      ok = false
    }
    highRefreshOk = ok
    highRefreshChecked = true
    return ok
  }

  /** 实际生效的目标帧率：全屏交互模式优先 90 帧，屏幕不支持则回落 60；预览小窗固定 60。 */
  private fun effectiveStreamFps(): Int {
    val requested = streamFps.coerceIn(15, MAX_STREAM_FPS)
    if (!interactive) return TARGET_FPS
    return if (requested > TARGET_FPS && !supportsHighRefresh()) TARGET_FPS else requested
  }

  fun setStreamMonitor(value: Int) {
    val next = value.coerceAtLeast(0)
    if (streamMonitor == next) return
    streamMonitor = next
    scheduleRestart()
  }

  fun setTouchModeProp(mode: String?) {
    val next = when (mode) {
      "trackpad", "vpointer" -> mode
      else -> "direct"
    }
    touchMode = next
  }

  private fun scheduleRestart() {
    if (!interactive) return
    main.removeCallbacks(restartTick)
    main.postDelayed(restartTick, 160)
  }

  /** JS 侧发送批量命令：数组每项 {type:'input'|'send'|'restart'|'disconnect', ...}。 */
  fun handleCommand(raw: String?) {
    val text = raw?.trim().orEmpty()
    if (text.isEmpty()) return
    try {
      if (text.startsWith("[")) {
        val arr = JSONArray(text)
        for (i in 0 until arr.length()) {
          val item = arr.optJSONObject(i) ?: continue
          handleCommandObject(item)
        }
      } else {
        handleCommandObject(JSONObject(text))
      }
    } catch (e: Throwable) {
      Log.w(TAG, "invalid control command: ${e.message}")
    }
  }

  private fun handleCommandObject(msg: JSONObject) {
    when (msg.optString("type")) {
      "input" -> msg.optJSONObject("event")?.let { sendInput(it) }
      "send" -> msg.optJSONObject("message")?.let { sendRaw(it) }
      "restart" -> ws?.let { beginAwaitingReady(); sendStart(it, true) }
      "disconnect" -> disconnect(true)
      "batch" -> {
        val ops = msg.optJSONArray("ops") ?: return
        for (i in 0 until ops.length()) {
          ops.optJSONObject(i)?.let { handleCommandObject(it) }
        }
      }
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    attached = true
    keepScreenOn = active
    if (active && wsUrl.isNotEmpty() && ws == null) connect()
  }

  override fun onDetachedFromWindow() {
    // 只断连接，不清用户期望的 active：导航压栈/组件重挂时同一 prop 不会变，清掉就再也连不回来。
    attached = false
    keepScreenOn = false
    main.removeCallbacks(pingTick)
    main.removeCallbacks(stallTick)
    main.removeCallbacks(holdRunnable)
    main.removeCallbacks(restartTick)
    disconnect(active)
    super.onDetachedFromWindow()
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    applyVideoLayout()
  }

  /** 全屏远控按 contain 等比居中，避免 16:9 电脑画面被竖屏宽度的手机拉扁/拉宽。 */
  private fun applyVideoLayout() {
    val w = width
    val h = height
    if (w <= 0 || h <= 0) return
    val nextShort = minOf(w, h)
    if (nextShort != viewShortSide) {
      viewShortSide = nextShort
      if (interactive && attached && active && lastSentViewHeight > 0 && nextShort != lastSentViewHeight) {
        scheduleRestart()
      }
    }
    if (interactive && cfgW > 0 && cfgH > 0) {
      val scale = minOf(w.toFloat() / cfgW, h.toFloat() / cfgH)
      val vw = (cfgW * scale).toInt().coerceIn(1, w)
      val vh = (cfgH * scale).toInt().coerceIn(1, h)
      val l = (w - vw) / 2
      val t = (h - vh) / 2
      texture.layout(l, t, l + vw, t + vh)
      surfaceView.layout(l, t, l + vw, t + vh)
      videoLeft = l.toFloat()
      videoTop = t.toFloat()
      videoRight = (l + vw).toFloat()
      videoBottom = (t + vh).toFloat()
    } else {
      texture.layout(0, 0, w, h)
      surfaceView.layout(0, 0, w, h)
      videoLeft = 0f
      videoTop = 0f
      videoRight = w.toFloat()
      videoBottom = h.toFloat()
    }
  }

  override fun onInterceptTouchEvent(ev: MotionEvent): Boolean = interactive

  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (!interactive) return super.onTouchEvent(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> onTouchDown(event)
      MotionEvent.ACTION_POINTER_DOWN -> onTouchPointerDown(event)
      MotionEvent.ACTION_MOVE -> onTouchMove(event)
      MotionEvent.ACTION_POINTER_UP -> {
        if (event.pointerCount <= 2) touchMoved = true
      }
      MotionEvent.ACTION_UP -> onTouchUp(event)
      MotionEvent.ACTION_CANCEL -> {
        main.removeCallbacks(holdRunnable)
        if (touchHolding) {
          touchHolding = false
          sendInput(JSONObject().put("type", "mouse_button").put("button", "left").put("down", false))
        }
        resetTouch()
      }
    }
    return true
  }

  private fun resetTouch() {
    touchMoved = false
    touchMaxPointers = 1
    scrollAccum = 0f
    twoStartAt = 0L
    twoMoved = false
    twoScrollAccum = 0f
  }

  private fun normPoint(x: Float, y: Float): Pair<Float, Float> {
    val w = videoRight - videoLeft
    val h = videoBottom - videoTop
    if (w <= 0f || h <= 0f) return 0.5f to 0.5f
    val nx = ((x - videoLeft) / w).coerceIn(0f, 1f)
    val ny = ((y - videoTop) / h).coerceIn(0f, 1f)
    return nx to ny
  }

  private fun sendPointerMove() {
    sendInput(
      JSONObject()
        .put("type", "mouse_move")
        .put("x", pointerNormX.toDouble())
        .put("y", pointerNormY.toDouble()),
    )
  }

  private fun sendWheel(delta: Int) {
    sendInput(JSONObject().put("type", "mouse_wheel").put("delta", delta))
  }

  private fun onTouchDown(event: MotionEvent) {
    val now = SystemClock.elapsedRealtime()
    touchStartX = event.x
    touchStartY = event.y
    touchLastY = event.y
    touchDownAt = now
    touchMoved = false
    touchHolding = false
    touchMaxPointers = 1
    scrollAccum = 0f
    twoStartAt = 0L
    twoMoved = false
    twoScrollAccum = 0f
    val p = normPoint(event.x, event.y)
    if (touchMode == "direct") {
      pointerNormX = p.first
      pointerNormY = p.second
    }
    main.removeCallbacks(holdRunnable)
    if (touchMode == "direct") main.postDelayed(holdRunnable, 480)
  }

  private fun onTouchPointerDown(event: MotionEvent) {
    main.removeCallbacks(holdRunnable)
    touchMoved = true
    touchMaxPointers = maxOf(touchMaxPointers, event.pointerCount)
    if (event.pointerCount == 2) {
      twoStartAt = SystemClock.elapsedRealtime()
      twoStartCenterY = (event.getY(0) + event.getY(1)) / 2f
      twoLastCenterY = twoStartCenterY
      twoScrollAccum = 0f
      twoMoved = false
    } else if (event.pointerCount >= 3) {
      // 三指轻点 = 软键盘（由原生事件通知 RN 层切换输入坞）
      twoStartAt = 0L
      twoMoved = true
    }
  }

  private fun onTouchMove(event: MotionEvent) {
    if (event.pointerCount >= 2) {
      if (event.pointerCount == 2 && twoStartAt > 0L) {
        val cy = (event.getY(0) + event.getY(1)) / 2f
        if (Math.abs(cy - twoStartCenterY) > twoFingerSlopPx) twoMoved = true
        twoScrollAccum += cy - twoLastCenterY
        twoLastCenterY = cy
        if (Math.abs(twoScrollAccum) >= scrollStepPx) {
          sendWheel(if (twoScrollAccum < 0) 1 else -1)
          twoScrollAccum = 0f
          twoMoved = true
        }
      }
      return
    }
    if (event.pointerCount != 1) return
    val dx = event.x - touchStartX
    val dy = event.y - touchStartY
    if (!touchMoved && Math.hypot(dx.toDouble(), dy.toDouble()) > touchSlopPx) {
      touchMoved = true
      main.removeCallbacks(holdRunnable)
    }
    if (touchMode == "direct") {
      if (touchHolding) {
        val p = normPoint(event.x, event.y)
        pointerNormX = p.first
        pointerNormY = p.second
        sendPointerMove()
      } else if (touchMoved) {
        scrollAccum += event.y - touchLastY
        if (Math.abs(scrollAccum) >= scrollStepPx) {
          sendWheel(if (scrollAccum < 0) 1 else -1)
          scrollAccum = 0f
        }
      }
    } else {
      // 触控板/虚拟鼠标：手指位移折算成被控端光标的绝对位置，跨手势保留光标位置
      val w = (videoRight - videoLeft).coerceAtLeast(1f)
      val h = (videoBottom - videoTop).coerceAtLeast(1f)
      pointerNormX = (pointerNormX + dx / w).coerceIn(0f, 1f)
      pointerNormY = (pointerNormY + dy / h).coerceIn(0f, 1f)
      touchStartX = event.x
      touchStartY = event.y
      if (touchMoved) sendPointerMove()
    }
    touchLastY = event.y
  }

  private fun onTouchUp(event: MotionEvent) {
    main.removeCallbacks(holdRunnable)
    val now = SystemClock.elapsedRealtime()
    val dur = now - touchDownAt
    if (now - lastTouchUpAt < 150) return
    lastTouchUpAt = now
    if (touchHolding) {
      touchHolding = false
      sendInput(JSONObject().put("type", "mouse_button").put("button", "left").put("down", false))
    } else if (touchMaxPointers == 2 && twoStartAt > 0L && now - twoStartAt < 280 && !twoMoved) {
      sendInput(JSONObject().put("type", "mouse_button").put("button", "right").put("down", true))
      sendInput(JSONObject().put("type", "mouse_button").put("button", "right").put("down", false))
    } else if (touchMaxPointers == 1 && !touchMoved && dur < 480) {
      if (touchMode == "direct") {
        // 单指轻点：先绝对定位光标再按下/抬起，保证点击落点与手指一致
        sendPointerMove()
      } else {
        sendPointerMove()
      }
      sendInput(JSONObject().put("type", "mouse_button").put("button", "left").put("down", true))
      sendInput(JSONObject().put("type", "mouse_button").put("button", "left").put("down", false))
    } else if (touchMaxPointers >= 3 && dur < 450) {
      emitControlEvent("toggle_keyboard")
    }
    resetTouch()
  }

  // —— 画面表面生命周期（TextureView 列表预览 + SurfaceView 全屏远控）——

  /**
   * 统一接管新画面表面：替换旧 Surface、清空旧队列并立即向被控端要 IDR。
   * 仅由主线程的 TextureView/SurfaceView 回调调用，解码线程通过 surfaceSerial 感知并重建 codec。
   */
  private fun activateSurface(s: Surface, now: Long) {
    val sock = ws
    val connected = sock != null
    val askKeyframe = interactive && connected
    var releasePrev: Surface? = null
    synchronized(lock) {
      val prev = surface
      if (prev != null && prev !== s) {
        if (decodeRunning) staleSurfaces.add(prev) else releasePrev = prev
      }
      surface = s
      surfaceReady = true
      surfaceSerial += 1
      queue.clear()
      dropUntilKey = true
      // 新画面表面从当前时刻重新给关键帧宽限：返回前台时旧的时间戳不能直接触发超时重连
      lastRenderedAt = now
      readyAtMs = now
      // 连接已失败/已断开时保留 error 状态：旧解码线程此时不能把表面重建当成画面恢复去取消重连定时器。
      if (connected) {
        stallReported = false
        streamErrored = false
      }
      stallRecoveryAt = 0L
      lastKeyframeReqAt = 0L
      lock.notifyAll()
    }
    try {
      releasePrev?.release()
    } catch (_: Throwable) {
      // 已经释放
    }
    // 表面是全新且队列在等关键帧：立即向被控端要一帧 IDR，不用干等 2.5 秒看门狗
    if (askKeyframe) requestKeyframeFromAnyThread(0L)
  }

  /**
   * 统一释放画面表面。expected 用于防止模式切换时旧回调晚到把新表面清空：
   * 只有当前生效的表面与 expected 相同才真正摘除；旧表面在 activateSurface 替换时已入 staleSurfaces。
   */
  private fun deactivateSurface(expected: Surface?) {
    var releaseNow: Surface? = null
    synchronized(lock) {
      if (expected == null || surface !== expected) return
      surfaceReady = false
      surfaceSerial += 1
      val old = surface
      surface = null
      if (old != null) {
        if (decodeRunning) staleSurfaces.add(old) else releaseNow = old
      }
      queue.clear()
      dropUntilKey = true
      // 退到后台/画面容器销毁期间停止卡流计时，避免在后台空转重连
      lastRenderedAt = 0L
      readyAtMs = 0L
      stallReported = false
      stallRecoveryAt = 0L
      lastKeyframeReqAt = 0L
      lock.notifyAll()
    }
    try {
      releaseNow?.release()
    } catch (_: Throwable) {
      // 已经释放
    }
  }

  override fun onSurfaceTextureAvailable(st: SurfaceTexture, width: Int, height: Int) {
    val s = Surface(st)
    if (usingSurfaceView) {
      // 已切到全屏 SurfaceView：旧 TextureView 回调晚到，直接放掉新包装，不覆盖当前画面表面
      try {
        s.release()
      } catch (_: Throwable) {
        // 已经释放
      }
      return
    }
    textureSurface = s
    activateSurface(s, SystemClock.elapsedRealtime())
  }

  override fun onSurfaceTextureSizeChanged(st: SurfaceTexture, width: Int, height: Int) = Unit

  override fun onSurfaceTextureUpdated(st: SurfaceTexture) = Unit

  override fun onSurfaceTextureDestroyed(st: SurfaceTexture): Boolean {
    val old = textureSurface
    textureSurface = null
    deactivateSurface(old)
    return true
  }

  override fun surfaceCreated(holder: SurfaceHolder) {
    if (!usingSurfaceView) return
    val s = holder.surface
    surfaceViewSurface = s
    activateSurface(s, SystemClock.elapsedRealtime())
  }

  override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) = Unit

  override fun surfaceDestroyed(holder: SurfaceHolder) {
    val old = surfaceViewSurface
    surfaceViewSurface = null
    deactivateSurface(old)
  }

  // —— WebSocket 控制面 ——

  private class PreviewStatsEvent(
    surfaceId: Int,
    viewTag: Int,
    private val payload: WritableMap,
  ) : Event<PreviewStatsEvent>(surfaceId, viewTag) {
    override fun getEventName(): String = "topPreviewStats"

    override fun getEventData(): WritableMap = payload
  }

  private class ControlEvent(
    surfaceId: Int,
    viewTag: Int,
    private val payload: WritableMap,
  ) : Event<ControlEvent>(surfaceId, viewTag) {
    override fun getEventName(): String = "topControlEvent"

    override fun getEventData(): WritableMap = payload
  }

  private var lastEmittedLatency = -2

  private fun emitControlEvent(type: String) {
    main.post {
      try {
        val map = Arguments.createMap()
        map.putString("type", type)
        val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(reactCtx, id)
        if (dispatcher != null) {
          val surfaceId = UIManagerHelper.getSurfaceId(this)
          dispatcher.dispatchEvent(ControlEvent(surfaceId, id, map))
        }
      } catch (_: Throwable) {
        // 视图已销毁
      }
    }
  }

  private fun emit(state: String, fps: Int, force: Boolean = false) {
    val latency = lastLatencyMs
    val link = p2pLink
    if (!force && state == lastState && fps == lastFps && latency == lastEmittedLatency &&
      link == lastEmittedLink) return
    lastState = state
    lastFps = fps
    lastEmittedLatency = latency
    lastEmittedLink = link
    try {
      val map = Arguments.createMap()
      map.putString("state", state)
      map.putInt("fps", fps)
      map.putInt("width", cfgW)
      map.putInt("height", cfgH)
      map.putInt("latencyMs", latency)
      map.putInt("latencySeq", latencySeq)
      map.putString("link", link)
      val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(reactCtx, id) ?: return
      val surfaceId = UIManagerHelper.getSurfaceId(this)
      dispatcher.dispatchEvent(PreviewStatsEvent(surfaceId, id, map))
    } catch (_: Throwable) {
      // 视图已销毁或 JS 上下文已释放
    }
  }

  private fun emitFromAny(state: String, fps: Int) {
    if (Looper.myLooper() == Looper.getMainLooper()) emit(state, fps)
    else main.post { emit(state, fps) }
  }

  /** 复用 react-native-webrtc 已初始化的 PeerConnectionFactory：不新建工厂、不重复加载 so。 */
  private fun resolveWebRtcFactory(): PeerConnectionFactory? {
    return try {
      val module = reactCtx.getNativeModule(WebRTCModule::class.java)
      val field = WebRTCModule::class.java.getDeclaredField("mFactory")
      field.isAccessible = true
      field.get(module) as? PeerConnectionFactory
    } catch (t: Throwable) {
      Log.w(TAG, "webrtc factory unavailable: ${t.message}")
      null
    }
  }

  @Synchronized
  private fun maybeStartP2P() {
    if (!interactive || hostOffline || ws == null || !wsOpened) return
    val engine = p2pInstance ?: RemoteP2P(reactCtx, { webRtcFactory }, p2pCallback).also {
      p2pInstance = it
    }
    engine.start()
  }

  @Synchronized
  private fun stopP2P() {
    p2pInstance?.stop()
  }

  private fun connect() {
    val url = wsUrl
    if (url.isEmpty()) return
    if (ws != null) return
    stopP2P()
    p2pLink = "relay"
    val myGen = ++connectionGen
    wsOpened = false
    lastInboundAt = 0L
    streamErrored = false
    awaitingReady = false
    hostOffline = false
    readyConfigured = false
    pendingStreamingSignal = false
    synchronized(this) {
      lastSentFps = -1
      lastSentWidth = -1
      lastSentMonitor = -1
      lastSentInteractive = false
      lastSentBitrateMbps = -1.0
      lastSentViewHeight = -1
    }
    emitFromAny("connecting", 0)

    synchronized(lock) {
      dropUntilKey = true
      nextPtsUs = 0L
      queue.clear()
      lastRenderedAt = 0L
      readyAtMs = 0L
      stallReported = false
      stallRecoveryAt = 0L
      lastKeyframeReqAt = 0L
      decodeRunning = true
      decodeEpoch += 1
      val epoch = decodeEpoch
      decodeThread = Thread({ decodeLoop(epoch) }, "ihui-preview-decoder").apply {
        isDaemon = true
        start()
      }
    }

    val request = Request.Builder().url(url).build()
    val socket = http.newWebSocket(
      request,
      object : WebSocketListener() {
        override fun onOpen(webSocket: WebSocket, response: Response) {
          if (myGen != connectionGen) return
          wsOpened = true
          highLatencyStreak = 0
          lastInboundAt = SystemClock.elapsedRealtime()
          streamErrored = false
          awaitingReady = true
          hostOffline = false
          readyConfigured = false
          main.removeCallbacks(connectTimeoutTick)
          synchronized(lock) {
            // 连上就开始算「等 ready」宽限：被控端冷启动导入媒体库可能十几秒到 35 秒，
            // 45 秒内仍不 ready 才报错重连，不会把正在导入的管线掐掉陷入冷启动死循环。
            lastRenderedAt = 0L
            readyAtMs = SystemClock.elapsedRealtime()
            stallReported = false
            stallRecoveryAt = 0L
            lastKeyframeReqAt = 0L
          }
          // 新连接显式带 rebuild：同一房间 15 秒内还留着旧参数管线（或 Web 端高码率管线）时，
          // 被控端只在 rebuild=true 且参数不同才重建；否则会忽略我们的新码率，继续按旧码率推流。
          sendStart(webSocket, true)
          emitFromAny("waiting", 0)
          main.removeCallbacks(keepaliveTick)
          main.postDelayed(keepaliveTick, 10_000)
          main.removeCallbacks(pingTick)
          main.removeCallbacks(stallTick)
          if (interactive) {
            main.postDelayed(pingTick, 2_000)
            main.postDelayed(stallTick, 1_000)
          }
        }

        override fun onMessage(webSocket: WebSocket, text: String) {
          if (myGen != connectionGen) return
          lastInboundAt = SystemClock.elapsedRealtime()
          handleText(text)
        }

        override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
          if (myGen != connectionGen) return
          lastInboundAt = SystemClock.elapsedRealtime()
          handleBinary(bytes)
        }

        override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
          if (myGen != connectionGen) return
          try {
            webSocket.close(1000, null)
          } catch (_: Throwable) {
            // 对端已经断开
          }
        }

        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
          if (myGen != connectionGen) return
          terminalGen = myGen
          main.removeCallbacks(connectTimeoutTick)
          main.removeCallbacks(keepaliveTick)
          main.removeCallbacks(pingTick)
          main.removeCallbacks(stallTick)
          stopP2P()
          p2pLink = "relay"
          ws = null
          streamErrored = true
          awaitingReady = false
          hostOffline = false
          readyConfigured = false
          pendingStreamingSignal = false
          stallReported = true
          if (active) emitFromAny("error", 0) else emitFromAny("idle", 0)
        }

        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
          if (myGen != connectionGen) return
          terminalGen = myGen
          Log.w(TAG, "preview websocket failed: ${t.message}")
          main.removeCallbacks(connectTimeoutTick)
          main.removeCallbacks(keepaliveTick)
          main.removeCallbacks(pingTick)
          main.removeCallbacks(stallTick)
          stopP2P()
          p2pLink = "relay"
          ws = null
          streamErrored = true
          awaitingReady = false
          hostOffline = false
          readyConfigured = false
          pendingStreamingSignal = false
          stallReported = true
          if (active) emitFromAny("error", 0) else emitFromAny("idle", 0)
        }
      },
    )
    // 回调可能已经在 newWebSocket 返回前跑完（立即失败/被取消）：先落盘再复核终态，避免死 socket 留在 ws 字段。
    ws = socket
    if (terminalGen == myGen) {
      ws = null
    } else {
      main.removeCallbacks(connectTimeoutTick)
      if (!wsOpened) main.postDelayed(connectTimeoutTick, CONNECT_TIMEOUT_MS)
    }
  }

  /**
   * 端到端延迟连续 3 次高于 600ms：帧仍在到达所以卡流看门狗不会触发，但通道已僵死/积压。
   * 主动拆掉当前连接并上报 error，由共享屏按既有退避重新取票建一条干净连接。
   */
  private fun reconnectForPersistentHighLatency(expectedGen: Int) {
    if (!active || !interactive || expectedGen != connectionGen || streamErrored) return
    Log.w(
      TAG,
      "pong rtt连续${HIGH_LATENCY_RECONNECT_STREAK}次≥${HIGH_LATENCY_RECONNECT_MS}ms，主动重连换干净通道",
    )
    disconnect(false)
    emitFromAny("error", 0)
  }

  /**
   * 断开当前连接并回收解码线程。sendStop=true 只用于用户主动退出/页面失焦：立即通知被控端停流；
   * 换票据/重试/握手超时走 sendStop=false，靠服务端 viewer_left 的 15 秒宽限保住已热好的采集管线。
   */
  private fun disconnect(sendStop: Boolean) {
    connectionGen += 1
    wsOpened = false
    highLatencyStreak = 0
    streamErrored = true
    awaitingReady = false
    hostOffline = false
    readyConfigured = false
    pendingStreamingSignal = false
    // 旧解码线程在断开后不能再触发第二次 error（否则共享屏会把同一次故障重复计入 ABR）。
    stallReported = true
    main.removeCallbacks(connectTimeoutTick)
    main.removeCallbacks(keepaliveTick)
    main.removeCallbacks(pingTick)
    main.removeCallbacks(stallTick)
    main.removeCallbacks(restartTick)
    main.removeCallbacks(holdRunnable)
    stopP2P()
    p2pLink = "relay"
    val old = ws
    ws = null
    try {
      if (sendStop && interactive && old != null) old.send("{\"type\":\"stop\"}")
    } catch (_: Throwable) {
      // 已断开
    }
    try {
      old?.close(1000, "preview stop")
    } catch (_: Throwable) {
      // 已断开
    }
    synchronized(lock) {
      decodeRunning = false
      decodeEpoch += 1
      queue.clear()
      cfgSps = null
      cfgPps = null
      cfgSerial += 1
      lock.notifyAll()
    }
    val t = decodeThread
    decodeThread = null
    if (t != null && t !== Thread.currentThread()) {
      try {
        t.join(300)
      } catch (_: InterruptedException) {
        Thread.currentThread().interrupt()
      }
      if (!t.isAlive) releaseStaleSurfaces()
    } else if (t == null) {
      releaseStaleSurfaces()
    }
    emitFromAny("idle", 0)
  }

  private fun currentViewHeight(): Int {
    if (!interactive) return 0
    val short = viewShortSide
    if (short > 0) return short
    val dm = resources.displayMetrics
    return minOf(dm.widthPixels, dm.heightPixels).coerceAtLeast(0)
  }

  @Synchronized
  private fun sendStart(webSocket: WebSocket, rebuild: Boolean = false) {
    try {
      val fps = effectiveStreamFps()
      val bitrate = streamBitrateMbps
      val width = streamWidth
      val monitor = streamMonitor
      val isInteractive = interactive
      val viewHeight = currentViewHeight()
      val json = JSONObject()
        .put("type", "start")
        .put("codec", "h264")
        .put("fps", fps)
        .put("bitrateMbps", bitrate)
        .put("width", width)
        .put("monitor", monitor)
        .put("transport", "avcc")
      if (isInteractive) {
        // 桌面被控端自己有真实光标，控制端不叠虚拟箭头；直连成功后 direct=true 告知被控端
        json.put("clientCursor", false)
        json.put("cursorMode", "system")
        json.put("direct", p2pLink == "p2p")
        json.put("keyframeReq", true)
        // 被控端按这个显示高度换算出刚好覆盖本机画面的编码分辨率（720p 手机→1280x720）。
        if (viewHeight > 0) json.put("viewHeight", viewHeight)
      }
      if (rebuild) json.put("rebuild", true)
      webSocket.send(json.toString())
      lastSentFps = fps
      lastSentWidth = width
      lastSentMonitor = monitor
      lastSentInteractive = isInteractive
      lastSentBitrateMbps = bitrate
      lastSentViewHeight = viewHeight
    } catch (e: Throwable) {
      Log.w(TAG, "send start failed: ${e.message}")
    }
  }

  private fun sendRaw(message: JSONObject) {
    val sock = ws ?: return
    try {
      sock.send(message.toString())
    } catch (_: Throwable) {
      // 连接已断
    }
  }

  private fun sendInput(event: JSONObject) {
    if (p2pLink == "p2p") {
      val engine = p2pInstance
      if (engine != null && engine.sendInput(event)) return
    }
    val sock = ws ?: return
    try {
      sock.send(JSONObject().put("type", "input").put("event", event).toString())
    } catch (_: Throwable) {
      // 连接已断
    }
  }

  private fun handleText(text: String) {
    val msg = try {
      JSONObject(text)
    } catch (_: Throwable) {
      return
    }
    when (msg.optString("type")) {
      "ready" -> {
        val desc = msg.optString("description")
        val parsed = parseAvcC(desc)
        if (parsed == null) {
          Log.w(TAG, "invalid avcC description")
          return
        }
        val nextW = msg.optInt("width", 0)
        val nextH = msg.optInt("height", 0)
        var cfgChanged = false
        var awaitingBefore = false
        var hotSwappedCfg = false
        synchronized(lock) {
          val sameCfg = cfgSps?.contentEquals(parsed.first) == true &&
            cfgPps?.contentEquals(parsed.second) == true &&
            cfgW == nextW && cfgH == nextH
          awaitingBefore = awaitingReady
          val hotSwap = !sameCfg && !awaitingBefore && readyConfigured && !hostOffline &&
            canHotSwapDecoderConfig(cfgSps, cfgPps, cfgW, cfgH, parsed.first, parsed.second, nextW, nextH)
          if (!sameCfg || awaitingBefore) {
            if (hotSwap) {
              // 中继下 ABR 每次切码率，被控端都会用新码率重开编码器并补发一份 ready：
              // 分辨率/profile/level/PPS 都没变，只有 SPS 尾部的码率/HRD 参数变化。
              // 这种「同解码形状」的 CSD 刷新不能拆掉正在出流的 MediaCodec（否则每次切码率都断 0.4 秒，
              // 帧率掉到 30-50fps 触发 ABR 再降档，8↔7.2↔5.76 循环振荡）。只更新缓存给下次重建用。
              cfgSps = parsed.first
              cfgPps = parsed.second
              cfgW = nextW
              cfgH = nextH
              readyConfigured = true
              hostOffline = false
              hotSwappedCfg = true
              rxLastFrameAtMs = 0L
              rxMaxGapMs = 0L
              rxFramesInWindow = 0
            } else {
              if (!sameCfg) {
                cfgSps = parsed.first
                cfgPps = parsed.second
                cfgW = nextW
                cfgH = nextH
                cfgSerial += 1
                cfgChanged = true
              }
              lastRenderedAt = 0L
              readyAtMs = SystemClock.elapsedRealtime()
              stallReported = false
              streamErrored = false
              stallRecoveryAt = 0L
              lastKeyframeReqAt = 0L
              cueOverflowLocked()
              awaitingReady = false
              readyConfigured = true
              hostOffline = false
              rxLastFrameAtMs = 0L
              rxMaxGapMs = 0L
              rxFramesInWindow = 0
              if (awaitingBefore) pendingStreamingSignal = true
              lock.notifyAll()
            }
          } else {
            // 同一套 SPS/PPS 的重复 ready（被控端收到重复 start 时补发的旧管线参数）：不拆正在出流的解码器。
            readyConfigured = true
            hostOffline = false
          }
        }
        if (interactive && cfgChanged) main.post {
          requestLayout()
          applyVideoLayout()
        }
        Log.i(TAG, "ready ${nextW}x${nextH} sps=${parsed.first.size}B pps=${parsed.second.size}B hotSwap=$hotSwappedCfg cfgChanged=$cfgChanged")
        // 新 ready 或同参数重连后都要立刻要一帧 IDR，别干等周期关键帧。
        if (cfgChanged || awaitingBefore) requestKeyframeFromAnyThread(0L)
        if (hotSwappedCfg) requestKeyframeFromAnyThread(0L)
        maybeStartP2P()
      }
      "paired" -> {
        // 电脑在线时服务端紧跟 after onOpen 下发 paired：onOpen 已经发过 start，这里严禁再发一次 start
        // 或清空解码队列（旧逻辑在这里 beginAwaitingReady+sendStart，导致刚到的 ready/首帧被反复打断）。
        val online = msg.optBoolean("hostOnline", true)
        if (!online) {
          hostOffline = true
          stopP2P()
          p2pLink = "relay"
          if (!awaitingReady) beginAwaitingReady()
        } else {
          val wasOffline = hostOffline
          hostOffline = false
          if (wasOffline) refreshAwaitingReadyGrace()
          maybeStartP2P()
        }
      }
      "viewer_joined", "host_online" -> {
        // 被控端重连接管或重新上线：服务端会把本控制端最近一次 start 原样补发给被控端，
        // 并把已热好的管线直接续上；只需清离线标记/刷新等待宽限，绝不清解码队列，也不再补发 start。
        val wasOffline = hostOffline
        hostOffline = false
        if (wasOffline || awaitingReady) refreshAwaitingReadyGrace()
        if (msg.optString("type") == "host_online") maybeStartP2P()
      }
      "host_offline" -> {
        stopP2P()
        p2pLink = "relay"
        if (!hostOffline) {
          hostOffline = true
          beginAwaitingReady()
        }
      }
      "p2p_answer" -> {
        p2pInstance?.handleAnswer(msg.optString("nonce"), msg.optString("sdp"))
      }
      "viewer_congested" -> {
        Log.i(TAG, "viewer_congested at ${System.currentTimeMillis()}")
        emitControlEvent("network_congested")
      }
      "pong" -> {
        // 直连状态下只认 DataChannel 自有探针，晚到的中继 pong 不能覆盖直连延迟读数。
        if (p2pLink == "p2p") return
        val sentAt = msg.optLong("t", 0L)
        if (sentAt > 0L) {
          lastLatencyMs = (SystemClock.elapsedRealtime() - sentAt).toInt().coerceIn(0, 9999)
          latencySeq += 1
          if (lastState == "streaming" && lastLatencyMs >= HIGH_LATENCY_RECONNECT_MS) {
            highLatencyStreak += 1
            if (interactive && highLatencyStreak >= HIGH_LATENCY_RECONNECT_STREAK) {
              highLatencyStreak = 0
              val genAtRequest = connectionGen
              main.post { reconnectForPersistentHighLatency(genAtRequest) }
            }
          } else {
            highLatencyStreak = 0
          }
          if (lastLatencyMs >= 80) Log.i(TAG, "pong rtt=${lastLatencyMs}ms state=$lastState")
          // error 期间不回放旧状态：每 2 秒一次的 pong 若反复上报 error 会重复计 ABR 失败样本，
          // 或回放 streaming 把共享屏的重连定时器误取消。
          if (!streamErrored) {
            main.post { emit(lastState.ifEmpty { "streaming" }, lastFps.coerceAtLeast(0), true) }
          }
        }
      }
    }
  }

  private fun handleBinary(bytes: ByteString) {
    val n = bytes.size
    if (n <= 9) return
    val key = (bytes[0].toInt() and 1) != 0
    var wantKeyframe = false
    synchronized(lock) {
      if (!decodeRunning || !surfaceReady || cfgSps == null) return
      val rxNow = SystemClock.elapsedRealtime()
      if (rxLastFrameAtMs > 0L) {
        val gap = rxNow - rxLastFrameAtMs
        if (gap > rxMaxGapMs) rxMaxGapMs = gap
      }
      rxLastFrameAtMs = rxNow
      rxFramesInWindow += 1
      if (dropUntilKey) {
        if (!key) {
          wantKeyframe = true
        } else {
          dropUntilKey = false
        }
      }
      if (!wantKeyframe) {
        if (queue.size >= MAX_QUEUE_FRAMES) {
          // 真正持续积压才降载：丢掉最旧一半，再跳到队列里下一个关键帧，保留的关键帧必须留在队首
          val dropCount = queue.size / 2
          repeat(dropCount) {
            if (queue.isNotEmpty()) queue.removeFirst()
          }
          while (queue.isNotEmpty() && queue.peekFirst()?.key == false) {
            queue.removeFirst()
          }
          if (queue.isEmpty()) {
            dropUntilKey = true
            if (!key) {
              wantKeyframe = true
            } else {
              dropUntilKey = false
            }
          }
        }
        if (!wantKeyframe) {
          nextPtsUs += (1_000_000L / effectiveStreamFps().coerceAtLeast(1))
          // 只做一次整帧字节拷贝，负载偏移 9 由 Frame.offset 记录，避免每帧多分配/复制 16KB 负载。
          // 等关键帧期间、后台无画面表面期间、队列溢出丢弃的帧都在分配之前直接返回。
          queue.addLast(Frame(bytes.toByteArray(), 9, key, nextPtsUs))
          lock.notifyAll()
        }
      }
    }
    // 等关键帧期间每来一帧非关键帧就按 250ms 节流补要 IDR：重连被控端只补发 ready、不重建管线时，
    // 不必干等约 4 秒一次的周期关键帧，也不会因为单次请求早于管线就绪丢失而卡住。
    if (wantKeyframe) requestKeyframeFromAnyThread(WAIT_KEYFRAME_REQ_INTERVAL_MS)
  }

  private fun cueOverflowLocked() {
    queue.clear()
    dropUntilKey = true
    nextPtsUs = 0L
  }

  private fun parseAvcC(description: String): Pair<ByteArray, ByteArray>? {
    if (description.isEmpty()) return null
    val data = try {
      Base64.decode(description, Base64.DEFAULT)
    } catch (_: Throwable) {
      return null
    }
    if (data.size < 8 || (data[0].toInt() and 0xFF) != 1) return null
    var pos = 5
    val numSps = data[pos++].toInt() and 0x1F
    var sps: ByteArray? = null
    for (i in 0 until numSps) {
      if (pos + 2 > data.size) return null
      val len = ((data[pos].toInt() and 0xFF) shl 8) or (data[pos + 1].toInt() and 0xFF)
      pos += 2
      if (len <= 0 || pos + len > data.size) return null
      if (sps == null) sps = data.copyOfRange(pos, pos + len)
      pos += len
    }
    if (pos >= data.size) return null
    val numPps = data[pos++].toInt() and 0xFF
    var pps: ByteArray? = null
    for (i in 0 until numPps) {
      if (pos + 2 > data.size) return null
      val len = ((data[pos].toInt() and 0xFF) shl 8) or (data[pos + 1].toInt() and 0xFF)
      pos += 2
      if (len <= 0 || pos + len > data.size) return null
      if (pps == null) pps = data.copyOfRange(pos, pos + len)
      pos += len
    }
    if (sps == null || pps == null) return null
    return sps to pps
  }

  /**
   * 纯码率切换时编码器重开，NVENC 只会改写 SPS 尾部的码率/HRD 字段：
   * 解码语义相关的 profile/compat/level、宽高与完整 PPS 都没变时，现有 MediaCodec 可原地继续解码。
   * 只要宽高、level、SPS 尺寸或 PPS 有任何变化，仍重建解码器，避免花屏。
   */
  private fun canHotSwapDecoderConfig(
    oldSps: ByteArray?,
    oldPps: ByteArray?,
    oldW: Int,
    oldH: Int,
    newSps: ByteArray,
    newPps: ByteArray,
    newW: Int,
    newH: Int,
  ): Boolean {
    if (oldSps == null || oldPps == null) return false
    if (oldW <= 0 || oldH <= 0 || oldW != newW || oldH != newH) return false
    if (oldSps.size < 4 || newSps.size != oldSps.size) return false
    if (oldSps[0] != newSps[0] || oldSps[1] != newSps[1] ||
      oldSps[2] != newSps[2] || oldSps[3] != newSps[3]) return false
    if (!oldPps.contentEquals(newPps)) return false
    return !oldSps.contentEquals(newSps)
  }

  private fun withStartCode(nal: ByteArray): ByteArray {
    val out = ByteArray(nal.size + 4)
    out[0] = 0
    out[1] = 0
    out[2] = 0
    out[3] = 1
    System.arraycopy(nal, 0, out, 4, nal.size)
    return out
  }

  private fun toAnnexB(payload: ByteArray, offset: Int, key: Boolean, csd: ByteArray): ByteArray {
    val out = ByteArrayOutputStream(payload.size - offset + (if (key) csd.size else 0) + 64)
    if (key) out.write(csd)
    var off = offset
    val n = payload.size
    while (off + 4 <= n) {
      val len = ((payload[off].toInt() and 0xFF) shl 24) or
        ((payload[off + 1].toInt() and 0xFF) shl 16) or
        ((payload[off + 2].toInt() and 0xFF) shl 8) or
        (payload[off + 3].toInt() and 0xFF)
      off += 4
      if (len <= 0 || off + len > n) break
      out.write(0)
      out.write(0)
      out.write(0)
      out.write(1)
      out.write(payload, off, len)
      off += len
    }
    return out.toByteArray()
  }

  private fun createCodec(
    surf: Surface,
    sps: ByteArray,
    pps: ByteArray,
    width: Int,
    height: Int,
  ): MediaCodec {
    val w = if (width > 0) width else FALLBACK_WIDTH
    val h = if (height > 0) height else FALLBACK_HEIGHT
    val mime = MediaFormat.MIMETYPE_VIDEO_AVC
    val codecFps = effectiveStreamFps()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      try {
        // 告诉合成器这条流的真实帧率（60/90fps）：90 帧时系统切到 90Hz 显示模式，上屏等待减半。
        surf.setFrameRate(codecFps.toFloat(), Surface.FRAME_RATE_COMPATIBILITY_DEFAULT)
      } catch (_: Throwable) {
        // 个别 ROM 不支持 setFrameRate，忽略
      }
    }

    fun makeFormat(aggressive: Boolean, codecName: String): MediaFormat {
      val format = MediaFormat.createVideoFormat(mime, w, h)
      format.setByteBuffer("csd-0", ByteBuffer.wrap(withStartCode(sps)))
      format.setByteBuffer("csd-1", ByteBuffer.wrap(withStartCode(pps)))
      format.setInteger(MediaFormat.KEY_FRAME_RATE, codecFps)
      // 原画 1080P 满屏细节的 IDR 可能超过 2MB，给解码器 4MB 输入缓冲，避免关键帧被反复拒收。
      format.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 4 * 1024 * 1024)
      if (aggressive) {
        // 参考开源 Moonlight Android 的 MediaCodecHelper：优先官方 KEY_LOW_LATENCY，
        // 再按芯片厂商补私有低延迟键（本机 MediaTek 用 vdec-lowlatency），非高通还设实时优先级。
        // configure() 不认这些键会抛异常，外层自动退回标准配置，不影响出流。
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          try {
            format.setInteger(MediaFormat.KEY_LOW_LATENCY, 1)
          } catch (_: Throwable) {
          }
        }
        try {
          val lower = codecName.lowercase()
          if (!lower.contains("qti") && !lower.contains("qcom")) {
            format.setInteger(MediaFormat.KEY_PRIORITY, 0)
          }
          when {
            lower.contains("mtk") -> format.setInteger("vdec-lowlatency", 1)
            lower.contains("qti") || lower.contains("qcom") ->
              format.setInteger("vendor.qti-ext-dec-low-latency.enable", 1)
            lower.contains("hisi") || lower.contains("kirin") -> {
              format.setInteger("vendor.hisi-ext-low-latency-video-dec.video-scene-for-low-latency-req", 1)
              format.setInteger("vendor.hisi-ext-low-latency-video-dec.video-scene-for-low-latency-rdy", -1)
            }
            lower.contains("exynos") -> format.setInteger("vendor.rtc-ext-dec-low-latency.enable", 1)
            lower.contains("amlogic") -> format.setInteger("vendor.low-latency.enable", 1)
          }
        } catch (_: Throwable) {
        }
      }
      return format
    }

    fun tryStart(codecName: String?, aggressive: Boolean): MediaCodec? {
      var created: MediaCodec? = null
      return try {
        val c = if (codecName != null) MediaCodec.createByCodecName(codecName)
        else MediaCodec.createDecoderByType(mime)
        created = c
        c.configure(makeFormat(aggressive, codecName ?: Build.HARDWARE), surf, null, 0)
        c.start()
        c
      } catch (t: Throwable) {
        Log.w(TAG, "decoder ${codecName ?: "default"} aggressive=$aggressive failed: ${t.message}")
        try {
          created?.release()
        } catch (_: Throwable) {
        }
        null
      }
    }

    // 遍历全部 AVC 解码器：优先广告 FEATURE_LowLatency 的，其次硬件解码器，最后软件解码器；
    // 有些机型首个解码器不支持低延迟（Moonlight decoder-errata #15），不能只认 createDecoderByType 的默认选择。
    val preferred = ArrayList<String>()
    val hardware = ArrayList<String>()
    val software = ArrayList<String>()
    try {
      for (info in MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos) {
        if (info.isEncoder) continue
        val types = info.supportedTypes ?: continue
        if (types.none { it.equals(mime, true) }) continue
        var lowLatency = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          try {
            lowLatency = info.getCapabilitiesForType(mime)
              .isFeatureSupported(MediaCodecInfo.CodecCapabilities.FEATURE_LowLatency)
          } catch (_: Throwable) {
          }
        }
        val n = info.name
        val soft = n.startsWith("OMX.google.", true) || n.startsWith("c2.android.", true) ||
          n.contains("AVCDecoder", true)
        when {
          lowLatency -> preferred.add(n)
          soft -> software.add(n)
          else -> hardware.add(n)
        }
      }
    } catch (_: Throwable) {
    }
    preferred.addAll(hardware)
    preferred.addAll(software)
    for (name in preferred.distinct()) {
      val c = tryStart(name, true)
      if (c != null) {
        Log.i(TAG, "decoder selected ${c.name} aggressive=true")
        return c
      }
      val fallback = tryStart(name, false)
      if (fallback != null) {
        Log.i(TAG, "decoder selected ${fallback.name} aggressive=false")
        return fallback
      }
    }
    for (aggressive in booleanArrayOf(true, false)) {
      val c = tryStart(null, aggressive)
      if (c != null) {
        Log.i(TAG, "decoder selected default ${c.name} aggressive=$aggressive")
        return c
      }
    }
    throw IllegalStateException("no usable AVC decoder")
  }

  private fun releaseCodec(codec: MediaCodec) {
    try {
      codec.stop()
    } catch (_: Throwable) {
      // 已经停了
    }
    try {
      codec.release()
    } catch (_: Throwable) {
      // 已经释放
    }
  }

  /** 只由解码线程或确认解码线程已退出时调用：先释放 codec，再释放旧 Surface。 */
  private fun releaseStaleSurfaces() {
    val pending = synchronized(lock) {
      if (staleSurfaces.isEmpty()) {
        emptyList()
      } else {
        val copy = ArrayList(staleSurfaces)
        staleSurfaces.clear()
        copy
      }
    }
    for (old in pending) {
      try {
        old.release()
      } catch (_: Throwable) {
        // 已经释放
      }
    }
  }

  private fun decodeLoop(epoch: Long) {
    var codec: MediaCodec? = null
    var appliedCfg = -1L
    var appliedSurface = -1L
    var csd = ByteArray(0)
    var waitKey = true
    var oversizedKeyframes = 0
    var outW = 0
    var outH = 0
    var framesInWindow = 0
    var windowStart = SystemClock.elapsedRealtime()
    var streaming = false
    val info = MediaCodec.BufferInfo()
    var droppingBacklog = false
    try {
      // 解码线程提到显示紧急优先级：UI/网络线程抢占时仍优先调度出帧，ROM 不允许则回落普通显示优先级。
      Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_DISPLAY)
    } catch (_: Throwable) {
      try {
        Process.setThreadPriority(Process.THREAD_PRIORITY_DISPLAY)
      } catch (_: Throwable) {
        // 个别 ROM 不允许改优先级，忽略
      }
    }

    fun onRendered() {
      // 连接已失败/断开后，队列里残留的帧仍可能被解码上屏；不能把它当成「画面已恢复」
      // 去清掉 streamErrored 并上报 streaming，否则共享屏刚排上的重连定时器又会被取消。
      if (streamErrored && (ws == null || !wsOpened)) return
      // 切档/等被控端重建管线（awaitingReady）或电脑离线期间，切档瞬间已在管线里的最后一帧
      // 仍可能出队上屏：不能让它把 waiting 翻回 streaming，也不能重置等待宽限计时。
      if (awaitingReady || hostOffline) return
      framesInWindow += 1
      val now = SystemClock.elapsedRealtime()
      // 只有真正解码上屏才重置卡流看门狗：收包正常但解码线程或 MediaCodec 卡死时仍会按时请求关键帧或重连。
      if (stallRecoveryAt > 0L) {
        Log.i(TAG, "preview recovered after ${now - stallRecoveryAt}ms")
      }
      lastRenderedAt = now
      stallReported = false
      val recoveredFromError = streamErrored
      val signalNow = pendingStreamingSignal
      pendingStreamingSignal = false
      streamErrored = false
      stallRecoveryAt = 0L
      lastKeyframeReqAt = 0L
      if (!streaming || recoveredFromError || signalNow) {
        streaming = true
        emitFromAny("streaming", 0)
      }
    }

    fun publishFps(force: Boolean = false) {
      val now = SystemClock.elapsedRealtime()
      val elapsed = now - windowStart
      if (elapsed < 1000) return
      val rawFps = ((framesInWindow.toLong() * 1000L) / elapsed).toInt()
      // 源流是 60/90fps，追赶突发放帧时瞬时渲染数可能超过目标；角标只报有效流帧率，封顶目标帧率。
      val maxFps = effectiveStreamFps()
      val fps = rawFps.coerceIn(0, maxFps)
      var pending = 0
      var rxCount = 0
      var rxGap = 0L
      synchronized(lock) {
        pending = queue.size
        rxCount = rxFramesInWindow
        rxGap = rxMaxGapMs
        rxFramesInWindow = 0
        rxMaxGapMs = 0L
      }
      framesInWindow = 0
      windowStart = now
      if (streaming && !streamErrored && !awaitingReady) {
        Log.d(TAG, "render fps=$rawFps shown=$fps pending=$pending rx=$rxCount rxMaxGap=${rxGap}ms")
        // 出过画面后即使这一秒 0 帧也保持 streaming：让 ABR 把 0 帧当作低帧窗口连续计数并降码率，
        // 不能切到 waiting 清空 ABR 统计、只剩无限重连；但看门狗已报 error 或正在等新 ready 时必须停发，
        // 不能把共享屏刚排上的重连定时器取消，也不能把切档等待误翻回 streaming。
        emitFromAny("streaming", fps)
      }
    }

    fun drain(c: MediaCodec, timeoutUs: Long) {
      for (round in 0 until 4) {
        val outIdx = c.dequeueOutputBuffer(info, if (round == 0) timeoutUs else 0)
        if (outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          val f = c.outputFormat
          if (f.containsKey(MediaFormat.KEY_WIDTH)) outW = f.getInteger(MediaFormat.KEY_WIDTH)
          if (f.containsKey(MediaFormat.KEY_HEIGHT)) outH = f.getInteger(MediaFormat.KEY_HEIGHT)
          continue
        }
        if (outIdx < 0) break
        val render = info.size > 0 && (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0
        if (render) {
          // 开源低延迟客户端（Moonlight/Parsec）做法：解码完成立刻交给 SurfaceFlinger 按屏幕
          // VSync 上屏，不做应用层 60Hz 节拍等待——节拍等待会让解码线程每帧睡满 16.7ms，
          // 网络微突发全部堆成 3~9 帧（50~150ms）延迟，还因发端 61~62fps 超额输入周期性丢帧。
          // 队列超过高水位时只解码不上屏，快速追到只剩最新一帧，保持低延迟且参考链不断。
          val pending = synchronized(lock) { queue.size }
          if (pending > LATENCY_HIGH_FRAMES) droppingBacklog = true
          if (droppingBacklog) {
            c.releaseOutputBuffer(outIdx, false)
            if (pending <= LATENCY_LOW_FRAMES) droppingBacklog = false
            break
          }
          c.releaseOutputBuffer(outIdx, true)
          onRendered()
          break
        }
        c.releaseOutputBuffer(outIdx, false)
      }
    }

    try {
      while (true) {
        var frame: Frame? = null
        var newSps: ByteArray? = null
        var newPps: ByteArray? = null
        var newW = 0
        var newH = 0
        var serial = 0L
        var surfId = 0L
        var surf: Surface? = null

        var stopLoop = false
        var releaseForNoSurface = false
        synchronized(lock) {
          while (decodeRunning && epoch == decodeEpoch) {
            serial = cfgSerial
            surfId = surfaceSerial
            surf = surface
            val surfOk = surfaceReady && surf != null && surf.isValid
            val haveCfg = cfgSps != null && cfgPps != null
            if (!surfOk && (codec != null || staleSurfaces.isNotEmpty())) {
              releaseForNoSurface = true
              break
            }
            if (surfOk && haveCfg && (serial != appliedCfg || surfId != appliedSurface)) {
              newSps = cfgSps
              newPps = cfgPps
              newW = cfgW
              newH = cfgH
              break
            }
            if (surfOk && haveCfg && serial == appliedCfg && surfId == appliedSurface && queue.isNotEmpty()) {
              frame = queue.removeFirst()
              break
            }
            try {
              lock.wait(4)
            } catch (_: InterruptedException) {
              break
            }
          }
          if (!decodeRunning || epoch != decodeEpoch) stopLoop = true
        }
        if (stopLoop) break
        if (releaseForNoSurface) {
          // 画面表面没了：在解码线程里先停 codec，再释放主线程入队的旧 Surface，随后等新表面重新建解码器。
          val old = codec
          codec = null
          old?.let { releaseCodec(it) }
          appliedCfg = -1L
          appliedSurface = -1L
          waitKey = true
          oversizedKeyframes = 0
          streaming = false
          framesInWindow = 0
          windowStart = SystemClock.elapsedRealtime()
          releaseStaleSurfaces()
          continue
        }

        if (newSps != null && newPps != null) {
          codec?.let { releaseCodec(it) }
          codec = null
          releaseStaleSurfaces()
          appliedCfg = serial
          appliedSurface = surfId
          waitKey = true
          oversizedKeyframes = 0
          // 新编码配置/新画面表面等于重新起播：必须回到未出流状态，首帧上屏时立刻上报 streaming，
          // 否则 ABR 重建管线后 HUD 会一直停在等待态直到下一次整秒帧率上报。
          streaming = false
          framesInWindow = 0
          windowStart = SystemClock.elapsedRealtime()
          csd = withStartCode(newSps) + withStartCode(newPps)
          outW = if (newW > 0) newW else FALLBACK_WIDTH
          outH = if (newH > 0) newH else FALLBACK_HEIGHT
          codec = try {
            createCodec(surf!!, newSps, newPps, newW, newH)
          } catch (e: Throwable) {
            Log.w(TAG, "create decoder failed: ${e.message}")
            null
          }
          if (codec == null) {
            streaming = false
            streamErrored = true
            stallReported = true
            emitFromAny("error", 0)
          } else {
            // 解码器是新建/重建的，必须等 IDR 才能出帧；主动补要一帧，不干等周期关键帧。
            requestKeyframeFromAnyThread(WAIT_KEYFRAME_REQ_INTERVAL_MS)
          }
          continue
        }

        val c = codec
        if (c == null) {
          // 还没 ready / 还没建起解码器时也要走看门狗：非交互预览没有主线程 stallTick，
          // 否则被控端漏回 ready 时会永远停在「正在等待电脑画面」。
          if (frame == null) checkFrameStall(SystemClock.elapsedRealtime())
          continue
        }

        val f = frame
        if (f == null) {
          // 看门狗与主线程共用同一判据：先请求关键帧原地恢复，持续 10 秒无帧才 error 重连；
          // 若只是还没等到 ready，8 秒仍无任何解码配置也重连一次，避免一直转圈假等待。
          checkFrameStall(SystemClock.elapsedRealtime())
          try {
            // 解码完成立刻出队：阻塞等最多 6ms（有输出立即醒），不再固定 wait(4) 睡 4ms 才回来收帧。
            drain(c, 6_000)
            publishFps()
          } catch (e: MediaCodec.CodecException) {
            Log.w(TAG, "drain codec error: ${e.message}")
            releaseCodec(c)
            codec = null
            appliedCfg = -1L
            appliedSurface = -1L
            waitKey = true
            oversizedKeyframes = 0
            if (epoch == decodeEpoch) synchronized(lock) { cueOverflowLocked() }
            requestKeyframeFromAnyThread(WAIT_KEYFRAME_REQ_INTERVAL_MS)
          } catch (e: Throwable) {
            Log.w(TAG, "drain error: ${e.message}")
          }
          continue
        }

        if (waitKey) {
          if (!f.key) continue
          waitKey = false
        }
        try {
          val annex = toAnnexB(f.payload, f.offset, f.key, csd)
          val inIdx = c.dequeueInputBuffer(4_000)
          if (inIdx < 0) {
            synchronized(lock) { queue.addFirst(f) }
            drain(c, 6_000)
            publishFps()
            continue
          }
          val buf = c.getInputBuffer(inIdx)
          if (buf == null || buf.capacity() < annex.size) {
            c.queueInputBuffer(inIdx, 0, 0, f.ptsUs, 0)
            waitKey = true
            // 单帧超出解码器输入缓冲时不能干等约 4 秒一次的周期关键帧：清队列回到等关键帧并立刻补要 IDR。
            synchronized(lock) { if (epoch == decodeEpoch) cueOverflowLocked() }
            val need = annex.size
            val cap = buf?.capacity() ?: 0
            Log.w(TAG, "decoder input buffer too small: need=$need cap=$cap key=${f.key}")
            // 普通 P 帧超限通常下一帧就正常；连续两个关键帧都塞不进 4MB 缓冲说明该档位 IDR 体积
            // 超过解码器能力，继续无限索要 IDR 只会死循环，报错交给共享屏重连并让 ABR 降码率。
            if (f.key) oversizedKeyframes += 1 else oversizedKeyframes = 0
            if (oversizedKeyframes >= 2) {
              stallReported = true
              streamErrored = true
              awaitingReady = false
              Log.w(TAG, "decoder keyframe repeatedly exceeds input buffer: need=$need cap=$cap")
              emitFromAny("error", 0)
              break
            }
            requestKeyframeFromAnyThread(WAIT_KEYFRAME_REQ_INTERVAL_MS)
          } else {
            oversizedKeyframes = 0
            buf.clear()
            buf.put(annex)
            c.queueInputBuffer(
              inIdx,
              0,
              annex.size,
              f.ptsUs,
              if (f.key) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0,
            )
          }
          // 送帧后最多阻塞 6ms 等解码输出（有输出立刻返回），避免先睡 4ms 再收帧白加几毫秒。
          drain(c, 6_000)
          publishFps()
        } catch (e: MediaCodec.CodecException) {
          Log.w(TAG, "decode codec error: ${e.message}")
          try {
            releaseCodec(c)
          } catch (_: Throwable) {
            // 忽略
          }
          codec = null
          appliedCfg = -1L
          appliedSurface = -1L
          waitKey = true
          oversizedKeyframes = 0
          synchronized(lock) { if (epoch == decodeEpoch) cueOverflowLocked() }
          requestKeyframeFromAnyThread(WAIT_KEYFRAME_REQ_INTERVAL_MS)
        } catch (e: Throwable) {
          Log.w(TAG, "decode error: ${e.message}")
        }
      }
    } finally {
      codec?.let { releaseCodec(it) }
      releaseStaleSurfaces()
    }
  }
}