// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { COMPARE_GROUP_IDS } from '@ihui/shared/data/compare-content'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const compareRoot = join(process.cwd(), 'app/(main)/compare')
const pages = readdirSync(compareRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.startsWith('ihui-vs-'))
  .map((entry) => `app/(main)/compare/${entry.name}/page.tsx`)
const slugs = readdirSync(compareRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.startsWith('ihui-vs-'))
  .map((entry) => entry.name.replace(/^ihui-vs-/, ''))

describe('对比页共用落地骨架', () => {
  it('覆盖全部竞品对比路由', () => {
    expect(pages).toHaveLength(34)
  })

  it.each(pages)('%s 只保留元数据与竞品标识', (route) => {
    const source = readFileSync(join(process.cwd(), route), 'utf8')
    expect(source).toContain('ComparePage')
    expect(source).toContain("from '../ComparePage'")
    expect(source).toContain('jsonLd={compareJsonLd}')
    expect(source).not.toContain('CompareContent')
    expect(source).not.toContain('jsonLdHtml')
    expect(source).not.toContain('<script')
  })

  it('共享内容归位到对比根目录，旧 Dify 目录即使回潮也不被引用', () => {
    expect(existsSync(join(compareRoot, 'ComparePage.tsx'))).toBe(true)
    expect(existsSync(join(compareRoot, 'CompareContent.tsx'))).toBe(true)
    const difyShell = readFileSync(join(compareRoot, 'ihui-vs-dify/page.tsx'), 'utf8')
    expect(difyShell).not.toMatch(/compare-content|CompareContent/)
  })

  // 2026-12-14：对比数据下沉 shared 单一源，web 侧两份历史副本已删，禁止回潮。
  it('对比数据只在 @ihui/shared 一份，web 内不得再留副本', () => {
    expect(existsSync(join(compareRoot, 'ihui-vs-dify/CompareContent.tsx'))).toBe(false)
    expect(existsSync(join(compareRoot, 'ihui-vs-dify/compare-content'))).toBe(false)
    for (const name of ['competitors.ts', 'types.ts', 'stats.ts']) {
      expect(existsSync(join(compareRoot, 'compare-content', name))).toBe(false)
    }
    const sharedRoot = join(process.cwd(), '../../packages/shared/src/data/compare-content')
    for (const name of ['competitors.ts', 'types.ts', 'stats.ts', 'index.ts']) {
      expect(existsSync(join(sharedRoot, name))).toBe(true)
    }
  })

  it('索引页覆盖全部 34 个对比入口，且不再写旧口径', () => {
    const index = readFileSync(join(compareRoot, 'page.tsx'), 'utf8')
    expect(slugs).toHaveLength(34)
    // 索引页已收口为共享分组单一源，不再手抄 34 个 slug 字面量
    expect(index).toContain("from '@ihui/shared/data/compare-content'")
    expect(index).toContain('COMPARE_GROUPS')
    expect([...COMPARE_GROUP_IDS].sort()).toEqual([...slugs].sort())
    // 数量口径改读共享配置，不再手写“34 个 / 12 个”导致新增竞品后文案漂移
    expect(index).toContain('COMPETITOR_COUNT = COMPARE_GROUP_IDS.length')
    expect(index).toContain('DIMENSION_COUNT = COMPETITORS.dify.rows.length')
    expect(index).not.toContain('const LABELS')
    expect(index).not.toContain('34 个主流 AI 平台')
    expect(index).not.toContain('11 个核心维度')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
