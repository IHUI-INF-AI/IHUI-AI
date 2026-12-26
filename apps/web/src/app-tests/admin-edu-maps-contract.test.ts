// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')

function readRepo(rel: string): string {
  return fs.readFileSync(path.join(repo, rel), 'utf8')
}

describe('教育后台学习地图管理接口对齐守护', () => {
  it('编辑学习地图不再提交空 topicIds，避免清空已有专题关联', () => {
    const page = readRepo('apps/web/app/(main)/admin/edu/learn/maps/page.tsx')
    expect(page).not.toContain('topicIds')
    expect(page).toContain('isPublished: form.isPublished')
  })

  it('后端创建学习地图接受并写入排序值', () => {
    const api = readRepo('apps/api/src/routes/learn.ts')
    const queries = readRepo('apps/api/src/db/learn-extended-queries.ts')
    const createBlock = api.slice(api.indexOf('const createMapSchema'), api.indexOf('const updateMapSchema'))
    expect(createBlock).toContain('sort: z.number().int().min(0).optional()')
    expect(api).toContain('sort: parsed.data.sort')
    expect(queries).toContain('sort: data.sort')
  })

  it('学习地图表格接口失败展示错误重试，分页不越界', () => {
    const table = readRepo('apps/web/app/(main)/admin/edu/learn/maps/MapsTable.tsx')
    const page = readRepo('apps/web/app/(main)/admin/edu/learn/maps/page.tsx')
    expect(table).toContain('ErrorState')
    expect(table).toContain('onRetry={onRetry}')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
  })

  it('五语词库补齐学习地图加载失败提示', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(
        readRepo(`packages/i18n/messages/web/${lang}.json`),
      ) as { admin: { edu: { learn: { maps: Record<string, string> } } } }
      expect(messages.admin.edu.learn.maps.loadFailed, lang).toBeTruthy()
    }
  })
})
