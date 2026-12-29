// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序会话输入草稿同步(I-03,2026-11-27)。
 * 结构与 RN `use-chat-draft-sync.ts` 同形:本端 Taro storage 保底 + `/api/chat/drafts` 跨端。
 * 首轮水合完成前不写服务端,防止把尚未恢复的空输入误当清空。
 */

import { useEffect, useRef } from 'react'
import Taro from '@tarojs/taro'
import { clearChatDraft, getChatDraft, saveChatDraft } from '@ihui/api-client'

const LOCAL_PREFIX = 'chat:draft'
const WRITE_DEBOUNCE_MS = 700

function localKey(conversationId: string): string {
  return conversationId ? `${LOCAL_PREFIX}:${conversationId}` : LOCAL_PREFIX
}

function remoteKey(conversationId: string): { conversationId?: string; draftKey?: string } {
  return conversationId ? { conversationId } : { draftKey: 'new' }
}

export function useChatDraftSync(input: {
  conversationId: string
  value: string
  setValue: (text: string) => void
}): void {
  const { conversationId, value, setValue } = input
  const hydratedRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let cancelled = false
    hydratedRef.current = false
    const local = localKey(conversationId)
    const remote = remoteKey(conversationId)
    let localText = ''
    try {
      localText = String(Taro.getStorageSync(local) || '')
    } catch {
      localText = ''
    }
    setValue(localText)

    void getChatDraft(remote)
      .then((res) => {
        if (cancelled) return
        const text = res.success ? (res.data?.draft.text ?? '') : ''
        if (!localText.trim() && text.trim()) {
          setValue(text)
          try {
            Taro.setStorageSync(local, text)
          } catch {
            // 本地配额满时只保留服务端副本
          }
        } else if (localText.trim() && text.trim() !== localText.trim()) {
          void saveChatDraft({ ...remote, text: localText, source: 'miniapp' }).catch(
            () => undefined,
          )
        }
      })
      .catch(() => undefined)
      .finally(() => {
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
    const remote = remoteKey(conversationId)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      if (value.trim()) {
        try {
          Taro.setStorageSync(local, value)
        } catch {
          // 本地配额满时不影响服务端同步
        }
        void saveChatDraft({ ...remote, text: value, source: 'miniapp' }).catch(() => undefined)
      } else {
        try {
          Taro.removeStorageSync(local)
        } catch {
          // ignore
        }
        void clearChatDraft(remote).catch(() => undefined)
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
