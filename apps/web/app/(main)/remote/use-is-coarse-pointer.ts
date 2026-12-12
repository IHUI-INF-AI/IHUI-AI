// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import * as React from 'react'

/**
 * 触屏设备判据：粗指针 = 手机/平板，细指针 = 鼠标（PC）。
 * 不用视口宽度断点：手机横屏（853×347）会跨过 md(768) 被误判成 PC，
 * 手机 UI（悬浮球）整体消失、PC 大按钮条全冒出来（2026-12-09 真机实拍）。
 */
export function useIsCoarsePointer(): boolean {
  const [coarse, setCoarse] = React.useState(false)
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(pointer: coarse)')
    // 触屏笔记本 pointer 也可能 coarse，但它是 PC UI 的适用场景：UA 兜底只认移动端。
    const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    const sync = () => setCoarse(mq.matches || (navigator.maxTouchPoints > 0 && isMobileUa))
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])
  return coarse
}
