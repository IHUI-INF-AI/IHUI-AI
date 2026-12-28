import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台班级排课可用性守护', () => {
  it('开始与结束时间转换为 ISO 再提交，避免服务端时区偏差', () => {
    const page = read('apps/web/app/(main)/admin/edu/class/schedule/page.tsx')
    expect(page).toContain('startTime: new Date(form.startTime).toISOString()')
    expect(page).toContain("endTime: form.endTime ? new Date(form.endTime).toISOString() : undefined")
  })
  it('非法开始时间在提交前被拦截', () => {
    const page = read('apps/web/app/(main)/admin/edu/class/schedule/page.tsx')
    expect(page).toContain("if (Number.isNaN(start.getTime())) return setErr(t('startTimeRequired'))")
  })
})
