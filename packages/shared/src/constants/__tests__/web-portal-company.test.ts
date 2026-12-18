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
  it('门户首位是 OPC 公司,条目已清退(存量清零后只许保持 0)', () => {
    const company = WEB_PORTAL_SECTIONS[0]
    expect(company?.titleKey).toBe('webViewPortal.sections.company')
    expect(company?.fallbackLabel).toBe('OPC 公司')
    // 2026-12-14 改锁:AGENTS §0c 定案后 WebView 门户存量已清零、之后只许保持 0。
    // 原「1 条 /company」的断言对象已不存在 ⇒ 改成反向锁,任何一条重回门户都会红,
    // 要恢复必须先改本节与 §0c 的口径,不允许悄悄加回来。
    expect(company?.entries).toHaveLength(0)
    expect(allEntries()).toHaveLength(0)
  })

  it('门户 key 全局唯一，不复制第二份入口', () => {
    const keys = WEB_PORTAL_SECTIONS.flatMap((section) => section.entries.map((entry) => entry.key))
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('WebView 门户:URL 拼接不再因缺少前导斜杠拼坏', () => {
  // 条目清单已清零,但纯函数仍要对「将来恢复的条目」成立 ⇒ 用构造条目测,不依赖清单现状。
  const sampleEntry: WebPortalEntry = {
    key: 'company-home',
    titleKey: 'webViewPortal.sections.company',
    path: '/company',
    domain: 'company',
    fallbackLabel: '我的公司',
  }

  it('绝对 path 原样拼在底座后', () => {
    expect(buildWebPortalUrl('https://aizhs.top', sampleEntry)).toBe('https://aizhs.top/company')
  })

  it('相对 path 自动补前导斜杠，底座尾斜杠不产生双斜杠', () => {
    expect(buildWebPortalUrl('https://aizhs.top/', { ...sampleEntry, path: 'plugins' })).toBe(
      'https://aizhs.top/plugins',
    )
    // 2026-12-09 立因的历史坏地址(https://aizhs.topplugins)同形复验
    expect(buildWebPortalUrl('https://aizhs.top', { ...sampleEntry, path: 'skills/market' })).toBe(
      'https://aizhs.top/skills/market',
    )
  })

  it('技能市场不再登记门户入口(已走原生屏),历史 /skills 根页不得回潮', () => {
    const stale = allEntries().filter((item) => {
      const normalized = item.path.replace(/^\/+/, '')
      return normalized === 'skills' || normalized === 'skills/market'
    })
    expect(stale).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
