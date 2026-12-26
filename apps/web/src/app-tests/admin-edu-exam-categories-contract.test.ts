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

const dir = 'apps/web/app/(main)/admin/edu/exam/categories'

describe('教育后台考试分类管理接口对齐守护', () => {
  it('列表加载失败展示统一错误态并可重试，不再自动重复请求', () => {
    const page = readRepo(`${dir}/page.tsx`)
    const table = readRepo(`${dir}/CategoriesTable.tsx`)
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(table).toContain('ErrorState')
    expect(table).toContain(`t('loadFailed')`)
    expect(table).toContain('toUserFriendlyMessage(error)')
  })

  it('保存前校验排序为非负整数，不再静默回退为 0 或提交负数', () => {
    const page = readRepo(`${dir}/page.tsx`)
    expect(page).toContain(`t('sortInvalid')`)
    expect(page).toContain('Number.isInteger(sort)')
    expect(page).not.toContain('Number(form.sort) || 0')
    expect(page).toContain('sort: Number(form.sort)')
    expect(page).toContain('saveMut.mutate()')
    expect(page).toContain('e.preventDefault()')
  })

  it('后端创建与更新分类时校验上级分类真实存在', () => {
    const api = readRepo('apps/api/src/routes/exam.ts')
    expect(api).toContain("error(400, '上级分类不存在')")
    expect(api).toContain('if (parsed.data.pid && !allCategories.some((c) => c.id === parsed.data.pid))')
  })

  it('后端更新分类时拒绝选择自身或自身的下级分类作为上级，避免形成循环', () => {
    const api = readRepo('apps/api/src/routes/exam.ts')
    expect(api).toContain("error(400, '上级分类不能选择自身')")
    expect(api).toContain("error(400, '上级分类不能选择自身的下级分类')")
    expect(api).toContain('while (cursor && !visited.has(cursor.id))')
    expect(api).toContain('if (cursor.pid === idParsed.data.id)')
  })

  it('五语词库补齐考试分类加载失败与排序校验词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { exam: { categories: Record<string, string> } } }
      }
      const c = messages.admin.edu.exam.categories
      expect(c.loadFailed, `${lang}.loadFailed`).toBeTruthy()
      expect(c.sortInvalid, `${lang}.sortInvalid`).toBeTruthy()
      expect(c.nameRequired, `${lang}.nameRequired`).toBeTruthy()
    }
  })
})
