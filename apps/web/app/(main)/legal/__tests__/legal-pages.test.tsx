// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 法律文档四页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉的是"这四页确实把排版交给 @ihui/rn-app/pilot 的 LegalDocScreen",以及
 * "每页交给它的 ns / 章节 key / 标签组 key 是哪一份"——不是转述当前输出:
 *  - 共享屏本体在单测里桩掉(RNW 渲染不在本测范围,与 security-audit 同一做法);
 *  - 期望值来自 packages/i18n/messages/shared/zh-CN.json 的真实 key 名
 *    (legal.terms.ch1Title…ch10Body / usagePolicy.s1…s5 / supportedRegions 四组),
 *    不是把页面常量抄一遍。
 *
 * 反向判据:若有人把某页改回自带 Card 排版(不再渲染 LegalDocScreen),本测的
 * `captured` 会是 null,四条用例同时红 —— 这正是"共享能力又被绕开"的信号。
 */
import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { render } from '@testing-library/react'

import TermsPage from '../terms/page'
import UsagePolicyPage from '../usage-policy/page'
import ServiceSpecificTermsPage from '../service-specific-terms/page'
import SupportedRegionsPage from '../supported-regions/page'

interface CapturedProps {
  title: string
  updatedAtText: string
  headerless?: boolean
  scrollable?: boolean
  colorScheme?: string
  intro?: string
  sections: Array<{ title: string; body: string }>
  groups?: Array<{ title: string; intro?: string; tags: string[]; danger?: boolean }>
}

const state = vi.hoisted(() => ({ captured: null as CapturedProps | null }))

vi.mock('next-intl', () => ({
  // 无参 = 全局词表(共享屏签名位);带 ns = 该页命名空间。两者都返回 key 路径,
  // 断言因此能看见"页面到底取了哪个 key"。
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  LegalDocScreen: (props: CapturedProps) => {
    state.captured = props
    return React.createElement('div', { 'data-testid': 'legal-doc' })
  },
}))

function lastProps(): CapturedProps {
  if (!state.captured) throw new Error('页面没有渲染 LegalDocScreen —— 共享屏被绕开了')
  return state.captured
}

describe('legal 四页 × LegalDocScreen 装配', () => {
  it('服务条款:10 章,key 前缀 ch,桌面文档流', () => {
    render(React.createElement(TermsPage))
    const props = lastProps()
    expect(props.title).toBe('legal.terms.title')
    expect(props.updatedAtText).toBe('legal.terms.lastUpdated')
    expect(props.sections).toHaveLength(10)
    expect(props.sections[0]).toEqual({
      title: 'legal.terms.ch1Title',
      body: 'legal.terms.ch1Body',
    })
    expect(props.sections[9]).toEqual({
      title: 'legal.terms.ch10Title',
      body: 'legal.terms.ch10Body',
    })
    expect(props.headerless).toBe(true)
    expect(props.scrollable).toBe(false)
    expect(props.colorScheme).toBe('light')
  })

  it('使用政策:5 章,key 前缀 s', () => {
    render(React.createElement(UsagePolicyPage))
    const props = lastProps()
    expect(props.title).toBe('legal.usagePolicy.title')
    expect(props.sections).toHaveLength(5)
    expect(props.sections[0]).toEqual({
      title: 'legal.usagePolicy.s1Title',
      body: 'legal.usagePolicy.s1Body',
    })
    expect(props.sections[4]).toEqual({
      title: 'legal.usagePolicy.s5Title',
      body: 'legal.usagePolicy.s5Body',
    })
  })

  it('服务特定条款:5 章,key 前缀 s', () => {
    render(React.createElement(ServiceSpecificTermsPage))
    const props = lastProps()
    expect(props.title).toBe('legal.serviceSpecificTerms.title')
    expect(props.sections).toHaveLength(5)
    expect(props.sections[2]).toEqual({
      title: 'legal.serviceSpecificTerms.s3Title',
      body: 'legal.serviceSpecificTerms.s3Body',
    })
  })

  it('支持地区:一个 intro + 四组标签(受限组走 danger)', () => {
    render(React.createElement(SupportedRegionsPage))
    const props = lastProps()
    expect(props.title).toBe('legal.supportedRegions.title')
    expect(props.intro).toBe('legal.supportedRegions.intro')
    expect(props.sections).toHaveLength(0)

    const groups = props.groups ?? []
    expect(groups).toHaveLength(4)
    expect(groups.map((group) => group.title)).toEqual([
      'legal.supportedRegions.supportedTitle',
      'legal.supportedRegions.restrictedTitle',
      'legal.supportedRegions.paymentTitle',
      'legal.supportedRegions.languageTitle',
    ])
    expect(groups[0]?.tags).toHaveLength(15)
    expect(groups[1]?.tags).toHaveLength(7)
    expect(groups[1]?.danger).toBe(true)
    expect(groups[1]?.intro).toBe('legal.supportedRegions.restrictedIntro')
    expect(groups[2]?.tags).toHaveLength(3)
    expect(groups[3]?.tags).toHaveLength(5)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
