// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createWebSocketHook } from '@/hooks/create-websocket-hook'
import { useAuthStore } from '@/stores/auth'
import { refreshAccessTokenOnce } from '@ihui/api-client'
import { shouldRefreshNow } from '@ihui/shared/auth/auto-refresh'
import type { WsChatMsg } from './types'

/**
 * 构造 /ws/chat 握手地址(每次建连/重连都会被 createWebSocketHook 现调一次)。
 *
 * 2026-10-26 修「access 过期后连不上、且永远不会换新」:
 *  ① 凭据现取:hook 递进来的那一枚是它自己 render 时订阅到的,重连那一轮未必还是最新的;
 *     以 store 当前值为准(store 一旦被别的路径续期,下一跳立刻用新凭据)。
 *  ② 手里这枚已到期/即将到期 ⇒ **顺手发起一次续期**(全局单飞,不会重复打 /auth/refresh)。
 *     urlBuilder 是同步契约,本跳仍带旧凭据(判不出/没换到一律原样放行 —— 失效方向是
 *     "多损失一跳",绝不是把用户登出或干脆不连);新票写回 store 后 createWebSocketHook
 *     的 token 订阅会自己带新凭据重连,于是一次过期最多丢一跳,而不是无限期拿旧 token 刷握手。
 *  ③ 续期判据取共享层单源 `shouldRefreshNow`(与 web 的 setTimeout 调度、RN/Taro 的周期检查
 *     同一把尺子),不在端内复算 exp(§0.6)。
 */
function buildChatWsUrl(token: string | null): string {
  if (typeof window === 'undefined') return ''
  const credential = useAuthStore.getState().token ?? token
  if (!credential) return ''
  if (shouldRefreshNow(credential)) void refreshAccessTokenOnce()
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const path = process.env.NEXT_PUBLIC_WS_CHAT_URL || '/ws/chat'
  return `${proto}//${window.location.host}${path}?token=${encodeURIComponent(credential)}`
}

function isWsChatMsg(d: unknown): d is WsChatMsg {
  return typeof d === 'object' && d !== null && ('type' in d || 'event' in d)
}

export const useChatWs = createWebSocketHook<WsChatMsg>({
  urlBuilder: buildChatWsUrl,
  messageGuard: isWsChatMsg,
})

export const EDIT_FIELDS: { key: string; labelKey: string; type?: 'date' | 'textarea' }[] = [
  { key: 'agentId', labelKey: 'fieldAgentId' },
  { key: 'agentName', labelKey: 'fieldAgentName' },
  { key: 'categoryId', labelKey: 'fieldCategoryId' },
  { key: 'startTime', labelKey: 'fieldStartTime' },
  { key: 'startUser', labelKey: 'fieldStartUser' },
  { key: 'startPhone', labelKey: 'fieldStartPhone' },
  { key: 'startName', labelKey: 'fieldStartName' },
  { key: 'examineUser', labelKey: 'fieldExamineUser' },
  { key: 'examineUserId', labelKey: 'fieldExamineUserId' },
  { key: 'examineTime', labelKey: 'fieldExamineTime' },
  { key: 'desc', labelKey: 'fieldDesc' },
  { key: 'follow', labelKey: 'fieldFollow' },
  { key: 'agentAvatar', labelKey: 'fieldAgentAvatar' },
  { key: 'prologue', labelKey: 'fieldPrologue' },
]

export const SEARCH_FIELDS: { key: string; labelKey: string }[] = [
  { key: 'agentName', labelKey: 'fieldAgentName' },
  { key: 'agentCreatTime', labelKey: 'fieldCreateTime' },
  { key: 'reviewTime', labelKey: 'fieldExamineTime' },
  { key: 'saleType', labelKey: 'fieldSaleType' },
  { key: 'agentPeople', labelKey: 'fieldAgentPeople' },
  { key: 'developer', labelKey: 'fieldDeveloper' },
  { key: 'reviewName', labelKey: 'fieldReviewName' },
  { key: 'reviewStatus', labelKey: 'fieldReviewStatus' },
]

export const AGENT_INFO: { key: string; labelKey: string }[] = [
  { key: 'group', labelKey: 'fieldGroup' },
  { key: 'type', labelKey: 'fieldType' },
  { key: 'agentName', labelKey: 'fieldAgentName' },
  { key: 'agentDesc', labelKey: 'fieldAgentDesc' },
  { key: 'agentImage', labelKey: 'fieldAgentImage' },
  { key: 'agentType', labelKey: 'fieldAgentType' },
  { key: 'createTime', labelKey: 'fieldCreateTime' },
  { key: 'agentSaleMethod', labelKey: 'fieldAgentSaleMethod' },
  { key: 'account', labelKey: 'fieldAccount' },
  { key: 'agentFreeTimeEnd', labelKey: 'fieldAgentFreeTimeEnd' },
  { key: 'discountMonth', labelKey: 'fieldDiscountMonth' },
  { key: 'agentTargetGroup', labelKey: 'fieldAgentTargetGroup' },
  { key: 'createName', labelKey: 'fieldCreateName' },
]

export const textareaClass =
  'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠