import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('教育后台班级成员可用性与数据校验守护', () => {
  it('新增成员前校验用户存在并阻止同班级重复添加', () => {
    const api = read('apps/api/src/routes/admin-extended/edu-routes.ts')
    expect(api).toContain("error(404, '用户不存在')")
    expect(api).toContain("error(409, '该用户已在班级中')")
    expect(api).toContain('and(eq(eduClassesMembers.classId, classId), eq(eduClassesMembers.userId, body.userId))')
  })

  it('班级 ID 未通过格式校验时不发请求，地址参数统一编码', () => {
    const page = read('apps/web/app/(main)/admin/edu/class/members/page.tsx')
    const filter = read('apps/web/app/(main)/admin/edu/class/members/MemberFilter.tsx')
    expect(page).toContain('const validClassId = UUID_RE.test(classId)')
    expect(page).toContain('enabled: validClassId')
    expect(page).toContain('canAdd={validClassId}')
    expect(page).toContain('invalidClassId={classId.length > 0 && !validClassId}')
    expect(page).toContain('encodeURIComponent(classId)')
    expect(page).toContain('encodeURIComponent(id)')
    expect(filter).toContain('canAdd: boolean')
    expect(filter).toContain('{canAdd && (')
  })

  it('加入时间按当前语言格式化、缺用户 ID 不崩溃、移除确认带成员名', () => {
    const table = read('apps/web/app/(main)/admin/edu/class/members/MemberTable.tsx')
    const page = read('apps/web/app/(main)/admin/edu/class/members/page.tsx')
    expect(table).toContain("formatLocalDateTime(m.joinedAt, locale)")
    expect(table).toContain('m.userId ? m.userId.slice(0, 8)')
    expect(table).toContain("invalidClassId ? t('invalidClassId') : t('enterClassId')")
    expect(page).toContain("t('confirmRemove', { name })")
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { eduClassMembers: Record<string, string> }
      }
      expect(m.admin.eduClassMembers.confirmRemove, lang).toContain('{name}')
      expect(m.admin.eduClassMembers.invalidClassId, lang).toBeTruthy()
    }
  })
})