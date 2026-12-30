// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { normalizeRemotePoint, type TouchMode } from './remote-shared'

interface RemoteGesturesContext {
  canvasRef: { current: HTMLCanvasElement | null }
  videoRef: { current: HTMLVideoElement | null }
  surfaceRef: { current: HTMLDivElement | null }
  cursorRef: { current: HTMLDivElement | null }
  virtualCursorRef: { current: boolean }
  cssRotateRef: { current: boolean }
  touchModeRef: { current: TouchMode }
  transportRef: { current: 'avcc' | 'fmp4' }
  zoomRef: { current: number }
  sendInput: (event: unknown) => void
  enterFullscreen: () => void
  setKeyboardOpen: (updater: (prev: boolean) => boolean) => void
  setZoom: (value: number) => void
  setPan: (updater: (prev: { x: number; y: number }) => { x: number; y: number }) => void
  setPanelOpen: (open: boolean) => void
}

export function useRemoteGestures(ctx: RemoteGesturesContext) {
  const {
    canvasRef,
    videoRef,
    surfaceRef,
    cursorRef,
    virtualCursorRef,
    cssRotateRef,
    touchModeRef,
    transportRef,
    zoomRef,
    sendInput,
    enterFullscreen,
    setKeyboardOpen,
    setZoom,
    setPan,
    setPanelOpen,
  } = ctx

  React.useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    // 触控板模式的虚拟光标：跨手势保持位置，手感像笔记本触控板
    const pointer = { x: 0.5, y: 0.5 }
    let startX = 0
    let startY = 0
    let startAt = 0
    let moved = false
    let holdTimer = 0
    let holding = false
    // 双指手势先观测再锁定：间距变化大算捏合缩放，中心位移大算滚动或平移
    let twoMode: 'none' | 'scroll' | 'pinch' | 'pan' = 'none'
    let twoStartDist = 0
    let twoStartZoom = 1
    let twoCenterX = 0
    let twoCenterY = 0
    let twoStartAt = 0
    let twoMoved = false
    let scrollAccum = 0
    let threeAt = 0
    let lastEndAt = 0

    const toNorm = (clientX: number, clientY: number) => {
      // 桌面画面按 contain 等比缩放居中，四周会留黑边（竖屏尤其明显）。
      // 拿整个 surface 归一化会把黑边也算进去：竖屏点画面最上边只落到桌面 37% 高度。
      // 这里先求出画面真实绘制矩形，再按该矩形换算，落在黑边上的点夹到边缘。
      // cssRotate 兜底态下整个控制台被顺时针转了 90 度：
      // 视口点 (clientX, clientY) 反解回旋转空间（root 钉在卡片原点：本地 x = clientY - 卡片顶，本地 y = 卡片左 + root 未旋转高 - clientX）。
      // 2026-12-09 修正：不再假设"画面填满整个旋转容器"——按渲染元素的真实
      // 屏幕矩形反解回本地矩形（本地 left = 屏幕 top - 卡片顶，本地 top = 卡片左 + root 未旋转高 - 屏幕右边界），
      // 再在该矩形内 contain。原来用 100vh/100vw 假设，真机上有工具栏/留白就整体偏。
      // 2026-12-28 修正：工作区卡片封闭画框后 root 是卡内 fixed，尺寸/原点都按卡片算
      // （未旋转宽=卡片高 rootW、未旋转高=卡片宽 rootH），不再用 window.innerWidth / 视口原点。
      if (cssRotateRef.current) {
        const hostEl = surface.closest<HTMLElement>('[data-workspace-card]')
        const hostR = hostEl ? hostEl.getBoundingClientRect() : null
        const originX = hostR ? hostR.left : 0
        const originY = hostR ? hostR.top : 0
        const rootW = hostR && hostR.height > 0 ? hostR.height : window.innerHeight
        const rootH = hostR && hostR.width > 0 ? hostR.width : window.innerWidth
        const cx = clientY - originY
        const cy = originX + rootH - clientX
        const canvasR = canvasRef.current
        const videoR = videoRef.current
        const onVideoR = transportRef.current === 'fmp4' && Boolean(videoR)
        const vwR = onVideoR && videoR ? videoR.videoWidth : (canvasR?.width ?? 0)
        const vhR = onVideoR && videoR ? videoR.videoHeight : (canvasR?.height ?? 0)
        const nodeR: HTMLElement | null = (onVideoR ? videoR : canvasR) ?? surface
        const rR = nodeR ? nodeR.getBoundingClientRect() : null
        let oxR = 0
        let oyR = 0
        let dwR = rootW
        let dhR = rootH
        if (rR && rR.width > 0 && rR.height > 0) {
          oxR = rR.top - originY
          oyR = originX + rootH - (rR.left + rR.width)
          dwR = rR.height
          dhR = rR.width
        }
        if (vwR && vhR && dwR > 0 && dhR > 0) {
          const fitR = Math.min(dwR / vwR, dhR / vhR)
          const dwFit = vwR * fitR
          const dhFit = vhR * fitR
          oxR += (dwR - dwFit) / 2
          oyR += (dhR - dhFit) / 2
          dwR = dwFit
          dhR = dhFit
        }
        return {
          x: Math.min(1, Math.max(0, (cx - oxR) / Math.max(1, dwR))),
          y: Math.min(1, Math.max(0, (cy - oyR) / Math.max(1, dhR))),
        }
      }
      const canvas = canvasRef.current
      const video = videoRef.current
      // 手机上走 MSE 播在 video 上，桌面有 WebCodecs 才画到 canvas；
      // 按当前传输方式取对应的渲染面，避免拿没在用的一侧尺寸算错。
      const onVideo = transportRef.current === 'fmp4' && Boolean(video)
      const el: HTMLElement = (onVideo ? video : canvas) ?? surface
      const rect = el.getBoundingClientRect()
      const vw = onVideo && video ? video.videoWidth : (canvas?.width ?? 0)
      const vh = onVideo && video ? video.videoHeight : (canvas?.height ?? 0)
      if (!vw || !vh || rect.width <= 0 || rect.height <= 0) {
        return {
          x: Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width))),
          y: Math.min(1, Math.max(0, (clientY - rect.top) / Math.max(1, rect.height))),
        }
      }
      return normalizeRemotePoint(clientX, clientY, rect, vw, vh)
    }

    const distOf = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)

    // 把本地光标摆到画面里的真实位置。用 fixed + 视口坐标：画面被缩放/平移后
    // getBoundingClientRect 已经是变换后的值，所以跟着走不会偏。
    const placeCursor = (x: number, y: number) => {
      const el = cursorRef.current
      if (!el) return
      // 被控电脑有真实系统鼠标：不画控制端自己的箭头，画面里只留被控端叠的真实光标。
      if (!virtualCursorRef.current) {
        el.style.visibility = 'hidden'
        return
      }
      // 工作区卡片是封闭画框(isolate+translateZ(0))：卡片内 position:fixed 的包含块是卡片（而非视口），
      // 而 getBoundingClientRect 给的是视口坐标 → 两个分支都先减去卡片原点，得卡内坐标再摆位。
      const host = el.closest('[data-workspace-card]')
      const hostRect = host ? host.getBoundingClientRect() : null
      const originX = hostRect ? hostRect.left : 0
      const originY = hostRect ? hostRect.top : 0
      // cssRotate 兜底态：root 带 transform 后 fixed 子元素以 root 为包含块，
      // 光标直接按旋转空间坐标摆位，再自转 -90 度让箭头始终朝上。
      // 2026-12-09 修正：不再假设"画面填满整个旋转容器"——按渲染元素的真实
      // 屏幕矩形反解回本地矩形（本地 left = 屏幕 top，本地 top = root 未旋转高-屏幕右边界），
      // 再在该矩形内 contain。原来用 100vh/100vw 假设，真机上有工具栏/留白就整体偏。
      // 2026-12-28 修正：root 现在是 fixed 在卡片内(封闭画框)，旋转态的 root 尺寸量的是卡片
      // (未旋转宽=卡片高、未旋转高=卡片宽)，所以「root 未旋转高」要取卡片宽而不是 window.innerWidth。
      if (cssRotateRef.current) {
        const rootW = hostRect && hostRect.height > 0 ? hostRect.height : window.innerHeight
        const rootH = hostRect && hostRect.width > 0 ? hostRect.width : window.innerWidth
        const canvasR2 = canvasRef.current
        const videoR2 = videoRef.current
        const onVideoR2 = transportRef.current === 'fmp4' && Boolean(videoR2)
        const vwR2 = onVideoR2 && videoR2 ? videoR2.videoWidth : (canvasR2?.width ?? 0)
        const vhR2 = onVideoR2 && videoR2 ? videoR2.videoHeight : (canvasR2?.height ?? 0)
        const nodeR2: HTMLElement | null = (onVideoR2 ? videoR2 : canvasR2) ?? surface
        const r2 = nodeR2 ? nodeR2.getBoundingClientRect() : null
        let left2 = 0
        let top2 = 0
        let w2 = rootW
        let h2 = rootH
        if (r2 && r2.width > 0 && r2.height > 0) {
          // root 钉在卡片原点：屏幕 top 换回本地 left 要减 originY；屏幕右界换回本地 top 要加 originX。
          left2 = r2.top - originY
          top2 = originX + rootH - (r2.left + r2.width)
          w2 = r2.height
          h2 = r2.width
        }
        if (vwR2 && vhR2 && w2 > 0 && h2 > 0) {
          const fitR2 = Math.min(w2 / vwR2, h2 / vhR2)
          const dwR2 = vwR2 * fitR2
          const dhR2 = vhR2 * fitR2
          left2 += (w2 - dwR2) / 2
          top2 += (h2 - dhR2) / 2
          w2 = dwR2
          h2 = dhR2
        }
        const cxr = left2 + x * w2
        const cyr = top2 + y * h2
        el.style.transform = `translate3d(${Math.round(cxr)}px, ${Math.round(cyr)}px, 0) rotate(-90deg)`
        el.style.visibility = 'visible'
        return
      }
      const canvas = canvasRef.current
      const video = videoRef.current
      const onVideo = transportRef.current === 'fmp4' && Boolean(video)
      const node: HTMLElement = (onVideo ? video : canvas) ?? surface
      const rect = node.getBoundingClientRect()
      const vw = onVideo && video ? video.videoWidth : (canvas?.width ?? 0)
      const vh = onVideo && video ? video.videoHeight : (canvas?.height ?? 0)
      let left = rect.left
      let top = rect.top
      let w = rect.width
      let h = rect.height
      if (vw && vh && rect.width > 0 && rect.height > 0) {
        const fit = Math.min(rect.width / vw, rect.height / vh)
        w = vw * fit
        h = vh * fit
        left = rect.left + (rect.width - w) / 2
        top = rect.top + (rect.height - h) / 2
      }
      // 视口坐标 → 卡内坐标：减去上面算好的卡片原点（originX/originY）。
      el.style.transform = `translate3d(${Math.round(left + x * w - originX)}px, ${Math.round(top + y * h - originY)}px, 0)`
      el.style.visibility = 'visible'
    }

    const onStart = (e: TouchEvent) => {
      e.preventDefault()
      // 手指落回画面 = 收起遥控面板，画面优先
      setPanelOpen(false)
      if (e.touches.length >= 3) {
        window.clearTimeout(holdTimer)
        moved = true
        // 三指落屏前浏览器会先报 1 指、2 指，这里必须把双指轻点的账清掉，
        // 否则三指一抬手会被误判成右键
        twoStartAt = 0
        threeAt = Date.now()
        return
      }
      if (e.touches.length === 2) {
        window.clearTimeout(holdTimer)
        moved = true
        const a = e.touches[0]
        const b = e.touches[1]
        if (!a || !b) return
        twoStartDist = distOf(a, b)
        twoStartZoom = zoomRef.current
        twoCenterX = (a.clientX + b.clientX) / 2
        twoCenterY = (a.clientY + b.clientY) / 2
        scrollAccum = 0
        twoMode = 'none'
        twoMoved = false
        twoStartAt = Date.now()
        return
      }
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      if (!t) return
      startX = t.clientX
      startY = t.clientY
      startAt = Date.now()
      moved = false
      holding = false
      scrollAccum = 0
      // 落指时只记位置、不发移动：否则三指手势的第一指会先把光标拽走
      const p = toNorm(t.clientX, t.clientY)
      if (touchModeRef.current === 'direct') {
        pointer.x = p.x
        pointer.y = p.y
      }
      placeCursor(pointer.x, pointer.y)
      // 长按 = 按住左键（配合手指拖动实现拖拽、框选），抬手才松开
      window.clearTimeout(holdTimer)
      holdTimer = window.setTimeout(() => {
        if (moved) return
        holding = true
        // 所有触控模式都以本地光标位置为唯一坐标系：先把被控端指针绝对移到该点，
        // 再按下左键，避免「大光标在这里、实际点在那里」。
        sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })
        sendInput({ type: 'mouse_button', button: 'left', down: true })
      }, 480)
    }

    const onMove = (e: TouchEvent) => {
      e.preventDefault()
      if (e.touches.length >= 2) {
        const a = e.touches[0]
        const b = e.touches[1]
        if (!a || !b) return
        const dist = distOf(a, b)
        const cx = (a.clientX + b.clientX) / 2
        const cy = (a.clientY + b.clientY) / 2
        const dDist = Math.abs(dist - twoStartDist)
        const dCenter = Math.hypot(cx - twoCenterX, cy - twoCenterY)
        if (twoMode === 'none') {
          if (dDist > 14 && dDist >= dCenter) twoMode = 'pinch'
          else if (dCenter > 10) twoMode = zoomRef.current > 1.05 ? 'pan' : 'scroll'
          if (twoMode !== 'none') twoMoved = true
        }
        if (twoMode === 'pinch') {
          const ratio = twoStartDist > 0 ? dist / twoStartDist : 1
          setZoom(Math.min(3, Math.max(1, twoStartZoom * ratio)))
        } else if (twoMode === 'pan') {
          setPan((p) => ({ x: p.x + (cx - twoCenterX), y: p.y + (cy - twoCenterY) }))
          twoCenterX = cx
          twoCenterY = cy
        } else if (twoMode === 'scroll') {
          scrollAccum += cy - twoCenterY
          twoCenterY = cy
          if (Math.abs(scrollAccum) >= 26) {
            sendInput({ type: 'mouse_wheel', delta: scrollAccum < 0 ? 1 : -1 })
            scrollAccum = 0
          }
        }
        return
      }
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      if (!t) return
      const dx = t.clientX - startX
      const dy = t.clientY - startY
      if (!moved && Math.abs(dx) + Math.abs(dy) > 6) {
        moved = true
        window.clearTimeout(holdTimer)
      }
      if (touchModeRef.current === 'direct') {
        if (holding) {
          // 长按已按住左键：拖动 = 拖拽（选文件/框选窗口），光标跟着手指走
          const p = toNorm(t.clientX, t.clientY)
          pointer.x = p.x
          pointer.y = p.y
          placeCursor(pointer.x, pointer.y)
          sendInput({ type: 'mouse_move', x: p.x, y: p.y })
        } else {
          // UU 触控模式手感：单指滑动 = 滚动画面，不再拖着光标走（2026-12-07 对齐）
          scrollAccum += dy
          if (Math.abs(scrollAccum) >= 26) {
            sendInput({ type: 'mouse_wheel', delta: scrollAccum < 0 ? 1 : -1 })
            scrollAccum = 0
          }
        }
      } else if (touchModeRef.current === 'vpointer') {
        // 虚拟鼠标：手指位移折算成光标位移，指针停在画面上不跟手，适合小屏精点。
        // 位移按「画面真实绘制矩形」归一化（toNorm 已扣掉黑边/旋转/缩放），
        // 并直接把本地大光标坐标作为绝对 mouse_move 发给被控端——这样被控端
        // 光标、本地大光标、点击落点三者是同一坐标系，不再出现两个鼠标/点偏。
        const pNow = toNorm(t.clientX, t.clientY)
        const pPrev = toNorm(startX, startY)
        startX = t.clientX
        startY = t.clientY
        pointer.x = Math.min(1, Math.max(0, pointer.x + pNow.x - pPrev.x))
        pointer.y = Math.min(1, Math.max(0, pointer.y + pNow.y - pPrev.y))
        placeCursor(pointer.x, pointer.y)
        sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })
      } else {
        // 触控板：手指走一屏 ≈ 光标走一屏；按画面真实绘制矩形归一化，
        // 跨手势保留光标位置，并用绝对坐标同步给被控端。
        const pNow = toNorm(t.clientX, t.clientY)
        const pPrev = toNorm(startX, startY)
        startX = t.clientX
        startY = t.clientY
        pointer.x = Math.min(1, Math.max(0, pointer.x + pNow.x - pPrev.x))
        pointer.y = Math.min(1, Math.max(0, pointer.y + pNow.y - pPrev.y))
        placeCursor(pointer.x, pointer.y)
        sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })
      }
    }

    const onEnd = (e: TouchEvent) => {
      e.preventDefault()
      if (e.touches.length > 0) {
        if (e.touches.length === 1) twoMode = 'none'
        return
      }
      // 一次抬手可能派发多个 touchend（每个触点一个），只认第一个
      const now = Date.now()
      if (now - lastEndAt < 150) return
      lastEndAt = now
      window.clearTimeout(holdTimer)
      const dur = now - startAt
      if (holding) {
        holding = false
        sendInput({ type: 'mouse_button', button: 'left', down: false })
      } else if (twoStartAt > 0 && now - twoStartAt < 280 && !twoMoved) {
        // 双指轻点 = 右键单击
        sendInput({ type: 'mouse_button', button: 'right', down: true })
        sendInput({ type: 'mouse_button', button: 'right', down: false })
      } else if (!moved && dur < 480) {
        // 单指轻点 = 左键单击：无论哪种触控模式，都以本地大光标的当前位置为准，
        // 先绝对定位被控端指针再按下/抬起，保证点击落点与大光标完全一致。
        placeCursor(pointer.x, pointer.y)
        sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })
        sendInput({ type: 'mouse_button', button: 'left', down: true })
        sendInput({ type: 'mouse_button', button: 'left', down: false })
        // 轻点顺手把地址栏也收掉：浏览器只认用户手势里发起的 requestFullscreen。
        // 拿不到权限也不影响使用，布局本身已经铺满整屏。
        enterFullscreen()
      }
      // 三指轻点 = 软键盘
      if (threeAt > 0 && now - threeAt < 450) setKeyboardOpen((v) => !v)
      threeAt = 0
      twoStartAt = 0
      twoMode = 'none'
      moved = false
    }

    surface.addEventListener('touchstart', onStart, { passive: false })
    surface.addEventListener('touchmove', onMove, { passive: false })
    surface.addEventListener('touchend', onEnd, { passive: false })
    surface.addEventListener('touchcancel', onEnd, { passive: false })
    return () => {
      window.clearTimeout(holdTimer)
      surface.removeEventListener('touchstart', onStart)
      surface.removeEventListener('touchmove', onMove)
      surface.removeEventListener('touchend', onEnd)
      surface.removeEventListener('touchcancel', onEnd)
    }
  }, [sendInput, enterFullscreen])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
