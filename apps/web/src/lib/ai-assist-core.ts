// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { useTranslations } from 'next-intl'

import type { AiAssistContext } from '@ihui/types/ai-assist'
import { PENDING_ASSIST_KEY, parseAiAssistContext } from '@ihui/types/ai-assist'

import { useAuthStore } from '@/stores/auth'
import { setPendingAiPrompt } from '@/lib/ai-handoff-pending'

/** 把上下文写成发给助手的提示词(渠道/错误码/时间/原文全带,交接后不丢现场)。 */
export function buildAiAssistPrompt(
  ctx: AiAssistContext,
  t: ReturnType<typeof useTranslations>,
  occurredAt: string,
): string {
  return t('handoffPrompt', {
    channel: ctx.channel,
    errorCode: ctx.errorCode ?? '—',
    time: occurredAt,
    errorText: ctx.errorText?.trim() || '—',
  })
}

/** 交接动作单源:写对话草稿 + 展开助手面板;返回是否已直接发出(未登录只预填 = false)。
 *  2026-12-08:两 store 由动态 import 改静态 —— dev/弱网下点击瞬间取 chunk 会 503,
 *  import 失败被 catch 吞掉,表现就是「按钮点了没反应」(浏览器实测证据)。 */
export async function handoffToAi(
  prompt: string,
  options?: { autoSend?: boolean },
): Promise<boolean> {
  const sent =
    options?.autoSend === false ? false : Boolean(useAuthStore.getState().isAuthenticated)
  // 先写一次性交接槽:面板尚未展开时,输入框首次挂载取走即预填,
  // 不依赖任何 store 实例(面板会话区跑独立窗格 store,写根单例流不到)。
  setPendingAiPrompt(prompt)
  // 面板已挂载时由输入框的订阅者即时消费;两 store 保持动态 import ——
  // 静态引入会把 chat 全套拖进每个页面并与 stores 成环(2026-12-08 实测重渲染掉面板)。
  try {
    const [{ useChatStore }, { useAiPanelStore }, { broadcastToChatPanes }] = await Promise.all([
      import('@/stores/chat'),
      import('@/stores/ai-panel'),
      import('@/stores/chat-panes'),
    ])
    useChatStore.setState({ draftInput: prompt, draftAutoSend: sent })
    // 面板会话区跑独立窗格 store（已挂载时不会走建实例继承）⇒ 必须再广播一次，
    // 否则根单例写了、面板输入框还是空的（2026-12-08 浏览器实测：pane draftInput=null）。
    broadcastToChatPanes({ draftInput: prompt, draftAutoSend: sent })
    useAiPanelStore.getState().openPanel()
  } catch {
    /* chunk 不可用(dev 首编译/断网)不阻断:交接槽仍在,面板展开后照样预填 */
  }
  return sent
}

/** 未登录时把诊断上下文存档,登录成功后由 AiAssistResumer 取出并接续。 */
export function savePendingAssist(ctx: AiAssistContext): void {
  try {
    if (typeof window === 'undefined') return
    window.sessionStorage.setItem(
      PENDING_ASSIST_KEY,
      JSON.stringify({ ...ctx, occurredAt: ctx.occurredAt ?? new Date().toISOString() }),
    )
  } catch {
    /* 存储不可用(隐私模式)不阻断页面 */
  }
}

export function readPendingAssist(): AiAssistContext | null {
  try {
    if (typeof window === 'undefined') return null
    const raw = window.sessionStorage.getItem(PENDING_ASSIST_KEY)
    if (!raw) return null
    return parseAiAssistContext(JSON.parse(raw))
  } catch {
    return null
  }
}

export function clearPendingAssist(): void {
  try {
    if (typeof window === 'undefined') return
    window.sessionStorage.removeItem(PENDING_ASSIST_KEY)
  } catch {
    /* ignore */
  }
}
