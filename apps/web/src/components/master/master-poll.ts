// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 智能轮询（2026-12-06）。
 *
 * 定位（2026-12-07 更新）：单条派单的「消息实况」已改真 SSE
 * （`GET /api/subagents/:id/messages/stream`，见 `subagents-api.ts` 的
 * `openDispatchMessagesStream`）；本 hook 保留两处职责：
 *  1. 派单列表、队列、拓扑没有事件源，仍靠它按活跃度取数；
 *  2. SSE 断线或终态后的**兜底**，保证实况不会停在一半。
 *
 * 自适应口径：
 * - 有 running/pending 时 2.5 秒一拍，用户看到的进度基本跟手；
 * - 全部静止时 12 秒一拍，别让空闲页面继续烧请求；
 * - 页面隐藏时彻底不跑，切回来的瞬间立即补一拍（visibilitychange）。
 *
 * 用 setTimeout 链而不是 setInterval：每拍结束后再排下一拍，慢请求不会堆积。
 */
'use client'

import { useEffect, useRef } from 'react'

export function useSmartPoll(
  task: () => void | Promise<void>,
  {
    active,
    activeMs = 2500,
    idleMs = 12000,
    initialDelayMs = 0,
    resetKey,
  }: {
    active: boolean
    activeMs?: number
    idleMs?: number
    /** 首拍延后毫秒数：全站常驻的轻通知轮询可让出首屏水合窗口，页面可见时仍会按时补拍。 */
    initialDelayMs?: number
    resetKey?: string | number
  },
): void {
  const taskRef = useRef(task)
  taskRef.current = task

  useEffect(() => {
    let timer: number | undefined
    let stopped = false
    let running = false

    const schedule = () => {
      if (stopped) return
      // 隐藏时彻底不排拍；回到可见由 visibilitychange 立刻补一拍。
      if (document.visibilityState !== 'visible') {
        timer = undefined
        return
      }
      timer = window.setTimeout(tick, active ? activeMs : idleMs)
    }

    const tick = async () => {
      if (stopped) return
      if (document.visibilityState === 'visible' && !running) {
        running = true
        try {
          await taskRef.current()
        } catch {
          // 单拍失败不打断轮询：组件自己决定怎么展示错误，下一拍继续。
        } finally {
          running = false
        }
      }
      schedule()
    }

    const onVisible = () => {
      if (document.visibilityState !== 'visible') {
        window.clearTimeout(timer)
        timer = undefined
        return
      }
      window.clearTimeout(timer)
      void tick()
    }

    document.addEventListener('visibilitychange', onVisible)
    // 挂载/活跃度变化都立即补一拍：面板一打开就能看到列表，
    // 刚派出去的单也不必等下一个空闲周期（曾经这里只有 active 才先跑，
    // 静止态打开面板要空等 12 秒）。
    // initialDelayMs > 0 时把首拍让到首屏水合后，避免常驻轮询抢主线程/并发槽。
    if (initialDelayMs > 0) {
      if (document.visibilityState === 'visible') {
        timer = window.setTimeout(tick, initialDelayMs)
      }
    } else {
      void tick()
    }

    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [active, activeMs, idleMs, initialDelayMs, resetKey])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
