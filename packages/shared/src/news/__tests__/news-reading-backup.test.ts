// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildNewsReadingBackup,
  mergeNewsReadingSnapshots,
  parseNewsReadingBackup,
  serializeNewsReadingBackup,
} from '../reading-backup'
import { NEWS_SEARCH_RECENT_MAX } from '../search'

describe('news reading backup', () => {
  it('导出再导入保持已读、收藏与最近搜索', () => {
    const text = serializeNewsReadingBackup(
      {
        readIds: ['a1', 'a2', 'a1'],
        favoriteIds: ['f1'],
        recentSearches: ['OpenAI', 'Claude'],
      },
      '2026-12-21T08:00:00.000Z',
    )
    const parsed = parseNewsReadingBackup(text)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.backup.readIds).toEqual(['a1', 'a2'])
    expect(parsed.backup.favoriteIds).toEqual(['f1'])
    expect(parsed.summary).toEqual({
      readCount: 2,
      favoriteCount: 1,
      recentCount: 2,
      exportedAt: '2026-12-21T08:00:00.000Z',
    })
  })

  it('拒绝非法 JSON、错误来源与错误版本', () => {
    expect(parseNewsReadingBackup('').ok).toBe(false)
    expect(parseNewsReadingBackup('{bad json').ok).toBe(false)
    expect(parseNewsReadingBackup('{"app":"other","version":1}').ok).toBe(false)
    expect(parseNewsReadingBackup('{"app":"ihui-news","version":2}').ok).toBe(false)
    expect(parseNewsReadingBackup('{"app":"ihui-news","version":1,"readIds":"bad"}').ok).toBe(false)
    expect(parseNewsReadingBackup('{"app":"ihui-news","version":1,"favoriteIds":[1,2]}').ok).toBe(
      false,
    )
    expect(parseNewsReadingBackup('x'.repeat(1_000_001)).ok).toBe(false)
  })

  it('合并只追加不删除并准确统计新增量', () => {
    const incoming = buildNewsReadingBackup({
      readIds: ['a2', 'a3'],
      favoriteIds: ['f2'],
      recentSearches: ['Agent', 'Claude', 'DeepSeek', 'Kimi', 'Qwen', 'Sora', 'GLM', 'Meta', 'Grok'],
    })
    const { merged, added } = mergeNewsReadingSnapshots(
      { readIds: ['a1', 'a2'], favoriteIds: ['f1'], recentSearches: ['OpenAI', 'Claude'] },
      incoming,
    )
    expect(merged.readIds).toEqual(['a1', 'a2', 'a3'])
    expect(merged.favoriteIds).toEqual(['f1', 'f2'])
    expect(merged.recentSearches[0]).toBe('OpenAI')
    expect(merged.recentSearches.length).toBeLessThanOrEqual(NEWS_SEARCH_RECENT_MAX)
    expect(added).toEqual({ readIds: 1, favoriteIds: 1, recentSearches: 6 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
