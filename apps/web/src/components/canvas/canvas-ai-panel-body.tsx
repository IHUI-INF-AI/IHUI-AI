// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { MessageSquare } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { Button, Input } from '@ihui/ui-react'
import type { CanvasNode } from '@ihui/shared/canvas'
import {
  AI_PANEL_TOOL_TABS,
  aiPanelTabOfNodeType,
  type AiPanelToolTabKey,
} from '@ihui/shared/canvas/registry'
import { usePaneChatStore } from '@/stores/chat-pane-context'

// 与 AI 侧面板同一份动态导入(不重复第二套组件);画布节点内只渲染单个组件内容
const AiSidePanelTools = dynamic(
  () => import('@/components/ai/ai-side-panel-tools').then((m) => m.AiSidePanelTools),
  { ssr: false, loading: () => <div className="p-3 text-size-caption text-muted-foreground">正在加载组件…</div> },
)

/** AI 对话节点:展示当前会话摘要,可把草稿一键送进对话 */
function CanvasChatNodeBody() {
  const router = useRouter()
  const chatStore = usePaneChatStore()
  const messages = chatStore((s) => s.messages)
  const conversationId = chatStore((s) => s.conversationId)
  const isStreaming = chatStore((s) => s.isStreaming)
  const [draft, setDraft] = React.useState('')
  const recent = React.useMemo(() => messages.slice(-6), [messages])
  const sendToChat = () => {
    const content = draft.trim()
    if (!content) return
    chatStore.setState({ draftInput: content, draftAutoSend: true })
    // 用客户端路由跳转，保留内存里的 chat store 草稿；整页 reload 会把刚写入的草稿冲掉。
    router.push('/')
  }
  return (
    <div className="nodrag nopan nowheel flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center justify-between text-size-caption text-muted-foreground">
        <span>{conversationId ? `当前会话 · ${messages.length} 条消息` : '尚未开始会话'}</span>
        {isStreaming && <span className="text-primary">正在回复…</span>}
      </div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto rounded-md bg-muted/30 p-2">
        {recent.length === 0 ? (
          <p className="py-6 text-center text-size-caption text-muted-foreground">
            在下方输入想法,发送到 AI 对话开始创作
          </p>
        ) : (
          recent.map((message, index) => (
            <div key={message.id ?? `${message.role}-${index}`} className="text-size-caption">
              <span className="mr-1 font-medium text-foreground">
                {message.role === 'user' ? '我' : 'AI'}:
              </span>
              <span className="text-muted-foreground">
                {String(message.content ?? '').slice(0, 180)}
              </span>
            </div>
          ))
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              sendToChat()
            }
          }}
          placeholder="写给 AI 的一句话…"
          className="h-7 flex-1 text-size-caption"
        />
        <Button type="button" size="sm" onClick={sendToChat} disabled={!draft.trim()}>
          <MessageSquare className="h-3.5 w-3.5" />
          <span>发到对话</span>
        </Button>
      </div>
      <a
        href="/"
        className="inline-flex w-fit items-center gap-1 text-size-caption text-muted-foreground hover:text-foreground"
      >
        回到完整对话
        <ArrowUpRight className="h-3 w-3" />
      </a>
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
          <span className="text-size-caption text-muted-foreground">放大画布或选中节点后加载组件内容</span>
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
