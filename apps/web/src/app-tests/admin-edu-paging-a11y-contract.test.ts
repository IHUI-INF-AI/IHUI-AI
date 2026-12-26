import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台分页回退与状态播报补漏守护', () => {
  it('学习记录与两张学习报表页码越界自动回退', () => {
    for (const rel of [
      'apps/web/app/(main)/admin/edu/learn/records/page.tsx',
      'apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx',
      'apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx',
    ]) {
      const s = read(rel)
      expect(s, rel).toContain('const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))')
      expect(s, rel).toContain('if (page > totalPages) setPage(totalPages)')
    }
  })
  it('答题卡兜底、班级成员加载态补状态播报，证书模板错误态格式规范', () => {
    expect(read('apps/web/app/(main)/admin/edu/answer/card/PageClient.tsx')).toContain('role="status"')
    expect(read('apps/web/app/(main)/admin/edu/class/members/MemberTable.tsx')).toContain('role="status"')
    const cert = read('apps/web/app/(main)/admin/edu/certificate/templates/CertTemplateTable.tsx')
    expect(cert).toContain("retryLabel={t('retry')}")
    expect(cert).not.toContain("retryLabel={\n")
  })
})
