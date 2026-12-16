// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect } from 'react'

import { listBrowserSessions } from '@ihui/api-client'
import type { PipSessionRef } from '@ihui/types'

import { isTauri } from '@/lib/tauri-bridge'
import { useAuthStore } from '@/stores/auth'
import { useWorkPanelStore } from '@/stores/work-panel'

/** 自动监看开关:默认开;用户可在 AI 侧栏菜单里关掉。 */
export const AI_PIP_AUTO_KEY = 'ihui-ai-pip-auto'
const POLL_MS = 4000
/**
 * 2026-12-17 对标 Chrome（空闲退避）：原实现固定 4s 无限轮询，桌面端挂一整天就是 2 万次
 * 白跑请求。基线判定后若无新会话，间隔按 4s→8s→12s 翻倍退避；一旦发现新会话、窗口切回
 * 前台或用户有键鼠操作，立即恢复 4s 节奏（首拍与基线后的第一拍仍固定 4s，不拖慢首次发现）。
 */
const IDLE_POLL_MAX_MS = 12000
/** 与服务端单主体会话上限一致:超过 5 路既看不过来,也白烧解码。 */
const MAX_MONITORED = 5

/**
 * 桌面端 Browser Hub 新会话自动监看(2026-11-25 补,2026-11-26 多窗化,
 * 2026-12-15 收进右侧工作区)。
 *
 * 轮询 `GET /api/browser/sessions`:
 * - 首次拉到的是**基线**,不接管旧会话(避免每次启动都把陈年会话铺出来);
 * - 基线之后新出现的 sessionId 追加进工作面的「监看墙」(`pip-wall`),最多 5 路;
 * - 同会话不重复加格,也不顶掉别的会话 —— 墙内按 sessionId 去重后整体刷新;
 * - 全程**不开独立系统窗**:监看墙是右侧工作面里的一个 tab,观感仍是 AI 一开
 *   浏览器就自动监看,但不会再有置顶窗盖住用户的桌面;
 * - 只在 Tauri 且已登录时工作,web 端连轮询都不启动。
 */
export function useAutoAiPip(): void {
  const token = useAuthStore((s) => s.token)

  useEffect(() => {
    if (!isTauri() || !token) return
    let disposed = false
    let initialized = false
    let inFlight = false
    let timer: number | null = null
    let delay = POLL_MS
    const seen = new Set<string>()

    function schedule(ms: number) {
      if (disposed) return
      if (timer !== null) window.clearTimeout(timer)
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        timer = null
        return
      }
      timer = window.setTimeout(() => {
        timer = null
        void tick()
      }, ms)
    }

    async function tick() {
      if (disposed || inFlight) return
      // 2026-12-17 对标 Chrome(后台零唤醒):窗口隐藏时不轮询也不排下一拍;
      // 回到前台由 visibilitychange 监听立即补一拍,基线判定(initialized)不受影响。
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      inFlight = true
      // 默认按空闲翻倍退避;基线拍 / 发现新会话时改回 4s 满速
      let nextDelay = Math.min(IDLE_POLL_MAX_MS, delay * 2)
      try {
        const res = await listBrowserSessions()
        if (disposed || !res.success || !res.data) return
        const ids = res.data.session_ids ?? []
        const fresh = initialized ? ids.filter((id) => !seen.has(id)) : []
        ids.forEach((id) => seen.add(id))
        if (!initialized) {
          initialized = true
          nextDelay = POLL_MS
          return
        }
        if (fresh.length === 0) return
        nextDelay = POLL_MS
        if (window.localStorage.getItem(AI_PIP_AUTO_KEY) === '0') return

        const store = useWorkPanelStore.getState()
        const wallTab = store.tabs.find((tab) => tab.state.mode === 'pip-wall')
        const existing: PipSessionRef[] = wallTab?.state.pipSessions ?? []
        const known = new Set(existing.map((session) => session.sessionId))
        const additions: PipSessionRef[] = fresh
          .filter((id) => !known.has(id))
          .map((id) => ({ sessionId: id, url: 'about:blank', title: `#${id.slice(0, 6)}` }))
        if (additions.length === 0) return

        store.openPipWall([...existing, ...additions].slice(-MAX_MONITORED))
      } catch {
        // 轮询失败不改变任何状态,下一轮重试;不弹 toast 干扰用户。
      } finally {
        inFlight = false
        if (!disposed) {
          delay = nextDelay
          schedule(delay)
        }
      }
    }

    const onVisibility = () => {
      if (disposed) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        if (timer !== null) {
          window.clearTimeout(timer)
          timer = null
        }
        return
      }
      // 回到前台:恢复 4s 满速并立刻补一拍(后台隐藏期间可能错过了新会话)
      delay = POLL_MS
      void tick()
    }

    let lastWakeAt = 0
    const onUserActivity = () => {
      if (disposed) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      const now = Date.now()
      // 节流 8s:连续敲键盘/点击只把节奏拉回 4s 一次,不反复重排定时器
      if (now - lastWakeAt < 8000) return
      lastWakeAt = now
      if (delay === POLL_MS && timer !== null) return
      delay = POLL_MS
      schedule(delay)
    }

    void tick()
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility)
    }
    window.addEventListener('pointerdown', onUserActivity, { passive: true, capture: true })
    window.addEventListener('keydown', onUserActivity, { passive: true, capture: true })
    return () => {
      disposed = true
      if (timer !== null) window.clearTimeout(timer)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
      window.removeEventListener('pointerdown', onUserActivity, true)
      window.removeEventListener('keydown', onUserActivity, true)
    }
  }, [token])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
