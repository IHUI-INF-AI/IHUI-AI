// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守护：官方代办面板必须覆盖服务端全部事项类型。
 *
 * 背景：这个卡片曾被并发同步用陈旧索引整文件回退成 3 类（申报/缴款/证明），
 * 接口还认 14 类，页面上却只剩 3 个入口。这里直接比对两侧源码，
 * 任何一侧被回退都会让测试红掉，不再靠人肉发现。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const webRoot = process.cwd()
const cardPath = resolve(webRoot, 'app/(main)/admin/social-insurance/unit-official-card.tsx')
const apiPath = resolve(webRoot, '../api/src/services/social-insurance-official-job.ts')

function readText(path: string): string {
  return readFileSync(path, 'utf8')
}

function serverJobTypes(): string[] {
  const source = readText(apiPath)
  const block = source.match(/OFFICIAL_JOB_TYPES\s*=\s*\[([\s\S]*?)\]/)
  if (!block?.[1]) throw new Error('没有在服务端找到 OFFICIAL_JOB_TYPES')
  return [...block[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1] as string)
}

describe('官方代办面板事项覆盖', () => {
  const card = readText(cardPath)
  const types = serverJobTypes()

  it('服务端事项清单是 14 类', () => {
    expect(types).toHaveLength(14)
  })

  it('每一种服务端事项都在面板里有按钮文案', () => {
    const missing = types.filter((type) => !new RegExp(`\\b${type}: \\{`).test(card))
    expect(missing).toEqual([])
  })

  it('主卡片与“其他官方事项”两张表合起来正好覆盖全部事项', () => {
    const orderBlock = card.match(/const JOB_ORDER[^=]*=\s*\[([\s\S]*?)\]/)?.[1] ?? ''
    const otherBlock = card.match(/const OTHER_JOB_ORDER[^=]*=\s*\[([\s\S]*?)\]/)?.[1] ?? ''
    const listed = [...orderBlock.matchAll(/'([a-z_]+)'/g), ...otherBlock.matchAll(/'([a-z_]+)'/g)].map(
      (m) => m[1] as string,
    )
    expect([...listed].sort()).toEqual([...types].sort())
  })

  it('面板不再退回三件事项的老版本', () => {
    expect(card).toContain('OTHER_JOB_ORDER')
    expect(card).toContain('退费申请')
    expect(card).toContain('参保人员信息变更')
    expect(card).toContain('费款核定')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
