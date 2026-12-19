// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import type { SetStateLike } from './use-remote-control-handler'

export interface RemoteGamepadContext {
  padOn: boolean
  sendInput: (event: unknown) => void
  tr: (key: string, values?: Record<string, string | number>) => string
  setPadInfo: SetStateLike<string>
}

export function useRemoteGamepad(ctx: RemoteGamepadContext) {
  const { padOn, sendInput, tr, setPadInfo } = ctx
  React.useEffect(() => {
    if (!padOn) return
    let raf = 0
    const prev: boolean[] = []
    const cur = { x: 0.5, y: 0.5 }
    const DEAD = 0.18
    const tick = () => {
      const all =
        typeof navigator.getGamepads === 'function' ? Array.from(navigator.getGamepads()) : []
      const gp = all.find((p): p is Gamepad => !!p && p.connected)
      if (!gp) {
        setPadInfo(tr('gamepadMissing'))
      } else {
        setPadInfo(tr('gamepadConnectedId', { id: gp.id.slice(0, 28) }))
        const ax = gp.axes[0] ?? 0
        const ay = gp.axes[1] ?? 0
        const nx = Math.abs(ax) > DEAD ? ax : 0
        const ny = Math.abs(ay) > DEAD ? ay : 0
        if (nx !== 0 || ny !== 0) {
          cur.x = Math.min(1, Math.max(0, cur.x + nx * 0.014))
          cur.y = Math.min(1, Math.max(0, cur.y + ny * 0.014))
          sendInput({ type: 'mouse_move', x: cur.x, y: cur.y })
        }
        const edge = (i: number, pressed: boolean) => {
          // 首次采样把"当前状态"当作基线：没按下的键不该在开启瞬间补发一次 down=false
          const before = prev[i] ?? false
          prev[i] = pressed
          return before !== pressed
        }
        const btn = (i: number) => gp.buttons[i] ?? null
        const b0 = btn(0)
        if (b0 && edge(0, b0.pressed))
          sendInput({ type: 'mouse_button', button: 'left', down: b0.pressed })
        const b1 = btn(1)
        if (b1 && edge(1, b1.pressed))
          sendInput({ type: 'mouse_button', button: 'right', down: b1.pressed })
        const b2 = btn(2)
        if (b2 && edge(2, b2.pressed))
          sendInput({ type: 'mouse_button', button: 'middle', down: b2.pressed })
        const b4 = btn(4)
        if (b4 && edge(4, b4.pressed))
          sendInput({ type: 'mouse_wheel', delta: b4.pressed ? 1 : -1 })
        const b5 = btn(5)
        if (b5 && edge(5, b5.pressed))
          sendInput({ type: 'mouse_wheel', delta: b5.pressed ? -1 : 1 })
        const b9 = btn(9)
        if (b9 && edge(9, b9.pressed)) sendInput({ type: 'key', code: 'Escape', down: b9.pressed })
        const dpad: Array<[number, string]> = [
          [12, 'ArrowUp'],
          [13, 'ArrowDown'],
          [14, 'ArrowLeft'],
          [15, 'ArrowRight'],
        ]
        for (const [i, code] of dpad) {
          const b = btn(i)
          if (b && edge(i, b.pressed)) sendInput({ type: 'key', code, down: b.pressed })
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const onConn = () => setPadInfo(tr('gamepadConnectedReady'))
    window.addEventListener('gamepadconnected', onConn)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('gamepadconnected', onConn)
    }
  }, [padOn, sendInput, tr, setPadInfo])
}
