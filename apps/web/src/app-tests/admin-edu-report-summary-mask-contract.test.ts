import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台报表汇总卡片失败态不冒充零值守护', () => {
  it('课程学习报表与学员学习报表卡片加载中显示省略号、失败显示破折号', () => {
    for (const rel of [
      'apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx',
      'apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx',
    ]) {
      const src = read(rel)
      expect(src).toContain("{isLoading ? '…' : error ? '—' : totalSignups}")
      expect(src).toContain("{isLoading ? '…' : error ? '—' : totalCompleted}")
      expect(src).toContain("{isLoading ? '…' : error ? '—' :")
      expect(src).toContain('avgProgress}%')
    }
  })
})
