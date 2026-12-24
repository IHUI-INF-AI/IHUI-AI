// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 发布中台统一页签回归锁（2026-12-24 页面体检整改 · 第 6 批 G6 第一步：页签互通）
// 钉住三件事：① 每个页签地址都有真实 page.tsx；② 每个 labelKey 在五种语言的 publish.tabs 都有非空译文；
// ③ href 不重复（同一条页签条里两项指同一页会让用户分不清）。
// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const REPO = join(here, '../../../../../..')
const APP = join(REPO, 'apps/web/app/(main)')

const src = readFileSync(join(APP, 'publish/publish-tabs.ts'), 'utf8')
const hrefs = [...src.matchAll(/href:\s*'([^']+)'/g)].map((m) => String(m[1] ?? ''))
const labelKeys = [...src.matchAll(/labelKey:\s*'([^']+)'/g)].map((m) => String(m[1] ?? ''))

describe('发布中台统一页签', () => {
  it('每个页签地址都有对应的 page.tsx，且 href 不重复', () => {
    expect(hrefs.length).toBeGreaterThanOrEqual(12)
    const missing = hrefs.filter((href) => !existsSync(join(APP, href.slice(1), 'page.tsx')))
    expect(missing).toEqual([])
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })

  it('每个页签的 labelKey 在五种语言的 publish.tabs 都有非空译文', () => {
    expect(labelKeys.length).toBe(hrefs.length)
    const missing: string[] = []
    for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const json = JSON.parse(
        readFileSync(join(REPO, 'packages/i18n/messages/web', `${loc}.json`), 'utf8'),
      ) as { publish?: { tabs?: Record<string, string> } }
      for (const key of labelKeys) {
        const value = json.publish?.tabs?.[key]
        if (typeof value !== 'string' || !value.trim()) missing.push(`${loc} ${key}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('发布账号池、口播、公众号、短剧四页已进入页签条（防回退）', () => {
    for (const href of ['/publish/account-pool', '/publish/koubo', '/publish/wechat', '/drama']) {
      expect(hrefs).toContain(href)
    }
  })

  it('发布中台根地址有总览页且与页签共用 PUBLISH_TABS 单一真相源', () => {
    const page = readFileSync(join(APP, 'publish/page.tsx'), 'utf8')
    expect(page).toContain("from './publish-tabs'")
    expect(page).toContain('PUBLISH_TABS')
    expect(page).toContain('PUBLISH_TAB_KEY')
  })

  it('根地址总览页隐藏页签条，避免同一组入口重复出现', () => {
    const bar = readFileSync(join(APP, 'publish/PublishTabBar.tsx'), 'utf8')
    expect(bar).toContain("stripLocalePrefix(pathname) === '/publish'")
    expect(bar).toMatch(/return null/)
  })

  it('发布布局、自媒体布局与短剧页共用同一条页签条（防回退：点进短剧后页签条不能消失）', () => {
    const bar = readFileSync(join(APP, 'publish/PublishTabBar.tsx'), 'utf8')
    expect(bar).toContain("from './publish-tabs'")
    expect(bar).toContain('PUBLISH_TABS')
    for (const rel of ['publish/layout.tsx', 'drama/page.tsx']) {
      const src = readFileSync(join(APP, rel), 'utf8')
      expect(src, rel).toContain('PublishTabBar')
      expect(src, rel).toMatch(/<PublishTabBar[\s/>]/)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
