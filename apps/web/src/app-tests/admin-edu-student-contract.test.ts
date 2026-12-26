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

const dir = 'apps/web/app/(main)/admin/edu/student'

describe('教育后台学员管理接口对齐守护', () => {
  it('用户列表接口接受等级筛选并返回报名数与学习时长聚合字段', () => {
    const route = readRepo('apps/api/src/routes/admin.ts')
    const queries = readRepo('apps/api/src/db/admin-queries.ts')
    expect(route).toContain('level: z.transform(emptyToUndefined).pipe(z.coerce.number().int().min(0).max(3).optional())')
    expect(route).toContain('deptId,\n        level,')
    expect(route).toContain('level: { type: \'integer\', description: \'会员等级筛选(可选 0-3)\' }')
    expect(queries).toContain('if (level !== undefined) conds.push(eq(users.level, level))')
    expect(queries).toContain('const userListFields = {')
    expect(queries).toContain('signupCount: sql<number>')
    expect(queries).toContain('learnHours: sql<number>')
    expect(queries).toContain('userCourseEnrollments.status')
    expect(queries).toContain('userLearnRecords.studyDuration')
  })

  it('创建学员支持等级字段并写入用户表默认值', () => {
    const route = readRepo('apps/api/src/routes/admin.ts')
    const dbQueries = readRepo('apps/api/src/db/queries.ts')
    expect(route).toContain('level: z.number().int().min(0).max(3).optional()')
    expect(route).toContain('level: parsed.data.level,')
    expect(dbQueries).toContain('level?: number')
    expect(dbQueries).toContain('level: data.level ?? 0,')
  })

  it('编辑学员支持手机号邮箱加密维护、防重、禁止改写系统管理员并返回白名单投影', () => {
    const route = readRepo('apps/api/src/routes/admin-extended/user-routes.ts')
    expect(route).toContain('phone: z.string().max(20).nullable().optional()')
    expect(route).toContain('email: z.string().max(255).nullable().optional()')
    expect(route).toContain('encryptUserContact(phone)')
    expect(route).toContain('hashUserContact(\'phone\', norm)')
    expect(route).toContain('ne(users.id, id)')
    expect(route).toContain('系统内置管理员不可修改')
    expect(route).toContain('returning(userResponseColumns)')
    expect(route).toContain('decryptPublicContact(row)')
    expect(route).toContain('...decryptPublicContact(row),')
  })

  it('学员列表错误可重试、分页不越界、统计字段缺失时不出现 NaN', () => {
    const page = readRepo(`${dir}/page.tsx`)
    const table = readRepo(`${dir}/StudentTable.tsx`)
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('(s.signupCount ?? 0)')
    expect(page).toContain('Number(s.learnHours ?? 0)')
    expect(page).not.toContain("'123456'")
    expect(page).toContain('form.password.trim().length < 6')
    expect(page).toContain('t(\'contactRequired\')')
    expect(table).toContain('ErrorState')
    expect(table).toContain('onRetry={onRetry}')
    expect(table).not.toContain('errorState=')
  })

  it('学员等级与状态取值对齐后端 0-3，详情使用聚合详情接口', () => {
    const helpers = readRepo(`${dir}/helpers.ts`)
    const dialog = readRepo(`${dir}/StudentDialog.tsx`)
    const detail = readRepo(`${dir}/detail/PageClient.tsx`)
    expect(helpers).toContain('0: \'normal\'')
    expect(helpers).toContain('3: \'diamond\'')
    expect(helpers).not.toContain('4: \'expert\'')
    expect(helpers).toContain('level: \'0\'')
    expect(dialog).toContain('[0, 1, 2, 3].map')
    expect(detail).toContain('const encodedId = encodeURIComponent(id)')
    expect(detail).toContain('/api/admin/users/${encodedId}/detail')
    expect(detail).toContain('data.signupCount ?? 0')
    expect(detail).toContain('data.learnHours ?? 0')
    expect(detail).toContain('data.examCount ?? 0')
    expect(detail).toContain('data.certCount ?? 0')
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { student: Record<string, unknown> & { level: Record<string, string> } } }
      }
      const s = messages.admin.edu.student
      expect(Object.keys(s.level).sort(), lang).toEqual(['diamond', 'gold', 'normal', 'silver'])
      expect(s.contactRequired, lang).toBeTruthy()
      expect(s.passwordMin, lang).toBeTruthy()
      expect(s.loadFailed, lang).toBeTruthy()
      expect(s.statusPending, lang).toBeTruthy()
      expect(s.statusBanned, lang).toBeTruthy()
    }
  })
})
