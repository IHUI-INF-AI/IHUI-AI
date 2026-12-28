// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  artifactShareHref,
  filterAndSortUnifiedArtifacts,
  parseUnifiedArtifactQuery,
  safeArtifactHref,
  unifiedArtifactActions,
  unifiedArtifactText,
  type UnifiedArtifactItem,
} from '../unified'

const base: UnifiedArtifactItem = {
  id: 'g3-1',
  source: 'g3',
  kind: 'html_report',
  title: '季度报告',
  name: '季度报告',
  version: 1,
  created_at: '2026-12-26T08:00:00.000Z',
  status: 'final',
  pinned: false,
  archived: false,
  folder: '',
  size_bytes: 12,
  storage_bytes: 12,
  version_count: 1,
  actions: [],
}
const web: UnifiedArtifactItem = {
  ...base,
  id: 'm-1',
  source: 'magpie',
  kind: 'web',
  title: '活动页',
  name: '活动页',
  updated_at: '2026-12-27T09:00:00.000Z',
  status: 'active',
  shared_url: '/a/m-1@1/',
  actions: [],
}

describe('统一产物共享模型', () => {
  it('查询解析回退非法值并保留合法筛选排序', () => {
    const parsed = parseUnifiedArtifactQuery(
      new URLSearchParams(
        'source=magpie&kind=bad&status=pinned&sort=title_asc&page=3&q=%E6%B4%BB%E5%8A%A8',
      ),
    )
    expect(parsed.filter).toMatchObject({
      source: 'magpie',
      kind: 'all',
      status: 'pinned',
      q: '活动',
    })
    expect(parsed.sort).toBe('title_asc')
    expect(parsed.page).toBe(3)
  })

  it('跨来源筛选、搜索与排序使用同一份实现', () => {
    const all = filterAndSortUnifiedArtifacts([base, web])
    expect(all.map((i) => i.id)).toEqual(['m-1', 'g3-1'])
    expect(
      filterAndSortUnifiedArtifacts([base, web], {
        ...parseUnifiedArtifactQuery({}).filter,
        source: 'magpie',
      }).map((i) => i.id),
    ).toEqual(['m-1'])
    expect(
      filterAndSortUnifiedArtifacts([base, web], {
        ...parseUnifiedArtifactQuery({}).filter,
        q: '季度',
      }).map((i) => i.id),
    ).toEqual(['g3-1'])
  })

  it('动作能力表按来源计算，G3 不出现 Magpie 动作', () => {
    expect(unifiedArtifactActions({ source: 'g3', kind: 'html_report', hasSession: true })).toEqual(
      ['preview', 'download', 'view_session'],
    )
    expect(unifiedArtifactActions({ source: 'g3', kind: 'video_ref' })).toEqual([])
    const magpie = unifiedArtifactActions({
      source: 'magpie',
      kind: 'web',
      shared_url: '/a/m-1@1/',
    })
    expect(magpie).toContain('copy_share_link')
    expect(magpie).toContain('unshare')
    expect(magpie).not.toContain('download')
  })

  it('URL 只放行站内相对地址与 http(s) 分享链接', () => {
    expect(safeArtifactHref('/a/m-1@1/')).toBe('/a/m-1@1/')
    expect(safeArtifactHref('javascript:alert(1)')).toBeUndefined()
    expect(safeArtifactHref('https://evil.example/x')).toBeUndefined()
    expect(artifactShareHref({ shared_url: 'https://aizhs.top/a/x' })).toBe('https://aizhs.top/a/x')
    expect(artifactShareHref({ shared_url: 'javascript:alert(1)' })).toBeUndefined()
  })

  it('五语文案键齐全且管理员归属文案不回落键名', () => {
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      expect(unifiedArtifactText(locale, 'ownerTransfer')).not.toBe('ownerTransfer')
      expect(unifiedArtifactText(locale, 'ownerSaved', { owner: 'u-1' })).toContain('u-1')
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
