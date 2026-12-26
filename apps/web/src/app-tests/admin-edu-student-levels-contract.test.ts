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

const lvDir = 'apps/web/app/(main)/admin/edu/student/levels'
const certDir = 'apps/web/app/(main)/admin/edu/certificate/templates'

describe('教育后台学员等级与证书模板页守护', () => {
  it('会员等级管理提供 GET 列表接口并校验成长值、折扣与排序范围', () => {
    const route = readRepo('apps/api/src/routes/admin-extended/member-level-routes.ts')
    expect(route).toContain("server.get('/admin/member-levels'")
    expect(route).toContain('findMemberLevels()')
    expect(route).toContain('growthValue: z.number().int().min(0).optional()')
    expect(route).toContain('sort: z.number().int().min(0).optional()')
    expect(route).toContain('折扣需为 0-1 之间的数值')
  })

  it('学员等级页字段对齐后端真实列并提交字符串折扣', () => {
    const types = readRepo(`${lvDir}/types.ts`)
    const helpers = readRepo(`${lvDir}/helpers.ts`)
    const page = readRepo(`${lvDir}/page.tsx`)
    const dialog = readRepo(`${lvDir}/LevelDialog.tsx`)
    expect(types).toContain('growthValue: number')
    expect(types).toContain('discount: string')
    expect(types).not.toContain('minScore')
    expect(types).not.toContain('maxScore')
    expect(helpers).toContain("growthValue: '0'")
    expect(helpers).toContain("sort: '0'")
    expect(page).toContain('growthValue: Number(form.growthValue)')
    expect(page).toContain('discount: form.discount.trim()')
    expect(page).toContain('sort: Number(form.sort)')
    expect(page).toContain("t('growthInvalid')")
    expect(page).toContain("t('sortInvalid')")
    expect(page).toContain("t('discountInvalid')")
    expect(dialog).toContain('form.sort')
    expect(dialog).toContain('form.growthValue')
    expect(dialog).not.toContain('form.maxScore')
  })

  it('学员等级列表失败展示统一错误态并支持重试，不再用 404 当空态', () => {
    const page = readRepo(`${lvDir}/page.tsx`)
    const table = readRepo(`${lvDir}/LevelTable.tsx`)
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(table).toContain('ErrorState')
    expect(table).toContain('toUserFriendlyMessage(error)')
    expect(table).not.toContain('isNotFound')
    expect(table).not.toContain('noEndpoint')
  })

  it('证书模板列表关闭自动重复请求且分页不越界回正', () => {
    const page = readRepo(`${certDir}/page.tsx`)
    expect(page).toContain('retry: false')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('onRetry={() => void refetch()}')
  })

  it('五语学员等级文案已改为成长值/排序语义并含校验提示', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { student: { levels: Record<string, string> } } }
      }
      const s = messages.admin.edu.student.levels
      expect(s.growthInvalid, lang).toBeTruthy()
      expect(s.sortInvalid, lang).toBeTruthy()
      expect(s.discountInvalid, lang).toBeTruthy()
      expect(s.loadFailed, lang).toBeTruthy()
    }
  })
})
