import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台表单无障碍名称守护', () => {
  it('筛选输入与下拉均具备可读名称', () => {
    const member = read('apps/web/app/(main)/admin/edu/class/members/MemberFilter.tsx')
    const coursePay = read('apps/web/app/(main)/admin/edu/course/pay/CoursePayFilter.tsx')
    const payLog = read('apps/web/app/(main)/admin/edu/finance/PayLogFilter.tsx')
    expect(member).toContain("aria-label={t('placeholderClassId')}")
    expect(coursePay).toContain("aria-label={t('courseId')}")
    expect(coursePay).toContain("aria-label={t('userUuid')}")
    expect(coursePay).toContain("aria-label={t('statusLabel')}")
    expect(payLog).toContain("aria-label={t('filterPayId')}")
    expect(payLog).toContain("aria-label={t('filterAction')}")
    expect(payLog).toContain("aria-label={t('filterDetail')}")
  })
  it('弹窗表单标签与控件通过 htmlFor/id 关联', () => {
    const payment = read('apps/web/app/(main)/admin/edu/finance/PaymentRecordDialog.tsx')
    for (const id of ['pr-enrollment', 'pr-method', 'pr-remark']) {
      expect(payment).toContain(`htmlFor="${id}"`)
      expect(payment).toContain(`id="${id}"`)
    }
    const recorded = read('apps/web/app/(main)/admin/edu/learn/recorded/RecordedDialog.tsx')
    for (const id of ['v-pay', 'v-status', 'v-audit']) {
      expect(recorded).toContain(`htmlFor="${id}"`)
      expect(recorded).toContain(`id="${id}"`)
    }
    const answer = read('apps/web/app/(main)/admin/edu/answer/online/AnswerInput.tsx')
    expect(answer).toContain("aria-label={t('fillBlankPlaceholder')}")
    expect(answer).toContain("aria-label={t('answerPlaceholder')}")
  })
})
