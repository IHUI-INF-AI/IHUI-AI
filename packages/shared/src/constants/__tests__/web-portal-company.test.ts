// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  WEB_PORTAL_SECTIONS,
  buildWebPortalUrl,
  type WebPortalEntry,
} from '../web-portal'

/** as const 的异构分区元组无法被 flatMap 自动收窄，测试侧统一收敛为条目数组。 */
function allEntries(): WebPortalEntry[] {
  const sections = WEB_PORTAL_SECTIONS as unknown as readonly {
    entries: readonly WebPortalEntry[]
  }[]
  return sections.flatMap((section) => section.entries)
}

describe('WebView 门户:OPC 公司入口', () => {
  it('门户首位是 OPC 公司，落到 Web /company', () => {
    const company = WEB_PORTAL_SECTIONS[0]
    expect(company?.titleKey).toBe('webViewPortal.sections.company')
    expect(company?.fallbackLabel).toBe('OPC 公司')
    expect(company?.entries).toHaveLength(1)
    expect(company?.entries[0]?.path).toBe('/company')
    expect(company?.entries[0]?.fallbackLabel).toBe('我的公司')
  })

  it('门户 key 全局唯一，不复制第二份入口', () => {
    const keys = WEB_PORTAL_SECTIONS.flatMap((section) => section.entries.map((entry) => entry.key))
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('WebView 门户:URL 拼接不再因缺少前导斜杠拼坏', () => {
  const company = allEntries()[0]!

  it('绝对 path 原样拼在底座后', () => {
    expect(buildWebPortalUrl('https://aizhs.top', company)).toBe('https://aizhs.top/company')
  })

  it('相对 path 自动补前导斜杠，底座尾斜杠不产生双斜杠', () => {
    expect(buildWebPortalUrl('https://aizhs.top/', { ...company, path: 'plugins' })).toBe(
      'https://aizhs.top/plugins',
    )
  })

  it('所有门户条目都是同源合法 URL（含历史相对写法）', () => {
    for (const entry of allEntries()) {
      const url = buildWebPortalUrl('https://aizhs.top', entry)
      expect(url.startsWith('https://aizhs.top/'), `${entry.key} -> ${url}`).toBe(true)
      expect(url, `${entry.key} 出现双斜杠`).not.toContain('aizhs.top//')
    }
  })

  it('技能市场只登记一个入口，落到规范页 /skills/market，不再走旧根页', () => {
    const matches = allEntries().filter((item) => item.path.replace(/^\/+/, '') === 'skills/market')
    expect(matches).toHaveLength(1)
    expect(matches[0]?.key).toBe('skillsMarketHome')
    expect(buildWebPortalUrl('https://aizhs.top', matches[0]!)).toBe('https://aizhs.top/skills/market')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
