// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 会话输入草稿同步(I-03,2026-11-27)。
 *
 * 本端 AsyncStorage 先保底,服务端 `/api/chat/drafts` 做跨端共享:
 *  - 首轮水合前不写服务端,避免把"还没读回来的空输入"当成用户清空;
 *  - 本端为空、远端有稿 => 回填远端;本端有稿、远端为空/不同 => 以本端为准推上去;
 *  - 输入变化防抖写本端 + 服务端;清空则删两端。
 * 只处理文本;附件/图片选择器状态仍由 ChatScreen 自身持有(跨端恢复附件不做假承诺)。
 */

import { useEffect, useRef } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { clearChatDraft, getChatDraft, saveChatDraft } from '@ihui/api-client'

const LOCAL_PREFIX = 'chat:draft'
const WRITE_DEBOUNCE_MS = 700

function localKey(conversationId: string | null): string {
  return conversationId ? `${LOCAL_PREFIX}:${conversationId}` : LOCAL_PREFIX
}

function serverKey(conversationId: string | null): { conversationId?: string; draftKey?: string } {
  return conversationId ? { conversationId } : { draftKey: 'new' }
}

export function useChatDraftSync(input: {
  conversationId: string | null
  value: string
  setValue: (text: string) => void
}): void {
  const { conversationId, value, setValue } = input
  const valueRef = useRef(value)
  const hydratedRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    valueRef.current = value
  }, [value])

  useEffect(() => {
    let cancelled = false
    hydratedRef.current = false
    const local = localKey(conversationId)
    const remoteKey = serverKey(conversationId)

    void AsyncStorage.getItem(local)
      .then(async (text) => {
        if (cancelled) return
        const localText = text ?? ''
        if (localText) setValue(localText)
        else setValue('')
        try {
          const res = await getChatDraft(remoteKey)
          if (cancelled) return
          const remote = res.success ? (res.data?.draft.text ?? '') : ''
          if (!localText.trim() && remote.trim()) {
            setValue(remote)
            void AsyncStorage.setItem(local, remote).catch(() => undefined)
          } else if (localText.trim() && remote.trim() !== localText.trim()) {
            void saveChatDraft({
              ...remoteKey,
              text: localText,
              source: 'rn',
            }).catch(() => undefined)
          }
        } catch {
          // 离线/未登录:保留本端草稿
        } finally {
          if (!cancelled) hydratedRef.current = true
        }
      })
      .catch(() => {
        if (!cancelled) hydratedRef.current = true
      })

    return () => {
      cancelled = true
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [conversationId, setValue])

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (!hydratedRef.current) return
    const local = localKey(conversationId)
    const remoteKey = serverKey(conversationId)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      if (value.trim()) {
        void AsyncStorage.setItem(local, value).catch(() => undefined)
        void saveChatDraft({ ...remoteKey, text: value, source: 'rn' }).catch(() => undefined)
      } else {
        void AsyncStorage.removeItem(local).catch(() => undefined)
        void clearChatDraft(remoteKey).catch(() => undefined)
      }
    }, WRITE_DEBOUNCE_MS)
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [value, conversationId])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
