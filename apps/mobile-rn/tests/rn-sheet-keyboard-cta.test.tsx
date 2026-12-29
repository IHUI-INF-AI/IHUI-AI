// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 底部弹层的两格行为锁(2026-10-31 立,提现 2FA 面板实测形态为其成因):
 * ① 键盘避让必须住在 Modal **内部**并包住内容 —— RN 的 Modal 是独立原生窗,
 *    挂在它外面的避让层对弹层里的输入框不生效;
 * ② 弹层按钮的底色与前景必须成对取自 CTA 档 —— 深色下 brand.cta 翻成纯白,
 *    任何写死的前景都会与它同值(字隐形)。
 *
 * 每条锁都带「缺陷形态复跑」:同一把尺必须先能量到坏形状,否则"零命中"是坏尺而不是结论。
 */
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { BottomPops } from '../src/components/BottomPops'

vi.mock('../src/theme/active-tokens', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/theme/active-tokens')>()
  const { rnDarkTokens } = await import('@ihui/design-tokens')
  // 只覆盖 tokens,其余导出(currentRnTheme / currentRnSkin / …)一律走真实实现 ——
  // 手抄一份导出清单会在主题模块新增出口时整文件加载失败,这条测试曾因此从变绿变红。
  return { ...actual, tokens: rnDarkTokens }
})
vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: () => ({ t: (key: string) => key }),
}))

// 2026-12-23 收编后唯一实现是 ui-native Sheet(layout='pops');BottomPops 只是薄适配层。
const SHEET_SRC = readFileSync(
  resolve(__dirname, '../../../packages/ui-native/src/sheet.tsx'),
  'utf8',
)
const POPS_SRC = readFileSync(resolve(__dirname, '../src/components/BottomPops.tsx'), 'utf8')
const WITHDRAW_SRC = readFileSync(resolve(__dirname, '../src/screens/WithdrawScreen.tsx'), 'utf8')

/** 形状尺:避让层开标签是否落在弹层容器之内(容器为 AppModal 底座或裸 Modal;避让为 KeyboardAware 或其裸形态) */
function keyboardAvoidInsideModal(src: string): boolean {
  const open = src.search(/<(?:AppModal|Modal)\b/)
  const close = src.search(/<\/(?:AppModal|Modal)>/)
  const m = /<Keyboard(?:Aware|AvoidingView)[\s/>]/.exec(src)
  if (open < 0 || close < 0 || !m) return false
  return m.index > open && m.index < close
}

describe('BottomPops 键盘避让层', () => {
  it('避让层住在 <Modal> 内部(外层避让对独立原生窗无效)', () => {
    expect(keyboardAvoidInsideModal(SHEET_SRC)).toBe(true)
  })

  it('反向对照:同一把尺喂「避让放 Modal 外」的形态必须判不过', () => {
    const broken = '<Modal><View/></Modal><KeyboardAvoidingView><View/></KeyboardAvoidingView>'
    expect(keyboardAvoidInsideModal(broken)).toBe(false)
    // 缺避让层这一维也不能被读成通过
    expect(keyboardAvoidInsideModal('<Modal><View/></Modal>')).toBe(false)
  })

  it('弹层内容真的渲染在避让层之内', () => {
    const { container } = render(
      <BottomPops visible onClose={() => {}} title="sheet">
        <span>TOTP-CELL-MARKER</span>
      </BottomPops>,
    )
    const avoid = container.querySelector('[data-role="keyboard-avoiding"]')
    expect(avoid).not.toBeNull()
    expect(avoid?.textContent).toContain('TOTP-CELL-MARKER')
  })

  it('阳性对照:visible=false 时整层不渲(证明上一条断言不是恒真)', () => {
    const { container } = render(
      <BottomPops visible={false} onClose={() => {}} title="sheet">
        <span>SHOULD-NOT-APPEAR</span>
      </BottomPops>,
    )
    expect(container.querySelector('[data-role="keyboard-avoiding"]')).toBeNull()
  })
})

describe('提现 2FA 弹层的色值与档位同源', () => {
  it('CTA 底与前景在两态都不同值(同值即文字隐形)', async () => {
    const { rnDarkTokens, rnLightTokens } = await import('@ihui/design-tokens')
    expect(rnDarkTokens.brand.cta).not.toBe(rnDarkTokens.brand.ctaForeground)
    expect(rnLightTokens.brand.cta).not.toBe(rnLightTokens.brand.ctaForeground)
  })

  it('按钮复用共享 Button 档,屏内不再自定高度与圆角,也不再导出手搓 sheetButton', () => {
    expect(POPS_SRC).not.toContain('export const sheetButton')
    expect(POPS_SRC).toContain('<Button')
    expect(POPS_SRC).toContain('<Sheet')
    expect(WITHDRAW_SRC).toContain('<Button')
    expect(WITHDRAW_SRC).not.toContain('sheetButton')
    expect(WITHDRAW_SRC).not.toMatch(/height:\s*46/)
    expect(WITHDRAW_SRC).not.toMatch(/borderRadius:\s*10\b/)
  })

  it('输入框走共享 TextField(聚焦描边与全端同一出处)', () => {
    expect(WITHDRAW_SRC).toContain('<TextField')
    expect(WITHDRAW_SRC).toMatch(/colorScheme=\{resolvedTheme\}/)
    expect(WITHDRAW_SRC).not.toMatch(/<TextInput\b/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
