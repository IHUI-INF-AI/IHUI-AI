// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI（智汇AI）· 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
package zh.ai.sq.glassblur

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.view.ViewTreeObserver
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * 底栏透明区「真背景模糊」原生视图。
 *
 * 背景:expo-blur(BlurView + BlurTargetView)在本机 RN 0.86 / Android 16 真机上实测
 * 采不到列表滚动内容,只剩固定底色 + 噪点(已否决)。这里改为自采样:
 * 1. 每帧绘制前(OnPreDraw)把宿主窗口根视图软件绘制到 1/4 缩小的位图,
 *    只裁出本视图所在的矩形;采样期间本视图 draw() 直接返回,避免自我反馈;
 * 2. 对位图做两遍可分离盒式模糊(等效高斯),再把结果放大回绘到本视图;
 * 3. 内容未变化(像素指纹一致)时不重绘,避免「invalidate → preDraw → invalidate」死循环耗电。
 *
 * 本视图只铺在胶囊底到屏幕底这条可见悬浮空隙(见 BottomFadeMask 的 blurStripHeightPx),
 * 采样矩形里不含胶囊本体,避免胶囊白底/图标被糊进缝隙造成泛白与厚雾感。
 *
 * 无外部依赖、零付费;任何滚动/悬停/换页只要根视图重绘,下一帧就会刷新模糊。
 */
class GlassBlurView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var radiusDp = DEFAULT_RADIUS_DP
  private val downscale = 4f
  private var capturing = false
  private var listening = false
  private var displayBitmap: Bitmap? = null
  private var workBitmap: Bitmap? = null
  private var pixels = IntArray(0)
  private var temp = IntArray(0)
  private var lastHash = 0
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val dst = RectF()
  private val myLoc = IntArray(2)
  private val rootLoc = IntArray(2)

  init {
    setWillNotDraw(false)
  }

  private val preDraw = ViewTreeObserver.OnPreDrawListener {
    if (listening && !capturing && width > 0 && height > 0 && isShown) {
      captureAndUpdate()
    }
    true
  }

  fun setBlurRadiusDp(dp: Float) {
    if (dp > 0f && dp != radiusDp) {
      radiusDp = dp
      lastHash = 0
      invalidate()
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (!listening) {
      viewTreeObserver.addOnPreDrawListener(preDraw)
      listening = true
    }
  }

  override fun onDetachedFromWindow() {
    if (listening) {
      val vto = viewTreeObserver
      if (vto.isAlive) vto.removeOnPreDrawListener(preDraw)
      listening = false
    }
    displayBitmap?.recycle()
    displayBitmap = null
    workBitmap?.recycle()
    workBitmap = null
    lastHash = 0
    super.onDetachedFromWindow()
  }

  override fun draw(canvas: Canvas) {
    if (capturing) return
    val bmp = displayBitmap
    if (bmp != null && !bmp.isRecycled) {
      dst.set(0f, 0f, width.toFloat(), height.toFloat())
      canvas.drawBitmap(bmp, null, dst, paint)
    }
    canvas.drawColor(TINT_COLOR)
  }

  private fun captureAndUpdate() {
    val w = width
    val h = height
    val bw = max(1, ceil(w / downscale).toInt())
    val bh = max(1, ceil(h / downscale).toInt())
    var work = workBitmap
    if (work == null || work.width != bw || work.height != bh) {
      work?.recycle()
      work = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888)
      workBitmap = work
      displayBitmap?.recycle()
      displayBitmap = null
      lastHash = 0
    }
    val root = rootView ?: return
    work.eraseColor(Color.TRANSPARENT)
    val c = Canvas(work)
    c.scale(bw.toFloat() / w, bh.toFloat() / h)
    getLocationOnScreen(myLoc)
    root.getLocationOnScreen(rootLoc)
    val relX = myLoc[0] - rootLoc[0]
    val relY = myLoc[1] - rootLoc[1]
    c.translate(-relX.toFloat(), -relY.toFloat())
    c.clipRect(relX.toFloat(), relY.toFloat(), (relX + w).toFloat(), (relY + h).toFloat())
    capturing = true
    try {
      root.draw(c)
    } catch (_: Throwable) {
      // 采样失败保持上一帧,不让宿主崩溃
      return
    } finally {
      capturing = false
    }
    val n = bw * bh
    if (pixels.size < n) {
      pixels = IntArray(n)
      temp = IntArray(n)
    }
    work.getPixels(pixels, 0, bw, 0, 0, bw, bh)
    var hash = 17
    for (i in 0 until n) hash = hash * 31 + pixels[i]
    if (hash == lastHash && displayBitmap != null) return
    lastHash = hash
    val radius = (radiusDp * resources.displayMetrics.density * (bw.toFloat() / w)).roundToInt()
    if (radius > 0) {
      blurInPlace(bw, bh, radius)
      work.setPixels(pixels, 0, bw, 0, 0, bw, bh)
    }
    val prevDisplay = displayBitmap
    displayBitmap = work
    workBitmap = prevDisplay ?: Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888)
    invalidate()
  }

  /** 两遍「水平 + 垂直」盒式模糊,等效高斯;对 pixels 原地处理。 */
  private fun blurInPlace(w: Int, h: Int, radius: Int) {
    repeat(2) {
      boxPassH(pixels, temp, w, h, radius)
      boxPassV(temp, pixels, w, h, radius)
    }
  }

  private fun boxPassH(src: IntArray, dst: IntArray, w: Int, h: Int, r: Int) {
    val div = 2 * r + 1
    for (y in 0 until h) {
      val row = y * w
      var a = 0
      var rr = 0
      var gg = 0
      var bb = 0
      for (k in -r..r) {
        val p = src[row + k.coerceIn(0, w - 1)]
        a += (p ushr 24) and 0xFF
        rr += (p ushr 16) and 0xFF
        gg += (p ushr 8) and 0xFF
        bb += p and 0xFF
      }
      for (x in 0 until w) {
        dst[row + x] = ((a / div) shl 24) or ((rr / div) shl 16) or ((gg / div) shl 8) or (bb / div)
        val outP = src[row + (x - r).coerceIn(0, w - 1)]
        val inP = src[row + (x + r + 1).coerceIn(0, w - 1)]
        a += ((inP ushr 24) and 0xFF) - ((outP ushr 24) and 0xFF)
        rr += ((inP ushr 16) and 0xFF) - ((outP ushr 16) and 0xFF)
        gg += ((inP ushr 8) and 0xFF) - ((outP ushr 8) and 0xFF)
        bb += (inP and 0xFF) - (outP and 0xFF)
      }
    }
  }

  private fun boxPassV(src: IntArray, dst: IntArray, w: Int, h: Int, r: Int) {
    val div = 2 * r + 1
    for (x in 0 until w) {
      var a = 0
      var rr = 0
      var gg = 0
      var bb = 0
      for (k in -r..r) {
        val p = src[k.coerceIn(0, h - 1) * w + x]
        a += (p ushr 24) and 0xFF
        rr += (p ushr 16) and 0xFF
        gg += (p ushr 8) and 0xFF
        bb += p and 0xFF
      }
      for (y in 0 until h) {
        dst[y * w + x] = ((a / div) shl 24) or ((rr / div) shl 16) or ((gg / div) shl 8) or (bb / div)
        val outP = src[(y - r).coerceIn(0, h - 1) * w + x]
        val inP = src[(y + r + 1).coerceIn(0, h - 1) * w + x]
        a += ((inP ushr 24) and 0xFF) - ((outP ushr 24) and 0xFF)
        rr += ((inP ushr 16) and 0xFF) - ((outP ushr 16) and 0xFF)
        gg += ((inP ushr 8) and 0xFF) - ((outP ushr 8) and 0xFF)
        bb += (inP and 0xFF) - (outP and 0xFF)
      }
    }
  }

  companion object {
    private const val DEFAULT_RADIUS_DP = 6f
    /** 与 expo-blur 默认白 tint(intensity=25 时约 11%)观感一致的轻霜层。 */
    private const val TINT_COLOR = 0x1CFFFFFF.toInt()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
