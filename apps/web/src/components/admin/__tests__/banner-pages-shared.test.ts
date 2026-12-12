import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const PAGE_ROOTS = ['app/(main)/admin/advertise', 'app/(main)/admin/carousel'] as const

describe('广告投放与轮播图共用同一整页组件', () => {
  it.each(PAGE_ROOTS)('%s 只保留薄壳页面', (route) => {
    const dir = join(process.cwd(), route)
    expect(readdirSync(dir)).toEqual(['page.tsx'])

    const source = readFileSync(join(dir, 'page.tsx'), 'utf8')
    expect(source).toContain('BannerAdminPage')
    expect(source).toContain('@/components/admin/banner-admin')
    expect(source).not.toContain('useQuery')
    expect(source).not.toContain('useMutation')
  })

  it('共享组件导出整页能力', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/admin/banner-admin.tsx'), 'utf8')
    expect(source).toContain('export function BannerAdminPage')
  })

  it('旧复制文件没有回流', () => {
    for (const route of PAGE_ROOTS) {
      for (const name of ['helpers.ts', 'types.ts', 'Filter.tsx', 'Table.tsx', 'Dialog.tsx']) {
        expect(existsSync(join(process.cwd(), route, name))).toBe(false)
      }
    }
  })
})
