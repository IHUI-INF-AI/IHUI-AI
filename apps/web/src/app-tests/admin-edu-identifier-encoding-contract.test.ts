import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
const files = ["apps/web/app/(main)/admin/edu/certificate/page.tsx","apps/web/app/(main)/admin/edu/certificate/templates/page.tsx","apps/web/app/(main)/admin/edu/class/page.tsx","apps/web/app/(main)/admin/edu/class/schedule/page.tsx","apps/web/app/(main)/admin/edu/course/categories/page.tsx","apps/web/app/(main)/admin/edu/course/chapters/page.tsx","apps/web/app/(main)/admin/edu/course/page.tsx","apps/web/app/(main)/admin/edu/course/pay/page.tsx","apps/web/app/(main)/admin/edu/course/trash/page.tsx","apps/web/app/(main)/admin/edu/exam/page.tsx","apps/web/app/(main)/admin/edu/finance/invoices/page.tsx","apps/web/app/(main)/admin/edu/finance/page.tsx","apps/web/app/(main)/admin/edu/learn/community/page.tsx","apps/web/app/(main)/admin/edu/learn/homework/page.tsx","apps/web/app/(main)/admin/edu/learn/maps/page.tsx","apps/web/app/(main)/admin/edu/learn/materials/page.tsx","apps/web/app/(main)/admin/edu/learn/page.tsx","apps/web/app/(main)/admin/edu/learn/recorded/page.tsx","apps/web/app/(main)/admin/edu/learn/remind/page.tsx","apps/web/app/(main)/admin/edu/learn/topics/page.tsx","apps/web/app/(main)/admin/edu/student/levels/page.tsx","apps/web/app/(main)/admin/edu/student/page.tsx","apps/web/app/(main)/admin/edu/teacher/page.tsx"]
describe('教育后台接口标识编码守护', () => {
  it('全部整改页面不再出现未编码的记录标识拼接', () => {
    for (const rel of files) {
      const s = read(rel)
      expect(s, rel).toContain('encodeURIComponent(')
    }
  })
  it('批量删除接口逐个编码后仍保持逗号分隔', () => {
    const s = read('apps/web/app/(main)/admin/edu/finance/page.tsx')
    expect(s).toContain("ids.map(encodeURIComponent).join(',')")
  })
})
