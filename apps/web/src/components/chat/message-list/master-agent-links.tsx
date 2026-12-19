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
import { Tooltip } from '@/components/feedback'

/** 只取本组件用得到的字段，避免把整份 store 类型拖进消息列表。 */
export interface AgentLinkToolCall {
  toolName?: string
  status?: string
  result?: unknown
}

export interface MasterAgentLink {
  id: string
  displayName: string
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function parseResult(result: unknown): Record<string, unknown> | null {
  if (typeof result === 'string') {
    try {
      return asRecord(JSON.parse(result))
    } catch {
      return null
    }
  }
  return asRecord(result)
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * 从一条助手消息的 toolCalls 里提取可跳转的智能体（按出现顺序去重，最多 6 只）。
 * 兼容两种形状：
 *  - `agent_registry` 查看回执：`{ data: { displayName, meta: { id } } }`（或 definition 对象）；
 *  - `agent_ops` 派单预演回执：`{ data: { planOnly, plan: { participants, lead } } }`（或顶层直出）。
 */
export function extractMasterAgentLinks(
  toolCalls?: readonly AgentLinkToolCall[] | null,
): MasterAgentLink[] {
  const found = new Map<string, string>()
  const add = (rawId: unknown, rawName: unknown) => {
    const id = textOf(rawId)
    if (!id) return
    const name = textOf(rawName)
    const existing = found.get(id)
    if (existing === undefined || (!existing && name)) found.set(id, name)
  }

  for (const call of toolCalls ?? []) {
    if (!call || call.status !== 'success') continue
    const envelope = parseResult(call.result)
    if (!envelope) continue
    const data = asRecord(envelope.data) ?? envelope
    if (call.toolName === 'agent_registry') {
      const definition = asRecord(data.definition) ?? data
      const meta = asRecord(data.meta) ?? asRecord(definition.meta)
      const id = textOf(definition.id) || textOf(meta?.id)
      if (id) add(id, textOf(data.displayName) || textOf(definition.displayName))
    } else if (call.toolName === 'agent_ops') {
      const plan = asRecord(data.plan)
      const pools: unknown[] = [plan?.participants, plan?.agents, data.participants, data.agents]
      for (const pool of pools) {
        if (!Array.isArray(pool)) continue
        for (const item of pool) {
          const row = asRecord(item)
          if (!row) continue
          add(row.definitionId ?? row.id, row.displayName ?? row.name)
        }
      }
      const lead = asRecord(plan?.lead)
      if (lead) add(lead.definitionId ?? lead.id, lead.displayName ?? lead.name)
    }
  }

  return Array.from(found.entries())
    .slice(0, 6)
    .map(([id, displayName]) => ({ id, displayName }))
}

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
      <span className="text-size-caption text-master-ink-faint">{t('relatedAgents')}</span>
      {links.map((link) => {
        const label = link.displayName || t('fallbackAgentName')
        return (
          <Tooltip content={t('talkWithAgent', { name: label })}>
            <a
              key={link.id}
              href={`/master?talk=${encodeURIComponent(link.id)}`}
              data-testid="master-agent-link"
              data-agent-id={link.id}
              onClick={(event) => {
                if (!onMasterPage()) return
                // 在驾驶舱里就地叫起单聊抽屉，不整页刷新；其余页面走既有 ?talk= 直达入口。
                event.preventDefault()
                window.dispatchEvent(
                  new CustomEvent('master:talk-definition', { detail: { id: link.id } }),
                )
              }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
            </a>
          </Tooltip>
        )
      })}
    </div>
  )
}

// 性能：toolCalls 引用不变时流式每帧不重扫回执。
export const MasterAgentLinks = React.memo(MasterAgentLinksImpl)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
