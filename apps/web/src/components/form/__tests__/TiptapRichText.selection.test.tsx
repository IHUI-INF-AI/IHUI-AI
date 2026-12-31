// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

import { TiptapRichText, type TiptapEditorHandle } from '@/components/form/TiptapRichText'

afterEach(() => {
  cleanup()
})

describe('TiptapRichText 选区句柄', () => {
  it('没有选区时返回 null', async () => {
    const ref = React.createRef<TiptapEditorHandle>()
    const { container } = render(<TiptapRichText ref={ref} value="<p>旧方案其实还行</p>" />)
    await waitFor(() => expect(container.querySelector('.ProseMirror')).toBeTruthy())
    expect(ref.current?.getTextSelection()).toBeNull()
  })

  it('确认区间仍是原文时替换选区，并转义纯文本中的特殊字符', async () => {
    const ref = React.createRef<TiptapEditorHandle>()
    const onChange = vi.fn()
    const { container } = render(
      <TiptapRichText ref={ref} value="<p>旧方案其实还行</p>" onChange={onChange} />,
    )
    await waitFor(() => expect(container.querySelector('.ProseMirror')).toBeTruthy())

    let ok = false
    act(() => {
      ok = ref.current!.replaceTextRange(1, 4, '旧方案', 'A&B <方案>\n第二行')
    })
    expect(ok).toBe(true)
    await waitFor(() => {
      const html = ref.current?.getHTML() ?? ''
      expect(html).toContain('A&amp;B &lt;方案&gt;')
      expect(html).toContain('<br>')
      expect(html).not.toContain('旧方案')
    })
    expect(onChange).toHaveBeenCalled()
  })

  it('选中内容与预期不一致时拒绝替换，不改动正文', async () => {
    const ref = React.createRef<TiptapEditorHandle>()
    const { container } = render(<TiptapRichText ref={ref} value="<p>旧方案其实还行</p>" />)
    await waitFor(() => expect(container.querySelector('.ProseMirror')).toBeTruthy())

    let ok = true
    act(() => {
      ok = ref.current!.replaceTextRange(1, 4, '已过期', '新方案')
    })
    expect(ok).toBe(false)
    expect(ref.current?.getHTML()).toContain('旧方案其实还行')
  })

  it('枚举匹配项并选中指定命中区间', async () => {
    const ref = React.createRef<TiptapEditorHandle>()
    const { container } = render(
      <TiptapRichText ref={ref} value="<p>方案一 方案二 方案三</p>" />,
    )
    await waitFor(() => expect(container.querySelector('.ProseMirror')).toBeTruthy())

    const matches = ref.current!.findMatches('方案')
    expect(matches.length).toBe(3)
    expect(matches[0]!.to).toBeLessThanOrEqual(matches[1]!.from)
    const selected = matches[1]
    let ok = false
    act(() => {
      ok = ref.current!.selectRange(selected!.from, selected!.to)
    })
    expect(ok).toBe(true)
    expect(ref.current!.getTextSelection()?.text).toBe('方案')
  })

  it('按区分大小写枚举；非法区间拒绝选中', async () => {
    const ref = React.createRef<TiptapEditorHandle>()
    const { container } = render(<TiptapRichText ref={ref} value="<p>Ab abc Ab</p>" />)
    await waitFor(() => expect(container.querySelector('.ProseMirror')).toBeTruthy())

    expect(ref.current!.findMatches('Ab', true).length).toBe(2)
    expect(ref.current!.findMatches('Ab', false).length).toBe(3)
    expect(ref.current!.selectRange(999, 1000)).toBe(false)
    expect(ref.current!.getTextSelection()).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
