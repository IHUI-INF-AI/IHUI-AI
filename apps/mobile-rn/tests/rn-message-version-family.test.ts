// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// RN 消息版本族接线证明（源码级，与 t64-rn-message-flags 同档）：
// 1) 族判定/投影/版本位置索引全部复用 @ihui/shared，不在端内另写第二份；
// 2) RN 历史行显示 id 带 -idx 后缀，族坐标必须统一按真实库 id（flagTargetId ?? id）归一；
// 3) 重新生成走既有版本族接口 regenerateConversation + sibling 流式坐标，不再截断重发；
// 4) 画布输出首块与经典消息列表都接到唯一 FlowVersionSwitcher，且五语言词条齐全。
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const HERE = process.cwd()
const SCREEN = readFileSync(resolve(HERE, 'src/screens/ChatScreen.tsx'), 'utf8')
const MESSAGE_LIST = readFileSync(resolve(HERE, 'src/components/chat/ChatMessageList.tsx'), 'utf8')
const SWITCHER = readFileSync(
  resolve(HERE, '../../packages/app/src/features/chat/FlowVersionSwitcher.tsx'),
  'utf8',
)
const CANVAS = readFileSync(
  resolve(HERE, '../../packages/app/src/features/chat/ChatFlowCanvas.tsx'),
  'utf8',
)
const TYPES = readFileSync(resolve(HERE, '../../packages/types/src/app-message.ts'), 'utf8')
const CHAT_TYPES = readFileSync(resolve(HERE, '../../packages/types/src/chat.ts'), 'utf8')
const locales = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

describe('RN 消息版本族 · 接线与跨端同源', () => {
  it('① 族投影与版本位置索引只从 @ihui/shared 引入', () => {
    expect(SCREEN).toContain("from '@ihui/shared/chat/message-version-family'")
    expect(SCREEN).toContain("from '@ihui/shared/chat/message-version-family-index'")
    expect(SCREEN).toContain('projectActiveMessages(versionRawRows, activeVersionByRoot)')
    expect(SCREEN).toContain('buildVersionInfoByMessageId(versionDisplayRows)')
  })

  it('② 历史加载与共享消息映射都保留版本族坐标，显示后缀不泄漏进族坐标', () => {
    expect(SCREEN).toContain('const versionRawIdOf = (m: ChatMessage): string =>')
    expect(SCREEN).toContain('(m as ChatMessageWithSteer).flagTargetId ?? m.id')
    expect(SCREEN).toContain('parentMessageId: m.parentMessageId ?? null,')
    expect(SCREEN).toContain('siblingIndex: m.siblingIndex ?? null,')
    expect(SCREEN).toContain('const rawIdToDisplayId = new Map<string, string>()')
  })

  it('③ 重新生成调版本族接口并带 sibling 坐标，不再用旧截断链路冒充多版本', () => {
    expect(SCREEN).toMatch(/regenerateConversation[\s\S]{0,1200}?from '@ihui\/api-client'/)
    expect(SCREEN).toContain('await regenerateConversation(conversationId, rawTargetId)')
    expect(SCREEN).toContain('parentMessageId: regenerateVersion.rootId,')
    expect(SCREEN).toContain('siblingIndex: regenerateVersion.siblingIndex,')
    expect(SCREEN).toContain("t('ai.messageVersion.regenerateFailed')")
  })

  it('④ 投影后的可见消息同时驱动经典列表与画布，切换回调只改读投影指针', () => {
    expect(SCREEN).toContain(
      'const visibleMessages = messages.filter((m) => visibleRawIds.has(versionRawIdOf(m)))',
    )
    expect(SCREEN).toContain(
      'const sharedMessages: ChatScreenMessageWithReasoning[] = visibleMessages',
    )
    expect(SCREEN).toContain('flowVersionInfoByMessageId={versionInfoByDisplayId}')
    expect(SCREEN).toContain('flowSelectMessageVersion={handleSelectMessageVersion}')
    expect(SCREEN).toContain('setMessages((prev) => [...prev, aiMsg])')
  })

  it('⑤ 画布只给输出首块传版本信息，经典列表经插槽复用同一切换器', () => {
    expect(CANVAS).toContain('item.node.id === `${item.node.messageId}-c-0`')
    expect(CANVAS).toContain('<FlowVersionSwitcher')
    expect(MESSAGE_LIST).toContain('versionMenuSlot?: ReactNode')
    expect(MESSAGE_LIST).toContain('{versionMenuSlot}')
    expect(SCREEN).toContain('versionMenuSlot={')
    expect(SCREEN).toContain('<FlowVersionSwitcher')
    expect(SWITCHER).toContain('{info.index + 1}/{info.total}')
    expect(SWITCHER).toContain('onSelect(info.rootId, entry.id)')
  })

  it('⑥ 共享类型与五语言文案齐全', () => {
    for (const field of [
      'parentMessageId?: string | null',
      'siblingIndex?: number | null',
      'flowVersionInfoByMessageId?: ReadonlyMap<string, MessageVersionInfo>',
      'flowSelectMessageVersion?: (rootId: string, messageId: string) => void',
    ]) {
      expect(TYPES).toContain(field)
    }
    expect(CHAT_TYPES).toContain('parentMessageId?: string | null')
    expect(CHAT_TYPES).toContain('siblingIndex?: number | null')
    for (const locale of locales) {
      const raw = readFileSync(
        resolve(HERE, '../../packages/i18n/messages/mobile-rn/' + locale + '.json'),
        'utf8',
      )
      const j = JSON.parse(raw) as {
        ai?: { messageVersion?: { history?: string; regenerateFailed?: string } }
      }
      expect(j.ai?.messageVersion?.history).toBeTruthy()
      expect(j.ai?.messageVersion?.regenerateFailed).toBeTruthy()
    }
  })

  it('⑦ 新会话首条发送先建服务端会话、消息 ID 用 UUID、metadata 带用户消息屏障', () => {
    expect(SCREEN).toContain('createConversation,')
    expect(SCREEN).toContain('await createConversation({ model: roundModel })')
    expect(SCREEN).toContain('setConversationId(roundConversationId)')
    expect(SCREEN).toContain('const nextId = (): string => createUuidV4()')
    expect(SCREEN).not.toContain('msg-${++idCounter.current}')
    expect(SCREEN).toContain('userMessageId: userMsg.id,')
    expect(SCREEN).toContain('userMessageContent: text,')
    expect(SCREEN).toContain("from '@ihui/shared/utils/client-id'")
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
