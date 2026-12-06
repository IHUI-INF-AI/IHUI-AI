// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 智能轮询（2026-12-06）。
 *
 * 为什么不是 WebSocket/SSE：派单状态写在 apps/api 的账本里、执行发生在 ai-service，
 * 要做真推送得先建一条跨服务事件总线（新表/新通道/网关白名单/三端重连），
 * 那是单独立项的架构改动；截至今日本轮只把它标成待办，不冒充已实时。
 *
 * 这里把「8 秒一刀切」换成按活跃度自适应：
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
  }: { active: boolean; activeMs?: number; idleMs?: number },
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
    // 进入活跃态时立即补一拍：别让「刚派出去的单」等到下一个空闲周期才出现。
    if (active) void tick()
    else schedule()

    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [active, activeMs, idleMs])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
