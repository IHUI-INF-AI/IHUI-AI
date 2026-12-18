// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.os.SystemClock
import android.util.Log
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader

/**
 * 终端执行（Android 被控端，2026-12-14 补）。
 *
 * 控制端（Web）消息：term_run {command}
 * 回执：{type:'term_output', ok, stdout, stderr, code, ms}；启动失败回 {type:'term_error', message}
 *
 * 用 `sh -c` 走系统 shell（Android 自带 toybox/sh），与桌面端行为同构；命令是控制端拥有者
 * 主动下发的（同账号远控语义），不做白名单 —— 白名单会把"能跑什么"从用户手里抢走。
 * stdout/stderr 必须两个线程并发读：顺序读在任一管道缓冲写满时会互相死锁。
 */
class TerminalController {
  fun run(command: String, onResult: (JSONObject) -> Unit) {
    if (command.isBlank()) {
      onResult(JSONObject().put("type", "term_error").put("message", "命令为空"))
      return
    }
    Thread {
      val t0 = SystemClock.elapsedRealtime()
      val out = StringBuilder()
      val err = StringBuilder()
      var code = -1
      try {
        val p = ProcessBuilder("sh", "-c", command).start()
        val tOut = Thread {
          try {
            BufferedReader(InputStreamReader(p.inputStream)).use { r ->
              var line = r.readLine()
              while (line != null) {
                synchronized(out) { out.append(line).append('\n') }
                line = r.readLine()
              }
            }
          } catch (e: Throwable) {
            Log.w(TAG, "stdout 读取中断: ${e.message}")
          }
        }
        val tErr = Thread {
          try {
            BufferedReader(InputStreamReader(p.errorStream)).use { r ->
              var line = r.readLine()
              while (line != null) {
                synchronized(err) { err.append(line).append('\n') }
                line = r.readLine()
              }
            }
          } catch (e: Throwable) {
            Log.w(TAG, "stderr 读取中断: ${e.message}")
          }
        }
        tOut.start()
        tErr.start()
        code = p.waitFor()
        tOut.join(2_000)
        tErr.join(2_000)
      } catch (e: Throwable) {
        onResult(JSONObject().put("type", "term_error").put("message", "执行失败: ${e.message}"))
        return@Thread
      }
      val ms = SystemClock.elapsedRealtime() - t0
      val result = JSONObject()
        .put("type", "term_output")
        .put("ok", code == 0)
        .put("stdout", synchronized(out) { out.toString().trimEnd() })
        .put("stderr", synchronized(err) { err.toString().trimEnd() })
        .put("code", code)
        .put("ms", ms)
      Log.i(TAG, "term code=$code ms=$ms cmd=${command.take(40)}")
      onResult(result)
    }.apply { isDaemon = true }.start()
  }

  private companion object {
    const val TAG = "IhuiTerm"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
