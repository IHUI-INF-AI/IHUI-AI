// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 移动端记忆抽屉的数据折叠行为（2027-01-02 记忆单源改造）。
 * 记忆只认 `/api/memory/layers` 引擎四层：未知层不展示、空文本跳过、缺 id 用序号兜底，
 * 搜索只按正文/分组名过滤且不改原数组。
 */
import { describe, expect, it } from 'vitest'
import { engineGroupsFromLayers, filterMemoryGroups } from '../use-master-memory'
import { pickPersona } from '../use-master-persona'

describe('engineGroupsFromLayers', () => {
  it('按引擎层顺序成组，保留层标签、提示、总数与条目', () => {
    const groups = engineGroupsFromLayers([
      {
        key: 'semantic',
        label: '语义记忆',
        hint: '引擎维护的长期事实',
        total: 2,
        items: [
          { id: 'b', text: '周报用三段式' },
          { id: 'c', text: '周五提交' },
        ],
      },
      { key: 'user', label: '用户画像', items: [{ id: 'a', text: '我喜欢先看结论' }] },
    ])
    expect(groups.map((group) => group.label)).toEqual(['语义记忆', '用户画像'])
    expect(groups.map((group) => group.key)).toEqual(['engine:semantic', 'engine:user'])
    expect(groups[0]?.layer).toBe('semantic')
    expect(groups[0]?.hint).toBe('引擎维护的长期事实')
    expect(groups[0]?.total).toBe(2)
    expect(groups[0]?.items).toHaveLength(2)
    expect(groups[1]?.items[0]?.text).toBe('我喜欢先看结论')
  })

  it('引擎四层之外的未知层不展示，不静默混进记忆抽屉', () => {
    const groups = engineGroupsFromLayers([
      { key: 'custom-zone', label: '未知层', items: [{ id: 'x', text: '某条记忆' }] },
    ])
    expect(groups).toHaveLength(0)
  })

  it('空文本被跳过，缺 id 用层级+序号兜底，缺 total 用条目数', () => {
    const groups = engineGroupsFromLayers([
      { key: 'user', items: [{ text: '没有 id 的一条' }, { text: '   ' }] },
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0]?.items).toHaveLength(1)
    expect(groups[0]?.items[0]?.id).toBe('user-0')
    expect(groups[0]?.total).toBe(1)
    expect(groups[0]?.label).toBeTruthy()
  })
})

describe('filterMemoryGroups', () => {
  const groups = engineGroupsFromLayers([
    {
      key: 'semantic',
      label: '语义记忆',
      items: [
        { id: 'a', text: '周报用三段式' },
        { id: 'b', text: '周五提交周报' },
      ],
    },
    { key: 'user', label: '用户画像', items: [{ id: 'c', text: '喜欢先看结论' }] },
  ])

  it('空关键词原样返回，不复制数组', () => {
    expect(filterMemoryGroups(groups, '   ')).toBe(groups)
  })

  it('命中原文只留该条，被筛空的组整组收起', () => {
    const result = filterMemoryGroups(groups, '周报')
    expect(result).toHaveLength(1)
    expect(result[0]?.label).toBe('语义记忆')
    expect(result[0]?.items).toHaveLength(2)
  })

  it('命中分组名时整组保留', () => {
    const result = filterMemoryGroups(groups, '用户画像')
    expect(result).toHaveLength(1)
    expect(result[0]?.items.map((item) => item.id)).toEqual(['c'])
  })

  it('大小写不敏感', () => {
    const latin = engineGroupsFromLayers([
      { key: 'semantic', label: '语义记忆', items: [{ id: 'x', text: 'Weekly Report' }] },
    ])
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
