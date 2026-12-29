// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { buttonVariants } from '../button'
import { cn } from '../../lib/utils'

/**
 * `bare` 档的契约锁定(2026-12-13 立)。
 *
 * 为什么要有这个测试:web 端正在把 160 余处「外观完全由调用方定义」的裸 <button>
 * 收编进 Button。收编靠 `variant="bare" + 调用方 className` 实现视觉零变化,
 * 而「零变化」成立的前提是**基座默认原子必须能被调用方压掉**:
 *   - `font-medium`    → 不压则所有文本按钮静默变粗
 *   - `text-sm`        → 不压则继承字号的按钮静默变 14px
 *   - `whitespace-nowrap` → 不压则原本可换行的按钮不换行
 *   - `h-9` (size 默认) → 不压则全部变 36px 高
 *   - `shadow*`        → bare 不带 shadow,但若有人往 bare 里加,此测试会红
 *
 * 这些不是样式偏好,是「一次静默回归能整片污染所有页面」的那类默认值。
 * 谁改 button.tsx 的 base/variant 导致下列任一断言失败,就是在扩大裸按钮收编的
 * 回归面 —— 要么把默认原子挪出 base,要么同步修本测试并复核全部 bare 调用点。
 */
describe('Button bare 档:基座默认必须可被调用方压掉', () => {
  it('压掉 font-medium / h-9 / whitespace-nowrap / text-sm', () => {
    const merged = cn(
      buttonVariants({ variant: 'bare' }),
      'h-auto inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 font-mono text-label transition-colors hover:bg-muted/70',
    )
    expect(merged).not.toMatch(/(^|\s)font-medium(\s|$)/)
    expect(merged).not.toMatch(/(^|\s)h-9(\s|$)/)
    expect(merged).not.toMatch(/(^|\s)whitespace-nowrap(\s|$)/)
    expect(merged).not.toMatch(/(^|\s)text-sm(\s|$)/)
    // 调用方给的外观必须原样留下
    expect(merged).toMatch(/\bbg-muted\b/)
    expect(merged).toMatch(/\bfont-mono\b/)
    expect(merged).toMatch(/\btext-label\b/)
    expect(merged).toMatch(/\bh-auto\b/)
  })

  it('bare 不带 shadow —— 裸按钮原本就没有投影,收编后也不能凭空多出来', () => {
    const merged = cn(buttonVariants({ variant: 'bare' }), 'h-auto px-2 py-1')
    expect(merged).not.toMatch(/\bshadow(-|\s|$)/)
  })

  it('bare 不带任何 hover 效果 —— 每一族的 hover 各不相同,由调用方全权决定', () => {
    const merged = cn(buttonVariants({ variant: 'bare' }), 'h-auto px-2 py-1 hover:bg-muted/70')
    expect(merged).not.toMatch(/hover:bg-accent/)
    expect(merged).not.toMatch(/hover:text-accent-foreground/)
    expect(merged).toMatch(/hover:bg-muted\/70/)
  })

  it('2026-12-30:28/32/36/40 四档高度在位,且尺寸档自带的 text-xs 可被调用方字号覆盖', () => {
    expect(buttonVariants({ variant: 'bare', size: 'xs' })).toMatch(/(^|\s)h-7(\s|$)/)
    expect(buttonVariants({ variant: 'bare', size: 'sm' })).toMatch(/(^|\s)h-8(\s|$)/)
    expect(buttonVariants({ variant: 'bare', size: 'default' })).toMatch(/(^|\s)h-9(\s|$)/)
    expect(buttonVariants({ variant: 'bare', size: 'lg' })).toMatch(/(^|\s)h-10(\s|$)/)

    // 密集工具条靠 className 的字号档(如 text-caption)压掉 size 档的 text-xs,视觉才不变
    const caption = cn(buttonVariants({ variant: 'bare', size: 'sm' }), 'px-2 text-caption')
    expect(caption).not.toMatch(/(^|\s)text-xs(\s|$)/)
    expect(caption).not.toMatch(/(^|\s)px-3(\s|$)/)
    expect(caption).toMatch(/\btext-caption\b/)
    expect(caption).toMatch(/\bpx-2\b/)

    // 原本继承父级字号的按钮:用 text-[length:inherit] 压掉档位默认字号,保持零视觉变化
    const inherited = cn(buttonVariants({ variant: 'bare', size: 'xs' }), 'text-[length:inherit]')
    expect(inherited).not.toMatch(/(^|\s)text-xs(\s|$)/)
    expect(inherited).toMatch(/text-\[length:inherit\]/)
  })

  it('2026-12-28:沉浸域档 = 半透明白描边 + 字重继承 + 允许换行，auto 档不带高度/内边距且可被调用方压掉', () => {
    const immersive = cn(buttonVariants({ variant: 'immersive', size: 'auto' }))
    expect(immersive).toMatch(/\bborder-line-inverse\b/)
    expect(immersive).toMatch(/\bbg-transparent\b/)
    expect(immersive).toMatch(/\btext-white\b/)
    expect(immersive).toContain('font-[weight:inherit]')
    expect(immersive).toMatch(/\bwhitespace-normal\b/)
    expect(immersive).not.toMatch(/(^|\s)h-9(\s|$)/)
    expect(immersive).not.toMatch(/(^|\s)px-4(\s|$)/)
    expect(immersive).not.toMatch(/(^|\s)font-medium(\s|$)/)

    // 选中态/白色主按钮可在调用方压掉沉浸基座(className 后写胜出)，且圆角仍只来自基座一份
    const overridden = cn(
      buttonVariants({ variant: 'immersive', size: 'auto' }),
      'border-0 bg-white px-2 text-black hover:bg-white/90',
    )
    expect(overridden).not.toMatch(/\bbg-transparent\b/)
    expect(overridden).not.toMatch(/\btext-white\b/)
    expect(overridden).not.toMatch(/hover:bg-white\/10\b/)
    expect(overridden).toMatch(/\bbg-white\b/)
    expect(overridden).toMatch(/\btext-black\b/)
    expect(overridden).toMatch(/\bpx-2\b/)
    expect(overridden).toMatch(/\bborder-0\b/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
