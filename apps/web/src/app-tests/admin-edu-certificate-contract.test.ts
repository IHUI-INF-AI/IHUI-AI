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

const dir = 'apps/web/app/(main)/admin/edu/certificate'

describe('教育后台证书管理接口对齐守护', () => {
  it('后端证书搜索覆盖证书编号、标题、获得者姓名与用户昵称，统计查询同步关联用户表', () => {
    const api = readRepo('apps/api/src/db/certificate-queries.ts')
    expect(api).toContain('ilike(certificates.certificateNo, term)')
    expect(api).toContain('ilike(certificates.title, term)')
    expect(api).toContain('ilike(certificates.recipientName, term)')
    expect(api).toContain('ilike(users.nickname, term)')
    expect(api).toContain('import { eq, and, desc, asc, sql, ilike, or }')
    expect(api.split('.leftJoin(users, eq(certificates.userId, users.id))').length - 1).toBeGreaterThanOrEqual(2)
  })

  it('证书列表加载失败展示错误态并可重试，关闭自动重复请求', () => {
    const page = readRepo(`${dir}/page.tsx`)
    const table = readRepo(`${dir}/CertificateTable.tsx`)
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(table).toContain('ErrorState')
    expect(table).toContain(`t('issuedLoadFailed')`)
    expect(table).toContain('toUserFriendlyMessage(error)')
    expect(table).not.toContain('errorState=')
  })

  it('证书列表分页不越界并自动回正', () => {
    const page = readRepo(`${dir}/page.tsx`)
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })

  it('搜索框提示与后端检索字段一致', () => {
    expect(readRepo(`${dir}/CertificateFilter.tsx`)).toContain(`t('searchPlaceholder')`)
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { certificate: Record<string, string> } }
      }
      expect(messages.admin.edu.certificate.searchPlaceholder, lang).toMatch(
        /编号|編號|number|番号|번호/,
      )
    }
  })

  it('证书管理保留有效状态切换、删除与颁发功能入口', () => {
    const page = readRepo(`${dir}/page.tsx`)
    const table = readRepo(`${dir}/CertificateTable.tsx`)
    expect(page).toContain('/status')
    expect(page).toContain('CertificateDialog')
    expect(table).toContain('onStatusChange')
    expect(table).toContain('onDelete')
    expect(table).toContain('formatDateOnly')
  })
})
