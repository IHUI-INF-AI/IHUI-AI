// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 表单基座聚焦环不变量(2026-11-23 立,2026-12-15 修订)
 *
 * 立因:机主实报"输入框挂着黑色边框",取证发现两件事都不是样式的"看起来",是写法缺陷:
 *   ① Tailwind v4 的 `.outline-2` 自带 `outline-style: var(--tw-outline-style)`,而该变量
 *      @property 初值是 solid ⇒ 裸写 `outline-2` + 裸 `outline-stroke-focus` 会在**静息态**
 *      就画一圈 2px 墨环(实测未聚焦 input:ow=2px os=solid oc=rgb(0,0,0));
 *   ② 宽度/颜色/样式必须整体放在 focus-visible 作用域,否则静息态浓框、聚焦态反而被宽度类压细。
 * 处置:四件套整体上状态作用域。本文件钉住这条写法,防止有人"顺手"把宽度/颜色改回裸写。
 *
 * 2026-12-15 修订两点:
 *   - 样式开关从 `focus-visible:outline` 订正为 `focus-visible:outline-solid`:Tailwind v4 下
 *     `outline` 简写与 `outline-2`(宽度)在 twMerge 合并时可能被当作同组冲突而移除;
 *     `outline-solid` 明确属于 outline-style,能与宽度/颜色/偏移分组共存(项目定论)。
 *   - 旧断言用字符串包含匹配 `focus-visible:outline`,而 `focus-visible:outline-solid` 也包含
 *     该子串,样式开关写错时测试照样通过(假绿)。改为按空白拆成类 token 精确比对,并把
 *     Textarea、NativeSelect 两个同源基座一并纳入参数化,避免第二份漂移。
 */
import { describe, expect, it } from 'vitest'
import * as React from 'react'
import { createRoot } from 'react-dom/client'

import { Input, InputShell, InputShellProvider } from '../input'
import { Textarea } from '../textarea'
import { NativeSelect } from '../native-select'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function renderClass(node: React.ReactElement): string {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  React.act(() => {
    root.render(node)
  })
  const el = host.querySelector('input,textarea,select') as HTMLElement | null
  expect(el, '必须渲染出原生表单控件').not.toBeNull()
  return (el as HTMLElement).className
}

const FORM_CONTROLS: Array<{ name: string; node: React.ReactElement }> = [
  { name: 'Input', node: <Input /> },
  { name: 'Textarea', node: <Textarea /> },
  { name: 'NativeSelect', node: <NativeSelect /> },
]

describe('表单基座的聚焦环写法', () => {
  it.each(FORM_CONTROLS)(
    '$name 四件套按 focus-visible 作用域,样式开关用 outline-solid,静息态不得有描边声明',
    ({ node }) => {
      const cls = renderClass(node)
      // 按类 token 精确比对:旧断言用字符串包含匹配 'focus-visible:outline',
      // 而 'focus-visible:outline-solid' 也包含该子串,样式开关写错时会假绿。
      const tokens = new Set(cls.split(/\s+/).filter(Boolean))

      // 四件套必须逐条带变体 —— 少一条就会把环漏到静息态或把宽度压回 1px。
      // 样式开关在 Tailwind v4 + twMerge 下必须是 outline-solid:它与 outline-2(宽度)
      // 分属不同合并分组,经 cn() 不会被宽度类覆盖;裸 outline 简写可能被 twMerge 合并掉。
      for (const token of [
        'focus-visible:outline-solid',
        'focus-visible:outline-2',
        'focus-visible:outline-offset-0',
        'focus-visible:outline-stroke-focus',
      ]) {
        expect(tokens.has(token), `缺少聚焦环 token: ${token};实际类名: ${cls}`).toBe(true)
      }

      // 裸写形态必须为 0:不带 focus-visible 前缀的 outline 宽度/样式/颜色/偏移都会漏到静息态。
      const bare = [...tokens].filter(
        (t) =>
          !t.startsWith('focus-visible:') &&
          /^outline(-2|-solid|-offset-0|-stroke-focus)?$/.test(t),
      )
      expect(bare, `禁止裸写描边档(实测静息态会真画出来): ${bare.join(', ')}`).toEqual([])

      // outline-none 会写 --tw-outline-style:none,把整条环解析成 none(等于没有聚焦反馈);
      // 无论是否带状态前缀都不允许,否则键盘聚焦时同样没有反馈。
      const outlineNone = [...tokens].filter(
        (t) => t === 'outline-none' || t.endsWith(':outline-none'),
      )
      expect(outlineNone, `不得用 outline-none 吞掉聚焦环: ${outlineNone.join(', ')}`).toEqual([])
    },
  )
})

describe('InputShell 单描边不变量', () => {
  it('InputShell 独占外壳描边,内部 Textarea 自动去描边与聚焦环', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    React.act(() => {
      root.render(
        <InputShell>
          <Textarea />
        </InputShell>,
      )
    })
    const shell = host.firstElementChild as HTMLElement
    const field = host.querySelector('textarea') as HTMLElement
    expect(shell.className).toContain('border')
    expect(shell.className).toContain('border-stroke-default')
    const tokens = new Set(field.className.split(/\s+/).filter(Boolean))
    expect(tokens.has('border-0')).toBe(true)
    expect(tokens.has('border-stroke-default')).toBe(false)
    expect(tokens.has('shadow-none')).toBe(true)
    expect(tokens.has('focus-visible:outline-solid')).toBe(false)
    expect(tokens.has('focus-visible:outline-none')).toBe(true)
  })

  it('InputShell 内的单行 Input 同样自动去描边', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    React.act(() => {
      root.render(
        <InputShell>
          <Input />
        </InputShell>,
      )
    })
    const field = host.querySelector('input') as HTMLElement
    const tokens = new Set(field.className.split(/\s+/).filter(Boolean))
    expect(tokens.has('border-0')).toBe(true)
    expect(tokens.has('border-stroke-default')).toBe(false)
    expect(tokens.has('shadow-elevation-sm')).toBe(false)
    expect(tokens.has('focus-visible:outline-solid')).toBe(false)
  })

  it('InputShellProvider 包裹的跨组件子节点也能感知输入壳上下文', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    React.act(() => {
      root.render(
        <InputShellProvider>
          <div>
            <Textarea />
          </div>
        </InputShellProvider>,
      )
    })
    const tokens = new Set(
      (host.querySelector('textarea') as HTMLElement).className.split(/\s+/).filter(Boolean),
    )
    expect(tokens.has('border-0')).toBe(true)
    expect(tokens.has('focus-visible:outline-solid')).toBe(false)
  })

  it('未进入输入壳的独立 Textarea 仍保留表单默认描边', () => {
    const tokens = new Set(renderClass(<Textarea />).split(/\s+/).filter(Boolean))
    expect(tokens.has('border')).toBe(true)
    expect(tokens.has('border-stroke-default')).toBe(true)
    expect(tokens.has('focus-visible:outline-solid')).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
