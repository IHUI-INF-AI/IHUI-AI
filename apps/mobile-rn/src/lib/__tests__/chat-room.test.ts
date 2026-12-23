// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'

vi.mock('@ihui/rn-app', () => ({
  detectChatRoomMediaType: (messageType: number, content: string) => {
    if (messageType === 2) return { mediaType: 'image', mediaUrl: content }
    if (messageType === 4) return { mediaType: 'file', mediaUrl: content }
    return { mediaType: null, mediaUrl: null }
  },
}))

import { buildChatRoomWsUrl, mapChatRoom, mapChatRoomMessage } from '../chat-room'
import { resolveApiAssetUrl } from '../api-asset-url'

describe('聊天室真实接口数据映射', () => {
  it('房间列表只映射有效房间，空 roomId 直接丢弃', () => {
    expect(mapChatRoom({ roomId: '', name: '空房间' })).toBeNull()
    expect(mapChatRoom({ roomId: 'room-1', name: '产品交流', description: '最新通知' })).toEqual({
      id: 'room-1',
      name: '产品交流',
      avatar: '',
      lastMessage: '最新通知',
      time: '',
      unreadCount: 0,
    })
    expect(mapChatRoom({ roomId: 'room-2' })?.name).toBe('room-2')
  })

  it('消息按发送人区分自己与对方，并保留系统消息和媒体类型', () => {
    expect(
      mapChatRoomMessage(
        { id: 'm1', type: 'text', from: 'u1', text: '你好', ts: 1700000000000 },
        'u1',
      ),
    ).toMatchObject({
      id: 'm1',
      type: 'user',
      content: '你好',
      messageType: 1,
      isTemp: false,
    })
    expect(
      mapChatRoomMessage(
        { id: 'm2', type: 'image', from: 'u2', url: 'https://x/a.png', ts: 1 },
        'u1',
      ),
    ).toMatchObject({
      type: 'seller',
      messageType: 2,
      mediaType: 'image',
      mediaUrl: 'https://x/a.png',
    })
    expect(
      mapChatRoomMessage(
        { id: 'm2b', type: 'image', from: 'u2', url: '/uploads/room/a.png', ts: 1 },
        'u1',
      ),
    ).toMatchObject({
      mediaType: 'image',
      mediaUrl: resolveApiAssetUrl('/uploads/room/a.png'),
    })
    expect(
      mapChatRoomMessage({ id: 'm3', type: 'system', from: 'u1', text: '房间已创建', ts: 1 }, 'u1'),
    ).toMatchObject({
      type: 'system',
      content: '房间已创建',
    })
  })

  it('WebSocket 地址转为 ws 协议并编码房间与鉴权参数', () => {
    const url = buildChatRoomWsUrl('https://api.example.com/', 'room 1', 'a+b', '张三')
    expect(url).toBe(
      'wss://api.example.com/ws/room/room%201?token=a%2Bb&nickname=%E5%BC%A0%E4%B8%89',
    )
    expect(buildChatRoomWsUrl('http://localhost:8802', 'r1', 't', 'n')).toBe(
      'ws://localhost:8802/ws/room/r1?token=t&nickname=n',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
