// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'

/** 一圈光带转一圈的时长(毫秒)。 */
const SWEEP_MS = 2400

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

/**
 * LaserHaloRing — 「任务进行中」时套在按钮四周的旋转激光光带。
 *
 * 挂载点(只此两处):消息区的「下翻/跳到最新」按钮、底栏流式态的「停止」键。
 * 语义:任务在跑 ⇒ 按钮外沿一圈 2px 激光绕边旋行;任务结束(或停止键消失)⇒ active 变 false
 * 组件卸载,动画随之停止(不靠 JS 定时器,也不留"跑完还在转"的残影)。
 *
 * 2026-12-28 重做(用户反馈旧版一段一段):
 * 旧版用 14 枚 1px 短线段拼彗尾,抗锯齿接缝直接露出分段;改成 <canvas> 上画一条
 * **连续 conic-gradient 圆角环**,透明中心、贴按钮四边,拖尾由渐变色标连续衰减,
 * 每帧整体旋转 ⇒ 没有分段、没有拼缝。只走 requestAnimationFrame,减弱动态效果时
 * 固定成一帧静态弧光。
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
      const rgb = parseRgb(accent)
      const ring = 2
      const host = canvas.parentElement
      const rawRadius = host ? parseFloat(getComputedStyle(host).borderTopLeftRadius) || 6 : 6
      const innerRadius = Math.min(rawRadius, (width - ring * 2) / 2, (height - ring * 2) / 2)
      const outerRadius = Math.min(rawRadius + ring, width / 2, height / 2)
      const progress = reduce ? 0.18 : (timestamp % SWEEP_MS) / SWEEP_MS

      const maybeCtx = ctx as CanvasRenderingContext2D & {
        roundRect?: (x: number, y: number, w: number, h: number, r: number) => void
        createConicGradient?: (startAngle: number, x: number, y: number) => CanvasGradient
      }
      ctx.beginPath()
      if (typeof maybeCtx.roundRect === 'function') {
        maybeCtx.roundRect(0, 0, width, height, outerRadius)
        maybeCtx.roundRect(ring, ring, width - ring * 2, height - ring * 2, innerRadius)
      } else {
        ctx.rect(0, 0, width, height)
        ctx.rect(ring, ring, width - ring * 2, height - ring * 2)
      }

      if (typeof maybeCtx.createConicGradient === 'function') {
        const gradient = maybeCtx.createConicGradient(progress * Math.PI * 2, width / 2, height / 2)
        // 亮头在 0 处；顺时针前方迅速收暗；0.56→1 是反方向的连续拖尾，逐级淡出到无
        gradient.addColorStop(0, rgba(rgb, 1))
        gradient.addColorStop(0.012, rgba(rgb, 0.66))
        gradient.addColorStop(0.05, rgba(rgb, 0))
        gradient.addColorStop(0.56, rgba(rgb, 0))
        gradient.addColorStop(0.72, rgba(rgb, 0.08))
        gradient.addColorStop(0.86, rgba(rgb, 0.34))
        gradient.addColorStop(0.95, rgba(rgb, 0.78))
        gradient.addColorStop(1, rgba(rgb, 1))
        ctx.fillStyle = gradient
      } else {
        ctx.fillStyle = rgba(rgb, 0.85)
      }
      ctx.fill('evenodd')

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
