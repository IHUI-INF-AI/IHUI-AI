// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.remotehost

import android.content.Context
import android.os.Environment
import android.util.Base64
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/**
 * 文件传输（Android 被控端，2026-12-14 补）。
 *
 * 上行（Web → 手机）：file_begin {id,name,size} → 若干 file_chunk {id,data(base64)}
 *   → file_end {id} → 落盘后回 {type:'file_ack', path}
 * 下行（手机 → Web）：file_get {id,path} → 回 file_begin/file_chunk/file_end（Web 端拼成 Blob 下载）
 *
 * 落盘位置：app 私有 Download 目录（Android/data/<pkg>/files/Download）。
 * 不写公共 Download：Android 10+ 分区存储下公共目录要 SAF 或 MANAGE_EXTERNAL_STORAGE，
 * 那等于为了拖一个文件向用户多要一档最敏感的权限 —— 私有目录 + 应用内可打开已够用。
 */
class FileController(private val context: Context) {
  private class Incoming(val file: File, val name: String, val size: Long) {
    var written = 0L
    val out: FileOutputStream = FileOutputStream(file)
  }

  private val incoming = HashMap<String, Incoming>()

  /** 发 JSON 的出口，由 Service 接线到 RemoteHostClient。 */
  var sendJson: ((JSONObject) -> Unit)? = null

  private fun downloadsDir(): File {
    val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
      ?: File(context.filesDir, "downloads")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  @Synchronized
  fun begin(id: String, name: String, size: Long) {
    incoming.remove(id)?.let { runCatching { it.out.close() } }
    val tmp = File(context.cacheDir, "ihui-up-$id.part")
    incoming[id] = Incoming(tmp, name.ifBlank { "upload.bin" }, size)
    Log.i(TAG, "file begin id=$id name=$name size=$size")
  }

  @Synchronized
  fun chunk(id: String, base64: String) {
    val cur = incoming[id] ?: return
    try {
      val bytes = Base64.decode(base64, Base64.DEFAULT)
      cur.out.write(bytes)
      cur.written += bytes.size
    } catch (e: Throwable) {
      Log.w(TAG, "chunk 写入失败 id=$id: ${e.message}")
    }
  }

  @Synchronized
  fun finish(id: String) {
    val cur = incoming.remove(id) ?: return
    try {
      cur.out.close()
    } catch (_: Throwable) {
    }
    try {
      val dest = File(downloadsDir(), sanitize(cur.name))
      if (dest.exists()) dest.delete()
      if (!cur.file.renameTo(dest)) {
        cur.file.copyTo(dest, overwrite = true)
        cur.file.delete()
      }
      Log.i(TAG, "file saved id=$id bytes=${cur.written} path=${dest.absolutePath}")
      sendJson?.invoke(JSONObject().put("type", "file_ack").put("path", dest.absolutePath))
    } catch (e: Throwable) {
      sendJson?.invoke(
        JSONObject().put("type", "file_error").put("message", "保存失败: ${e.message}"),
      )
    }
  }

  /** 控制端取文件：读 path，按 256KB 分块回发（base64 单条 ≤ ~350KB，不进 ws 帧上限区）。 */
  fun get(id: String, path: String) {
    Thread {
      val f = File(path)
      if (!f.exists() || !f.isFile) {
        sendJson?.invoke(
          JSONObject().put("type", "file_error").put("message", "文件不存在: $path"),
        )
        return@Thread
      }
      try {
        sendJson?.invoke(
          JSONObject()
            .put("type", "file_begin")
            .put("id", id)
            .put("name", f.name)
            .put("size", f.length()),
        )
        val buf = ByteArray(256 * 1024)
        f.inputStream().use { ins ->
          var n = ins.read(buf)
          while (n > 0) {
            val b64 = Base64.encodeToString(buf, 0, n, Base64.NO_WRAP)
            sendJson?.invoke(JSONObject().put("type", "file_chunk").put("id", id).put("data", b64))
            n = ins.read(buf)
          }
        }
        sendJson?.invoke(JSONObject().put("type", "file_end").put("id", id))
        Log.i(TAG, "file_get 完成 id=$id path=$path")
      } catch (e: Throwable) {
        sendJson?.invoke(
          JSONObject().put("type", "file_error").put("message", "读取失败: ${e.message}"),
        )
      }
    }.apply { isDaemon = true }.start()
  }

  private fun sanitize(name: String): String =
    name.replace(Regex("[\\\\/:*?\"<>|]"), "_").take(120).ifBlank { "upload.bin" }

  private companion object {
    const val TAG = "IhuiFile"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
