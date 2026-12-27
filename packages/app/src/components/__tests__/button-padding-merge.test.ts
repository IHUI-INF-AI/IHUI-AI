// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { cn, SHARED_BUTTON_SIZE_CLASSES } from '@ihui/design-tokens'

/**
 * 知识库工具栏「选择 / 全选」归位页面留白线的守门用例。
 *
 * 立因(2026-12-16 真机实证):那两处 `<Button variant="ghost" size="sm">` 的 sm 档自带
 * `px-3`,文字被推进页面里约 12dp,与卡片左缘对不齐。先用 `style={{paddingHorizontal:0}}`
 * 覆盖 —— 真机上毫无变化,因为 Button 的 className 由 nativewind 生成样式,在 RN 的样式
 * 数组里排在 `style` 之后生效;`style` 永远输。唯一可靠的路是把冲突交给 `cn`
 * (clsx + tailwind-merge)在类名层裁决。
 *
 * 这条用例钉的就是那份前提:同一个 cn 里先来 `px-3` 再来 `px-0`,结果只能剩 `px-0`。
 * 若哪天 tailwind-merge 配置被改坏、或 Button 改成"className 不参与 cn",这里先红,
 * 而不是等真机上再发现文字又被推出去 12dp。
 */
describe('Button 内边距覆盖的唯一可靠通道', () => {
  it('sm 档自带的 px-3 会被后传的 px-0 抵消', () => {
    const merged = cn('flex flex-row items-center justify-center rounded-md', SHARED_BUTTON_SIZE_CLASSES.sm, 'px-0')
    expect(merged).toContain('px-0')
    expect(merged).not.toContain('px-3')
  })

  it('不传覆盖时 sm 档仍按原样保留 px-3(反证:不是把所有 px 都吃掉)', () => {
    const merged = cn('flex flex-row items-center justify-center rounded-md', SHARED_BUTTON_SIZE_CLASSES.sm)
    expect(merged).toContain('px-3')
    expect(merged).not.toContain('px-0')
  })

  it('RN 独占默认档 px-4 同样可被 px-0 抵消(换档位不会失守)', () => {
    const merged = cn('h-10 px-4', 'px-0')
    expect(merged).toContain('px-0')
    expect(merged).not.toContain('px-4')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
