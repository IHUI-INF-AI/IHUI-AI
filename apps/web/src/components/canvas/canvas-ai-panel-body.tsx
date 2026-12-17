// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { Button, Input } from '@ihui/ui-react'
import type { CanvasNode } from '@ihui/shared/canvas'
import {
  AI_PANEL_TOOL_TABS,
  aiPanelTabOfNodeType,
  type AiPanelToolTabKey,
} from '@ihui/shared/canvas/registry'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import { useAuthStore } from '@/stores/auth'
import { useChat } from '@/hooks/use-chat'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { ChatFlowCanvas } from '@/components/chat/chat-flow-canvas'

// 与 AI 侧面板同一份动态导入(不重复第二套组件);画布节点内只渲染单个组件内容
const AiSidePanelTools = dynamic(
  () => import('@/components/ai/ai-side-panel-tools').then((m) => m.AiSidePanelTools),
  {
    ssr: false,
    loading: () => <div className="p-3 text-size-caption text-muted-foreground">正在加载组件…</div>,
  },
)

/**
 * AI 对话节点(2026-12-17 重做为活画布):
 * 节点内直接嵌入 ChatFlowCanvas,输入框发出的指令走真实聊天管线,
 * 助手输出会以一个个节点框在节点内向下流式生成,不再跳回首页。
 */
function CanvasChatNodeBody() {
  const chatStore = usePaneChatStore()
  const messages = chatStore((s) => s.messages)
  const conversationId = chatStore((s) => s.conversationId)
  const isStreaming = chatStore((s) => s.isStreaming)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  // 性能(2026-12-17 对标 Chrome):本件只需要发送/停止动作,消息与流式态已由上面的
  // usePaneChatStore 精确订阅;不再让 useChat 默认再订阅一份 messages 造成每 token 双重通知。
  const { sendMessage, stop } = useChat({ subscribeMessages: false })
  const [draft, setDraft] = React.useState('')

  const submit = () => {
    const content = draft.trim()
    if (!content || isStreaming) return
    if (!isAuthenticated) {
      openLoginDialogOnce(
        typeof window === 'undefined'
          ? '/agent-canvas'
          : window.location.pathname + window.location.search,
      )
      return
    }
    setDraft('')
    void sendMessage(content)
      .then((ok) => {
        if (!ok) setDraft((current) => current || content)
      })
      .catch(() => setDraft((current) => current || content))
  }

  return (
    <div className="nodrag nopan nowheel flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center justify-between text-size-caption text-muted-foreground">
        <span>
          {conversationId ? `画布对话 · ${messages.length} 条消息` : '画布对话 · 等待第一条指令'}
        </span>
        {isStreaming ? (
          <span className="inline-flex items-center gap-1 text-primary">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            流式输出中
          </span>
        ) : (
          <span>无限画布 · 实时同步</span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-md border border-stroke-default">
        <ChatFlowCanvas messages={messages} isStreaming={isStreaming} compact className="h-full" />
      </div>
      <div className="flex items-center gap-1.5" data-flow-no-pan>
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="在画布里给 AI 下达指令…"
          className="h-7 flex-1 text-size-caption"
        />
        {isStreaming ? (
          <Button type="button" size="sm" variant="outline" onClick={stop}>
            停止
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={submit} disabled={!draft.trim()}>
            发送
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * AI 面板节点正文:
 *  - ai-panel:chat → 会话摘要节点
 *  - ai-panel:<tab> → 内嵌 AI 侧面板同名组件(AiSidePanelTools embeddedTab)
 */
export const CanvasAiPanelNodeBody = React.memo(
  function CanvasAiPanelNodeBody({ node, live = true }: { node: CanvasNode; live?: boolean }) {
    const tab = aiPanelTabOfNodeType(node.type)
    if (!tab || tab === 'chat') return <CanvasChatNodeBody />
    const tabKey = tab as AiPanelToolTabKey
    const meta = AI_PANEL_TOOL_TABS.find((item) => item.key === tabKey)
    if (!meta) {
      return (
        <div className="flex h-full items-center justify-center p-3 text-size-caption text-muted-foreground">
          AI 面板组件「{tab}」暂不可用
        </div>
      )
    }
    if (!live) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-1 p-4 text-center">
          <span className="text-label font-medium text-foreground">{meta.label}</span>
          <span className="text-size-caption text-muted-foreground">{meta.group}</span>
          <span className="text-size-caption text-muted-foreground">
            放大画布或选中节点后加载组件内容
          </span>
        </div>
      )
    }
    return (
      <div className="nodrag nopan nowheel flex h-full min-h-0">
        <AiSidePanelTools embeddedTab={tabKey} />
      </div>
    )
  },
  (prev, next) =>
    prev.node.id === next.node.id && prev.node.type === next.node.type && prev.live === next.live,
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
