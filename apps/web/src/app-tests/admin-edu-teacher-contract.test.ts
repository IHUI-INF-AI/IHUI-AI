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

const teacherDir = 'apps/web/app/(main)/admin/edu/teacher'

describe('教育后台讲师管理全链路守护', () => {
  it('后端提供按 RBAC teacher 角色筛选的讲师列表、详情、增改删接口', () => {
    const route = readRepo('apps/api/src/routes/admin-extended/edu-routes.ts')
    expect(route).toContain("'/admin/edu/teachers'")
    expect(route).toContain("'/admin/edu/teachers/:id'")
    expect(route).toContain("r.name = 'teacher'")
    expect(route).toContain('teacherListQuerySchema')
    expect(route).toContain('decryptPublicContact')
    expect(route).toContain('encryptUserContact')
    expect(route).toContain('hashPassword')
    expect(route).toContain('insert(userRoles)')
    expect(route).toContain('delete(userRoles)')
    expect(route).not.toContain('...decryptPublicContact(created)')
  })

  it('讲师页改走真实讲师接口并提交可落库字段，不再伪造头衔/角色字符串', () => {
    const page = readRepo(`${teacherDir}/page.tsx`)
    const types = readRepo(`${teacherDir}/types.ts`)
    const dialog = readRepo(`${teacherDir}/TeacherDialog.tsx`)
    const table = readRepo(`${teacherDir}/TeacherTable.tsx`)
    expect(page).toContain('/api/admin/edu/teachers')
    expect(page).not.toContain("role: 'teacher'")
    expect(page).toContain('retry: false')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain("t('contactRequired')")
    expect(page).toContain("t('passwordMin')")
    expect(page).toContain('DELETE')
    expect(types).toContain('email: string | null')
    expect(types).toContain('bio: string | null')
    expect(types).not.toContain('title: string')
    expect(types).not.toContain('intro: string')
    expect(dialog).toContain('form.email')
    expect(dialog).toContain('form.password')
    expect(dialog).toContain('form.bio')
    expect(table).toContain('ErrorState')
    expect(table).toContain('Number(tc.rating ?? 0).toFixed(1)')
  })

  it('讲师详情与审核页对接真实接口并正确处理空字段', () => {
    const detail = readRepo(`${teacherDir}/detail/PageClient.tsx`)
    const review = readRepo(`${teacherDir}/review/page.tsx`)
    expect(detail).toContain('const encodedId = encodeURIComponent(id)')
    expect(detail).toContain('/api/admin/edu/teachers/${encodedId}')
    expect(detail).toContain('data.bio')
    expect(detail).not.toContain('data.title')
    expect(detail).not.toContain('data.intro')
    expect(review).toContain("status: 0")
    expect(review).toContain("status: approved ? 1 : 2")
    expect(review).toContain('retry: false')
    expect(review).toContain('ErrorState')
    expect(review).not.toContain('isNotFound')
  })

  it('五语讲师词条补齐邮箱、密码、简介与校验提示', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { teacher: Record<string, string> & { review: Record<string, string> } } }
      }
      const t = messages.admin.edu.teacher
      expect(t.colEmail, lang).toBeTruthy()
      expect(t.fieldEmail, lang).toBeTruthy()
      expect(t.fieldPassword, lang).toBeTruthy()
      expect(t.fieldBio, lang).toBeTruthy()
      expect(t.contactRequired, lang).toBeTruthy()
      expect(t.passwordMin, lang).toBeTruthy()
      expect(t.loadFailed, lang).toBeTruthy()
      expect(t.review.colTitle, lang).toBeTruthy()
    }
  })
})


