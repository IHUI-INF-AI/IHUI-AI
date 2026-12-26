// @vitest-environment node

import { describe, expect, it } from 'vitest'
import * as fs from 'node:fs'
import * as path from 'node:path'

const root = path.resolve(__dirname, '../..')
const page = fs.readFileSync(path.join(root, 'app/(main)/registry/page.tsx'), 'utf8')
const hook = fs.readFileSync(path.join(root, 'src/hooks/use-registry.ts'), 'utf8')

describe('RegistryPage 资源更新中心可用性守卫', () => {
  it('列表分页、失败重试与操作失败提示已接入', () => {
    expect(hook).toContain('export const REGISTRY_PAGE_SIZE = 24')
    expect(hook).toContain('pageSize: REGISTRY_PAGE_SIZE')
    expect(hook).toContain('requestSeq')
    expect(page).toContain("tc('retry')")
    expect(page).toContain("tc('prevPage')")
    expect(page).toContain("tc('nextPage')")
    expect(page).toContain("tc('pageOf'")
    expect(page).toContain('setPage(1)')
    expect(page).toContain('aria-pressed')
    expect(page).toContain('syncLogs.error')
    expect(page).toContain('refreshSyncLogs')
  })
})