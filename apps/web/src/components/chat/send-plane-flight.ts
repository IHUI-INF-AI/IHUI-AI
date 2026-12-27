// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 纸飞机发送键 → 刚发出的用户消息气泡 的飞行动效（Web 端唯一实现）。
 *
 * 交互目标（2026-12-27 李总二次定稿）：
 * - 发送后纸飞机从发送键位置起飞，沿一条上拱弧线滑翔到刚刚落下的用户气泡；
 * - 到达时气泡轻微弹一下并扩散一圈 CTA 色圆环，纸飞机与尾迹淡出；
 * - 只操作 transform / opacity / stroke-dasharray，不触发布局重排；
 * - 尊重 prefers-reduced-motion: reduce（命中时整段飞行动画都不启动）。
 *
 * 目标气泡定位不猜 class：MessageItem 外层的 data-message-role="user" 与
 * 气泡本体的 data-user-message-bubble="true" 是唯一锚点（见 MessageItem.tsx）。
 */

export interface SendPlanePoint {
  x: number
  y: number
}

export interface SendPlaneCurve {
  from: SendPlanePoint
  control: SendPlanePoint
  to: SendPlanePoint
}

export interface SendPlaneSample extends SendPlanePoint {
  rotate: number
  scale: number
  opacity: number
}

export interface SendPlaneFlightOptions {
  /** 发送键元素；缺省时在视口内定位最靠下的发送键 */
  from?: HTMLElement | null
  /** 等待新用户气泡挂载的上限，默认 1600ms */
  waitForBubbleMs?: number
}

export const SEND_PLANE_USER_MESSAGE_SELECTOR =
  '[data-message-role="user"], [data-flow-node-kind="user"]'
export const SEND_PLANE_USER_BUBBLE_SELECTOR =
  '[data-user-message-bubble="true"], [data-flow-node-kind="user"]'
export const SEND_PLANE_ARRIVED_CLASS = 'ihui-send-bubble-arrived'
const SEND_BUTTON_SELECTOR = '[data-testid="send-button"], .ihui-send-action'

/** 已认领过的用户消息节点（连发多条时避免第二条再扑向第一条气泡）。 */
const claimedUserMessages = new WeakSet<Element>()

/**
 * 弧线控制点：在起终点中点基础上向右上方外抛，让纸飞机先冲出去再滑回气泡。
 * 纯函数，单测直接钉几何（不依赖 DOM）。
 */
export function buildSendPlaneCurve(from: SendPlanePoint, to: SendPlanePoint): SendPlaneCurve {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dist = Math.max(1, Math.hypot(dx, dy))
  const bulge = Math.min(220, Math.max(76, dist * 0.36))
  const bowRight = to.x <= from.x ? 1 : -1
  return {
    from,
    control: {
      x: (from.x + to.x) / 2 + bowRight * bulge * 0.85,
      y: Math.min(from.y, to.y) - bulge * 0.55,
    },
    to,
  }
}

/**
 * 采样纸飞机在某进度下的位置 / 倾角 / 缩放 / 透明度。
 * 进度 0→1，内部用 easeOutCubic 让起飞有冲劲、临近气泡时自然减速。
 */
export function sampleSendPlaneCurve(curve: SendPlaneCurve, progress: number): SendPlaneSample {
  const raw = Math.min(1, Math.max(0, progress))
  const t = 1 - Math.pow(1 - raw, 3)
  const inv = 1 - t
  const x = inv * inv * curve.from.x + 2 * inv * t * curve.control.x + t * t * curve.to.x
  const y = inv * inv * curve.from.y + 2 * inv * t * curve.control.y + t * t * curve.to.y
  const lift = Math.sin(Math.PI * t)
  // 纸飞机默认朝右上（约 -45°）：先随起飞抬头，再在抵达前回正轻轻压向气泡
  const rotate = -24 * lift + 10 * t
  const scale = 0.9 + 0.48 * lift - 0.28 * t
  const opacity = raw >= 1 ? 0 : t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22)
  return { x, y, rotate, scale, opacity }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function findSendButton(from?: HTMLElement | null): HTMLElement | null {
  if (from && from.isConnected) return from
  if (typeof document === 'undefined') return null
  const buttons = Array.from(document.querySelectorAll<HTMLElement>(SEND_BUTTON_SELECTOR))
  let best: HTMLElement | null = null
  let bestBottom = -Infinity
  for (const button of buttons) {
    const rect = button.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) continue
    if (rect.bottom < 0 || rect.top > window.innerHeight) continue
    if (rect.bottom > bestBottom) {
      bestBottom = rect.bottom
      best = button
    }
  }
  return best
}

function findVisibleNewUserMessage(
  existing: Set<Element>,
  existingIds: Set<string>,
): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(SEND_PLANE_USER_MESSAGE_SELECTOR)
  for (const node of nodes) {
    if (existing.has(node) || claimedUserMessages.has(node)) continue
    const id = node.getAttribute('data-message-id') ?? node.getAttribute('data-flow-node')
    if (id && existingIds.has(id)) continue
    if (node.getClientRects().length === 0) continue
    claimedUserMessages.add(node)
    return node
  }
  return null
}

function waitForNewUserBubble(
  existing: Set<Element>,
  existingIds: Set<string>,
  timeoutMs: number,
): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    let finished = false
    let pending: HTMLElement | null = null
    let observer: MutationObserver | null = null
    let timer = 0

    const finish = (el: HTMLElement | null) => {
      if (finished) return
      finished = true
      observer?.disconnect()
      window.clearTimeout(timer)
      resolve(el)
    }

    const scan = () => {
      if (finished || pending) return
      pending = findVisibleNewUserMessage(existing, existingIds)
      if (!pending) return
      // 等两帧让消息列表完成挂载与滚动定位，再读气泡位置
      requestAnimationFrame(() => {
        requestAnimationFrame(() => finish(pending))
      })
    }

    scan()
    if (!finished && !pending) {
      observer = new MutationObserver(scan)
      observer.observe(document.body, { childList: true, subtree: true })
      timer = window.setTimeout(() => finish(null), timeoutMs)
    } else if (pending) {
      timer = window.setTimeout(() => finish(null), timeoutMs)
    }
  })
}

function bubbleOf(messageEl: HTMLElement): HTMLElement {
  return messageEl.querySelector<HTMLElement>(SEND_PLANE_USER_BUBBLE_SELECTOR) ?? messageEl
}

function clampTargetPoint(messageEl: HTMLElement): SendPlanePoint {
  const rect = bubbleOf(messageEl).getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: vw / 2, y: vh * 0.4 }
  }
  return {
    x: Math.min(vw - 28, Math.max(28, rect.left + rect.width / 2)),
    y: Math.min(vh - 28, Math.max(28, rect.top + rect.height / 2)),
  }
}

function animateFlight(start: SendPlanePoint, messageEl: HTMLElement): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  const layer = document.createElement('div')
  layer.className = 'ihui-send-flight-layer'
  layer.setAttribute('aria-hidden', 'true')

  const svgNS = 'http://www.w3.org/2000/svg'
  const trail = document.createElementNS(svgNS, 'svg')
  trail.setAttribute('class', 'ihui-send-flight-trail')
  trail.setAttribute('width', String(window.innerWidth))
  trail.setAttribute('height', String(window.innerHeight))
  trail.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`)
  const path = document.createElementNS(svgNS, 'path')
  path.setAttribute('pathLength', '1')
  trail.appendChild(path)

  const plane = document.createElement('div')
  plane.className = 'ihui-send-flight-plane'
  plane.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"></path>' +
    '<path d="m21.854 2.147-10.94 10.939"></path>' +
    '</svg>'

  layer.appendChild(trail)
  layer.appendChild(plane)
  document.body.appendChild(layer)

  let raf = 0
  let cleanedUp = false
  let lastPathKey = ''

  const cleanup = () => {
    if (cleanedUp) return
    cleanedUp = true
    cancelAnimationFrame(raf)
    layer.remove()
  }

  const finish = () => {
    if (cleanedUp) return
    cancelAnimationFrame(raf)
    const bubble = bubbleOf(messageEl)
    bubble.classList.add(SEND_PLANE_ARRIVED_CLASS)
    const removeArrived = () => bubble.classList.remove(SEND_PLANE_ARRIVED_CLASS)
    bubble.addEventListener('animationend', removeArrived, { once: true })
    window.setTimeout(removeArrived, 820)

    const rect = bubble.getBoundingClientRect()
    const impact = document.createElement('span')
    impact.className = 'ihui-send-flight-impact'
    impact.style.left = `${rect.left + rect.width / 2}px`
    impact.style.top = `${rect.top + rect.height / 2}px`
    layer.appendChild(impact)
    window.setTimeout(cleanup, 640)
  }

  const initialTarget = clampTargetPoint(messageEl)
  const duration = Math.min(
    940,
    Math.max(620, 520 + Math.hypot(initialTarget.x - start.x, initialTarget.y - start.y) * 0.42),
  )
  const baseCurve = buildSendPlaneCurve(start, initialTarget)
  const startedAt = performance.now()

  const tick = (now: number) => {
    if (cleanedUp) return
    const progress = Math.min(1, (now - startedAt) / duration)
    const target = clampTargetPoint(messageEl)
    const curve: SendPlaneCurve = { from: start, control: baseCurve.control, to: target }

    const key = `${Math.round(curve.control.x)},${Math.round(curve.control.y)},${Math.round(target.x)},${Math.round(target.y)}`
    if (key !== lastPathKey) {
      lastPathKey = key
      path.setAttribute(
        'd',
        `M ${curve.from.x} ${curve.from.y} Q ${curve.control.x} ${curve.control.y} ${curve.to.x} ${curve.to.y}`,
      )
    }
    path.style.strokeDasharray = `${Math.max(0.001, progress)} 1`
    path.style.opacity = String(
      progress < 0.86 ? 0.55 : Math.max(0, 0.55 * (1 - (progress - 0.86) / 0.14)),
    )

    const sample = sampleSendPlaneCurve(curve, progress)
    plane.style.transform = `translate3d(${sample.x}px, ${sample.y}px, 0) rotate(${sample.rotate}deg) scale(${sample.scale})`
    plane.style.opacity = String(sample.opacity)

    if (progress < 1) {
      raf = requestAnimationFrame(tick)
    } else {
      finish()
    }
  }

  raf = requestAnimationFrame(tick)
}

/**
 * 发送触发口：捕获当前发送键位置，等本次新用户气泡挂载后播放飞行。
 * 不返回 Promise（不阻塞发送链路）；取消/找不到气泡时静默不播。
 */
export function playSendPlaneFlight(options: SendPlaneFlightOptions = {}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  if (prefersReducedMotion()) return
  const button = findSendButton(options.from)
  if (!button) return
  const rect = button.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const start: SendPlanePoint = {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  }
  const existingNodes = document.querySelectorAll(SEND_PLANE_USER_MESSAGE_SELECTOR)
  const existing = new Set<Element>(existingNodes)
  const existingIds = new Set<string>()
  for (const node of existingNodes) {
    const id = node.getAttribute('data-message-id') ?? node.getAttribute('data-flow-node')
    if (id) existingIds.add(id)
  }
  void waitForNewUserBubble(existing, existingIds, options.waitForBubbleMs ?? 1600).then(
    (messageEl) => {
      if (!messageEl || !messageEl.isConnected) return
      animateFlight(start, messageEl)
    },
  )
}