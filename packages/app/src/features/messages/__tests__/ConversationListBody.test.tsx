// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MessageDirectItem, MessageGroupItem, TFunction } from '@ihui/types'
import { MessageDirectScreen } from '../../message-direct/MessageDirectScreen'
import { MessageGroupScreen } from '../../message-group/MessageGroupScreen'

vi.mock('../../../components/ErrorToast', () => ({
  ErrorToast: ({ message }: { message?: string | null }) =>
    message && message.trim() ? <div>{message}</div> : null,
}))

const t = ((key: string) => key) as unknown as TFunction

const directItems: MessageDirectItem[] = [
  {
    memberId: 'm1',
    nickname: '小明',
    lastMessage: '在吗',
    lastMessageTime: '10:00',
    unreadCount: 3,
  },
  {
    memberId: 'm2',
    nickname: '小红',
    lastMessage: '好的',
    lastMessageTime: '09:00',
    unreadCount: 1200,
  },
]

const groupItems: MessageGroupItem[] = [
  {
    groupId: 'g1',
    groupName: '前端群',
    lastMessage: '开会',
    lastMessageTime: '11:00',
    unreadCount: 0,
  },
]

const TEST_COLOR_SCHEME = 'light' as const

const common = {
  t,
  loading: false,
  refreshing: false,
  error: '',
  onRefresh: vi.fn(),
  onBack: vi.fn(),
  colorScheme: TEST_COLOR_SCHEME,
}

afterEach(cleanup)

describe('私信列表(共用正文)', () => {
  it('昵称 / 摘要 / 未读数都在', () => {
    render(<MessageDirectScreen {...common} items={directItems} onPressItem={vi.fn()} />)
    expect(screen.getByText('小明')).toBeTruthy()
    expect(screen.getByText('在吗')).toBeTruthy()
    expect(screen.getByText('3')).toBeTruthy()
  })

  it('未读超 999 折成 999+,原数不再出现', () => {
    render(<MessageDirectScreen {...common} items={directItems} onPressItem={vi.fn()} />)
    expect(screen.getByText('999+')).toBeTruthy()
    expect(screen.queryByText('1200')).toBeNull()
  })

  it('点行把整条数据交回调用方', () => {
    const onPressItem = vi.fn()
    render(<MessageDirectScreen {...common} items={directItems} onPressItem={onPressItem} />)
    fireEvent.click(screen.getByText('小明'))
    expect(onPressItem).toHaveBeenCalledTimes(1)
    expect(onPressItem.mock.calls[0][0]).toEqual(directItems[0])
  })

  it('空列表出空态词条', () => {
    render(<MessageDirectScreen {...common} items={[]} onPressItem={vi.fn()} />)
    expect(screen.getByText('messageDirect.empty')).toBeTruthy()
  })

  it('错误文案原样展示', () => {
    render(<MessageDirectScreen {...common} error="网络异常" items={[]} onPressItem={vi.fn()} />)
    expect(screen.getByText('网络异常')).toBeTruthy()
  })
})

describe('群聊列表(共用正文)', () => {
  it('同一套排布换取值口径即可渲染,群名与摘要都出', () => {
    render(<MessageGroupScreen {...common} items={groupItems} onPressItem={vi.fn()} />)
    expect(screen.getByText('前端群')).toBeTruthy()
    expect(screen.getByText('开会')).toBeTruthy()
  })

  it('零未读不出「0」徽章', () => {
    render(<MessageGroupScreen {...common} items={groupItems} onPressItem={vi.fn()} />)
    expect(screen.queryByText('0')).toBeNull()
  })

  it('空列表出群聊自己的空态词条', () => {
    render(<MessageGroupScreen {...common} items={[]} onPressItem={vi.fn()} />)
    expect(screen.getByText('messageGroup.empty')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
