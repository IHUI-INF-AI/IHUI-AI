// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { MagpieProviderView } from '../src/services/relay-magpie-admin-providers.js'
import {
  buildFoundRoutingGroups,
  findFoundRoutingGroup,
  foundRoutingGroupSlug,
} from '../src/services/relay-magpie-found-groups.js'
import { isValidRoutingGroupSlug } from '../src/services/relay-routing-group.js'

const providers = [
  {
    id: 'beta',
    models: [
      { id: 'chat-a', isRelayPublic: true, enabled: true },
      { id: 'beta-only', isRelayPublic: true, enabled: true },
    ],
  },
  {
    id: 'acme',
    models: [
      { id: 'acme/chat-a', isRelayPublic: true, enabled: true },
      { id: 'hidden', isRelayPublic: false },
    ],
  },
  {
    id: 'gamma',
    models: [{ id: 'embed', isRelayPublic: true, kind: 'embedding' }],
  },
  {
    id: 'delta',
    models: [{ id: 'embed', isRelayPublic: true, kind: 'embedding' }],
  },
] as unknown as MagpieProviderView[]

describe('Magpie found 路由组发现与匹配', () => {
  it('同名模型被 ≥2 家提供才生成 found 组，成员按 provider 排序并带优先级', () => {
    const groups = buildFoundRoutingGroups(providers)
    expect(groups.map((g) => g.key)).toEqual(['auto/chat-a', 'auto/embed'])
    const chat = groups[0]
    expect(chat).toMatchObject({
      id: 'found/auto/chat-a',
      key: 'auto/chat-a',
      displayName: 'auto/chat-a',
      strategy: 'smart',
      source: 'found',
    })
    expect(chat!.members).toEqual([
      { model: 'acme/chat-a', weight: 1, priority: 0, enabled: true },
      { model: 'beta/chat-a', weight: 1, priority: 1, enabled: true },
    ])
    expect(isValidRoutingGroupSlug(chat!.slug)).toBe(true)
    expect(chat!.slug.length).toBeLessThanOrEqual(64)
    expect(groups[1]!.members.map((m) => m.model)).toEqual(['delta/embed', 'gamma/embed'])
  })

  it('slug 稳定、合法、≤64 且不同模型不碰撞', () => {
    const long = `vendor/${'very-long-model-name-'.repeat(8)}`
    const a = foundRoutingGroupSlug(long)
    const b = foundRoutingGroupSlug(`${long}-v2`)
    expect(a).toBe(foundRoutingGroupSlug(long))
    expect(a).not.toBe(b)
    expect(a.length).toBeLessThanOrEqual(64)
    expect(isValidRoutingGroupSlug(a)).toBe(true)
    expect(isValidRoutingGroupSlug(b)).toBe(true)
    const cn = foundRoutingGroupSlug('深度求索/对话模型')
    expect(isValidRoutingGroupSlug(cn)).toBe(true)
    expect(cn.startsWith('auto-model-')).toBe(true)
  })

  it('按 id/key/slug/group 前缀匹配 found 组，找不到返回 undefined', () => {
    const groups = buildFoundRoutingGroups(providers)
    const chat = groups[0]
    expect(findFoundRoutingGroup(groups, 'found/auto/chat-a')?.key).toBe('auto/chat-a')
    expect(findFoundRoutingGroup(groups, 'auto/chat-a')?.key).toBe('auto/chat-a')
    expect(findFoundRoutingGroup(groups, `group/${chat!.slug}`)?.key).toBe('auto/chat-a')
    expect(findFoundRoutingGroup(groups, chat!.slug)?.key).toBe('auto/chat-a')
    expect(findFoundRoutingGroup(groups, 'found/auto/embed')?.key).toBe('auto/embed')
    expect(findFoundRoutingGroup(groups, 'auto/none')).toBeUndefined()
    expect(findFoundRoutingGroup(groups, '')).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
