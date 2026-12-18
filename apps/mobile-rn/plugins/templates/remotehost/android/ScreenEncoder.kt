// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.projection.MediaProjection
import android.util.Base64
import android.util.Log
import android.view.Surface

/**
 * 屏幕采集 + H.264 硬件编码（Android 被控端，2026-12-05）。
 *
 * 输出与 web 控制端（WebCodecs）严格对齐：
 *  - 先通过 onReady 交付 avc1 编码串与 base64 的 avcC（SPS/PPS），控制端拿它 configure 解码器；
 *  - 之后每帧交出 AVCC（4 字节大端长度前缀 + NALU），不是 Android 原生的 Annex-B，
 *    因为 WebCodecs 在带 description 时必须吃长度前缀格式。
 *
 * 编码参数按实时优先：CBR + 1 秒一个关键帧 + KEY_LATENCY=0（支持的机型会显著降延迟）。
 */
class ScreenEncoder(
  private val projection: MediaProjection,
  private val width: Int,
  private val height: Int,
  private val densityDpi: Int,
  private val fps: Int,
  private val bitrate: Int,
  private val onReady: (codec: String, avcCBase64: String) -> Unit,
  private val onFrame: (data: ByteArray, keyframe: Boolean, ptsMs: Long) -> Unit,
) {
  private var codec: MediaCodec? = null
  private var surface: Surface? = null
  private var display: VirtualDisplay? = null
  private var thread: Thread? = null

  /**
   * 本机镜像屏的 displayId（2026-12-14 补）。
   *
   * 枚举显示器时要把自己建的这块 VirtualDisplay 排除掉 —— 否则控制端会看到
   * 「2 块屏」，第二块就是镜像自己，点进去等于递归看自己。未建屏时为 -1。
   */
  val mirrorDisplayId: Int
    get() = display?.display?.displayId ?: -1

  // —— 帧管道（2026-12-11 机主定案：#14 采集/编码/发送三段解耦）——
  // 编码输出线程只负责「取帧入队」，独立发送线程负责 socket.send。
  // 队列有界（2 帧）且丢旧保新：网络一慢，旧帧被丢掉，延迟不累积；
  // 以前单线程直连 socket 时，积压全压在 okhttp 内部队列（16MB≈16 秒画面），
  // 表现就是 30/60 漂移、越看越延迟。
  private var sender: Thread? = null
  private val frameLock = Object()
  private val frameQueue = ArrayDeque<Frame>()
  private val minIntervalMs = 1000L / fps.coerceAtLeast(1)
  @Volatile private var dropped = 0L
  @Volatile private var sentCount = 0L
  private var lastQueuedPts = -1L

  @Volatile private var running = false
  /** 控制端断开后进入待命：不销毁 VirtualDisplay，只停发帧（2026-12-13）。 */
  @Volatile private var paused = false
  private var displayReady = false
  private var sps: ByteArray? = null
  private var pps: ByteArray? = null
  private var readySent = false
  private val info = MediaCodec.BufferInfo()

  @Synchronized
  fun start() {
    // 2026-12-11: 控制端会周期性补发 start（防"画面停住"自动重连），这里必须幂等 ——
    // 同一个 MediaProjection 上重复 createVirtualDisplay 会抛
    // "Don't take multiple captures..." 直接把 host 打崩（实测 host_offline 反复出现）。
    // 2026-12-13: VirtualDisplay 与 MediaProjection 是一对一绑定，Android 14+ 对同一实例
    // 第二次 createVirtualDisplay 直接抛 "Don't re-use the resultData / Don't take multiple captures"，
    // 这是真机上"只能出 2~3 帧、再连就黑屏"的根因。所以 display 建过一次后只做 resume，绝不重建。
    if (displayReady) {
      paused = false
      // 2026-12-14: 断网/发送异常会把采集或发送线程打死，但 running/displayReady 仍是 true，
      // 只看这两面就 resume 等于把 paused 翻回 false 却没人取帧 —— 真机现象是"重连后一帧不出"。
      // 所以 resume 前按线程存活与否决定是否重启，VirtualDisplay / codec 一律不动（二次创建会被系统拒）。
      if (thread?.isAlive != true) {
        running = true
        thread = Thread({ drainLoop() }, "ihui-screen-encoder").also { it.start() }
        Log.i(TAG, "resume：采集线程已重启")
      }
      if (sender?.isAlive != true) {
        running = true
        sender = Thread({ senderLoop() }, "ihui-frame-sender").also { it.start() }
        Log.i(TAG, "resume：发送线程已重启")
      }
      synchronized(frameLock) { frameLock.notifyAll() }
      Log.i(TAG, "resume（复用已建立的 VirtualDisplay）")
      return
    }
    if (running) return
    if (codec != null) {
      try {
        stop()
      } catch (_: Throwable) {
      }
    }
    val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
      setInteger(
        MediaFormat.KEY_COLOR_FORMAT,
        MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface,
      )
      setInteger(MediaFormat.KEY_BIT_RATE, bitrate)
      setInteger(MediaFormat.KEY_FRAME_RATE, fps)
      setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
      setInteger(
        MediaFormat.KEY_BITRATE_MODE,
        MediaCodecInfo.EncoderCapabilities.BITRATE_MODE_CBR,
      )
      // 低延迟档：不支持的机型会忽略，不影响建立编码器
      try {
        setInteger(MediaFormat.KEY_LATENCY, 0)
      } catch (_: Throwable) {
      }
      try {
        setInteger(MediaFormat.KEY_PRIORITY, 0)
      } catch (_: Throwable) {
      }
    }

    val c = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    c.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    surface = c.createInputSurface()
    c.start()
    codec = c

    display = projection.createVirtualDisplay(
      "ihui-remote",
      width,
      height,
      densityDpi,
      DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
      surface,
      null,
      null,
    )

    running = true
    paused = false
    displayReady = true
    thread = Thread({ drainLoop() }, "ihui-screen-encoder").also { it.start() }
    sender = Thread({ senderLoop() }, "ihui-frame-sender").also { it.start() }
  }

  /**
   * 控制端重连后重发 avcC：服务端会把新的控制端接到同一条 host 连接上，
   * 它没收到 ready 就没有 description，解不出画面（2026-12-13 真机：断线重连后控制端一直"等待画面"）。
   */
  @Synchronized
  fun resendReady(): Boolean {
    val s = sps ?: return false
    val p = pps ?: return false
    onReady("avc1." + hex(s[1]) + hex(s[2]) + hex(s[3]), Base64.encodeToString(buildAvcC(s, p), Base64.NO_WRAP))
    return true
  }

  /** 控制端走了：保留 VirtualDisplay / 编码器，只停发帧，下次连接直接 resume（不再弹授权）。 */
  @Synchronized
  fun pause() {
    if (!displayReady) return
    paused = true
    synchronized(frameLock) { frameLock.notifyAll() }
    Log.i(TAG, "pause（保留屏幕采集，等待控制端重连）")
  }

  @Synchronized
  fun stop() {
    // 幂等：重复 stop（控制端点"停止"后又断开连接、Service 收摊）不能把已释放的对象再释放一次。
    if (!running && codec == null) return
    running = false
    paused = false
    synchronized(frameLock) { frameLock.notifyAll() }
    try {
      thread?.join(600)
    } catch (_: InterruptedException) {
    }
    thread = null
    try {
      sender?.join(600)
    } catch (_: InterruptedException) {
    }
    sender = null
    synchronized(frameLock) { frameQueue.clear() }
    try {
      codec?.stop()
    } catch (_: Throwable) {
    }
    try {
      codec?.release()
    } catch (_: Throwable) {
    }
    codec = null
    try {
      display?.release()
    } catch (_: Throwable) {
    }
    display = null
    try {
      surface?.release()
    } catch (_: Throwable) {
    }
    surface = null
    displayReady = false
  }

  private fun drainLoop() {
    val c = codec ?: return
    while (running) {
      val index = try {
        c.dequeueOutputBuffer(info, 12_000)
      } catch (_: Throwable) {
        // 2026-12-14: 采集异常不能只 break —— running 仍为 true，下一轮 start() 会误判线程健康、
        // 走 resume 分支空转。置 false 让 start() 的重启判断生效（线程已死会重建，codec 不重建）。
        running = false
        break
      }
      if (index == MediaCodec.INFO_TRY_AGAIN_LATER) continue
      if (index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) continue
      if (index < 0) continue

      val buffer = try {
        c.getOutputBuffer(index)
      } catch (_: Throwable) {
        null
      }
      if (buffer != null && info.size > 0) {
        buffer.position(info.offset)
        buffer.limit(info.offset + info.size)
        val raw = ByteArray(info.size)
        buffer.get(raw)
        val isConfig = (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0
        if (isConfig) {
          harvestConfig(raw)
        } else {
          val key = (info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0
          // avcC 还没发给控制端时，帧发过去也没人解得动，直接丢，等 config buffer
          if (readySent && !paused) {
            val avcc = toAvcc(raw)
            if (avcc.isNotEmpty()) enqueue(Frame(avcc, key, info.presentationTimeUs / 1000))
          }
        }
      }
      try {
        c.releaseOutputBuffer(index, false)
      } catch (_: Throwable) {
      }
    }
  }

  /** Android 编码器把 SPS/PPS 放在一个 config buffer 里（Annex-B 形态），这里拆出来。 */
  private fun harvestConfig(raw: ByteArray) {
    for (nal in splitAnnexB(raw)) {
      if (nal.isEmpty()) continue
      when (nal[0].toInt() and 0x1F) {
        7 -> sps = nal
        8 -> pps = nal
      }
    }
    val s = sps
    val p = pps
    if (s != null && p != null && !readySent) {
      readySent = true
      onReady("avc1." + hex(s[1]) + hex(s[2]) + hex(s[3]), Base64.encodeToString(buildAvcC(s, p), Base64.NO_WRAP))
    }
  }

  private fun hex(b: Byte): String = String.format("%02X", b.toInt() and 0xFF)

  /** avcC（AVCDecoderConfigurationRecord），WebCodecs 的 description 就是这一串。 */
  private fun buildAvcC(sps: ByteArray, pps: ByteArray): ByteArray {
    val out = ByteArray(11 + sps.size + pps.size)
    var i = 0
    out[i++] = 1
    out[i++] = sps[1]
    out[i++] = sps[2]
    out[i++] = sps[3]
    out[i++] = 0xFF.toByte()
    out[i++] = 0xE1.toByte()
    out[i++] = ((sps.size shr 8) and 0xFF).toByte()
    out[i++] = (sps.size and 0xFF).toByte()
    System.arraycopy(sps, 0, out, i, sps.size)
    i += sps.size
    out[i++] = 1
    out[i++] = ((pps.size shr 8) and 0xFF).toByte()
    out[i++] = (pps.size and 0xFF).toByte()
    System.arraycopy(pps, 0, out, i, pps.size)
    return out
  }

  private fun splitAnnexB(data: ByteArray): List<ByteArray> {
    val out = ArrayList<ByteArray>(2)
    var start = -1
    var i = 0
    while (i + 2 < data.size) {
      val is4 = i + 3 < data.size && data[i] == 0.toByte() && data[i + 1] == 0.toByte() &&
        data[i + 2] == 0.toByte() && data[i + 3] == 1.toByte()
      val is3 = data[i] == 0.toByte() && data[i + 1] == 0.toByte() && data[i + 2] == 1.toByte()
      if (is4 || is3) {
        if (start >= 0) out.add(data.copyOfRange(start, i))
        start = i + if (is4) 4 else 3
        i = start
        continue
      }
      i += 1
    }
    if (start >= 0 && start < data.size) out.add(data.copyOfRange(start, data.size))
    if (out.isEmpty() && data.isNotEmpty()) out.add(data)
    return out
  }

  /** Annex-B → AVCC：每段 NALU 前面补 4 字节长度。 */
  private fun toAvcc(raw: ByteArray): ByteArray {
    val nals = splitAnnexB(raw)
    var total = 0
    for (n in nals) total += 4 + n.size
    val out = ByteArray(total)
    var off = 0
    for (n in nals) {
      out[off] = ((n.size ushr 24) and 0xFF).toByte()
      out[off + 1] = ((n.size ushr 16) and 0xFF).toByte()
      out[off + 2] = ((n.size ushr 8) and 0xFF).toByte()
      out[off + 3] = (n.size and 0xFF).toByte()
      System.arraycopy(n, 0, out, off + 4, n.size)
      off += 4 + n.size
    }
    return out
  }

  /**
   * 编码输出线程只入队：目标帧率护栏 + 有界队列丢旧保新。
   * 关键帧优先保留（先丢普通帧），队里全是关键帧时才丢最旧。
   */
  private fun enqueue(frame: Frame) {
    if (lastQueuedPts >= 0 && frame.ptsMs - lastQueuedPts < minIntervalMs * 8 / 10) {
      dropped += 1
      return
    }
    lastQueuedPts = frame.ptsMs
    synchronized(frameLock) {
      if (frameQueue.size >= MAX_QUEUE) {
        var victim: Frame? = null
        for (f in frameQueue) {
          if (!f.key) {
            victim = f
            break
          }
        }
        frameQueue.remove(victim ?: frameQueue.first())
        dropped += 1
      }
      frameQueue.addLast(frame)
      frameLock.notifyAll()
    }
  }

  /** 独立发送线程：队列空则等；运行结束且队列取空即退出。 */
  private fun senderLoop() {
    while (true) {
      val frame = synchronized(frameLock) {
        while (frameQueue.isEmpty() || paused) {
          if (!running) return
          if (paused) frameQueue.clear()
          frameLock.wait(100)
        }
        frameQueue.removeFirst()
      }
      try {
        onFrame(frame.data, frame.key, frame.ptsMs)
      } catch (e: Throwable) {
        // 2026-12-14: 发送失败（socket 已断 / 服务端在切连接）不能把发送线程打死 ——
        // 打死之后重连时 start() 只翻 paused，队列堆满丢旧保新、控制端永远收不到帧。
        // 丢掉这一帧，下一帧照常发，重连即恢复。
        Log.w(TAG, "发送帧失败: ${e.message}")
      }
      sentCount += 1
      if ((sentCount + dropped) % 300 == 0L) {
        Log.d(TAG, "frame stats sent=$sentCount dropped=$dropped")
      }
    }
  }

  private class Frame(val data: ByteArray, val key: Boolean, val ptsMs: Long)

  private companion object {
    /** 有界队列上限：2 帧 ≈ 33ms@60fps，超出的旧帧直接丢，保低延迟。 */
    const val MAX_QUEUE = 2
    const val TAG = "IhuiScreenEncoder"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
