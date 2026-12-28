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

type LaserStop = {
  offset: number
  color: [number, number, number]
  alpha: number
}

function hslColor(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 1) + 1) % 1
  return hslToRgb([hue, Math.min(1, Math.max(0, s)), Math.min(1, Math.max(0, l))])
}

/**
 * 从 AI 输入框光晕令牌 `--color-ai-input-glow` 派生一条紫罗兰流光：
 * 远处淡紫罗兰(低亮) → 紫 → 亮紫 → 亮紫白亮头；所有色相由同一个令牌按角度偏移得到，
 * 不新增散落色值；2026-12-28 二次校色(用户反馈太蓝)把原先 青蓝/蓝 段整体向紫偏移，
 * 去掉青色蓝感，保留紫罗兰—紫的层次。拖尾从 0.09 一直铺到 1(约占整圈 91%)，
 * 暗缝只在亮头前方留 9%。
 */
function laserSpectrum(base: [number, number, number]): {
  stops: LaserStop[]
  glow: [number, number, number]
  flare: [number, number, number]
} {
  const [h, s, l] = rgbToHsl(base)
  const light = Math.min(0.66, Math.max(l, 0.58))
  const orchid = hslColor(h + 22 / 360, 0.66, Math.min(0.7, light + 0.06))
  const iris = hslColor(h + 10 / 360, 0.74, light)
  const violet = hslColor(h + 2 / 360, Math.max(s, 0.78), Math.min(0.68, light + 0.02))
  const purple = hslColor(h + 14 / 360, 0.76, Math.min(0.72, light + 0.05))
  const head = hslColor(h + 8 / 360, 0.8, 0.8)
  return {
    stops: [
      { offset: 0, color: head, alpha: 1 },
      { offset: 0.012, color: head, alpha: 0.86 },
      { offset: 0.04, color: head, alpha: 0 },
      { offset: 0.09, color: orchid, alpha: 0 },
      { offset: 0.24, color: orchid, alpha: 0.12 },
      { offset: 0.42, color: iris, alpha: 0.28 },
      { offset: 0.58, color: violet, alpha: 0.46 },
      { offset: 0.72, color: purple, alpha: 0.66 },
      { offset: 0.84, color: purple, alpha: 0.86 },
      { offset: 0.94, color: head, alpha: 0.96 },
      { offset: 1, color: head, alpha: 1 },
    ],
    glow: violet,
    flare: head,
  }
}

/**
 * LaserHaloRing — 「任务进行中」时套在按钮四周的旋转激光光带。
 *
 * 挂载点(只此三处):消息区的「下翻/跳到最新」按钮、底栏流式态的「停止」键、
 * 以及流式态的整个输入框外沿(.ai-input-shell，同一个组件同一套画法，不另写样式)。
 * 语义:任务在跑 ⇒ 按钮外沿一圈 2px 激光绕边旋行;任务结束(或停止键消失)⇒ active 变 false
 * 组件卸载,动画随之停止(不靠 JS 定时器,也不留"跑完还在转"的残影)。
 *
 * 2026-12-28 第三版(用户反馈亮蓝难看、拖尾仍短):
 * 仍是 <canvas> 上的连续 conic-gradient 圆角环，升级为紫罗兰流光长拖尾：
 * ① 取 `--color-ai-input-glow` 令牌派生 淡紫罗兰→紫→亮紫→亮紫白 的连续渐变(无分段拼缝)；
 * ② 拖尾铺到约整圈 91%，暗缝只在亮头前方留 9%；
 * ③ 外层 canvas 柔光 + 沿环旋行的亮头光斑(轻微呼吸)，绘制只限按钮外侧，不糊图标。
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

      // 该令牌可能被注册为不继承的自定义属性，统一从根元素读取，取不到再退品牌 AI 色
      const rootStyles = getComputedStyle(document.documentElement)
      const glowToken =
        rootStyles.getPropertyValue('--color-ai-input-glow').trim() ||
        rootStyles.getPropertyValue('--color-brand-ai').trim() ||
        '#7c3aed'
      const spectrum = laserSpectrum(parseRgb(glowToken))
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
        // 亮头在 0 处；顺时针前方只留 9% 暗缝；0.09→1 是约 91% 圈长的流光拖尾
        for (const stop of spectrum.stops) {
          gradient.addColorStop(stop.offset, rgba(stop.color, stop.alpha))
        }
        ctx.fillStyle = gradient
      } else {
        ctx.fillStyle = rgba(spectrum.glow, 0.85)
      }

      // 外层柔光
      ctx.save()
      ctx.shadowColor = rgba(spectrum.glow, 0.68)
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
        flare.addColorStop(0, rgba(spectrum.flare, 0.98))
        flare.addColorStop(0.35, rgba(spectrum.glow, 0.55))
        flare.addColorStop(1, rgba(spectrum.glow, 0))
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
