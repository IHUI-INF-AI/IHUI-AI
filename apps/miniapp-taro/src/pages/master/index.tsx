// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 · 小程序页(2026-12-04 立)。
 *
 * 屏体 = `@ihui/rn-app/features/master/MasterScreen`,与 mobile-rn 端同一份;
 * 本文件只做小程序端该做的事:取主题、发请求、维护会话 ID ——
 * 与 `pages/agent-market` 同一种"端内数据层 + 共享纯 UI 屏"的形态,
 * 不把 RN 的导航树带进主包。
 */
import { useCallback, useRef, useState } from 'react'
import Taro from '@tarojs/taro'

import { fetchApi } from '@ihui/api-client'
import { MasterScreen as SharedMasterScreen } from '@ihui/rn-app/features/master/MasterScreen'
import type { MasterChatMessage } from '@ihui/rn-app/features/master/MasterScreen'

import ThemeRoot from '@/components/ThemeRoot'
import { useTheme } from '@/rn-compat/theme'

interface MasterChatApiData {
  session_id?: string
  final_response?: string
}

export default function MasterPage() {
  const { resolvedTheme } = useTheme()
  const [messages, setMessages] = useState<MasterChatMessage[]>([])
  const [sending, setSending] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [, setSessionId] = useState<string | undefined>(undefined)
  const sessionRef = useRef<string | undefined>(undefined)
  const sendingRef = useRef(false)
  sendingRef.current = sending
  const seqRef = useRef(0)

  const nextId = (prefix: string) => {
    seqRef.current += 1
    return `${prefix}-${Date.now()}-${seqRef.current}`
  }

  const send = useCallback(async (text: string) => {
    if (sendingRef.current) return
    setSending(true)
    setErrorText('')
    setMessages((prev) => [...prev, { id: nextId('u'), role: 'user', content: text }])
    try {
      const res = await fetchApi<MasterChatApiData>('/v1/ai/master/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          ...(sessionRef.current ? { session_id: sessionRef.current } : {}),
        }),
      })
      if (!res.success) {
        setErrorText('总管暂时没接上,稍后再试。')
        setMessages((prev) => [
          ...prev,
          { id: nextId('a'), role: 'assistant', content: '这次没接上。', error: true },
        ])
        return
      }
      const data = res.data
      if (data?.session_id && data.session_id !== sessionRef.current) {
        sessionRef.current = data.session_id
        setSessionId(data.session_id)
      }
      const answer = (data?.final_response ?? '').trim()
      setMessages((prev) => [
        ...prev,
        {
          id: nextId('a'),
          role: 'assistant',
          content: answer || '这次没有拿到回复内容。',
          ...(answer ? {} : { error: true }),
        },
      ])
    } catch {
      setErrorText('网络不通,检查一下连接。')
      setMessages((prev) => [
        ...prev,
        { id: nextId('a'), role: 'assistant', content: '网络不通。', error: true },
      ])
    } finally {
      setSending(false)
    }
  }, [])

  const newSession = useCallback(() => {
    if (sendingRef.current) return
    sessionRef.current = undefined
    setSessionId(undefined)
    setMessages([])
    setErrorText('')
  }, [])

  return (
    <ThemeRoot>
      <SharedMasterScreen
        colorScheme={resolvedTheme}
        messages={messages}
        sending={sending}
        errorText={errorText || undefined}
        onSend={(text) => void send(text)}
        onNewSession={newSession}
        onBack={() => {
          // 小程序无导航栈可返时静默:页面本身是入口,返回键属可选项
          if (Taro.getCurrentPages().length > 1) void Taro.navigateBack({ delta: 1 })
        }}
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
