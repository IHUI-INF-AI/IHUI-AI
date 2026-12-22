// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { useAuthStore } from '@/stores/auth'
import {
  buildAiAssistPrompt,
  clearPendingAssist,
  handoffToAi,
  readPendingAssist,
} from '@/lib/ai-assist-core'

/**
 * 登录成功续接器(整站挂一次,见 GlobalHooksProvider):
 * 登录态翻转后取出未登录时存档的诊断上下文,自动写进对话草稿并发出。
 *
 * 性能:从 ai-assist.tsx 拆出独立轻量模块,避免首页只为挂这个副作用组件
 * 就把整套 AI 诊断/计划卡 UI 及其依赖分包一起拉下来。
 */
export function AiAssistResumer() {
  const t = useTranslations('aiAssist')
  const authenticated = useAuthStore((s) => s.isAuthenticated)
  const consumedRef = React.useRef(false)

  React.useEffect(() => {
    if (!authenticated || consumedRef.current) return
    const ctx = readPendingAssist()
    if (ctx) {
      consumedRef.current = true
      clearPendingAssist()
      const prompt = buildAiAssistPrompt(ctx, t, ctx.occurredAt ?? new Date().toISOString())
      void handoffToAi(prompt).catch(() => {
        /* 交接失败不阻断登录后主流程;上下文已清,用户仍可在页面点「交给 AI」 */
      })
      return
    }
    // O40(2026-12-03):未登录时点「交给 AI」只把提示词写进 draftInput(不发送),
    // 登录跳转会重建内存但草稿随 chat store 持久化留存 —— 这里负责把它重新端到用户面前:
    // 只打开面板让人看见草稿,不自动发送(用户没有确认过),也不改写草稿一个字。
    consumedRef.current = true
    void Promise.all([import('@/stores/chat'), import('@/stores/ai-panel')])
      .then(([{ useChatStore }, { useAiPanelStore }]) => {
        const { draftInput, draftAutoSend } = useChatStore.getState()
        if (typeof draftInput === 'string' && draftInput.trim().length > 0 && !draftAutoSend) {
          useAiPanelStore.getState().openPanel()
        }
      })
      .catch(() => {
        /* 面板打不开不阻断登录后主流程 */
      })
  }, [authenticated, t])

  return null
}
