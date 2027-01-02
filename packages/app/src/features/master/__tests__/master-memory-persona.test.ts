// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端「记忆 / 沟通偏好」两个抽屉的数据折叠行为（2026-12-11）。
 *
 * 钉住两件事：分组不静默丢条目（未知 scope 也留一组）、脏值不渗进提示词。
 * 这两个函数是所有入口共用的唯一实现（Web 与移动端同一套字段），
 * 所以回归放在纯函数上，不需要起真机。
 */
import { describe, expect, it } from 'vitest'
import { engineGroupsFromLayers, filterMemoryGroups, groupMemoryRows } from '../use-master-memory'
import { pickPersona } from '../use-master-persona'

describe('groupMemoryRows', () => {
  it('按 scope 分组并翻成中文标签，条数多的排前面', () => {
    const groups = groupMemoryRows([
      { id: 'a', text: '我喜欢先看结论', scope: 'user' },
      { id: 'b', text: '周报用三段式', scope: 'working' },
      { id: 'c', text: '周五提交', scope: 'working' },
    ])
    expect(groups.map((group) => group.label)).toEqual(['旧版 · 工作记忆', '旧版 · 用户画像'])
    expect(groups.map((group) => group.key)).toEqual(['legacy:working', 'legacy:user'])
    expect(groups[0]?.source).toBe('legacy')
    expect(groups[0]?.hint).toBeTruthy()
    expect(groups[0]?.items).toHaveLength(2)
    expect(groups[1]?.items[0]?.text).toBe('我喜欢先看结论')
  })

  it('未知 scope 也留一组，不静默丢条目', () => {
    const groups = groupMemoryRows([{ id: 'x', text: '某条记忆', scope: 'custom-zone' }])
    expect(groups).toHaveLength(1)
    expect(groups[0]?.label).toBe('旧版 · custom-zone')
  })

  it('缺 scope 归全局，空文本被跳过，缺 id 用序号兜底', () => {
    const groups = groupMemoryRows([{ text: '没有 scope 的一条' }, { text: '   ', scope: 'user' }])
    expect(groups).toHaveLength(1)
    expect(groups[0]?.label).toBe('旧版 · 全局记忆')
    expect(groups[0]?.items[0]?.id).toBe('global-0')
  })

  it('引擎层与旧库同 scope 时 key 不冲突，旧库带旧版标识', () => {
    const legacy = groupMemoryRows([{ id: 'l1', text: '旧画像', scope: 'user' }])
    const engine = engineGroupsFromLayers([
      {
        key: 'user',
        label: '用户画像',
        hint: '引擎维护的长期画像',
        total: 1,
        items: [{ id: 'e1', text: '新画像' }],
      },
    ])
    expect(engine[0]?.key).toBe('engine:user')
    expect(engine[0]?.scope).toBe('user')
    expect(engine[0]?.source).toBe('engine')
    expect(legacy[0]?.key).toBe('legacy:user')
    expect(engine[0]?.key).not.toBe(legacy[0]?.key)
  })
})

describe('filterMemoryGroups', () => {
  const groups = groupMemoryRows([
    { id: 'a', text: '周报用三段式', scope: 'working' },
    { id: 'b', text: '周五提交周报', scope: 'working' },
    { id: 'c', text: '喜欢先看结论', scope: 'user' },
  ])

  it('空关键词原样返回，不复制数组', () => {
    expect(filterMemoryGroups(groups, '   ')).toBe(groups)
  })

  it('命中原文只留该条，被筛空的组整组收起', () => {
    const result = filterMemoryGroups(groups, '周报')
    expect(result).toHaveLength(1)
    expect(result[0]?.label).toBe('旧版 · 工作记忆')
    expect(result[0]?.items).toHaveLength(2)
  })

  it('命中分组名时整组保留', () => {
    const result = filterMemoryGroups(groups, '用户画像')
    expect(result).toHaveLength(1)
    expect(result[0]?.items.map((item) => item.id)).toEqual(['c'])
  })

  it('大小写不敏感', () => {
    const latin = groupMemoryRows([{ id: 'x', text: 'Weekly Report', scope: 'working' }])
    expect(filterMemoryGroups(latin, 'weekly')).toHaveLength(1)
  })
})

describe('pickPersona', () => {
  it('只认枚举内的值', () => {
    expect(
      pickPersona({
        style: 'brief',
        proactivity: 'passive',
        preferredName: '李总',
        modelTier: 'strong',
        modelTierModels: { auto: 'vendor/auto', fast: 'vendor/fast', strong: 'vendor/strong' },
      }),
    ).toEqual({
      style: 'brief',
      proactivity: 'passive',
      preferredName: '李总',
      modelTier: 'strong',
      modelTierModels: { auto: 'vendor/auto', fast: 'vendor/fast', strong: 'vendor/strong' },
    })
  })

  it('脏值归 null，不让它渗进提示词', () => {
    const value = pickPersona({
      style: 'verbose' as never,
      proactivity: 'always' as never,
      preferredName: '   ',
      modelTier: 'turbo' as never,
      modelTierModels: { fast: 'vendor/bad\nmodel' },
    })
    expect(value).toEqual({
      style: null,
      proactivity: null,
      preferredName: null,
      modelTier: null,
      modelTierModels: { auto: null, fast: null, strong: null },
    })
  })

  it('取不到响应时回默认', () => {
    expect(pickPersona(undefined)).toEqual({
      style: null,
      proactivity: null,
      preferredName: null,
      modelTier: null,
      modelTierModels: { auto: null, fast: null, strong: null },
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
