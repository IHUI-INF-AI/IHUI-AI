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

const learnDir = 'apps/web/app/(main)/admin/edu/learn'

describe('教育后台学习课程管理契约守护', () => {
  it('课程表单字段对齐后端真实列，不再发送被丢弃的介绍/图片/分类 ID 字段', () => {
    const types = readRepo(`${learnDir}/types.ts`)
    const page = readRepo(`${learnDir}/page.tsx`)
    const dialog = readRepo(`${learnDir}/LearnDialog.tsx`)
    const helpers = readRepo(`${learnDir}/helpers.ts`)
    expect(types).toContain('coverImage: string | null')
    expect(types).toContain('difficulty: string | null')
    expect(types).toContain('originalPrice: string | null')
    expect(types).not.toContain('introduction')
    expect(types).not.toContain('cidList')
    expect(types).not.toContain('image: string')
    expect(page).toContain('coverImage: form.coverImage.trim() || null')
    expect(page).toContain('difficulty: form.difficulty || null')
    expect(page).toContain('originalPrice: form.originalPrice.trim() || null')
    expect(page).not.toContain('introduction: form.introduction')
    expect(page).not.toContain('cidList: form.cidList')
    expect(dialog).toContain('form.coverImage')
    expect(dialog).toContain('form.difficulty')
    expect(dialog).toContain('form.originalPrice')
    expect(dialog).not.toContain('LazyRichTextEditor')
    expect(helpers).toContain('coverImage: l.coverImage ??')
    expect(helpers).not.toContain('cidList')
  })

  it('课程列表失败展示错误态并可重试，分页不越界且自动回正', () => {
    const page = readRepo(`${learnDir}/page.tsx`)
    const table = readRepo(`${learnDir}/LearnTable.tsx`)
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(table).toContain('ErrorState')
    expect(table).toContain('toUserFriendlyMessage(error)')
    expect(table).not.toContain('errorState=')
  })

  it('课程表单校验价格、原价与排序并拦截非法输入', () => {
    const page = readRepo(`${learnDir}/page.tsx`)
    expect(page).toContain("t('priceInvalid')")
    expect(page).toContain("t('originalPriceInvalid')")
    expect(page).toContain("t('sortInvalid')")
    expect(page).toContain('/^\\d+(\\.\\d{1,2})?$/')
  })

  it('五语课程词条补齐难度、原价与校验提示', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { learn: { index: Record<string, string> } } }
      }
      const t = messages.admin.edu.learn.index
      for (const k of [
        'labelDifficulty',
        'difficultyNone',
        'difficultyBeginner',
        'difficultyIntermediate',
        'difficultyAdvanced',
        'labelOriginalPrice',
        'priceInvalid',
        'originalPriceInvalid',
        'sortInvalid',
        'loadFailed',
      ]) {
        expect(t[k], `${lang}:${k}`).toBeTruthy()
      }
    }
  })
})
