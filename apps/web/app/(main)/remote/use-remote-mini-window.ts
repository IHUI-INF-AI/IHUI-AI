// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'

export interface RemoteMiniWindowContext {
  miniOn: boolean
  pipWinRef: { current: Window | null }
  pipCanvasRef: { current: HTMLCanvasElement | null }
  sendInput: (event: unknown) => void
  setMiniOn: (value: boolean) => void
  setPipOn: (value: boolean) => void
  tr: (key: string) => string
}

export function useRemoteMiniWindow(ctx: RemoteMiniWindowContext) {
  const { miniOn, pipWinRef, pipCanvasRef, sendInput, setMiniOn, setPipOn, tr } = ctx
  return React.useCallback(async () => {
    if (miniOn) {
      const win = pipWinRef.current
      pipWinRef.current = null
      pipCanvasRef.current = null
      if (win) {
        try {
          win.close()
        } catch {
          // 系统已关，忽略
        }
      }
      setPipOn(false)
      setMiniOn(false)
      return
    }
    const dpip = (
      window as {
        documentPictureInPicture?: {
          requestWindow?: (o: { width: number; height: number }) => Promise<Window>
        }
      }
    ).documentPictureInPicture
    if (dpip?.requestWindow) {
      try {
        const win = await dpip.requestWindow({ width: 480, height: 320 })
        win.document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'
        win.document.title = tr('miniWindowTitle')
        const cv = win.document.createElement('canvas')
        cv.width = 960
        cv.height = 540
        cv.style.cssText =
          'display:block;width:100%;height:100%;object-fit:contain;cursor:crosshair'
        cv.addEventListener('pointerdown', (e) => {
          const r = cv.getBoundingClientRect()
          sendInput({
            type: 'mouse_move',
            x: (e.clientX - r.left) / Math.max(1, r.width),
            y: (e.clientY - r.top) / Math.max(1, r.height),
          })
          sendInput({ type: 'mouse_button', button: 'left', down: true })
        })
        cv.addEventListener('pointerup', () =>
          sendInput({ type: 'mouse_button', button: 'left', down: false }),
        )
        cv.addEventListener('pointermove', (e) => {
          if (e.buttons === 0) return
          const r = cv.getBoundingClientRect()
          sendInput({
            type: 'mouse_move',
            x: (e.clientX - r.left) / Math.max(1, r.width),
            y: (e.clientY - r.top) / Math.max(1, r.height),
          })
        })
        win.document.body.appendChild(cv)
        win.addEventListener('pagehide', () => {
          pipWinRef.current = null
          pipCanvasRef.current = null
          setPipOn(false)
          setMiniOn(false)
        })
        pipWinRef.current = win
        pipCanvasRef.current = cv
        setPipOn(true)
        setMiniOn(true)
        return
      } catch {
        // 用户拒绝或浏览器没放开：退回页面内小窗
      }
    }
    setMiniOn(true)
  }, [miniOn, pipWinRef, pipCanvasRef, sendInput, setMiniOn, setPipOn, tr])
}
