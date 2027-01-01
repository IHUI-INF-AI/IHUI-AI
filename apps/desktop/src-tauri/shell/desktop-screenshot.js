// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 微信式截屏覆盖层页面脚本(平台独占:Windows 桌面端,2026-12-31 立)。
 *
 * 每块显示器一个本机覆盖层窗口(label `desktop-screenshot-<序号>`),Rust 已把该屏画面冻结
 * 为 PNG 存进会话;本脚本经 `screenshot_overlay_init` 取回画面与几何,铺到画布上,提供:
 *   - 悬停自动识别:鼠标移到某个窗口上自动高亮该完整窗口,单击选中整窗(带选区与工具栏);
 *   - 自由框选:按住拖动、松开鼠标先定框(不自动复制),点 ✓ / Enter / 双击才完成并复制;
 *   - 标注:矩形 / 椭圆 / 箭头 / 画笔 / 马赛克 / 文字 → 撤销 → Enter / 双击 / Ctrl+C 完成;
 *   - Ctrl+S 另存 PNG;Esc / 右键 / 取消按钮关闭全部覆盖层。
 *
 * 窗口复用(2027-01-01):完成/取消后 Rust 不销毁窗口而是隐藏留作暖窗口,
 * 下次截屏直接 eval `window.__ihuiShotBegin()` 重新走一遍取画面→就绪,不再重建 WebView2。
 *
 * 坐标口径:画布 backing store 与冻结画面同为物理像素(W×H),所有形状坐标都存物理像素;
 * 指针位置按画布实际显示尺寸换算(computeScale),所以 100%/125%/150%/200% 缩放下所见即所得。
 */
;(function () {
  'use strict'

  var ACCENT = '#fa5151'
  var STROKE_WIDTH_CSS = 3
  var STROKE_WIDTHS_CSS = [2, 3, 5]
  var FONT_SIZE_CSS = 16
  var FONT_SIZES_CSS = [14, 16, 22]
  var MOSAIC_BLOCK_CSS = 12
  var MOSAIC_BRUSH_CSS = 14
  var MOSAIC_BRUSHES_CSS = [10, 14, 22]
  var MIN_SEL_CSS = 4
  var HANDLE_SIZE_CSS = 8
  var HANDLE_HIT_CSS = 10
  var MAX_SAVE_EDGE = 16384
  /** 悬停窗口识别的最小查询间隔(毫秒):鼠标移动时最多这么频繁问一次 Rust。 */
  var HOVER_POLL_MS = 40
  /** 按下后位移超过多少 CSS 像素才算「拖动框选」,否则按单击(截取悬停窗口)处理。 */
  var DRAG_THRESHOLD_CSS = 4

  var canvas = document.getElementById('stage')
  var ctx = canvas.getContext('2d')
  var hintEl = document.getElementById('hint')
  var badgeEl = document.getElementById('badge')
  var toolbarEl = document.getElementById('toolbar')
  var textEditorEl = document.getElementById('textEditor')
  var colorProbeEl = document.getElementById('colorProbe')
  var colorProbeSwatchEl = document.getElementById('colorProbeSwatch')
  var colorProbeHexEl = document.getElementById('colorProbeHex')
  var toastEl = document.getElementById('toast')
  var undoBtn = document.getElementById('undoBtn')
  var saveBtn = document.getElementById('saveBtn')
  var cancelBtn = document.getElementById('cancelBtn')
  var doneBtn = document.getElementById('doneBtn')
  var ocrBtn = document.getElementById('ocrBtn')
  var autoMaskBtn = document.getElementById('autoMaskBtn')
  var pinBtn = document.getElementById('pinBtn')
  var ocrPanelEl = document.getElementById('ocrPanel')
  var ocrMetaEl = document.getElementById('ocrMeta')
  var ocrTextEl = document.getElementById('ocrText')
  var ocrCopyBtn = document.getElementById('ocrCopyBtn')
  var ocrCloseBtn = document.getElementById('ocrCloseBtn')
  var toolButtons = Array.prototype.slice.call(toolbarEl.querySelectorAll('[data-tool]'))
  var colorButtons = Array.prototype.slice.call(toolbarEl.querySelectorAll('[data-color]'))
  var widthButtons = Array.prototype.slice.call(toolbarEl.querySelectorAll('[data-level]'))

  var probeCanvas = document.createElement('canvas')
  probeCanvas.width = 1
  probeCanvas.height = 1
  var probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true })
  var sampleCanvas = document.createElement('canvas')
  sampleCanvas.width = 1
  sampleCanvas.height = 1
  var sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true })

  var S = {
    ready: false,
    W: 0,
    H: 0,
    winW: 0, // 本屏窗口的物理几何(Rust 侧),用于把 hover 结果换算到画布物理像素
    winH: 0,
    scaleFallback: 1,
    base: null,
    mosaic: null,
    sel: null, // { x, y, w, h } 物理像素
    hover: null, // { x, y, w, h } 物理像素:鼠标下自动识别到的完整窗口
    hoverGen: 0, // 每次 beginShot/closeShot 自增:过期的 hover 回调结果据此丢弃
    hoverBusy: false,
    hoverQueued: false,
    hoverTimer: 0,
    lastHoverQueryAt: 0,
    shapes: [],
    draft: null,
    tool: 'rect',
    color: ACCENT,
    level: 1, // 0 细 / 1 中 / 2 粗:同时决定线条粗细、文字字号、马赛克笔刷大小
    sample: null, // { px, py, hex }:鼠标处取色,未框选时显示
    action: null, // null | 'select' | 'resize' | 'draw'
    handle: null,
    anchor: null,
    downPoint: null,
    downHover: null,
    dragging: false,
    drawStart: null,
    selStart: null,
    busy: false,
    ocrBusy: false,
    ocrResult: null, // { text, lines }:最近一次文字识别的结果
    editing: null, // { x, y } 物理像素锚点
    editCanceled: false,
    lastShapeAt: 0,
    toastTimer: 0,
    selectionReported: false, // 是否已向 Rust 上报「本屏有选区」,用于多屏键盘焦点归属
    focusReqAt: 0,
    raf: 0,
  }

  var HANDLE_CURSORS = {
    nw: 'nwse-resize',
    n: 'ns-resize',
    ne: 'nesw-resize',
    e: 'ew-resize',
    se: 'nwse-resize',
    s: 'ns-resize',
    sw: 'nesw-resize',
    w: 'ew-resize',
  }

  function invoke(cmd, args) {
    var internals = window.__TAURI_INTERNALS__
    if (!internals || typeof internals.invoke !== 'function') {
      return Promise.reject(new Error('等待桌面端连接'))
    }
    return internals.invoke(cmd, args || {})
  }

  function errorText(err) {
    if (!err) return '未知错误'
    if (typeof err === 'string') return err
    if (typeof err.message === 'string' && err.message) return err.message
    try {
      return JSON.stringify(err)
    } catch (_) {
      return String(err)
    }
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max)
  }

  /** 物理像素 / CSS 像素(随画布当前显示宽度实时算,不信任缓存值)。 */
  function pxScale() {
    var rect = canvas.getBoundingClientRect()
    if (rect.width > 0) return S.W / rect.width
    return S.scaleFallback > 0 ? S.scaleFallback : 1
  }

  function cssPx(length) {
    return length * pxScale()
  }

  function normRect(a, b) {
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: Math.abs(b.x - a.x),
      h: Math.abs(b.y - a.y),
    }
  }

  function pointInRect(p, r) {
    return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
  }

  function eventPoint(e) {
    var rect = canvas.getBoundingClientRect()
    var sx = rect.width > 0 ? S.W / rect.width : 1
    var sy = rect.height > 0 ? S.H / rect.height : 1
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy }
  }

  function clampPoint(p) {
    return { x: clamp(p.x, 0, S.W), y: clamp(p.y, 0, S.H) }
  }

  /* ============================ 标注绘制 ============================ */

  function levelIndex() {
    return clamp(Math.round(Number(S.level) || 0), 0, STROKE_WIDTHS_CSS.length - 1)
  }

  function currentFontCss() {
    return FONT_SIZES_CSS[levelIndex()] || FONT_SIZE_CSS
  }

  function currentStrokePx() {
    return cssPx(STROKE_WIDTHS_CSS[levelIndex()] || STROKE_WIDTH_CSS)
  }

  function currentFontPx() {
    return cssPx(currentFontCss())
  }

  function currentMosaicBrushPx() {
    return cssPx(MOSAIC_BRUSHES_CSS[levelIndex()] || MOSAIC_BRUSH_CSS)
  }

  function updateTextEditorStyle() {
    textEditorEl.style.color = S.color
    textEditorEl.style.caretColor = S.color
    textEditorEl.style.fontSize = currentFontCss() + 'px'
  }

  function textFont(sizePx) {
    return '600 ' + sizePx + 'px "HarmonyOS Sans SC UI", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'
  }

  function drawShape(c, shape) {
    var s = pxScale()
    var color = shape.color || ACCENT
    c.save()
    c.strokeStyle = color
    c.fillStyle = color
    c.lineWidth = shape.stroke || cssPx(STROKE_WIDTH_CSS)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    if (shape.type === 'rect') {
      c.strokeRect(shape.x, shape.y, shape.w, shape.h)
    } else if (shape.type === 'ellipse') {
      c.beginPath()
      c.ellipse(shape.x + shape.w / 2, shape.y + shape.h / 2, shape.w / 2, shape.h / 2, 0, 0, Math.PI * 2)
      c.stroke()
    } else if (shape.type === 'arrow') {
      var dx = shape.x2 - shape.x1
      var dy = shape.y2 - shape.y1
      var len = Math.sqrt(dx * dx + dy * dy)
      if (len < 0.01) {
        c.restore()
        return
      }
      var angle = Math.atan2(dy, dx)
      var head = Math.min(len * 0.42, Math.max(18 * s, c.lineWidth * 5))
      var wing = 0.46
      var bx = shape.x2 - Math.cos(angle) * head * 0.82
      var by = shape.y2 - Math.sin(angle) * head * 0.82
      c.beginPath()
      c.moveTo(shape.x1, shape.y1)
      c.lineTo(bx, by)
      c.stroke()
      c.beginPath()
      c.moveTo(shape.x2, shape.y2)
      c.lineTo(shape.x2 - Math.cos(angle - wing) * head, shape.y2 - Math.sin(angle - wing) * head)
      c.lineTo(shape.x2 - Math.cos(angle + wing) * head, shape.y2 - Math.sin(angle + wing) * head)
      c.closePath()
      c.fill()
    } else if (shape.type === 'pen') {
      var pts = shape.points || []
      if (pts.length === 1) {
        c.beginPath()
        c.arc(pts[0].x, pts[0].y, c.lineWidth / 2, 0, Math.PI * 2)
        c.fill()
      } else if (pts.length > 1) {
        c.beginPath()
        c.moveTo(pts[0].x, pts[0].y)
        for (var i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y)
        c.stroke()
      }
    } else if (shape.type === 'mosaic') {
      var mpts = shape.points || []
      var mrects = shape.rects || []
      if ((mpts.length > 0 || mrects.length > 0) && S.mosaic) {
        c.beginPath()
        for (var k = 0; k < mpts.length; k++) {
          c.moveTo(mpts[k].x + shape.radius, mpts[k].y)
          c.arc(mpts[k].x, mpts[k].y, shape.radius, 0, Math.PI * 2)
        }
        for (var r = 0; r < mrects.length; r++) {
          var mr = mrects[r]
          c.rect(mr.x, mr.y, mr.w, mr.h)
        }
        c.clip()
        c.drawImage(S.mosaic, 0, 0, S.W, S.H)
      }
    } else if (shape.type === 'text') {
      var lines = String(shape.text || '').split(/\r?\n/)
      var fontSize = shape.size || cssPx(FONT_SIZE_CSS)
      c.font = textFont(fontSize)
      c.textBaseline = 'top'
      c.textAlign = 'left'
      var lineHeight = fontSize * 1.3
      for (var n = 0; n < lines.length; n++) {
        c.fillText(lines[n], shape.x, shape.y + n * lineHeight)
      }
    }
    c.restore()
  }

  function handlePoints(sel) {
    var cx = sel.x + sel.w / 2
    var cy = sel.y + sel.h / 2
    var r = sel.x + sel.w
    var b = sel.y + sel.h
    return {
      nw: { x: sel.x, y: sel.y },
      n: { x: cx, y: sel.y },
      ne: { x: r, y: sel.y },
      e: { x: r, y: cy },
      se: { x: r, y: b },
      s: { x: cx, y: b },
      sw: { x: sel.x, y: b },
      w: { x: sel.x, y: cy },
    }
  }

  function hitHandle(p) {
    if (!S.sel) return null
    var tol = cssPx(HANDLE_HIT_CSS)
    var points = handlePoints(S.sel)
    var best = null
    var bestDist = Infinity
    var names = Object.keys(points)
    for (var i = 0; i < names.length; i++) {
      var hp = points[names[i]]
      var ddx = Math.abs(p.x - hp.x)
      var ddy = Math.abs(p.y - hp.y)
      if (ddx <= tol && ddy <= tol) {
        var dist = Math.max(ddx, ddy)
        if (dist < bestDist) {
          bestDist = dist
          best = names[i]
        }
      }
    }
    return best
  }

  function drawSelectionFrame(sel) {
    var s = pxScale()
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)'
    ctx.lineWidth = Math.max(1, 1.5 * s)
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
    ctx.shadowBlur = 4 * s
    ctx.strokeRect(sel.x, sel.y, sel.w, sel.h)
    ctx.restore()
    var size = cssPx(HANDLE_SIZE_CSS)
    var half = size / 2
    var points = handlePoints(sel)
    var names = Object.keys(points)
    ctx.save()
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = ACCENT
    ctx.lineWidth = Math.max(1, 1.2 * s)
    for (var i = 0; i < names.length; i++) {
      var hp = points[names[i]]
      ctx.beginPath()
      ctx.rect(hp.x - half, hp.y - half, size, size)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  function drawHoverFrame(rect) {
    var s = pxScale()
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)'
    ctx.lineWidth = Math.max(1, 1.5 * s)
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
    ctx.shadowBlur = 4 * s
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h)
    ctx.restore()
  }

  function render() {
    S.raf = 0
    if (!S.ready) return
    var W = S.W
    var H = S.H
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, W, H)
    ctx.drawImage(S.base, 0, 0, W, H)

    var sel = S.sel
    // 暗化遮罩:有选区就挖出选区,没有选区但悬停识别到窗口就挖出那个窗口(高亮预览)。
    var hole = sel || S.hover
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, H)
    if (hole) ctx.rect(hole.x, hole.y, hole.w, hole.h)
    // 豁免类别：截屏选区外暗化遮罩叠层(非结构底色)
    // 豁免类别：截屏选区外暗化遮罩叠层(非结构底色)
    ctx.fillStyle = sel ? 'rgba(0, 0, 0, 0.46)' : 'rgba(0, 0, 0, 0.34)'
    ctx.fill('evenodd')
    ctx.restore()

    if (sel) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(sel.x, sel.y, sel.w, sel.h)
      ctx.clip()
      for (var i = 0; i < S.shapes.length; i++) drawShape(ctx, S.shapes[i])
      if (S.draft) drawShape(ctx, S.draft)
      ctx.restore()
      if (S.action !== 'select') drawSelectionFrame(sel)
    } else if (S.hover) {
      drawHoverFrame(S.hover)
    }
  }

  function scheduleRender() {
    if (S.raf) return
    S.raf = requestAnimationFrame(render)
  }

  /* ============================ 覆盖层界面 ============================ */

  function showToast(message, sticky) {
    toastEl.textContent = message
    toastEl.hidden = false
    if (S.toastTimer) clearTimeout(S.toastTimer)
    S.toastTimer = setTimeout(
      function () {
        toastEl.hidden = true
        S.toastTimer = 0
      },
      sticky ? 5200 : 3000,
    )
  }

  function placeBadge(rect) {
    if (!rect) return
    var s = pxScale()
    var bw = badgeEl.offsetWidth || 90
    var bh = badgeEl.offsetHeight || 24
    var x = rect.x / s
    var y = rect.y / s
    var left = clamp(x, 8, Math.max(8, window.innerWidth - bw - 8))
    var top = y - bh - 8
    if (top < 8) top = clamp(y + 8, 8, Math.max(8, window.innerHeight - bh - 8))
    badgeEl.style.left = Math.round(left) + 'px'
    badgeEl.style.top = Math.round(top) + 'px'
  }

  function placeToolbar() {
    if (toolbarEl.hidden || !S.sel) return
    var s = pxScale()
    var tw = toolbarEl.offsetWidth || 380
    var th = toolbarEl.offsetHeight || 44
    var vw = window.innerWidth
    var vh = window.innerHeight
    var selLeft = S.sel.x / s
    var selTop = S.sel.y / s
    var selRight = (S.sel.x + S.sel.w) / s
    var selBottom = (S.sel.y + S.sel.h) / s
    var left = clamp(selRight - tw, 8, Math.max(8, vw - tw - 8))
    var top = selBottom + 10
    if (top + th > vh - 8) top = selTop - th - 10
    if (top < 8) {
      top = selBottom + 10
      if (top + th > vh - 8) top = Math.max(8, selTop - th - 10)
    }
    toolbarEl.style.left = Math.round(left) + 'px'
    toolbarEl.style.top = Math.round(top) + 'px'
  }

  function reportSelection(active) {
    if (S.selectionReported === active) return
    S.selectionReported = active
    invoke('screenshot_overlay_selection_changed', { active: active }).catch(function () {})
  }

  function requestOverlayFocus() {
    var now = Date.now()
    if (now - S.focusReqAt < 120) return
    S.focusReqAt = now
    invoke('screenshot_overlay_focus').catch(function () {})
  }

  function updateChrome() {
    var hasSel = !!S.sel
    reportSelection(hasSel)
    var box = S.sel || S.hover
    hintEl.hidden = hasSel
    badgeEl.hidden = !box || S.busy
    toolbarEl.hidden = !hasSel || S.action === 'select' || S.dragging
    if (box) {
      badgeEl.textContent = Math.round(box.w) + ' × ' + Math.round(box.h) + ' · ' + Math.round(pxScale() * 100) + '%'
      placeBadge(box)
    }
    if (S.sel || S.busy || S.action === 'select' || S.dragging || S.editing) hideColorProbe()
    if (!toolbarEl.hidden) placeToolbar()
  }

  /* ============================ 鼠标处取色 ============================ */

  function byteHex(value) {
    var v = clamp(Math.round(value), 0, 255)
    return (v < 16 ? '0' : '') + v.toString(16).toUpperCase()
  }

  function hideColorProbe() {
    S.sample = null
    if (!colorProbeEl.hidden) colorProbeEl.hidden = true
  }

  function readPixelHex(px, py) {
    if (!S.base) return null
    try {
      sampleCtx.clearRect(0, 0, 1, 1)
      sampleCtx.drawImage(S.base, px, py, 1, 1, 0, 0, 1, 1)
      var d = sampleCtx.getImageData(0, 0, 1, 1).data
      if (!d || d.length < 3) return null
      return '#' + byteHex(d[0]) + byteHex(d[1]) + byteHex(d[2])
    } catch (_) {
      return null
    }
  }

  function updateColorProbe(e, p) {
    if (!S.ready || S.busy || S.sel || S.action || S.dragging || S.editing) {
      hideColorProbe()
      return
    }
    var px = clamp(Math.floor(p.x), 0, Math.max(0, S.W - 1))
    var py = clamp(Math.floor(p.y), 0, Math.max(0, S.H - 1))
    if (!S.sample || S.sample.px !== px || S.sample.py !== py) {
      var hex = readPixelHex(px, py)
      if (!hex) {
        hideColorProbe()
        return
      }
      S.sample = { px: px, py: py, hex: hex }
    }
    colorProbeHexEl.textContent = S.sample.hex
    colorProbeSwatchEl.style.backgroundColor = S.sample.hex
    colorProbeEl.hidden = false
    var pw = colorProbeEl.offsetWidth || 132
    var ph = colorProbeEl.offsetHeight || 24
    var cx = e && typeof e.clientX === 'number' ? e.clientX : p.x / pxScale()
    var cy = e && typeof e.clientY === 'number' ? e.clientY : p.y / pxScale()
    var left = clamp(cx + 16, 8, Math.max(8, window.innerWidth - pw - 8))
    var top = cy + 18
    if (top + ph > window.innerHeight - 8) top = cy - ph - 18
    top = clamp(top, 8, Math.max(8, window.innerHeight - ph - 8))
    colorProbeEl.style.left = Math.round(left) + 'px'
    colorProbeEl.style.top = Math.round(top) + 'px'
  }

  function copySampleColor() {
    if (!S.sample || !S.sample.hex) return
    var hex = S.sample.hex
    invoke('clipboard_set', { content: hex, format: 'text' })
      .then(function () {
        showToast('已复制色值 ' + hex, false)
      })
      .catch(function (err) {
        showToast('复制色值失败：' + errorText(err), true)
      })
  }

  /* ============================ 悬停窗口自动识别 ============================ */

  /** 当前是否允许做悬停识别:不在标注/拖动/忙碌/有选区状态。 */
  function hoverAllowed() {
    return S.ready && !S.busy && !S.sel && !S.action && !S.editing && !S.dragging
  }

  function sameRect(a, b) {
    if (!a || !b) return !a && !b
    return (
      Math.abs(a.x - b.x) < 0.5 &&
      Math.abs(a.y - b.y) < 0.5 &&
      Math.abs(a.w - b.w) < 0.5 &&
      Math.abs(a.h - b.h) < 0.5
    )
  }

  /** 把 Rust 返回的「本屏局部物理坐标」窗口矩形按画面与窗口比例换算到画布坐标并裁剪到本屏。 */
  function normalizeHover(hit) {
    if (!hit) return null
    var x = Number(hit.x)
    var y = Number(hit.y)
    var w = Number(hit.width)
    var h = Number(hit.height)
    if (!isFinite(x) || !isFinite(y) || !(w > 0) || !(h > 0)) return null
    var sx = S.W / (S.winW > 0 ? S.winW : S.W || 1) || 1
    var sy = S.H / (S.winH > 0 ? S.winH : S.H || 1) || 1
    var left = Math.max(0, x * sx)
    var top = Math.max(0, y * sy)
    var right = Math.min(S.W, (x + w) * sx)
    var bottom = Math.min(S.H, (y + h) * sy)
    var rw = right - left
    var rh = bottom - top
    if (rw < 2 || rh < 2) return null
    return { x: left, y: top, w: rw, h: rh }
  }

  function applyHover(hit) {
    var next = normalizeHover(hit)
    if (sameRect(S.hover, next)) return
    S.hover = next
    updateChrome()
    scheduleRender()
  }

  function clearHover() {
    if (S.hoverTimer) {
      clearTimeout(S.hoverTimer)
      S.hoverTimer = 0
    }
    if (!S.hover) return
    S.hover = null
    updateChrome()
    scheduleRender()
  }

  /** 查一次光标下的顶层窗口(自带节流与并发去重):鼠标移动/就绪后调用。 */
  function pumpHover() {
    if (!hoverAllowed()) {
      S.hoverQueued = false
      clearHover()
      return
    }
    if (S.hoverBusy) {
      S.hoverQueued = true
      return
    }
    var now = Date.now()
    var wait = HOVER_POLL_MS - (now - S.lastHoverQueryAt)
    if (wait > 0) {
      if (!S.hoverTimer) {
        S.hoverTimer = setTimeout(function () {
          S.hoverTimer = 0
          pumpHover()
        }, wait)
      }
      return
    }
    S.hoverBusy = true
    S.lastHoverQueryAt = now
    var gen = S.hoverGen
    invoke('screenshot_overlay_window_at')
      .then(function (hit) {
        if (gen !== S.hoverGen) return
        S.hoverBusy = false
        if (!hoverAllowed()) {
          S.hoverQueued = false
          return
        }
        applyHover(hit)
        if (S.hoverQueued) {
          S.hoverQueued = false
          pumpHover()
        }
      })
      .catch(function () {
        if (gen !== S.hoverGen) return
        S.hoverBusy = false
        S.hoverQueued = false
      })
  }

  function setTool(tool) {
    S.tool = tool
    for (var i = 0; i < toolButtons.length; i++) {
      var btn = toolButtons[i]
      btn.setAttribute('aria-pressed', btn.getAttribute('data-tool') === tool ? 'true' : 'false')
    }
  }

  function updateStyleUI() {
    for (var i = 0; i < colorButtons.length; i++) {
      var colorBtn = colorButtons[i]
      var on = String(colorBtn.getAttribute('data-color') || '').toLowerCase() === S.color.toLowerCase()
      colorBtn.setAttribute('aria-pressed', on ? 'true' : 'false')
    }
    var activeLevel = String(levelIndex())
    for (var j = 0; j < widthButtons.length; j++) {
      widthButtons[j].setAttribute(
        'aria-pressed',
        widthButtons[j].getAttribute('data-level') === activeLevel ? 'true' : 'false',
      )
    }
    updateTextEditorStyle()
  }

  function setColor(color) {
    if (!color) return
    if (S.editing) commitText()
    S.color = color
    updateStyleUI()
  }

  function setLevel(level) {
    var next = clamp(Math.round(Number(level) || 0), 0, STROKE_WIDTHS_CSS.length - 1)
    if (S.editing) commitText()
    S.level = next
    updateStyleUI()
  }

  function setBusy(busy) {
    S.busy = busy
    hideColorProbe()
    doneBtn.disabled = busy
    saveBtn.disabled = busy
    cancelBtn.disabled = busy
    undoBtn.disabled = busy
    ocrBtn.disabled = busy
    autoMaskBtn.disabled = busy
    pinBtn.disabled = busy
    for (var i = 0; i < toolButtons.length; i++) toolButtons[i].disabled = busy
    for (var j = 0; j < colorButtons.length; j++) colorButtons[j].disabled = busy
    for (var k = 0; k < widthButtons.length; k++) widthButtons[k].disabled = busy
  }

  /* ============================ 文字标注 ============================ */

  function autosizeEditor() {
    var ta = textEditorEl
    var text = ta.value || ''
    var lines = text.split('\n')
    var fontCss = currentFontCss()
    probeCtx.font = textFont(fontCss)
    var maxW = 28
    for (var i = 0; i < lines.length; i++) {
      var w = Math.ceil(probeCtx.measureText(lines[i]).width) + 10
      if (w > maxW) maxW = w
    }
    var maxAllowed = Math.max(28, window.innerWidth - 16)
    ta.style.width = Math.min(maxW, maxAllowed) + 'px'
    ta.style.height = 'auto'
    var minH = Math.ceil(fontCss * 1.3)
    ta.style.height = Math.max(minH, ta.scrollHeight) + 'px'
  }

  function openTextEditor(p) {
    if (S.editing) commitText()
    var s = pxScale()
    var x = clamp(p.x, 0, Math.max(0, S.W - 2))
    var y = clamp(p.y, 0, Math.max(0, S.H - 2))
    S.editCanceled = false
    S.editing = { x: x, y: y }
    textEditorEl.value = ''
    textEditorEl.hidden = false
    textEditorEl.style.left = Math.round(x / s) + 'px'
    textEditorEl.style.top = Math.round(y / s) + 'px'
    updateTextEditorStyle()
    autosizeEditor()
    textEditorEl.focus()
  }

  function commitText() {
    if (!S.editing) return
    var ed = S.editing
    S.editing = null
    var raw = textEditorEl.value || ''
    var value = raw.replace(/[ \t]+$/gm, '').replace(/\n+$/g, '')
    textEditorEl.value = ''
    textEditorEl.hidden = true
    if (value && value.trim().length > 0) {
      S.shapes.push({
        type: 'text',
        x: ed.x,
        y: ed.y,
        text: value,
        color: S.color,
        size: currentFontPx(),
      })
      S.lastShapeAt = Date.now()
      scheduleRender()
    }
    updateChrome()
  }

  function cancelTextEdit() {
    if (!S.editing) return
    S.editCanceled = true
    S.editing = null
    textEditorEl.value = ''
    textEditorEl.hidden = true
    updateChrome()
  }

  /* ============================ 指针交互 ============================ */

  function startSelect(p) {
    hideColorProbe()
    closeOcrPanel()
    S.action = 'select'
    S.anchor = p
    S.downPoint = p
    // 记住按下瞬间悬停识别到的完整窗口:松开时若没拖动(单击),就截取这个窗口。
    S.downHover = S.hover ? { x: S.hover.x, y: S.hover.y, w: S.hover.w, h: S.hover.h } : null
    S.dragging = false
    S.sel = null
    S.shapes = []
    S.draft = null
    S.handle = null
    S.hover = null
    if (S.hoverTimer) {
      clearTimeout(S.hoverTimer)
      S.hoverTimer = 0
    }
    updateChrome()
    scheduleRender()
  }

  function applyResize(p) {
    var start = S.selStart
    if (!start) return
    var min = cssPx(MIN_SEL_CSS)
    var left = start.x
    var top = start.y
    var right = start.x + start.w
    var bottom = start.y + start.h
    var h = S.handle || ''
    if (h.indexOf('w') >= 0) left = clamp(p.x, 0, Math.max(0, right - min))
    if (h.indexOf('e') >= 0) right = clamp(p.x, Math.min(S.W, left + min), S.W)
    if (h.indexOf('n') >= 0) top = clamp(p.y, 0, Math.max(0, bottom - min))
    if (h.indexOf('s') >= 0) bottom = clamp(p.y, Math.min(S.H, top + min), S.H)
    if (right - left < min) {
      if (h.indexOf('w') >= 0) left = Math.max(0, right - min)
      else right = Math.min(S.W, left + min)
    }
    if (bottom - top < min) {
      if (h.indexOf('n') >= 0) top = Math.max(0, bottom - min)
      else bottom = Math.min(S.H, top + min)
    }
    S.sel = { x: left, y: top, w: right - left, h: bottom - top }
  }

  function ensureMosaic() {
    if (!S.mosaic && S.base) S.mosaic = buildMosaic(S.base, S.W, S.H)
  }

  function startTool(p) {
    var tool = S.tool
    hideColorProbe()
    if (tool === 'text') {
      openTextEditor(p)
      return
    }
    if (tool === 'mosaic') ensureMosaic()
    S.action = 'draw'
    S.drawStart = p
    var stroke = currentStrokePx()
    if (tool === 'rect') {
      S.draft = { type: 'rect', x: p.x, y: p.y, w: 0, h: 0, color: S.color, stroke: stroke }
    } else if (tool === 'ellipse') {
      S.draft = { type: 'ellipse', x: p.x, y: p.y, w: 0, h: 0, color: S.color, stroke: stroke }
    } else if (tool === 'arrow') {
      S.draft = { type: 'arrow', x1: p.x, y1: p.y, x2: p.x, y2: p.y, color: S.color, stroke: stroke }
    } else if (tool === 'pen') {
      S.draft = { type: 'pen', points: [p], color: S.color, stroke: stroke }
    } else if (tool === 'mosaic') {
      S.draft = { type: 'mosaic', points: [p], radius: currentMosaicBrushPx() }
    } else {
      S.action = null
      return
    }
    scheduleRender()
  }

  function updateDraft(p) {
    var d = S.draft
    if (!d) return
    if (d.type === 'rect' || d.type === 'ellipse') {
      var r = normRect(S.drawStart, p)
      d.x = r.x
      d.y = r.y
      d.w = r.w
      d.h = r.h
    } else if (d.type === 'arrow') {
      d.x2 = p.x
      d.y2 = p.y
    } else if (d.type === 'pen' || d.type === 'mosaic') {
      var last = d.points[d.points.length - 1]
      var minStep = cssPx(1.2)
      var dx = p.x - last.x
      var dy = p.y - last.y
      if (dx * dx + dy * dy >= minStep * minStep) d.points.push(p)
    }
    scheduleRender()
  }

  function isTinyShape(shape) {
    var s = pxScale()
    if (!shape) return true
    if (shape.type === 'rect' || shape.type === 'ellipse') {
      return shape.w < cssPx(6) && shape.h < cssPx(6)
    }
    if (shape.type === 'arrow') {
      var dx = shape.x2 - shape.x1
      var dy = shape.y2 - shape.y1
      return dx * dx + dy * dy < cssPx(10) * cssPx(10)
    }
    if (shape.type === 'mosaic' && (shape.rects || []).length > 0) return false
    if (shape.type === 'pen' || shape.type === 'mosaic') {
      return (shape.points || []).length <= 2
    }
    return false
  }

  function finalizeDraft() {
    var d = S.draft
    S.draft = null
    if (!d) return
    var keep = false
    if (d.type === 'rect' || d.type === 'ellipse') {
      keep = d.w >= cssPx(2) && d.h >= cssPx(2)
    } else if (d.type === 'arrow') {
      var dx = d.x2 - d.x1
      var dy = d.y2 - d.y1
      keep = dx * dx + dy * dy >= cssPx(6) * cssPx(6)
    } else if (d.type === 'pen') {
      keep = (d.points || []).length >= 2
    } else if (d.type === 'mosaic') {
      keep = (d.points || []).length >= 1
    }
    if (keep) {
      S.shapes.push(d)
      S.lastShapeAt = Date.now()
    }
  }

  function abortActiveAction() {
    if (S.action === 'select') {
      S.sel = null
    } else if (S.action === 'resize') {
      if (S.selStart) S.sel = { x: S.selStart.x, y: S.selStart.y, w: S.selStart.w, h: S.selStart.h }
    } else if (S.action === 'draw') {
      S.draft = null
    }
    S.action = null
    S.handle = null
    S.anchor = null
    S.downPoint = null
    S.downHover = null
    S.dragging = false
    updateChrome()
    scheduleRender()
    if (!S.sel) pumpHover()
  }

  function onPointerDown(e) {
    if (!S.ready || S.busy) return
    if (e.button !== 0) return
    if (e.detail >= 2) return
    hideColorProbe()
    if (S.editing) commitText()
    var p = clampPoint(eventPoint(e))
    if (!S.sel) {
      startSelect(p)
    } else {
      var h = hitHandle(p)
      if (h) {
        S.action = 'resize'
        S.handle = h
        S.selStart = { x: S.sel.x, y: S.sel.y, w: S.sel.w, h: S.sel.h }
        S.drawStart = p
      } else if (pointInRect(p, S.sel)) {
        startTool(p)
        // 文字工具在 pointerdown 里刚打开输入框并 focus()，若不拦下默认行为，
        // 浏览器会在本次事件收尾时把焦点挪回页面，输入框立刻 blur 提交空文本并消失。
        if (S.editing) e.preventDefault()
      } else {
        startSelect(p)
      }
    }
    if (S.action) {
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch (_) {
        /* 忽略指针捕获失败 */
      }
      e.preventDefault()
    }
  }

  function onPointerMove(e) {
    if (!S.ready) return
    var p = clampPoint(eventPoint(e))
    if (S.action === 'select') {
      if (!S.dragging) {
        var dx = p.x - S.anchor.x
        var dy = p.y - S.anchor.y
        var threshold = cssPx(DRAG_THRESHOLD_CSS)
        if (dx * dx + dy * dy >= threshold * threshold) S.dragging = true
      }
      if (S.dragging) {
        S.sel = normRect(S.anchor, p)
        updateChrome()
        scheduleRender()
      }
    } else if (S.action === 'resize') {
      applyResize(p)
      updateChrome()
      scheduleRender()
    } else if (S.action === 'draw') {
      updateDraft(p)
    } else if (!S.busy) {
      // 多屏时键盘事件只发给持有焦点的覆盖层:鼠标所在屏在空闲/选区态主动申请焦点,
      // 这样不点鼠标直接按 C 取色、Enter 完成、Esc 取消都能落到光标所在屏(有选区时 Rust 端拒绝被别的屏抢走)。
      if (!S.editing) requestOverlayFocus()
      var h = S.sel ? hitHandle(p) : null
      if (h) canvas.style.cursor = HANDLE_CURSORS[h] || 'crosshair'
      else canvas.style.cursor = 'crosshair'
      if (!S.sel) pumpHover()
      updateColorProbe(e, p)
    }
  }

  function onPointerUp(e) {
    if (!S.ready) return
    try {
      if (e.pointerId != null && canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId)
      }
    } catch (_) {
      /* 忽略释放失败 */
    }
    if (S.action === 'select') {
      var wasDragging = S.dragging
      var downPoint = S.downPoint
      var downHover = S.downHover
      S.action = null
      S.anchor = null
      S.downPoint = null
      S.downHover = null
      S.dragging = false
      var min = cssPx(MIN_SEL_CSS)
      if (!wasDragging) {
        // 单击(没拖动):截取按下瞬间识别到的完整窗口;没有识别到窗口就什么都不做。
        S.sel = downHover && downPoint && pointInRect(downPoint, downHover)
          ? { x: downHover.x, y: downHover.y, w: downHover.w, h: downHover.h }
          : null
      }
      if (S.sel && (S.sel.w < min || S.sel.h < min)) S.sel = null
      if (!S.sel) {
        updateChrome()
        scheduleRender()
        pumpHover()
        return
      }
      // 松开鼠标只定框:保留选区、调整手柄与工具栏,等用户点 ✓ / 按 Enter / 双击选区内再完成并复制。
      updateChrome()
      scheduleRender()
      return
    }
    if (S.action === 'resize') {
      S.action = null
      S.handle = null
      S.selStart = null
      updateChrome()
      scheduleRender()
    } else if (S.action === 'draw') {
      updateDraft(clampPoint(eventPoint(e)))
      finalizeDraft()
      S.action = null
      S.drawStart = null
      updateChrome()
      scheduleRender()
    }
  }

  function onDblClick(e) {
    if (!S.ready || S.busy || S.action || S.editing) return
    var p = eventPoint(e)
    if (!S.sel || !pointInRect(p, S.sel)) return
    e.preventDefault()
    // 双击的第一下单击可能落下了一个极小的点:完成前把它清掉。
    while (S.shapes.length > 0) {
      var last = S.shapes[S.shapes.length - 1]
      if (Date.now() - S.lastShapeAt < 800 && isTinyShape(last)) S.shapes.pop()
      else break
    }
    finish()
  }

  /* ============================ 完成 / 保存 / 取消 ============================ */

  function composePngDataUrl(withShapes) {
    if (!S.sel) return null
    var left = clamp(Math.round(S.sel.x), 0, Math.max(0, S.W - 1))
    var top = clamp(Math.round(S.sel.y), 0, Math.max(0, S.H - 1))
    var w = Math.min(Math.round(S.sel.w), S.W - left)
    var h = Math.min(Math.round(S.sel.h), S.H - top)
    if (w < 1 || h < 1 || w > MAX_SAVE_EDGE || h > MAX_SAVE_EDGE) return null
    var out = document.createElement('canvas')
    out.width = w
    out.height = h
    var octx = out.getContext('2d')
    octx.drawImage(S.base, left, top, w, h, 0, 0, w, h)
    if (withShapes !== false) {
      octx.save()
      octx.translate(-left, -top)
      octx.beginPath()
      octx.rect(left, top, w, h)
      octx.clip()
      for (var i = 0; i < S.shapes.length; i++) drawShape(octx, S.shapes[i])
      octx.restore()
    }
    return out.toDataURL('image/png')
  }

  function requireSelection() {
    if (S.editing) commitText()
    if (!S.sel) {
      showToast('先用鼠标框选要截取的区域，或单击要截取的窗口', false)
      return null
    }
    var dataUrl = composePngDataUrl()
    if (!dataUrl) showToast('截图区域无效或过大，请重新框选', true)
    return dataUrl
  }

  function finish() {
    if (!S.ready || S.busy) return
    var dataUrl = requireSelection()
    if (!dataUrl) return
    setBusy(true)
    invoke('screenshot_overlay_done', { pngBase64: dataUrl })
      .then(function () {
        // Rust 已写剪贴板并关闭全部覆盖层,页面随之销毁。
      })
      .catch(function (err) {
        setBusy(false)
        showToast('复制到剪贴板失败：' + errorText(err), true)
      })
  }

  function save() {
    if (!S.ready || S.busy) return
    var dataUrl = requireSelection()
    if (!dataUrl) return
    setBusy(true)
    invoke('screenshot_overlay_save', { pngBase64: dataUrl })
      .then(function (res) {
        if (res && res.saved) return
        // 用户在系统保存对话框点了取消:留在截屏界面继续编辑。
        setBusy(false)
      })
      .catch(function (err) {
        setBusy(false)
        showToast('保存失败：' + errorText(err), true)
      })
  }

  function cancelOverlay() {
    if (!S.ready || S.busy) return
    invoke('screenshot_overlay_cancel').catch(function (err) {
      showToast('关闭截屏失败：' + errorText(err), true)
    })
  }

  function undo() {
    if (S.busy || S.editing) return
    if (S.shapes.length === 0) return
    S.shapes.pop()
    scheduleRender()
    updateChrome()
  }

  /* ============================ 提取文字 / 一键打码 / 贴图置顶 ============================ */

  function closeOcrPanel() {
    if (ocrPanelEl && !ocrPanelEl.hidden) ocrPanelEl.hidden = true
    try {
      if (ocrPanelEl && document.activeElement && ocrPanelEl.contains(document.activeElement)) {
        document.activeElement.blur()
      }
    } catch (_) {
      /* 忽略 */
    }
    S.ocrResult = null
  }

  function ocrButtonsEnabled(enabled) {
    if (!ocrBtn || !autoMaskBtn) return
    ocrBtn.disabled = !enabled
    autoMaskBtn.disabled = !enabled
  }

  function runOcr(mode) {
    if (!S.ready || S.busy || S.ocrBusy) return
    if (S.editing) commitText()
    if (!S.sel) {
      showToast('先用鼠标框选要识别或打码的区域，或单击要截取的窗口', false)
      return
    }
    var png = composePngDataUrl(false)
    if (!png) {
      showToast('截图区域无效或过大，请重新框选', true)
      return
    }
    var gen = S.hoverGen
    var selSnap = { x: S.sel.x, y: S.sel.y, w: S.sel.w, h: S.sel.h }
    S.ocrBusy = true
    ocrButtonsEnabled(false)
    showToast(mode === 'mask' ? '正在识别文字位置…' : '正在识别文字…', true)
    invoke('screenshot_overlay_ocr', { pngBase64: png })
      .then(function (res) {
        if (gen !== S.hoverGen) return
        S.ocrBusy = false
        ocrButtonsEnabled(true)
        var lines = res && Array.isArray(res.lines) ? res.lines : []
        var text = res && res.text ? String(res.text).trim() : ''
        if (!text || lines.length === 0) {
          showToast('未识别到文字，可重新框选更清晰的区域再试', true)
          return
        }
        if (mode === 'mask') {
          applyAutoMask(res, selSnap)
          return
        }
        S.ocrResult = { text: text, lines: lines }
        ocrTextEl.value = text
        ocrMetaEl.textContent =
          '识别到 ' + lines.length + ' 行 · ' + text.replace(/\s/g, '').length + ' 字'
        if (S.toastTimer) {
          clearTimeout(S.toastTimer)
          S.toastTimer = 0
        }
        toastEl.hidden = true
        ocrPanelEl.hidden = false
      })
      .catch(function (err) {
        if (gen !== S.hoverGen) return
        S.ocrBusy = false
        ocrButtonsEnabled(true)
        showToast('文字识别失败：' + errorText(err), true)
      })
  }

  function applyAutoMask(res, selSnap) {
    var lines = res && Array.isArray(res.lines) ? res.lines : []
    var pad = cssPx(4)
    var rects = []
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i]
      if (!line || !String(line.text || '').trim()) continue
      var lx = Number(line.x)
      var ly = Number(line.y)
      var lw = Number(line.width)
      var lh = Number(line.height)
      if (!isFinite(lx) || !isFinite(ly) || !(lw > 0) || !(lh > 0)) continue
      var left = Math.max(selSnap.x, selSnap.x + lx - pad)
      var top = Math.max(selSnap.y, selSnap.y + ly - pad)
      var right = Math.min(selSnap.x + selSnap.w, selSnap.x + lx + lw + pad)
      var bottom = Math.min(selSnap.y + selSnap.h, selSnap.y + ly + lh + pad)
      if (right - left < 2 || bottom - top < 2) continue
      rects.push({ x: left, y: top, w: right - left, h: bottom - top })
    }
    if (rects.length === 0) {
      showToast('识别到了文字，但没有拿到文字位置，请用马赛克工具手动涂抹', true)
      return
    }
    ensureMosaic()
    S.shapes.push({ type: 'mosaic', points: [], rects: rects })
    S.lastShapeAt = Date.now()
    closeOcrPanel()
    updateChrome()
    scheduleRender()
    showToast('已自动打码 ' + rects.length + ' 处文字，可按 Ctrl+Z 撤销', false)
  }

  function copyOcrText() {
    if (!S.ocrResult || !S.ocrResult.text) return
    invoke('clipboard_set', { content: S.ocrResult.text, format: 'text' })
      .then(function () {
        showToast('已复制识别到的文字', false)
      })
      .catch(function (err) {
        showToast('复制文字失败：' + errorText(err), true)
      })
  }

  function pinSelection() {
    if (!S.ready || S.busy || S.ocrBusy) return
    if (S.editing) commitText()
    if (!S.sel) {
      showToast('先用鼠标框选要贴图置顶的区域，或单击要贴图置顶的窗口', false)
      return
    }
    var dataUrl = composePngDataUrl(true)
    if (!dataUrl) {
      showToast('截图区域无效或过大，请重新框选', true)
      return
    }
    var sel = { x: S.sel.x, y: S.sel.y, w: S.sel.w, h: S.sel.h }
    setBusy(true)
    invoke('screenshot_overlay_pin', {
      pngBase64: dataUrl,
      x: sel.x,
      y: sel.y,
      width: sel.w,
      height: sel.h,
    }).catch(function (err) {
      setBusy(false)
      showToast('创建贴图失败：' + errorText(err), true)
    })
  }

  function onEscape() {
    if (S.editing) {
      cancelTextEdit()
      return
    }
    if (ocrPanelEl && !ocrPanelEl.hidden) {
      closeOcrPanel()
      return
    }
    if (S.action) {
      abortActiveAction()
      return
    }
    cancelOverlay()
  }

  function onContextMenu(e) {
    e.preventDefault()
    if (S.busy) return
    if (S.editing) {
      cancelTextEdit()
      return
    }
    if (S.action) {
      abortActiveAction()
      return
    }
    cancelOverlay()
  }

  function onKeyDown(e) {
    if (e.defaultPrevented) return
    if (e.target === textEditorEl) return
    var key = (e.key || '').toLowerCase()
    if (ocrPanelEl && e.target && ocrPanelEl.contains(e.target)) {
      if (key === 'escape') {
        e.preventDefault()
        closeOcrPanel()
        return
      }
      var inTextarea = e.target.tagName === 'TEXTAREA'
      // 只有文本框里的 Ctrl+C/Ctrl+A 和按钮上的 Enter/空格让给浏览器原生行为；
      // 其余快捷键（O/D/P、R/E/A/B/M/T、Ctrl+Z、Ctrl+S、Enter 完成截图）照常交给画布。
      if (inTextarea && (e.ctrlKey || e.metaKey) && (key === 'c' || key === 'a')) return
      if (!inTextarea && (key === 'enter' || key === ' ')) return
    }
    if (e.isComposing) return
    var ctrl = e.ctrlKey || e.metaKey
    if (key === 'escape') {
      e.preventDefault()
      onEscape()
      return
    }
    if (key === 'enter') {
      if (S.sel) {
        e.preventDefault()
        finish()
      }
      return
    }
    if (ctrl && key === 'z') {
      e.preventDefault()
      if (!e.shiftKey) undo()
      return
    }
    if (ctrl && key === 's') {
      e.preventDefault()
      save()
      return
    }
    if (ctrl && key === 'c') {
      if (S.sel) {
        e.preventDefault()
        finish()
      }
      return
    }
    if (ctrl || e.altKey || e.metaKey) return
    if (key === 'c' && S.sample && S.sample.hex) {
      e.preventDefault()
      copySampleColor()
      return
    }
    if (key === 'o' && S.sel) {
      e.preventDefault()
      runOcr('ocr')
      return
    }
    if (key === 'd' && S.sel) {
      e.preventDefault()
      runOcr('mask')
      return
    }
    if (key === 'p' && S.sel) {
      e.preventDefault()
      pinSelection()
      return
    }
    // 面板打开时焦点在内含按钮上，普通字母仍可触发工具快捷键；Ctrl 组合键已让给原生行为。
    var map = { r: 'rect', e: 'ellipse', a: 'arrow', b: 'pen', m: 'mosaic', t: 'text' }
    if (map[key] && S.sel) {
      e.preventDefault()
      setTool(map[key])
    }
  }

  /* ============================ 初始化 ============================ */

  function buildMosaic(img, W, H) {
    var scale = window.innerWidth > 0 ? W / window.innerWidth : 1
    var block = Math.max(6, Math.round(MOSAIC_BLOCK_CSS * scale))
    var sw = Math.max(1, Math.round(W / block))
    var sh = Math.max(1, Math.round(H / block))
    var small = document.createElement('canvas')
    small.width = sw
    small.height = sh
    var sctx = small.getContext('2d')
    sctx.imageSmoothingEnabled = true
    sctx.drawImage(img, 0, 0, sw, sh)
    var big = document.createElement('canvas')
    big.width = W
    big.height = H
    var bctx = big.getContext('2d')
    bctx.imageSmoothingEnabled = false
    bctx.drawImage(small, 0, 0, sw, sh, 0, 0, W, H)
    return big
  }

  /* ============================ 一次截屏的生命周期 ============================ */

  /** 重置页面全部瞬态状态(每次 beginShot / closeShot 都走这里)。 */
  function resetShotState() {
    S.hoverGen++
    if (S.hoverTimer) {
      clearTimeout(S.hoverTimer)
      S.hoverTimer = 0
    }
    if (S.toastTimer) {
      clearTimeout(S.toastTimer)
      S.toastTimer = 0
    }
    reportSelection(false)
    S.focusReqAt = 0
    S.ready = false
    S.W = 0
    S.H = 0
    S.winW = 0
    S.winH = 0
    S.base = null
    S.mosaic = null
    S.sel = null
    S.hover = null
    S.hoverBusy = false
    S.hoverQueued = false
    S.lastHoverQueryAt = 0
    S.shapes = []
    S.draft = null
    S.action = null
    S.handle = null
    S.anchor = null
    S.downPoint = null
    S.downHover = null
    S.dragging = false
    S.drawStart = null
    S.selStart = null
    S.editing = null
    S.editCanceled = false
    S.busy = false
    S.ocrBusy = false
    S.ocrResult = null
    S.lastShapeAt = 0
    hideColorProbe()
    closeOcrPanel()
    if (ocrTextEl) ocrTextEl.value = ''
    if (ocrMetaEl) ocrMetaEl.textContent = ''
    textEditorEl.hidden = true
    textEditorEl.value = ''
    toastEl.hidden = true
    badgeEl.hidden = true
    toolbarEl.hidden = true
    hintEl.hidden = false
    canvas.width = 0
    canvas.height = 0
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    doneBtn.disabled = false
    saveBtn.disabled = false
    cancelBtn.disabled = false
    undoBtn.disabled = false
    ocrBtn.disabled = false
    autoMaskBtn.disabled = false
    pinBtn.disabled = false
    for (var i = 0; i < toolButtons.length; i++) toolButtons[i].disabled = false
    for (var j = 0; j < colorButtons.length; j++) colorButtons[j].disabled = false
    for (var k = 0; k < widthButtons.length; k++) widthButtons[k].disabled = false
  }

  /** 关闭(隐藏)前由 Rust 调用:清掉上一次的画面与状态,释放整屏位图,不销毁窗口。 */
  function closeShot() {
    resetShotState()
  }

  function loadShot(data) {
    if (!data || !data.image) {
      showToast('没有取到冻结画面', true)
      return
    }
    var gen = S.hoverGen
    S.scaleFallback = Number(data.scaleFactor) > 0 ? Number(data.scaleFactor) : 1
    S.winW = Number(data.windowWidth) > 0 ? Number(data.windowWidth) : 0
    S.winH = Number(data.windowHeight) > 0 ? Number(data.windowHeight) : 0
    var img = new Image()
    img.onload = function () {
      if (gen !== S.hoverGen) return
      S.W = img.naturalWidth || Number(data.imageWidth) || 1
      S.H = img.naturalHeight || Number(data.imageHeight) || 1
      S.base = img
      canvas.width = S.W
      canvas.height = S.H
      // 马赛克图延迟到真正选马赛克工具/落笔时再建:整屏像素采样在就绪链路上白耗百毫秒。
      S.mosaic = null
      S.ready = true
      setTool(S.tool)
      updateChrome()
      render()
      // 不再等两帧:隐藏的暖窗口里 requestAnimationFrame 可能不触发,直接通知 Rust 显示。
      invoke('screenshot_overlay_ready').catch(function () {})
      try {
        window.focus()
      } catch (_) {
        /* 忽略 */
      }
      S.lastHoverQueryAt = 0
      pumpHover()
    }
    img.onerror = function () {
      if (gen !== S.hoverGen) return
      showToast('截屏画面解码失败', true)
    }
    var raw = String(data.image)
    img.src = /^data:/i.test(raw) ? raw : 'data:image/png;base64,' + raw
  }

  /** 开始一次截屏(页面首次加载,或 Rust 复用暖窗口时 eval 调用):取画面→就绪。 */
  function beginShot() {
    resetShotState()
    var gen = S.hoverGen
    invoke('screenshot_overlay_init')
      .then(function (data) {
        if (gen !== S.hoverGen) return
        loadShot(data)
      })
      .catch(function (err) {
        if (gen !== S.hoverGen) return
        var msg = errorText(err)
        if (msg.indexOf('截屏会话不存在') >= 0) return
        showToast('截屏画面加载失败：' + msg, true)
      })
  }

  // 暖窗口复用入口:Rust 在隐藏着的旧窗口上 eval 这两个全局函数。
  window.__ihuiShotBegin = beginShot
  window.__ihuiShotClose = closeShot

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('pointerleave', function () {
    hideColorProbe()
    if (S.action || S.sel || S.busy) return
    clearHover()
  })
  canvas.addEventListener('dblclick', onDblClick)
  window.addEventListener('contextmenu', onContextMenu)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('resize', function () {
    updateChrome()
    scheduleRender()
  })

  toolbarEl.addEventListener('click', function (e) {
    var closest = e.target && e.target.closest ? function (sel) { return e.target.closest(sel) } : null
    var colorTarget = closest ? closest('[data-color]') : null
    if (colorTarget) {
      setColor(colorTarget.getAttribute('data-color'))
      return
    }
    var widthTarget = closest ? closest('[data-level]') : null
    if (widthTarget) {
      setLevel(Number(widthTarget.getAttribute('data-level')))
      return
    }
    var target = closest ? closest('[data-tool]') : null
    if (target) {
      if (S.editing) commitText()
      setTool(target.getAttribute('data-tool'))
    }
  })
  undoBtn.addEventListener('click', undo)
  saveBtn.addEventListener('click', save)
  cancelBtn.addEventListener('click', cancelOverlay)
  doneBtn.addEventListener('click', finish)
  ocrBtn.addEventListener('click', function () {
    runOcr('ocr')
  })
  autoMaskBtn.addEventListener('click', function () {
    runOcr('mask')
  })
  pinBtn.addEventListener('click', pinSelection)
  ocrCopyBtn.addEventListener('click', copyOcrText)
  ocrCloseBtn.addEventListener('click', closeOcrPanel)

  textEditorEl.addEventListener('input', autosizeEditor)
  textEditorEl.addEventListener('keydown', function (e) {
    if (e.isComposing || e.keyCode === 229) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      cancelTextEdit()
      return
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      e.stopPropagation()
      commitText()
      return
    }
    e.stopPropagation()
  })
  textEditorEl.addEventListener('blur', function () {
    if (S.editing && !S.editCanceled) commitText()
  })

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      updateStyleUI()
      beginShot()
    })
  } else {
    updateStyleUI()
    beginShot()
  }
})()
