// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管对话流里的「相关智能体」快捷入口（2026-12-18 立）。
 *
 * 此前总管的答复里智能体名只是正文纯文本：想知道「它靠不靠谱、上次跑得怎么样」
 * 或者「单独问它一句」，只能切到驾驶舱从头翻清单。这里从本轮工具回执里取出
 * 真实涉及的智能体（配置查看、派单预演参与者等），在答复下方给一排可点名字：
 * 点一下直接叫起这只智能体的单聊抽屉 —— 在总管页就地打开，不在总管页就落
 * `/master?talk=<定义 id>`（同一条既有直达入口，不另造页面）。
 *
 * 只认工具回执里的真实定义，不从正文猜名字；回执里没有 id 的（比如运行账本里的
 * 纯名字）不硬猜。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { MessageCircle } from 'lucide-react'
import {
  extractMasterAgentLinks,
  type MasterAgentLinkToolCall,
} from '@ihui/shared/master/attachments'
import { Button } from '@ihui/ui-react'

export { extractMasterAgentLinks }
type AgentLinkToolCall = MasterAgentLinkToolCall

function onMasterPage(): boolean {
  if (typeof window === 'undefined') return false
  return /^\/master\/?$/.test(window.location.pathname)
}

function MasterAgentLinksImpl({ toolCalls }: { toolCalls?: readonly AgentLinkToolCall[] | null }) {
  const t = useTranslations('masterChat')
  const links = React.useMemo(() => extractMasterAgentLinks(toolCalls), [toolCalls])
  if (links.length === 0) return null
  return (
    <div data-testid="master-agent-links" className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-size-caption text-muted-foreground">{t('relatedAgents')}</span>
      {links.map((link) => {
        const label = link.displayName || t('fallbackAgentName')
        return (
          <Button
            asChild
            key={link.id}
            variant="ghost"
            size="xs"
            className="gap-1 text-size-caption text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <a
              href={`/master?talk=${encodeURIComponent(link.id)}`}
              data-testid="master-agent-link"
              data-agent-id={link.id}
              data-tooltip={t('talkWithAgent', { name: label })}
              onClick={(event) => {
                if (!onMasterPage()) return
                // 在驾驶舱里就地叫起单聊抽屉，不整页刷新；其余页面走既有 ?talk= 直达入口。
                event.preventDefault()
                window.dispatchEvent(
                  new CustomEvent('master:talk-definition', { detail: { id: link.id } }),
                )
              }}
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
            </a>
          </Button>
        )
      })}
    </div>
  )
}

// 性能：toolCalls 引用不变时流式每帧不重扫回执。
export const MasterAgentLinks = React.memo(MasterAgentLinksImpl)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
