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

describe('教育后台课程管理/章节/回收站接口对齐守护', () => {
  it('Web 章节页只走后台章节接口，不再调用公开课程详情', () => {
    const page = readRepo('apps/web/app/(main)/admin/edu/course/chapters/page.tsx')
    expect(page).toContain('/api/admin/learn/lessons/${lessonId}/chapters')
    expect(page).not.toContain('/api/learn/lessons/')
  })

  it('Web 章节展开时按后台小节接口加载并支持小节增删改', () => {
    const list = readRepo('apps/web/app/(main)/admin/edu/course/chapters/ChapterList.tsx')
    const page = readRepo('apps/web/app/(main)/admin/edu/course/chapters/page.tsx')
    expect(list).toContain('/chapters/${chapterId}/sections')
    expect(readRepo('apps/web/app/(main)/admin/edu/course/chapters/useSectionCrud.ts')).toContain('/sections')
    expect(page).toContain('SectionDialog')
  })

  it('RN 章节屏同样使用后台章节接口，不再触发公开接口浏览量并支持草稿课程', () => {
    const rn = readRepo('apps/mobile-rn/src/components/AdminEducationPages.tsx')
    expect(rn).toContain('/api/admin/learn/lessons/${encodeURIComponent(lid)}/chapters')
    expect(rn).not.toContain('/api/learn/lessons/${encodeURIComponent(lid)}`')
  })

  it('课程回收站走 zhs_course 真实接口，不再调用会误删 lessons 的旧接口', () => {
    const trash = readRepo('apps/web/app/(main)/admin/edu/course/trash/page.tsx')
    expect(trash).toContain("const API = '/api/admin/zhs-legacy/courses'")
    expect(trash).toContain("status: 'trash'")
    expect(trash).toContain('/restore')
    expect(trash).toContain('/purge')
    expect(trash).not.toContain('/api/admin/courses')
  })

  it('后端课程回收站按 is_del 过滤，并提供恢复与彻底删除端点', () => {
    const api = readRepo('apps/api/src/routes/zhs-legacy.ts')
    expect(api).toContain("status === 'trash' ? 1 : 0")
    expect(api).toContain("fastify.post('/courses/:id/restore'")
    expect(api).toContain("fastify.delete('/courses/:id/purge'")
  })

  it('课程导出列标题使用真实扁平语言键', () => {
    const helpers = readRepo('apps/web/app/(main)/admin/edu/course/helpers.ts')
    expect(helpers).not.toMatch(/title: 'col\./)
    expect(helpers).toContain("title: 'colAudit'")
  })
})