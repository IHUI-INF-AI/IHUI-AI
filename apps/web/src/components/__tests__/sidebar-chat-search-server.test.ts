// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildConversationsListUrl,
  mergeSearchConversationSources,
} from '../sidebar-chat-history-model'

describe('会话列表搜索地址（跨全量历史服务端搜索）', () => {
  it('无关键词时只带页码，保持原有地址形态', () => {
    expect(buildConversationsListUrl(1)).toBe('/api/chat/conversations?page=1')
    expect(buildConversationsListUrl(3, '   ')).toBe('/api/chat/conversations?page=3')
  })

  it('有关键词时带 search 参数并正确编码，两侧空白被忽略', () => {
    const url = buildConversationsListUrl(2, ' Q3 复盘 ')
    const query = new URLSearchParams(url.split('?')[1])
    expect(url.startsWith('/api/chat/conversations?')).toBe(true)
    expect(query.get('page')).toBe('2')
    expect(query.get('search')).toBe('Q3 复盘')
  })

  it('归档视图带 archivedOnly=1，与关键词可同时生效', () => {
    const archived = buildConversationsListUrl(1, '', true)
    expect(new URLSearchParams(archived.split('?')[1]).get('archivedOnly')).toBe('1')
    const archivedSearch = buildConversationsListUrl(2, '周报', true)
    const query = new URLSearchParams(archivedSearch.split('?')[1])
    expect(query.get('archivedOnly')).toBe('1')
    expect(query.get('search')).toBe('周报')
  })
})

describe('搜索来源合并（服务端全量命中 + 本地元数据命中）', () => {
  it('按 id 去重，服务端那份优先，本地新增项补在后面', () => {
    const serverB = { id: 'b', from: 'server' }
    const merged = mergeSearchConversationSources(
      [{ id: 'a', from: 'server' }, serverB],
      [
        { id: 'b', from: 'local' },
        { id: 'c', from: 'local' },
      ],
    )
    expect(merged.map((item) => item.id)).toEqual(['a', 'b', 'c'])
    expect(merged[1]).toBe(serverB)
  })

  it('本地为空时原样返回服务端结果；两者都空返回空数组', () => {
    const server = [{ id: 'a' }]
    expect(mergeSearchConversationSources(server, [])).toEqual([{ id: 'a' }])
    expect(mergeSearchConversationSources([], [])).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
