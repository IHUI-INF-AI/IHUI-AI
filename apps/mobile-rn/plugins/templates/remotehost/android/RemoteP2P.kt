// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌​​‌​​‌​‍‍‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
package __PACKAGE__.remotehost

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import org.json.JSONObject
import org.webrtc.DataChannel
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpReceiver
import org.webrtc.RtpTransceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import java.nio.ByteBuffer
import java.nio.charset.StandardCharsets
import java.util.UUID
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * 手机原生远控的 P2P 直连通道（WebRTC DataChannel，2027-01-02）。
 *
 * 中继链路必须走「手机 → 服务器 → 电脑 → 服务器 → 手机」两个来回，物理下限就是两端到服务器的
 * 往返之和（实测约 48ms，HUD 长期 50~80ms）。网页端早已有 P2P 打洞直连，手机原生远控却一直
 * 只走 WebSocket 中继，这是移动端延迟降不下去的结构性原因。
 *
 * 本类复用 App 已打包的 react-native-webrtc 原生库与 PeerConnectionFactory（不新建工厂、
 * 不重复加载 so），通过现有 WS 转发 p2p_offer / p2p_answer 信令，建立 video / input 两条
 * DataChannel：视频帧沿用被控端的分段协议（frameId/segIndex/segCount），输入事件与 RTT
 * 探针走 input 通道。打洞失败或直连断开时静默回落中继，不打断正在播放的画面。
 */
class RemoteP2P(
  private val context: Context,
  private val factoryProvider: () -> PeerConnectionFactory?,
  private val callback: Callback,
) {
  interface Callback {
    fun onP2POffer(nonce: String, sdp: String, fast: Boolean)
    /** "p2p" 直连已通；"relay" 回落或打洞失败。 */
    fun onP2PState(state: String, detail: String)
    fun onP2PVideo(payload: ByteArray)
    /** 无序不可靠通道丢片导致帧号跳号时通知上层补关键帧；missing=跳过的帧数。 */
    fun onP2PFrameGap(missing: Int) {}
    fun onP2PPong(rttMs: Int)
  }

  companion object {
    private const val TAG = "IHUIRemotePreview"
    private const val RETRY_MIN_MS = 2_000L
    private const val RETRY_MAX_MS = 15_000L
    private const val LAN_CONNECT_TIMEOUT_MS = 1_500L
    private const val WAN_CONNECT_TIMEOUT_MS = 8_000L
    private const val LAN_GATHER_WAIT_MS = 300L
    private const val WAN_GATHER_WAIT_MS = 2_000L
    // 刚建 PeerConnection 时 libwebrtc 的 NetworkMonitor 还没把蜂窝/Wi-Fi 网卡回调过来
    // （实测 5G 上约 25~30ms），若立刻 setLocalDescription 会以「零候选」瞬间 COMPLETE，
    // 发出 471 字节空 SDP 永远打不通。先等网卡就绪再开始收集。
    private const val OFFER_START_DELAY_MS = 220L
    private const val DISCONNECT_GRACE_MS = 2_000L
    private const val RTT_INTERVAL_MS = 1_000L
    private const val RTT_DEAD_MS = 5_000L
    private const val P2P_VIDEO_STALL_MS = 4_000L
    private const val P2P_FIRST_VIDEO_MS = 6_000L
    private val STUN_URLS = listOf(
      "stun:stun.chat.bilibili.com:3478",
      "stun:stun.miwifi.com:3478",
      "stun:stun.douyucdn.cn:18000",
    )
    // WebRTC 原生对象销毁统一走全进程共享的后台单线程：绝不能在主线程持 lock 时调
    // DataChannel.unregisterObserver()——信令线程的 onStateChange 也在等同一把 lock，
    // 实测会互锁 5 秒触发 ANR（Input dispatching timed out）。共享线程不随实例增长，
    // 不持 lock 做销毁，信令线程可正常拿锁收尾；main 只改状态、立即返回。
    private val teardownExecutor: ExecutorService = Executors.newSingleThreadExecutor { r ->
      Thread(r, "ihui-p2p-teardown").apply { isDaemon = true }
    }
  }

  private data class SegmentEntry(val parts: Array<ByteArray?>, var got: Int)

  private val main = Handler(Looper.getMainLooper())
  private val lock = Any()
  private val segLock = Any()
  private val segments = LinkedHashMap<Long, SegmentEntry>()
  private var lastDeliveredFid = 0L
  private val rttSamples = ArrayDeque<Int>()

  private var enabled = false
  private var attemptId = 0L
  private var pc: PeerConnection? = null
  private var videoChannel: DataChannel? = null
  private var inputChannel: DataChannel? = null
  private var nonce = ""
  private var currentFast = false
  private var offerSent = false
  @Volatile private var candidateCount = 0
  private var offerGatherTimer: Runnable? = null
  private var connectTimer: Runnable? = null
  private var graceTimer: Runnable? = null
  private var retryTimer: Runnable? = null
  private var retryDelayMs = RETRY_MIN_MS
  private var connected = false
  @Volatile private var connectedAt = 0L
  @Volatile private var lastPongAt = 0L
  @Volatile private var lastVideoAt = 0L
  private var rttRunning = false

  fun start() {
    main.post {
      synchronized(lock) {
        enabled = true
        if (connected || pc != null) return@post
        retryDelayMs = RETRY_MIN_MS
        removeRetryLocked()
        launchAttemptLocked(onWifi())
      }
    }
  }

  fun stop() {
    main.post {
      synchronized(lock) {
        enabled = false
        attemptId += 1
        removeRetryLocked()
        closeCurrentLocked()
        resetRttLocked()
      }
    }
  }

  fun isConnected(): Boolean = synchronized(lock) { connected }

  fun sendInput(event: JSONObject): Boolean {
    val ch = synchronized(lock) { if (connected) inputChannel else null } ?: return false
    if (ch.state() != DataChannel.State.OPEN) return false
    return try {
      val bytes = event.toString().toByteArray(StandardCharsets.UTF_8)
      ch.send(DataChannel.Buffer(ByteBuffer.wrap(bytes), false))
    } catch (_: Throwable) {
      false
    }
  }

  fun handleAnswer(nonce: String, sdp: String) {
    if (nonce.isEmpty() || sdp.isEmpty()) return
    val target: PeerConnection
    val attempt: Long
    synchronized(lock) {
      if (nonce != this.nonce || pc == null) return
      target = pc!!
      attempt = attemptId
    }
    try {
      val candCount = sdp.split("\r\n", "\n").count { it.startsWith("a=candidate:") }
      target.setRemoteDescription(
        SimpleSdpObserver({
          Log.i(TAG, "p2p remote answer set cands=$candCount")
        }, { err ->
          failAttempt(attempt, "answer_failed:$err")
        }),
        SessionDescription(SessionDescription.Type.ANSWER, sdp),
      )
    } catch (t: Throwable) {
      failAttempt(attempt, "answer_throw:${t.message}")
    }
  }

  private fun onWifi(): Boolean {
    return try {
      val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        ?: return false
      val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
      caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
    } catch (_: Throwable) {
      false
    }
  }

  private fun removeRetryLocked() {
    retryTimer?.let { main.removeCallbacks(it) }
    retryTimer = null
  }

  private fun resetRttLocked() {
    rttRunning = false
    lastPongAt = 0L
    lastVideoAt = 0L
    connectedAt = 0L
    synchronized(rttSamples) { rttSamples.clear() }
  }

  private fun closeCurrentLocked() {
    offerGatherTimer?.let { main.removeCallbacks(it) }
    offerGatherTimer = null
    connectTimer?.let { main.removeCallbacks(it) }
    connectTimer = null
    graceTimer?.let { main.removeCallbacks(it) }
    graceTimer = null
    rttRunning = false
    val oldVideo = videoChannel
    val oldInput = inputChannel
    val oldPc = pc
    videoChannel = null
    inputChannel = null
    pc = null
    nonce = ""
    offerSent = false
    candidateCount = 0
    connected = false
    connectedAt = 0L
    lastPongAt = 0L
    lastVideoAt = 0L
    synchronized(segLock) {
      segments.clear()
      lastDeliveredFid = 0L
    }
    // 关键：不在这里同步调用 unregisterObserver/close/dispose（调用方都拿着 lock
    // 且可能在主线程），交给后台销毁线程，避免与 WebRTC 信令线程互锁导致 ANR。
    val videoToClose = oldVideo
    val inputToClose = oldInput
    val pcToClose = oldPc
    if (videoToClose != null || inputToClose != null || pcToClose != null) {
      try {
        teardownExecutor.execute {
          try {
            videoToClose?.unregisterObserver()
            videoToClose?.close()
            videoToClose?.dispose()
          } catch (_: Throwable) {
          }
          try {
            inputToClose?.unregisterObserver()
            inputToClose?.close()
            inputToClose?.dispose()
          } catch (_: Throwable) {
          }
          try {
            pcToClose?.close()
            pcToClose?.dispose()
          } catch (_: Throwable) {
          }
        }
      } catch (_: Throwable) {
      }
    }
  }

  private fun launchAttemptLocked(fastLan: Boolean) {
    if (!enabled) return
    val attempt = ++attemptId
    closeCurrentLocked()
    val factory = factoryProvider()
    if (factory == null) {
      Log.w(TAG, "p2p skip: webrtc factory unavailable")
      callback.onP2PState("relay", "no_factory")
      scheduleRetryLocked()
      return
    }
    val nextNonce = UUID.randomUUID().toString().replace("-", "")
    currentFast = fastLan
    nonce = nextNonce
    offerSent = false
    candidateCount = 0

    val iceServers = if (fastLan) emptyList() else STUN_URLS.map {
      PeerConnection.IceServer.builder(it).createIceServer()
    }
    val config = PeerConnection.RTCConfiguration(iceServers).apply {
      sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
      bundlePolicy = PeerConnection.BundlePolicy.MAXBUNDLE
    }
    val observer = object : PeerConnection.Observer {
      override fun onSignalingChange(state: PeerConnection.SignalingState) {}
      override fun onIceConnectionChange(state: PeerConnection.IceConnectionState) {
        when (state) {
          PeerConnection.IceConnectionState.CONNECTED,
          PeerConnection.IceConnectionState.COMPLETED -> markConnectedIfReady(attempt)
          PeerConnection.IceConnectionState.FAILED,
          PeerConnection.IceConnectionState.CLOSED -> failAttempt(attempt, "ice_${state.name.lowercase()}")
          PeerConnection.IceConnectionState.DISCONNECTED -> scheduleDisconnectGrace(attempt)
          else -> {}
        }
      }
      override fun onConnectionChange(state: PeerConnection.PeerConnectionState) {
        when (state) {
          PeerConnection.PeerConnectionState.CONNECTED -> markConnectedIfReady(attempt)
          PeerConnection.PeerConnectionState.DISCONNECTED -> scheduleDisconnectGrace(attempt)
          PeerConnection.PeerConnectionState.FAILED,
          PeerConnection.PeerConnectionState.CLOSED -> failAttempt(attempt, "pc_${state.name.lowercase()}")
          else -> {}
        }
      }
      override fun onIceConnectionReceivingChange(receiving: Boolean) {}
      override fun onIceGatheringChange(state: PeerConnection.IceGatheringState) {
        if (state == PeerConnection.IceGatheringState.COMPLETE) {
          if (candidateCount > 0) {
            trySendOffer(attempt)
          } else {
            // 收集刚结束但网卡候选还没回调上来：给 150ms 宽限，别发空 SDP。
            main.postDelayed({ if (attempt == currentAttempt()) trySendOffer(attempt) }, 150L)
          }
        }
      }
      override fun onIceCandidate(candidate: IceCandidate?) {
        if (candidate != null) {
          candidateCount += 1
        }
      }
      override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>?) {}
      override fun onAddStream(stream: MediaStream?) {}
      override fun onRemoveStream(stream: MediaStream?) {}
      override fun onDataChannel(channel: DataChannel?) {}
      override fun onRenegotiationNeeded() {}
      override fun onAddTrack(receiver: RtpReceiver?, streams: Array<out MediaStream>?) {}
    }
    val created = try {
      factory.createPeerConnection(config, observer)
    } catch (t: Throwable) {
      Log.w(TAG, "p2p createPeerConnection failed: ${t.message}")
      null
    }
    if (created == null) {
      Log.w(TAG, "p2p skip: createPeerConnection returned null")
      callback.onP2PState("relay", "pc_null")
      scheduleRetryLocked()
      return
    }
    pc = created
    // 视频通道走「无序 + 不重传」（SCTP 部分可靠），对应开源串流把视频当 RTP 发的做法：
    // 丢一个分片直接丢这一帧，绝不像可靠有序通道那样把后面所有新帧一起卡住等重传。
    // input 通道保留可靠有序，键鼠按下/抬起与文本输入不能丢、不能乱序。
    val videoInit = DataChannel.Init().apply {
      ordered = false
      maxRetransmits = 0
    }
    val inputInit = DataChannel.Init().apply { ordered = true }
    val vChannel = try {
      created.createDataChannel("video", videoInit)
    } catch (t: Throwable) {
      Log.w(TAG, "p2p create video channel failed: ${t.message}")
      null
    }
    val iChannel = try {
      created.createDataChannel("input", inputInit)
    } catch (t: Throwable) {
      Log.w(TAG, "p2p create input channel failed: ${t.message}")
      null
    }
    if (vChannel == null || iChannel == null) {
      Log.w(TAG, "p2p skip: data channel unavailable")
      closeCurrentLocked()
      callback.onP2PState("relay", "dc_null")
      scheduleRetryLocked()
      return
    }
    videoChannel = vChannel
    inputChannel = iChannel
    vChannel.registerObserver(object : DataChannel.Observer {
      override fun onBufferedAmountChange(previousAmount: Long) {}
      override fun onStateChange() {
        val st = vChannel.state()
        if (st == DataChannel.State.OPEN) markConnectedIfReady(attempt)
        else if (st == DataChannel.State.CLOSED && attempt == currentAttempt()) {
          if (connected) failAttempt(attempt, "video_channel_closed")
        }
      }
      override fun onMessage(buffer: DataChannel.Buffer?) {
        if (buffer == null || !buffer.binary) return
        handleVideoBuffer(buffer)
      }
    })
    iChannel.registerObserver(object : DataChannel.Observer {
      override fun onBufferedAmountChange(previousAmount: Long) {}
      override fun onStateChange() {
        if (iChannel.state() == DataChannel.State.OPEN) markConnectedIfReady(attempt)
      }
      override fun onMessage(buffer: DataChannel.Buffer?) {
        if (buffer == null || buffer.binary) return
        handleInputBuffer(buffer)
      }
    })
    Log.i(TAG, "p2p attempt start fast=$fastLan nonce=${nextNonce.take(8)}")
    val startOffer = Runnable {
      if (attempt != currentAttempt()) return@Runnable
      try {
        created.createOffer(
          SimpleSdpObserver({ offer ->
            if (offer == null) {
              failAttempt(attempt, "offer_null")
            } else {
              try {
                created.setLocalDescription(
                  SimpleSdpObserver({
                    // onSetSuccess 时 iceGatheringState 可能还是「已完成」的初始值，
                    // 不能据此立刻发 offer；统一等 onIceGatheringChange 或兜底定时器，
                    // 确保 SDP 里已经带上 host / srflx / IPv6 候选。
                    val deadline = if (fastLan) LAN_GATHER_WAIT_MS else WAN_GATHER_WAIT_MS
                    val timer = Runnable {
                      if (attempt == currentAttempt()) trySendOffer(attempt)
                    }
                    main.postDelayed(timer, deadline)
                    offerGatherTimer = timer
                  }, { err -> failAttempt(attempt, "set_local_failed:$err") }),
                  offer,
                )
              } catch (t: Throwable) {
                failAttempt(attempt, "set_local_throw:${t.message}")
              }
            }
          }, { err -> failAttempt(attempt, "create_offer_failed:$err") }),
          MediaConstraints(),
        )
      } catch (t: Throwable) {
        failAttempt(attempt, "create_offer_throw:${t.message}")
      }
    }
    main.postDelayed(startOffer, OFFER_START_DELAY_MS)
    val connectTimeout = if (fastLan) LAN_CONNECT_TIMEOUT_MS else WAN_CONNECT_TIMEOUT_MS
    val timeoutRunnable = Runnable {
      synchronized(lock) {
        if (attempt != attemptId) return@Runnable
        if (fastLan) {
          Log.i(TAG, "p2p lan attempt timeout, upgrade to wan")
          launchAttemptLocked(false)
        } else {
          failAttempt(attempt, "connect_timeout")
        }
      }
    }
    connectTimer = timeoutRunnable
    main.postDelayed(timeoutRunnable, OFFER_START_DELAY_MS + connectTimeout)
  }

  private fun currentAttempt(): Long = synchronized(lock) { attemptId }

  private fun trySendOffer(attempt: Long) {
    val desc: SessionDescription
    val n: String
    val fast: Boolean
    synchronized(lock) {
      if (attempt != attemptId || offerSent || pc == null) return
      val local = pc?.localDescription ?: return
      desc = local
      n = nonce
      fast = currentFast
      offerSent = true
    }
    offerGatherTimer?.let { main.removeCallbacks(it) }
    offerGatherTimer = null
    Log.i(TAG, "p2p offer ready fast=$fast cand=$candidateCount len=${desc.description.length}")
    callback.onP2POffer(n, desc.description, fast)
  }

  private fun markConnectedIfReady(attempt: Long) {
    var notify = false
    synchronized(lock) {
      if (attempt != attemptId || connected || pc == null) return
      val v = videoChannel ?: return
      val i = inputChannel ?: return
      if (v.state() != DataChannel.State.OPEN || i.state() != DataChannel.State.OPEN) return
      val pcState = try { pc?.connectionState() } catch (_: Throwable) { null }
      val iceState = try { pc?.iceConnectionState() } catch (_: Throwable) { null }
      val linkUp = pcState == PeerConnection.PeerConnectionState.CONNECTED ||
        iceState == PeerConnection.IceConnectionState.CONNECTED ||
        iceState == PeerConnection.IceConnectionState.COMPLETED
      if (!linkUp) return
      connected = true
      connectedAt = SystemClock.elapsedRealtime()
      lastPongAt = connectedAt
      lastVideoAt = 0L
      retryDelayMs = RETRY_MIN_MS
      connectTimer?.let { main.removeCallbacks(it) }
      connectTimer = null
      graceTimer?.let { main.removeCallbacks(it) }
      graceTimer = null
      offerGatherTimer?.let { main.removeCallbacks(it) }
      offerGatherTimer = null
      notify = true
    }
    if (!notify) return
    Log.i(TAG, "p2p connected fast=$currentFast")
    callback.onP2PState("p2p", if (currentFast) "lan" else "wan")
    main.post { startRttLoop() }
  }

  private fun scheduleDisconnectGrace(attempt: Long) {
    main.post {
      synchronized(lock) {
        if (attempt != attemptId || !connected || graceTimer != null) return@post
        val r = Runnable {
          synchronized(lock) { graceTimer = null }
          val stillBad: Boolean
          synchronized(lock) {
            if (attempt != attemptId || !connected) return@Runnable
            val state = try { pc?.connectionState() } catch (_: Throwable) { null }
            val ice = try { pc?.iceConnectionState() } catch (_: Throwable) { null }
            stillBad = state != PeerConnection.PeerConnectionState.CONNECTED &&
              ice != PeerConnection.IceConnectionState.CONNECTED &&
              ice != PeerConnection.IceConnectionState.COMPLETED
          }
          if (stillBad) failAttempt(attempt, "disconnected")
        }
        graceTimer = r
        main.postDelayed(r, DISCONNECT_GRACE_MS)
      }
    }
  }

  private fun startRttLoop() {
    synchronized(lock) {
      if (!connected || rttRunning) return
      rttRunning = true
    }
    main.postDelayed(rttTick, 120L)
  }

  private val rttTick = object : Runnable {
    override fun run() {
      val ch: DataChannel
      val attempt: Long
      val shouldContinue: Boolean
      synchronized(lock) {
        shouldContinue = enabled && connected && inputChannel != null
        if (!shouldContinue) {
          rttRunning = false
          return
        }
        ch = inputChannel!!
        attempt = attemptId
      }
      if (ch.state() != DataChannel.State.OPEN) {
        failAttempt(attempt, "input_not_open")
        return
      }
      val now = SystemClock.elapsedRealtime()
      if (lastPongAt > 0L && now - lastPongAt > RTT_DEAD_MS) {
        failAttempt(attempt, "rtt_timeout")
        return
      }
      val vAt = if (lastVideoAt > 0L) lastVideoAt else connectedAt
      val videoBudget = if (lastVideoAt > 0L) P2P_VIDEO_STALL_MS else P2P_FIRST_VIDEO_MS
      if (vAt > 0L && now - vAt > videoBudget) {
        failAttempt(attempt, "video_stall")
        return
      }
      try {
        val ping = "{\"type\":\"__rtt_ping\",\"t\":$now}".toByteArray(StandardCharsets.UTF_8)
        ch.send(DataChannel.Buffer(ByteBuffer.wrap(ping), false))
      } catch (_: Throwable) {
        failAttempt(attempt, "rtt_send_failed")
        return
      }
      main.postDelayed(this, RTT_INTERVAL_MS)
    }
  }

  private fun failAttempt(attempt: Long, reason: String) {
    main.post {
      val wasConnected: Boolean
      synchronized(lock) {
        if (attempt != attemptId) return@post
        wasConnected = connected
        attemptId += 1
        closeCurrentLocked()
        resetRttLocked()
      }
      Log.i(TAG, "p2p fallback reason=$reason wasConnected=$wasConnected")
      // 平台已不做视频中继：首次打洞失败也要上报，让界面立刻提示并按退避重新打洞，
      // 不能干等 WS 首帧（现在 WS 永远不会有视频帧）。
      callback.onP2PState("relay", reason)
      synchronized(lock) {
        if (enabled) scheduleRetryLocked()
      }
    }
  }

  private fun scheduleRetryLocked() {
    if (!enabled || retryTimer != null) return
    val delay = retryDelayMs
    retryDelayMs = (retryDelayMs * 2).coerceAtMost(RETRY_MAX_MS)
    val r = Runnable {
      synchronized(lock) {
        retryTimer = null
        if (!enabled || connected || pc != null) return@Runnable
        launchAttemptLocked(onWifi())
      }
    }
    retryTimer = r
    main.postDelayed(r, delay)
  }

  private fun handleInputBuffer(buffer: DataChannel.Buffer) {
    val dup = buffer.data.duplicate()
    if (!dup.hasRemaining()) return
    val bytes = ByteArray(dup.remaining())
    dup.get(bytes)
    try {
      val msg = JSONObject(String(bytes, StandardCharsets.UTF_8))
      if (msg.optString("type") != "__rtt_pong") return
      val sentAt = msg.optLong("t", 0L)
      if (sentAt <= 0L) return
      val now = SystemClock.elapsedRealtime()
      val rtt = (now - sentAt).toInt().coerceIn(0, 9999)
      lastPongAt = now
      val median: Int
      synchronized(rttSamples) {
        rttSamples.addLast(rtt)
        while (rttSamples.size > 3) rttSamples.removeFirst()
        val sorted = rttSamples.sorted()
        median = sorted[(sorted.size - 1) / 2]
      }
      callback.onP2PPong(median)
    } catch (_: Throwable) {
      // 非协议消息忽略
    }
  }

  private fun handleVideoBuffer(buffer: DataChannel.Buffer) {
    val dup = buffer.data.duplicate()
    val n = dup.remaining()
    if (n < 8) return
    val bytes = ByteArray(n)
    dup.get(bytes)
    val fid = (bytes[0].toLong() and 0xFFL) or
      ((bytes[1].toLong() and 0xFFL) shl 8) or
      ((bytes[2].toLong() and 0xFFL) shl 16) or
      ((bytes[3].toLong() and 0xFFL) shl 24)
    val idx = ((bytes[4].toInt() and 0xFF) or ((bytes[5].toInt() and 0xFF) shl 8))
    val cnt = ((bytes[6].toInt() and 0xFF) or ((bytes[7].toInt() and 0xFF) shl 8))
    if (cnt <= 0 || idx >= cnt || cnt > 4096) return
    val part = bytes.copyOfRange(8, n)
    var payload: ByteArray? = null
    var gap = 0
    synchronized(segLock) {
      if (fid <= lastDeliveredFid) return
      var entry = segments[fid]
      if (entry == null) {
        entry = SegmentEntry(arrayOfNulls<ByteArray>(cnt), 0)
        segments[fid] = entry
        // 无序到达可能先来新帧：始终淘汰帧号最小的未完成帧，最多保留 6 帧（约 100ms）。
        while (segments.size > 6) {
          val oldest = segments.keys.minOrNull() ?: break
          if (oldest == fid) break
          segments.remove(oldest)
        }
      }
      if (entry.parts.size != cnt) {
        segments.remove(fid)
        return
      }
      if (entry.parts[idx] == null) {
        entry.parts[idx] = part
        entry.got += 1
      }
      if (entry.got == cnt) {
        segments.remove(fid)
        var total = 0
        for (p in entry.parts) total += p?.size ?: 0
        val out = ByteArray(total)
        var off = 0
        for (p in entry.parts) {
          if (p == null) return
          System.arraycopy(p, 0, out, off, p.size)
          off += p.size
        }
        if (fid <= lastDeliveredFid) return
        if (lastDeliveredFid > 0L && fid > lastDeliveredFid + 1) {
          gap = (fid - lastDeliveredFid - 1).coerceAtMost(999L).toInt()
        }
        lastDeliveredFid = fid
        payload = out
      }
    }
    val completed = payload ?: return
    lastVideoAt = SystemClock.elapsedRealtime()
    if (gap > 0) callback.onP2PFrameGap(gap)
    callback.onP2PVideo(completed)
  }

  private inner class SimpleSdpObserver(
    private val onOk: (SessionDescription?) -> Unit,
    private val onErr: (String) -> Unit,
  ) : SdpObserver {
    override fun onCreateSuccess(sdp: SessionDescription?) = onOk(sdp)
    override fun onSetSuccess() = onOk(null)
    override fun onCreateFailure(error: String?) = onErr(error ?: "unknown")
    override fun onSetFailure(error: String?) = onErr(error ?: "unknown")
  }
}
