import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台已发证书页可用性守护', () => {
  it('来源统计按全量口径查询，不再统计当前页', () => {
    const page = read('apps/web/app/(main)/admin/edu/certificate/issued/page.tsx')
    expect(page).toContain("'source-counts'")
    expect(page).toContain('pageSize: 1, search: debounced')
    expect(page).not.toContain("rows.filter((r) => r.source === 'exam')")
    expect(page).toContain('sourceCounts?.exam')
  })
  it('关闭自动重试、错误文案缩进规范并限制越界页码', () => {
    const page = read('apps/web/app/(main)/admin/edu/certificate/issued/page.tsx')
    expect(page).toContain('retry: false')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain("retryLabel={t('retry')}")
  })
  it('后端证书列表支持按来源筛选，来源统计加载失败不冒充 0', () => {
    const route = read('apps/api/src/routes/certificate.ts')
    const queries = read('apps/api/src/db/certificate-queries.ts')
    const page = read('apps/web/app/(main)/admin/edu/certificate/issued/page.tsx')
    const certificatesSchema = route.match(/const certificatesQuerySchema = z\.object\(\{([\s\S]*?)\n\}\)/)?.[1] ?? ''
    expect(certificatesSchema).toContain('source: z.string().max(20).optional()')
    const templatesSchema = route.match(/const templatesQuerySchema = z\.object\(\{([\s\S]*?)\n\}\)/)?.[1] ?? ''
    expect(templatesSchema).not.toContain('source:')
    expect(route).toContain('findCertificates(parsed.data)')
    expect(queries).toContain('eq(certificates.source, opts.source)')
    expect(page).toContain('isError: countsError')
    expect(page).toContain("countsLoading ? '…' : countsError ? '—' : bySource.exam")
  })
})
