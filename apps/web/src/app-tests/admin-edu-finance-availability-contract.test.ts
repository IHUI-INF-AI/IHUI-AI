import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台财务支付日志可用性守护', () => {
  it('列表失败可重试并关闭自动重试，删除后清理已选勾选', () => {
    const page = read('apps/web/app/(main)/admin/edu/finance/page.tsx')
    const table = read('apps/web/app/(main)/admin/edu/finance/PayLogTable.tsx')
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain("setIds((prev) => prev.filter((x) => x !== String(id)))")
    expect(table).toContain('ErrorState')
    expect(table).toContain("retryLabel={t('retry')}")
  })
  it('页码越界自动回退到末页', () => {
    const page = read('apps/web/app/(main)/admin/edu/finance/page.tsx')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })
})
