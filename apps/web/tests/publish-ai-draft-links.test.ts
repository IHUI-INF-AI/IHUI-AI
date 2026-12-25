// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * AI 出稿页的「账号池 / 去账号池接入」必须指向发布账号管理页，
 * 不能落到 AI 模型供应商号池 /account-pool，否则用户点过去看到的是另一套账号。
 */
describe('publish ai-draft 账号池链接', () => {
  const src = readFileSync(
    'app/(main)/publish/ai-draft/page.tsx',
    'utf8',
  )

  it('不指向模型账号池 /account-pool', () => {
    expect(src).not.toMatch(/href=["']\/account-pool["']/)
  })

  it('指向发布账号管理 /publish/accounts', () => {
    expect(src.match(/href=["']\/publish\/accounts(?:\?[^"']*)?["']/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
  })
})