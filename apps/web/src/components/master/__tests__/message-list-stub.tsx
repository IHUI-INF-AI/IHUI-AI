// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 消息列表（@/components/chat/message-list/MessageList）在总管聊天域单测里的轻量替身。
 *
 * 为什么需要：ChatStreamPanel 用 next/dynamic 懒加载真实 MessageList，真实模块会牵出
 * 整个 Markdown/KaTeX 依赖图。在 Vitest 冷启动下首次动态导入要几十秒，总管面板/抽屉的
 * 用例只验「发出去的消息和回复有没有进列表、空态欢迎面有没有出来」，不该被依赖图拖到超时。
 * 真实消息渲染由 MessageList 自己的单测和聊天流壳契约单测覆盖；这里只保留消息正文与空态插槽。
 */
import type { ReactNode } from 'react'

type StubMessage = {
  id?: string
  role?: string
  content?: ReactNode
}

export interface MessageListStubProps {
  messages?: StubMessage[]
  emptyTitle?: ReactNode
  emptyHint?: ReactNode
  emptyExtra?: ReactNode
}

export function MessageListStub(props: MessageListStubProps) {
  const messages = props.messages ?? []
  if (messages.length === 0) {
    return (
      <div data-testid="master-message-list">
        {props.emptyTitle}
        {props.emptyHint}
        {props.emptyExtra}
      </div>
    )
  }
  return (
    <div data-testid="master-message-list">
      {messages.map((message, index) => (
        <div key={message.id ?? index} data-role={message.role}>
          {message.content}
        </div>
      ))}
    </div>
  )
}
