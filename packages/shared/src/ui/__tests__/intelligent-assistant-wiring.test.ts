// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IntelligentAssistant 跨端统一契约(2026-12-28)。
 *
 * 两端不再各写一份卡片实现,而是 RN 与微信小程序薄壳共同委托
 * `packages/app/src/components/IntelligentAssistantCard.tsx`:
 *  ① 共享卡必须真实消费 intelligent-assistant-spec 的全部几何导出档;
 *  ② 两端薄壳必须引用同一共享实现、且不得残留旧卡片的本地样式/装饰分支;
 *  ③ 两端 props 命名统一为 tokenQuantity / isLoggedIn / onRecharge / robotImage;
 *  ④ 共享卡的按钮与金额数字必须复用 MoneyCtaButton / MoneyNumberText 单一实现。
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import * as iaSpec from '../intelligent-assistant-spec'

function repoRoot(): string {
  let dir = fileURLToPath(new URL('.', import.meta.url))
  for (let up = 0; up < 12; up += 1) {
    try {
      readFileSync(join(dir, 'pnpm-workspace.yaml'), 'utf8')
      return dir
    } catch {
      const parent = resolve(dir, '..')
      if (parent === dir) break
      dir = parent
    }
  }
  throw new Error('找不到仓库根(pnpm-workspace.yaml)⇒ 跨端接线对账无从取材')
}

const ROOT = repoRoot()

const CARD = 'packages/app/src/components/IntelligentAssistantCard.tsx'
const WRAPPERS = [
  'apps/miniapp-taro/src/components/IntelligentAssistant.tsx',
  'apps/mobile-rn/src/components/IntelligentAssistant.tsx',
] as const

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), 'utf8')
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

const SPEC_EXPORTS = Object.keys(iaSpec).filter((k) => /^IA_[A-Z0-9_]+$/.test(k))

describe('IntelligentAssistant 跨端统一契约', () => {
  it('共享卡消费 spec 的全部几何导出档,且无幻影档', () => {
    const cardSrc = stripComments(read(CARD))
    expect(SPEC_EXPORTS.length).toBeGreaterThanOrEqual(10)
    for (const tier of SPEC_EXPORTS) {
      expect(cardSrc, `${CARD} 未消费 ${tier} ⇒ 档位脱线`).toContain(tier)
    }
  })

  it('两端薄壳都委托同一共享实现,不再保留本地卡片样式或行内机器人分支', () => {
    for (const wrapper of WRAPPERS) {
      const src = stripComments(read(wrapper))
      expect(src, `${wrapper} 未委托共享卡`).toContain(
        '@ihui/rn-app/components/IntelligentAssistantCard',
      )
      expect(src, `${wrapper} 仍自带 StyleSheet`).not.toContain('StyleSheet')
      expect(src, `${wrapper} 仍自带 LineIcon 分支`).not.toContain('LineIcon')
      expect(src, `${wrapper} 仍自带旧 CSS`).not.toContain('IntelligentAssistant.css')
    }
  })

  it('两端 props 命名一致(tokenQuantity / isLoggedIn / onRecharge / robotImage)', () => {
    for (const wrapper of WRAPPERS) {
      const src = stripComments(read(wrapper))
      for (const prop of ['tokenQuantity', 'isLoggedIn', 'onRecharge', 'robotImage']) {
        expect(src, `${wrapper} 缺统一 prop ${prop}`).toContain(prop)
      }
      expect(src, `${wrapper} 仍保留旧命名 tokenBalance`).not.toContain('tokenBalance')
    }
  })

  it('共享卡复用 MoneyCtaButton / MoneyNumberText 单一实现', () => {
    const cardSrc = stripComments(read(CARD))
    expect(cardSrc).toContain("from './MoneyCtaButton'")
    expect(cardSrc).toContain("from './MoneyNumberText'")
    expect(cardSrc).toContain('<MoneyCtaButton')
    expect(cardSrc).toContain('<MoneyNumberText')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
