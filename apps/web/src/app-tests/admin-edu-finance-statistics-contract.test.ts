import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台财务统计可用性守护', () => {
  it('移除废弃接口不存在分支，失败使用可重试错误态', () => {
    const page = read('apps/web/app/(main)/admin/edu/finance/statistics/page.tsx')
    expect(page).not.toContain('isNotFound')
    expect(page).not.toContain('noEndpoint')
    expect(page).not.toContain('endpointNotConfigured')
    expect(page).toContain('<ErrorState')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain("retryLabel={tc('retry')}")
  })
  it('加载态有状态播报，五语同步替换废弃词条', () => {
    const page = read('apps/web/app/(main)/admin/edu/finance/statistics/page.tsx')
    expect(page).toContain('role="status"')
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      const ns = m.admin.edu.finance.statistics
      expect(ns.retry, lang).toBeTruthy()
      expect(ns.endpointNotConfigured, lang).toBeUndefined()
    }
  })
})
