// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'

/**
 * 性能(2026-12-17 对标 Chrome):流式期间把「消息数组引用」按 250ms 采样一次。
 *
 * 背景:流式每个 token 都会替换整份 messages 引用。辅助面板(上下文占用环、任务进度面板、
 * 任务内容聚合)并不需要 60fps 精度,但若直接订阅 messages,每个 token 都会触发整面板
 * 重渲染与派生扫描。非流式时立即同步(零延迟);流式期间用定时器采样最新值,既保留
 * 「流式实时更新」的可感知体验,又把重算频率收敛到 4 次/秒。
 */
export const STREAMING_MESSAGES_SAMPLE_MS = 250

export function useStreamingThrottledMessages<T>(messages: T, streaming: boolean): T {
  const [sample, setSample] = React.useState(messages)
  const latestRef = React.useRef(messages)
  latestRef.current = messages

  React.useEffect(() => {
    if (!streaming) setSample(messages)
  }, [messages, streaming])

  React.useEffect(() => {
    if (!streaming) return
    const timer = window.setInterval(() => setSample(latestRef.current), STREAMING_MESSAGES_SAMPLE_MS)
    return () => window.clearInterval(timer)
  }, [streaming])

  return streaming ? sample : messages
}
