// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'

/** 一圈光带转一圈的时长(毫秒)。 */
const SWEEP_MS = 2400
/** 画布向按钮外扩的留白(px)，给外发光与亮头光斑留出绘制空间。 */
const HALO_PAD = 8
/** 贴按钮外沿的实心光带厚度(px)。 */
const RING_WIDTH = 2

function parseRgb(color: string): [number, number, number] {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())
  if (hex) {
    // noUncheckedIndexedAccess:true 下 hex[1] 与 v[0..2] 均为 string|undefined：
    // v 用 ?? '' 收窄，取字符改用 charAt（返回 string，不产 undefined）。
    const v = hex[1] ?? ''
    if (v.length === 3) {
      return [
        parseInt(v.charAt(0) + v.charAt(0), 16),
        parseInt(v.charAt(1) + v.charAt(1), 16),
        parseInt(v.charAt(2) + v.charAt(2), 16),
      ]
    }
    return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)]
  }
  const rgb = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(color)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  return [69, 111, 136]
}

function rgba([r, g, b]: [number, number, number], alpha: number): string {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const light = (max + min) / 2
  if (max === min) return [0, 0, light]
  const delta = max - min
  const sat = light > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue = 0
  if (max === red) hue = (green - blue) / delta + (green < blue ? 6 : 0)
  else if (max === green) hue = (blue - red) / delta + 2
  else hue = (red - green) / delta + 4
  return [hue / 6, sat, light]
}

function hslToRgb([h, s, l]: [number, number, number]): [number, number, number] {
  if (s === 0) return [l * 255, l * 255, l * 255]
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const channel = (t: number) => {
    let v = t
    if (v < 0) v += 1
    if (v > 1) v -= 1
    if (v < 1 / 6) return p + (q - p) * 6 * v
    if (v < 1 / 2) return q
    if (v < 2 / 3) return p + (q - p) * (2 / 3 - v) * 6
    return p
  }
  return [
    Math.round(channel(h + 1 / 3) * 255),
    Math.round(channel(h) * 255),
    Math.round(channel(h - 1 / 3) * 255),
  ]
}

/**
 * 从品牌强调色令牌派生一档更亮、更饱和的激光蓝：
 * - head 亮头：提高饱和与明度，在浅色背景上也够醒目；
 * - tail 拖尾：同色相、略低明度，与亮头自然衔接。
 * 深色主题的强调色本身偏亮，同样按明度封顶，不会发白。
 */
function laserPalette(accent: [number, number, number]): {
  head: [number, number, number]
  tail: [number, number, number]
} {
  const [h, s, l] = rgbToHsl(accent)
  return {
    head: hslToRgb([h, Math.max(s, 0.72), Math.min(0.64, Math.max(l, 0.56))]),
    tail: hslToRgb([h, Math.max(s, 0.58), Math.min(0.7, Math.max(l, 0.48))]),
  }
}

/**
 * LaserHaloRing — 「任务进行中」时套在按钮四周的旋转激光光带。
 *
 * 挂载点(只此两处):消息区的「下翻/跳到最新」按钮、底栏流式态的「停止」键。
 * 语义:任务在跑 ⇒ 按钮外沿一圈 2px 激光绕边旋行;任务结束(或停止键消失)⇒ active 变 false
 * 组件卸载,动画随之停止(不靠 JS 定时器,也不留"跑完还在转"的残影)。
 *
 * 2026-12-28 第二版(用户反馈上一版太淡不好看):
 * 仍是 <canvas> 上的连续 conic-gradient 圆角环，但从单色细线升级为三层发光体：
 * ① 亮头蓝→拖尾蓝的连续渐变环(无分段拼缝)；
 * ② 外层 canvas 柔光(向外扩 8px 留白，发光不裁切)；
 * ③ 沿环旋行的亮头光斑 + 轻微呼吸，转起来有明确的"激光头"。
 * 绘制区域只限按钮外侧，光斑不糊到图标上；减弱动态效果时固定成一帧静态弧光。
 */
export function LaserHaloRing({ active }: { active: boolean }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)

  React.useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    if (!canvas) return
    let context: CanvasRenderingContext2D | null = null
    try {
      context = canvas.getContext('2d')
    } catch {
      context = null
    }
    if (!context) return
    const ctx = context
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0

    const drawFrame = (timestamp: number) => {
      const rect = canvas.getBoundingClientRect()
      const width = rect.width
      const height = rect.height
      if (width <= 0 || height <= 0) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const pixelWidth = Math.round(width * dpr)
      const pixelHeight = Math.round(height * dpr)
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const styles = getComputedStyle(canvas)
      const accent = styles.getPropertyValue('--color-brand-accent-deep').trim() || '#456f88'
      const palette = laserPalette(parseRgb(accent))
      const host = canvas.parentElement
      const hostStyles = host ? getComputedStyle(host) : null
      const rawRadius = hostStyles ? parseFloat(hostStyles.borderTopLeftRadius) || 6 : 6

      const centerX = width / 2
      const centerY = height / 2
      const innerHalfW = Math.max(1, width / 2 - HALO_PAD)
      const innerHalfH = Math.max(1, height / 2 - HALO_PAD)
      const innerRadius = Math.min(rawRadius, innerHalfW, innerHalfH)
      const outerHalfW = innerHalfW + RING_WIDTH
      const outerHalfH = innerHalfH + RING_WIDTH
      const outerRadius = Math.min(innerRadius + RING_WIDTH, outerHalfW, outerHalfH)
      const outerX = centerX - outerHalfW
      const outerY = centerY - outerHalfH
      const innerX = centerX - innerHalfW
      const innerY = centerY - innerHalfH

      const maybeCtx = ctx as CanvasRenderingContext2D & {
        roundRect?: (x: number, y: number, w: number, h: number, r: number) => void
        createConicGradient?: (startAngle: number, x: number, y: number) => CanvasGradient
      }
      const progress = reduce ? 0.1 : (timestamp % SWEEP_MS) / SWEEP_MS
      const angle = progress * Math.PI * 2

      ctx.save()
      // 只画按钮外侧区域：外发光与亮头光斑不糊进按钮图标
      ctx.beginPath()
      ctx.rect(0, 0, width, height)
      if (typeof maybeCtx.roundRect === 'function') {
        maybeCtx.roundRect(innerX, innerY, innerHalfW * 2, innerHalfH * 2, innerRadius)
      } else {
        ctx.rect(innerX, innerY, innerHalfW * 2, innerHalfH * 2)
      }
      ctx.clip('evenodd')

      ctx.beginPath()
      if (typeof maybeCtx.roundRect === 'function') {
        maybeCtx.roundRect(outerX, outerY, outerHalfW * 2, outerHalfH * 2, outerRadius)
        maybeCtx.roundRect(innerX, innerY, innerHalfW * 2, innerHalfH * 2, innerRadius)
      } else {
        ctx.rect(outerX, outerY, outerHalfW * 2, outerHalfH * 2)
        ctx.rect(innerX, innerY, innerHalfW * 2, innerHalfH * 2)
      }

      let gradient: CanvasGradient | null = null
      if (typeof maybeCtx.createConicGradient === 'function') {
        gradient = maybeCtx.createConicGradient(angle, centerX, centerY)
        // 亮头在 0 处；顺时针前方迅速收暗；0.22→1 是背后的长拖尾(尾色→亮头蓝)，
        // 拖尾加长到约四分之三圈，亮头与渐隐尾巴同时可见(用户反馈上一版光线偏短)。
        gradient.addColorStop(0, rgba(palette.head, 1))
        gradient.addColorStop(0.012, rgba(palette.head, 0.86))
        gradient.addColorStop(0.04, rgba(palette.head, 0))
        gradient.addColorStop(0.22, rgba(palette.tail, 0))
        gradient.addColorStop(0.36, rgba(palette.tail, 0.12))
        gradient.addColorStop(0.5, rgba(palette.tail, 0.28))
        gradient.addColorStop(0.64, rgba(palette.tail, 0.46))
        gradient.addColorStop(0.8, rgba(palette.tail, 0.68))
        gradient.addColorStop(0.91, rgba(palette.head, 0.88))
        gradient.addColorStop(0.975, rgba(palette.head, 0.99))
        gradient.addColorStop(1, rgba(palette.head, 1))
        ctx.fillStyle = gradient
      } else {
        ctx.fillStyle = rgba(palette.head, 0.85)
      }

      // 外层柔光
      ctx.save()
      ctx.shadowColor = rgba(palette.head, 0.62)
      ctx.shadowBlur = Math.min(6, Math.max(3.5, width * 0.13))
      ctx.fill('evenodd')
      ctx.restore()
      // 清晰主体光带
      ctx.fill('evenodd')

      // 亮头光斑：沿外沿射线落在环中心线上，带轻微呼吸
      if (gradient) {
        const dirX = Math.cos(angle)
        const dirY = Math.sin(angle)
        const insideOuter = (x: number, y: number) => {
          const qx = Math.max(Math.abs(x - centerX) - (outerHalfW - outerRadius), 0)
          const qy = Math.max(Math.abs(y - centerY) - (outerHalfH - outerRadius), 0)
          return (
            qx * qx + qy * qy <= outerRadius * outerRadius &&
            Math.abs(x - centerX) <= outerHalfW &&
            Math.abs(y - centerY) <= outerHalfH
          )
        }
        let lo = 0
        let hi = Math.hypot(outerHalfW, outerHalfH)
        for (let i = 0; i < 14; i++) {
          const mid = (lo + hi) / 2
          if (insideOuter(centerX + dirX * mid, centerY + dirY * mid)) lo = mid
          else hi = mid
        }
        const flareX = centerX + dirX * (lo - RING_WIDTH / 2)
        const flareY = centerY + dirY * (lo - RING_WIDTH / 2)
        const pulse = reduce ? 1 : 1 + 0.1 * Math.sin(timestamp / 260)
        const flareRadius = RING_WIDTH * 2.25 * pulse
        const flare = ctx.createRadialGradient(flareX, flareY, 0, flareX, flareY, flareRadius)
        flare.addColorStop(0, rgba(palette.head, 0.96))
        flare.addColorStop(0.35, rgba(palette.head, 0.5))
        flare.addColorStop(1, rgba(palette.head, 0))
        ctx.fillStyle = flare
        ctx.beginPath()
        ctx.arc(flareX, flareY, flareRadius, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      if (!reduce) raf = requestAnimationFrame(drawFrame)
    }

    raf = requestAnimationFrame(drawFrame)
    return () => cancelAnimationFrame(raf)
  }, [active])

  if (!active) return null
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="agent-laser-ring"
      data-testid="agent-laser-halo"
    />
  )
}
