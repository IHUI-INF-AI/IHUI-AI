// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.os.Build
import android.util.Base64
import android.util.Log
import org.json.JSONObject

/**
 * 系统声音回传（Android 被控端，2026-12-14 补）。
 *
 * 控制端（Web）消息：audio_start / audio_stop；回执：{type:'audio', data(base64)}，
 * 硬件上限或初始化失败回 {type:'audio_error', message}。
 *
 * 抓的是**系统播放声音**（AudioPlaybackCapture，Android 10 / API 29 起才有），不是麦克风：
 * 远控语义里用户要听的是被控设备在放什么，而不是把手机麦克风当窃听器。低于 API 29 直接
 * 如实报不可用，不降级成麦克风冒充。
 *
 * 设备原生按 48kHz 双声道取，向下按 2:1 取平均降到 24kHz 单声道 s16le —— Web 端
 * AudioContext 就按 24000 建的（见 page.tsx playAudioChunk），两端不各写一套采样率。
 */
class AudioController(private val projection: MediaProjection) {
  private var record: AudioRecord? = null
  private var thread: Thread? = null
  @Volatile private var running = false

  /** 发 JSON 的出口，由 Service 接线到 RemoteHostClient。 */
  var sendJson: ((JSONObject) -> Unit)? = null

  /** 初始化/启动失败时回调（Service 转成 audio_error 通知控制端）。 */
  var onError: ((String) -> Unit)? = null

  @SuppressLint("MissingPermission")
  fun start() {
    if (running) return
    if (Build.VERSION.SDK_INT < 29) {
      onError?.invoke("系统声音回传需要 Android 10 及以上")
      return
    }
    val cfg = AudioPlaybackCaptureConfiguration.Builder(projection)
      .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
      .addMatchingUsage(AudioAttributes.USAGE_GAME)
      .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
      .build()
    val fmt = AudioFormat.Builder()
      .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
      .setSampleRate(48_000)
      .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
      .build()
    val minBuf = AudioRecord.getMinBufferSize(
      48_000,
      AudioFormat.CHANNEL_IN_STEREO,
      AudioFormat.ENCODING_PCM_16BIT,
    )
    val rec = try {
      AudioRecord.Builder()
        .setAudioFormat(fmt)
        .setBufferSizeInBytes(maxOf(minBuf, 48_000 / 20 * 4))
        .setAudioPlaybackCaptureConfig(cfg)
        .build()
    } catch (e: Throwable) {
      onError?.invoke("声音采集初始化失败: ${e.message}")
      return
    }
    if (rec.state != AudioRecord.STATE_INITIALIZED) {
      try {
        rec.release()
      } catch (_: Throwable) {
      }
      onError?.invoke("声音采集初始化失败: AudioRecord 未就绪")
      return
    }
    record = rec
    running = true
    try {
      rec.startRecording()
    } catch (e: Throwable) {
      running = false
      try {
        rec.release()
      } catch (_: Throwable) {
      }
      record = null
      onError?.invoke("声音采集启动失败: ${e.message}")
      return
    }
    thread = Thread { loop() }.apply { isDaemon = true }
    thread?.start()
    Log.i(TAG, "audio 开始回传 48k→24k mono")
  }

  private fun loop() {
    val rec = record ?: return
    val frames = ShortArray(1024)
    val out = ShortArray(frames.size / 2)
    val bytes = ByteArray(out.size * 2)
    while (running) {
      val n = try {
        rec.read(frames, 0, frames.size)
      } catch (e: Throwable) {
        Log.w(TAG, "audio 读取中断: ${e.message}")
        -1
      }
      if (n <= 0) {
        if (n < 0) break
        continue
      }
      val pairs = n / 2
      for (i in 0 until pairs) {
        val l = frames[i * 2].toInt()
        val r = frames[i * 2 + 1].toInt()
        out[i] = ((l + r) / 2).toShort()
      }
      for (i in 0 until pairs) {
        val v = out[i].toInt()
        bytes[i * 2] = (v and 0xFF).toByte()
        bytes[i * 2 + 1] = ((v shr 8) and 0xFF).toByte()
      }
      val b64 = Base64.encodeToString(bytes, 0, pairs * 2, Base64.NO_WRAP)
      sendJson?.invoke(JSONObject().put("type", "audio").put("data", b64))
    }
  }

  fun stop() {
    running = false
    thread?.interrupt()
    thread = null
    try {
      record?.stop()
    } catch (_: Throwable) {
    }
    try {
      record?.release()
    } catch (_: Throwable) {
    }
    record = null
    Log.i(TAG, "audio 已停止")
  }

  private companion object {
    const val TAG = "IhuiAudio"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
