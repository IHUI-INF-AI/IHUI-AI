// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// 用 RichUseCasePage 骨架的页面（卡片式长页）
const PAGES = [
  'app/(main)/use-cases/ai-design/page.tsx',
  'app/(main)/use-cases/ai-marketing/page.tsx',
] as const

// 自绘长文页（保留自己的版式，数据同样取自共享层）
const SELF_DRAWN_PAGES = [
  'app/(main)/use-cases/ai-edu/page.tsx',
  'app/(main)/use-cases/ai-research/page.tsx',
  'app/(main)/use-cases/ai-translation/page.tsx',
] as const

const LOCALIZED_PAGES = ['en', 'ja', 'ko', 'zh-TW'].flatMap((locale) =>
  ['ai-design', 'ai-marketing', 'ai-research', 'ai-translation'].map(
    (slug) => `app/(main)/${locale}/use-cases/${slug}/page.tsx`,
  ),
)

const EDU_PAGES = ['en', 'ja', 'ko', 'zh-TW'].map(
  (locale) => `app/(main)/${locale}/use-cases/ai-edu/page.tsx`,
)

describe('四类增强用例页共用落地骨架', () => {
  it.each(PAGES)('%s 只保留元数据与业务文案', (route) => {
    const source = readFileSync(join(process.cwd(), route), 'utf8')
    expect(source).toContain('RichUseCasePage')
    expect(source).toContain("from '../RichUseCasePage'")
    expect(source).not.toContain('BackButton')
    expect(source).not.toContain('jsonLdHtml')
    expect(source).not.toContain('<section')
    expect(source).not.toContain("from 'next/link'")
  })

  it('共用骨架导出痛点、案例、工具链与联系入口类型', () => {
    const source = readFileSync(
      join(process.cwd(), 'app/(main)/use-cases/RichUseCasePage.tsx'),
      'utf8',
    )
    expect(source).toContain('export function RichUseCasePage')
    expect(source).toContain('RichUseCaseCase')
    expect(source).toContain('RichUseCaseTool')
    expect(source).toContain('RichUseCaseContact')
  })

  it.each(LOCALIZED_PAGES)('%s 本地化页复用同一骨架且隐藏返回按钮', (route) => {
    const source = readFileSync(join(process.cwd(), route), 'utf8')
    expect(source).toContain('RichUseCasePage')
    expect(source).toContain("from '../../../use-cases/RichUseCasePage'")
    expect(source).toContain('backButton={false}')
    expect(source).toContain('capabilitiesTitle=')
    expect(source).toContain('ctaPrimaryLabel=')
    expect(source).not.toContain('BackButton')
    expect(source).not.toContain('ArrowRight')
    expect(source).not.toContain('<section')
    expect(source).not.toContain("from 'next/link'")
  })

  it.each(SELF_DRAWN_PAGES)('%s 自绘长文：版式自留、数据取自共享层', (route) => {
    const source = readFileSync(join(process.cwd(), route), 'utf8')
    expect(source).toContain('PageShell')
    expect(source).toContain('jsonLdHtml')
    expect(source).toContain("from '@ihui/shared/data/use-cases'")
    // 数据已下沉，页面内不得再自带痛点/能力/案例数组
    expect(source).not.toMatch(/^const (problems|capabilities|cases|toolchain)\s*[:=]/m)
  })

  it.each(EDU_PAGES)('%s 教育长文保持自包含内容', (route) => {
    const source = readFileSync(join(process.cwd(), route), 'utf8')
    expect(source).not.toContain('RichUseCasePage')
    expect(source).toContain('jsonLdHtml')
    // 有的语种直接写 <main>，有的走 PageShell（内部渲染 main），两种都算自包含
    expect(source.includes('<main') || source.includes('PageShell')).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
