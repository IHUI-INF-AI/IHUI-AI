import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台下拉选项全量加载单一来源守护', () => {
  it('课程章节与证书管理复用统一分页选项加载器', () => {
    const chapters = read('apps/web/app/(main)/admin/edu/course/chapters/page.tsx')
    const certificate = read('apps/web/app/(main)/admin/edu/certificate/page.tsx')
    const payment = read('apps/web/app/(main)/admin/edu/finance/PaymentRecordDialog.tsx')
    const edu = read('apps/web/src/lib/edu.ts')
    expect(chapters).toContain('fetchAllLearnLessons<Lesson>()')
    expect(certificate).toContain('fetchAllCertTemplates<Template>()')
    expect(payment).toContain('fetchAllStudentRoster<RosterEnrollment>()')
    expect(edu).toContain('export async function fetchAllCertTemplates')
    expect(edu).toContain('export async function fetchAllStudentRoster')
    for (const s of [chapters, certificate, payment]) {
      expect(s).not.toContain('for (let page = 1; page <= 50; page++)')
    }
  })
})

describe('教育后台学期与班级下拉全量加载守护', () => {
  it('班级页与排课页复用统一全量选项助手，不再只取首百条', () => {
    const lib = read('apps/web/src/lib/edu.ts')
    expect(lib).toContain('export async function fetchAllTerms')
    expect(lib).toContain('export async function fetchAllClasses')
    const classPage = read('apps/web/app/(main)/admin/edu/class/page.tsx')
    const schedulePage = read('apps/web/app/(main)/admin/edu/class/schedule/page.tsx')
    expect(classPage).toContain('fetchAllTerms<TermOption>()')
    expect(classPage).not.toContain('/api/edu-ai-management/term?page=1&pageSize=100')
    expect(schedulePage).toContain('fetchAllClasses<ClassOption>()')
    expect(schedulePage).not.toContain('/api/admin/edu/classes?page=1&pageSize=100')
  })
})
