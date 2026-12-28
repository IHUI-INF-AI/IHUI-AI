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
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sqrt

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
 * 2026-12-19 李总「四个角不对劲,因为圆角的问题」:模糊层上沿比胶囊底高一个圆角,
 * 覆盖胶囊底角圆角外的缺口;采样源(root.draw)会把胶囊白底/图标一起拍进来,因此
 * 采样后先按胶囊圆角轮廓把轮廓内像素抠掉(用该行两侧可见内容顶替),再算指纹和模糊,
 * 避免白底被糊进圆角缺口和下方缝隙造成泛白。
 */
class GlassBlurView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var radiusDp = DEFAULT_RADIUS_DP
  private var maskInsetXDp = 0f
  private var maskRadiusDp = 0f
  private var maskBottomGapDp = 0f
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

  /** 胶囊左右留边(dip):用于从采样源里抠掉胶囊本体轮廓 */
  fun setMaskInsetXDp(dp: Float) {
    val next = max(0f, dp)
    if (next != maskInsetXDp) {
      maskInsetXDp = next
      lastHash = 0
      invalidate()
    }
  }

  /** 胶囊圆角(dip):采样源按圆角轮廓抠掉胶囊本体 */
  fun setMaskRadiusDp(dp: Float) {
    val next = max(0f, dp)
    if (next != maskRadiusDp) {
      maskRadiusDp = next
      lastHash = 0
      invalidate()
    }
  }

  /** 胶囊底距视图底边的空隙(dip):定位采样源里胶囊圆角所在行 */
  fun setMaskBottomGapDp(dp: Float) {
    val next = max(0f, dp)
    if (next != maskBottomGapDp) {
      maskBottomGapDp = next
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
    maskCapsuleFromSource(bw, bh, w, h)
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

  /**
   * 把采样源里「胶囊本体」像素换成该行左右两侧可见内容的颜色。
   *
   * 视图上沿 = 胶囊底 - 圆角,所以视图前 radius 行与胶囊底部圆角带重叠;root.draw
   * 会把胶囊白底/描边一起画进采样位图,不遮掉的话盒式模糊会把白色抹到圆角缺口与下方
   * 缝隙里。可见区域(胶囊轮廓之外,圆角缺口处)保留真实内容;轮廓内按行左半取左侧最近
   * 可见像素、右半取右侧最近可见像素,模糊后颜色从两边自然过渡,不会有白边。
   */
  private fun maskCapsuleFromSource(bw: Int, bh: Int, w: Int, h: Int) {
    if (maskRadiusDp <= 0f) return
    val density = resources.displayMetrics.density
    val inset = maskInsetXDp * density
    val radius = maskRadiusDp * density
    val bottomGap = maskBottomGapDp * density
    val capsuleBottomY = h - bottomGap
    if (capsuleBottomY <= 0f) return
    val sx = bw.toFloat() / w
    val sy = bh.toFloat() / h
    val lastRow = floor(capsuleBottomY * sy).toInt().coerceIn(0, bh - 1)
    for (iy in 0..lastRow) {
      val y = (iy + 0.5f) / sy
      if (y > capsuleBottomY) continue
      val fromBottom = capsuleBottomY - y
      val left: Float
      val right: Float
      if (fromBottom >= radius) {
        left = inset
        right = w - inset
      } else {
        val dy = radius - fromBottom
        val arc = sqrt(max(0f, radius * radius - dy * dy))
        left = inset + radius - arc
        right = w - inset - radius + arc
      }
      if (right <= left) continue
      val row = iy * bw
      // 多抠 1 列,盖住圆角描边/抗锯齿白边(缩小位图下 1 列≈4px);
      // 取色点再往外挪 1 列,避免把描边边缘色吸进来。
      val il = floor(left * sx).toInt().coerceIn(0, bw - 1)
      val ir = ceil(right * sx).toInt().coerceIn(0, bw - 1)
      val fillL = (il - 1).coerceAtLeast(0)
      val fillR = (ir + 1).coerceAtMost(bw - 1)
      val edgeL = (il - 3).coerceAtLeast(0)
      val edgeR = (ir + 3).coerceAtMost(bw - 1)
      val lp = pixels[row + edgeL]
      val rp = pixels[row + edgeR]
      val mid = (fillL + fillR) / 2
      for (ix in fillL..fillR) {
        pixels[row + ix] = if (ix <= mid) lp else rp
      }
    }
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
