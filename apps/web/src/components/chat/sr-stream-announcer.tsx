// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import {
  buildStreamAnnouncement,
  shouldAnnounceProgress,
  STREAM_ANNOUNCE_INTERVAL_MS,
} from '@/lib/stream-announcer'

/**
 * SrStreamAnnouncer — 流式播报区域(P3 #34,2026-09-16 立,遵循统一工程规范)。
 *
 * 挂载在 AI 面板根部,自身订阅 chat store:
 *  - 流式开始 → 播报「AI 开始回复」
 *  - 输出中   → 每 3s(仅字数有增长时)播报「已输出 N 字」(不播内容,内容由
 *    用户用阅读光标自行浏览;逐 token 播报会让屏幕阅读器不可用)
 *  - 流式结束 → 播报「回复完成,共 N 字」
 *
 * 渲染:visually-hidden(sr-only)+ aria-live="polite" + aria-atomic,
 * 文本变化时屏幕阅读器在空闲时插播,不打断用户当前朗读。
 */
export function SrStreamAnnouncer() {
  const t = useTranslations('a11y')
  // 票60 步序四:窗格寻址。根窗格无 Provider ⇒ 单例;非根窗格读各自实例。
  const chatStore = usePaneChatStore()
  // 2026-12-17 对标 Chrome(流式零空转):只订阅 isStreaming 布尔叶子。
  // 旧写法还订阅「最后一条 assistant 字数」——每个 token 都重渲染本组件并重跑
  // effect(尽管实际播报节流是 3 秒一次)。现在流式期间用低频定时器主动读 store,
  // 完成边沿再读精确终值;逐 token 零渲染、零 selector 扫描。
  const isStreaming = chatStore((s) => s.isStreaming)

  const [announcement, setAnnouncement] = React.useState('')
  const lastAnnouncedRef = React.useRef<{ at: number; chars: number }>({ at: 0, chars: 0 })
  const wasStreamingRef = React.useRef(false)
  const tRef = React.useRef(t)
  tRef.current = t

  React.useEffect(() => {
    const readContentLength = (): number => {
      const msgs = chatStore.getState().messages
      for (let i = msgs.length - 1; i >= 0; i--) {
        const msg = msgs[i]
        if (msg && msg.role === 'assistant') return (msg.content ?? '').length
      }
      return 0
    }

    if (isStreaming) {
      wasStreamingRef.current = true
      const now = Date.now()
      setAnnouncement(buildStreamAnnouncement('start', 0, tRef.current))
      lastAnnouncedRef.current = { at: now, chars: 0 }
      const timer = window.setInterval(() => {
        const chars = readContentLength()
        const last = lastAnnouncedRef.current
        const at = Date.now()
        if (shouldAnnounceProgress(at - last.at, chars - last.chars, STREAM_ANNOUNCE_INTERVAL_MS)) {
          setAnnouncement(buildStreamAnnouncement('streaming', chars, tRef.current))
          lastAnnouncedRef.current = { at, chars }
        }
      }, 1000)
      return () => window.clearInterval(timer)
    }

    if (wasStreamingRef.current) {
      // 流式结束:读 store 精确终值,播报完成字数
      setAnnouncement(buildStreamAnnouncement('done', readContentLength(), tRef.current))
      lastAnnouncedRef.current = { at: 0, chars: 0 }
    }
    wasStreamingRef.current = false
    return undefined
  }, [isStreaming, chatStore])

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="sr-stream-announcer"
      className="sr-only"
    >
      {announcement}
    </div>
  )
}

export default SrStreamAnnouncer
