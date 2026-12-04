// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useRef, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { fetchApi } from '@ihui/api-client'
import { MasterScreen as SharedMasterScreen, type MasterChatMessage } from '@ihui/rn-app'

import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type Nav = NativeStackNavigationProp<RootStackParamList, 'Master'>

interface MasterChatApiData {
  session_id?: string
  final_response?: string
  display_name?: string
}

/**
 * AI 总管(mobile-rn 宿主,2026-12-04 立)。
 *
 * 屏体在 `@ihui/rn-app` 的 MasterScreen(与小程序同一份);本文件只做三件事:
 * 发请求、维护会话 ID、把主题传给共享屏。流式暂不做 —— RN 的 SSE 能力参差,
 * 先把"能问、能答、能续聊"这条主链跑通,流式是增强不是前提。
 *
 * 会话 ID 只活在本次挂载内:与 web 端不同,移动端进程被系统回收后内存态即失,
 * 持久化要在宿主层配 AsyncStorage,属下一枚(不与本屏耦合)。
 */
export function MasterScreen() {
  const navigation = useNavigation<Nav>()
  const { resolvedTheme } = useTheme()
  const [messages, setMessages] = useState<MasterChatMessage[]>([])
  const [sending, setSending] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const sessionRef = useRef<string | undefined>(undefined)
  sessionRef.current = sessionId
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
    <SharedMasterScreen
      colorScheme={resolvedTheme}
      messages={messages}
      sending={sending}
      errorText={errorText || undefined}
      onSend={(text) => void send(text)}
      onNewSession={newSession}
      onBack={() => navigation.goBack()}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
