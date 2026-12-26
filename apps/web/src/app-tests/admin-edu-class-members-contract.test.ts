// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('教育后台班级成员契约守护', () => {
  it('成员列表读取真实昵称和邮箱，不再依赖不存在的 userName 字段', () => {
    const types = read('apps/web/app/(main)/admin/edu/class/members/types.ts')
    const table = read('apps/web/app/(main)/admin/edu/class/members/MemberTable.tsx')
    expect(types).toContain('userNickname: string | null')
    expect(types).toContain('userEmail: string | null')
    expect(types).not.toContain('userName:')
    expect(table).toContain('m.userNickname ?? m.userEmail')
    expect(table).not.toContain('m.userName')
  })

  it('后端班级成员列表支持分页并校验班级 UUID，移除成员限定所属班级', () => {
    const api = read('apps/api/src/routes/admin-extended/edu-routes.ts')
    const admin = read('apps/api/src/routes/admin.ts')
    expect(admin).toContain('.limit(pageSize)')
    expect(admin).toContain('.offset((page - 1) * pageSize)')
    expect(admin).toContain("z.uuid({ error: '无效的班级 ID' })")
    expect(admin).toContain('page,\n          pageSize,')
    expect(api).toContain("'/admin/edu/classes/:classId/members/:id'")
    expect(api).toContain('classId: z.uuid(), id: z.uuid()')
    expect(api).toContain('and(eq(eduClassesMembers.classId, classId), eq(eduClassesMembers.id, memberId))')
  })

  it('新增成员支持角色选择并校验 UUID，列表失败可重试且分页不越界', () => {
    const page = read('apps/web/app/(main)/admin/edu/class/members/page.tsx')
    const dialog = read('apps/web/app/(main)/admin/edu/class/members/MemberDialog.tsx')
    const table = read('apps/web/app/(main)/admin/edu/class/members/MemberTable.tsx')
    const helpers = read('apps/web/app/(main)/admin/edu/class/members/helpers.ts')
    expect(helpers).toContain("role: 'student'")
    expect(page).toContain('role: form.role')
    expect(page).toContain("t('userIdInvalid')")
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain("new URLSearchParams(window.location.search).get('classId')")
    expect(dialog).toContain('roleAssistant')
    expect(dialog).toContain('value="assistant"')
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
  })

  it('班级列表直接提供成员入口，五语补齐成员词条', () => {
    const classTable = read('apps/web/app/(main)/admin/edu/class/EduClassTable.tsx')
    expect(classTable).toContain('/admin/edu/class/members?classId=')
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { eduClassMembers: Record<string, string>; edu: { class: Record<string, string> } }
      }
      for (const k of ['labelRole', 'roleAssistant', 'loadFailed', 'userIdInvalid']) {
        expect(m.admin.eduClassMembers[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(m.admin.edu.class.members, `${lang}:members`).toBeTruthy()
    }
  })
})
