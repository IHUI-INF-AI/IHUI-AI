import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
const names = ['community', 'homework', 'maps', 'materials', 'recorded', 'remind']
const tables: Record<string, string> = { community: 'CommunityTable.tsx', homework: 'HomeworkTable.tsx', maps: 'MapsTable.tsx', materials: 'MaterialsTable.tsx', recorded: 'RecordedTable.tsx', remind: 'LearnRemindTable.tsx' }
describe('教育后台学习模块移除废弃端点分支守护', () => {
  it('六个学习页面不再以接口不存在为特殊分支', () => {
    for (const name of names) {
      const dir = `apps/web/app/(main)/admin/edu/learn/${name}`
      for (const file of ['page.tsx', tables[name]]) {
        const s = read(`${dir}/${file}`)
        expect(s, file).not.toContain('noEndpoint')
        expect(s, file).not.toContain('isNotFound')
        expect(s, file).not.toContain('endpointNotConfigured')
        if (file !== 'page.tsx') expect(s, file).toContain("retryLabel={t('retry')}")
      }
      for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
        const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
        const ns = m.admin.edu.learn[name]
        expect(ns.retry, `${name}:${lang}`).toBeTruthy()
        expect(ns.noEndpoint, `${name}:${lang}`).toBeUndefined()
        expect(ns.endpointNotConfigured, `${name}:${lang}`).toBeUndefined()
      }
    }
  })
  it('错误判断只依据真实请求错误，且错误态保留重试', () => {
    for (const name of names) {
      const dir = `apps/web/app/(main)/admin/edu/learn/${name}`
      const table = read(`${dir}/${tables[name]}`)
      expect(table).toContain('<ErrorState')
      expect(table).toContain('onRetry={onRetry}')
    }
  })
})
