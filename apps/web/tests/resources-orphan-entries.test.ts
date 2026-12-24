// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 资源中心孤岛页入口回归锁（2026-12-24 页面体检 9.18）：
// /resources/affiliates（推荐 AI 工具）与 /resources/edit（新建/编辑资源）此前全站零入口；
// 现要求资源列表/详情必须提供可达入口，且所依赖文案在五种语言均非空。
// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const REPO = join(here, '../../..')
const APP = join(REPO, 'apps/web/app/(main)')

describe('资源中心孤岛页入口', () => {
  it('推荐工具页与资源编辑页真实存在', () => {
    expect(existsSync(join(APP, 'resources/affiliates/page.tsx'))).toBe(true)
    expect(existsSync(join(APP, 'resources/edit/page.tsx'))).toBe(true)
  })

  it('资源列表提供推荐工具入口与管理员发布入口，详情提供管理员编辑入口', () => {
    const list = readFileSync(join(APP, 'resources/page.tsx'), 'utf8')
    expect(list).toContain('href="/resources/affiliates"')
    expect(list).toContain('href="/resources/edit"')
    // 2026-12-24 页面体检 9.22：入口按钮此前误用 resources.affiliates(联盟营销)，
    // 与页面真实标题「推荐 AI 工具」不一致；现改用页面同一词条 affiliates.heroTitle。
    expect(list).toContain("tAffiliates('heroTitle')")
    const detail = readFileSync(join(APP, 'resources/[id]/PageClient.tsx'), 'utf8')
    expect(detail).toContain('/resources/edit?id=')
  })

  it('入口文案在五种语言均非空', () => {
    const missing: string[] = []
    for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const json = JSON.parse(
        readFileSync(join(REPO, 'packages/i18n/messages/web', `${loc}.json`), 'utf8'),
      ) as {
        resources?: { affiliates?: string; edit?: string }
        resourcesEditPage?: { createTitle?: string }
      }
      const shared = JSON.parse(
        readFileSync(join(REPO, 'packages/i18n/messages/shared', `${loc}.json`), 'utf8'),
      ) as { affiliates?: { heroTitle?: string } }
      if (!shared.affiliates?.heroTitle?.trim()) missing.push(`${loc} affiliates.heroTitle`)
      if (!json.resources?.edit?.trim()) missing.push(`${loc} resources.edit`)
      if (!json.resourcesEditPage?.createTitle?.trim()) {
        missing.push(`${loc} resourcesEditPage.createTitle`)
      }
    }
    expect(missing).toEqual([])
  })

  // 2026-12-24 页面体检 9.20：非管理员直接访问编辑页时此前仍显示完整表单，填完保存才知无权限。
  it('资源编辑页对非管理员先给无权限提示，不再展示保存必失败的表单', () => {
    const edit = readFileSync(join(APP, 'resources/edit/PageClient.tsx'), 'utf8')
    expect(edit).toContain('useAuthBootstrap')
    expect(edit).toContain('const isAdmin = (user?.roleId ?? 0) >= 1')
    expect(edit).toContain("tf('title')")
    expect(edit).toContain("tf('description')")
    expect(edit).toContain("t('backToList')")
    expect(edit).toContain('enabled: isAdmin')
  })

  it('无权限提示文案在五种语言均非空', () => {
    const missing: string[] = []
    for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const json = JSON.parse(
        readFileSync(join(REPO, 'packages/i18n/messages/web', `${loc}.json`), 'utf8'),
      ) as { forbidden?: { title?: string; description?: string } }
      if (!json.forbidden?.title?.trim()) missing.push(`${loc} forbidden.title`)
      if (!json.forbidden?.description?.trim()) missing.push(`${loc} forbidden.description`)
    }
    expect(missing).toEqual([])
  })
})