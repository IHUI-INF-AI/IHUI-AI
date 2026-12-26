// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import fs from 'node:fs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')

function readRepo(rel: string): string {
  return fs.readFileSync(path.join(repo, rel), 'utf8')
}

const recordsPage = 'apps/web/app/(main)/admin/edu/exam/records/PageClient.tsx'
const rankingPage = 'apps/web/app/(main)/admin/edu/exam/ranking/page.tsx'

describe('教育后台答题记录与成绩排名接口对齐守护', () => {
  it('答题记录展示后端返回的昵称与试卷标题，时间格式化', () => {
    const page = readRepo(recordsPage)
    expect(page).toContain('nickname?: string | null')
    expect(page).toContain('paperTitle?: string | null')
    expect(page).toContain('r.nickname ??')
    expect(page).toContain('r.paperTitle ?? paperMap.get(r.paperId)')
    expect(page).toContain('formatDateTime(r.submittedAt)')
    expect(page).not.toContain('render: (r) => <>{r.userId.slice(0, 8)}…</>')
  })

  it('答题记录接口失败展示错误重试，分页不越界并自动回正', () => {
    const page = readRepo(recordsPage)
    expect(page).toContain('ErrorState')
    expect(page).toContain(`t('loadFailed')`)
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).not.toContain('errorState=')
    expect(page).toContain('retry: false')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })

  it('成绩排名展示昵称并格式化提交时间，未选试卷时提示先选试卷', () => {
    const page = readRepo(rankingPage)
    expect(page).toContain('nickname?: string | null')
    expect(page).toContain('r.nickname ??')
    expect(page).toContain('formatDateTime(r.submittedAt)')
    expect(page).toContain(`t('selectPaperFirst')`)
    expect(page).toContain('!paperId ?')
  })

  it('成绩排名接口失败展示错误重试，分页越界自动回正', () => {
    const page = readRepo(rankingPage)
    expect(page).toContain('ErrorState')
    expect(page).toContain(`t('loadFailed')`)
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).not.toContain('errorState=')
    expect(page).toContain('retry: false')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })

  it('五语词库补齐答题记录与成绩排名加载失败词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { exam: { records: Record<string, string>; ranking: Record<string, string> } } }
      }
      expect(messages.admin.edu.exam.records.loadFailed, `${lang}.records`).toBeTruthy()
      expect(messages.admin.edu.exam.ranking.loadFailed, `${lang}.ranking`).toBeTruthy()
    }
  })
})