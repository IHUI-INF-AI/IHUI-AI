// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 回归锁:AI 对话框主操作按钮(发送 / 停止 / 引用当前页面)的尺寸必须来自 Button 的
// size="icon-sm" 档位,className 只准给颜色与定位。
// 2026-12-27 事故:收编批次在 className 里加了 h-auto/px-0/justify-start 去抵消 Button 默认档,
// tailwind-merge 让 h-auto 吃掉了图标常量的 h-8、justify-start 盖掉 justify-center,
// 发送按钮塌成 32×16 黑色扁条、箭头左偏。本测试用真实的 buttonVariants + cn 合并结果钉死几何。
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ICON_BUTTON_ACTION_DISABLED_CLASS } from '@ihui/design-tokens'
import { buttonVariants, cn } from '@ihui/ui-react'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SOURCE = fs.readFileSync(path.resolve(HERE, '..', 'message-input.tsx'), 'utf8')
const GLOBALS_CSS = fs.readFileSync(path.resolve(HERE, '../../../../app/globals.css'), 'utf8')

/** 与 Button 组件内部一致的真实合并链路:cn(buttonVariants({ variant, size, className })) */
function merged(className: string): string[] {
  return cn(buttonVariants({ variant: 'bare', size: 'icon-sm', className }))
    .split(/\s+/)
    .filter(Boolean)
}

/** 从源码里取出包含指定 data-testid 的 <Button ...> 开标签(花括号/字符串感知) */
function buttonTagByTestId(testId: string): string {
  const needle = `data-testid="${testId}"`
  let from = 0
  while (from < SOURCE.length) {
    const start = SOURCE.indexOf('<Button', from)
    if (start < 0) break
    let i = start + '<Button'.length
    let depth = 0
    let quote: string | null = null
    let tag = ''
    while (i < SOURCE.length) {
      const ch = SOURCE[i]
      if (quote) {
        if (ch === '\\') i++
        else if (ch === quote) quote = null
      } else if (ch === '"' || ch === "'" || ch === '`') quote = ch
      else if (ch === '{') depth++
      else if (ch === '}') depth--
      else if (ch === '>' && depth === 0) {
        tag = SOURCE.slice(start, i + 1)
        break
      }
      i++
    }
    if (tag.includes(needle)) return tag
    from = start + 7
  }
  throw new Error(`message-input.tsx 里找不到带 ${needle} 的 <Button>`)
}

const ACTION_TEST_IDS = ['workspace-context-attach', 'stop-button', 'send-button'] as const

describe('AI 对话框主操作按钮几何回归锁', () => {
  it('size="icon-sm" 档位合并后是 32×32 方形 + 图标居中,不含任何抵消类', () => {
    const tokens = merged('bg-cta text-cta-foreground hover:bg-cta/90')
    expect(tokens).toContain('h-8')
    expect(tokens).toContain('w-8')
    expect(tokens).toContain('justify-center')
    expect(tokens).not.toContain('h-auto')
    expect(tokens).not.toContain('justify-start')
    expect(tokens).not.toContain('px-4')
    expect(tokens).not.toContain('py-2')
  })

  it('禁用态配色仍保住 32×32 方形与居中', () => {
    const tokens = merged(ICON_BUTTON_ACTION_DISABLED_CLASS)
    expect(tokens).toContain('h-8')
    expect(tokens).toContain('w-8')
    expect(tokens).toContain('justify-center')
    expect(tokens).toContain('bg-muted')
  })

  it('反例钉死:className 再混入 h-auto 就会把 h-8 吃掉(所以守门必须拦)', () => {
    const broken = merged('h-auto px-0 py-0 gap-0 justify-start bg-cta')
    expect(broken).not.toContain('h-8')
    expect(broken).not.toContain('justify-center')
    expect(broken).toContain('h-auto')
  })

  it.each(ACTION_TEST_IDS)('%s:尺寸走 size="icon-sm" 档位,禁止常量/抵消类进 className', (id) => {
    // 标签体内有说明注释,判据只看代码面
    const tag = buttonTagByTestId(id)
      .split('\n')
      .map((l) => l.replace(/\/\/.*$/, ''))
      .join('\n')
    expect(tag).toContain('variant="bare"')
    expect(tag).toContain('size="icon-sm"')
    expect(tag).not.toContain('ICON_BUTTON_ACTION_BASE_CLASS')
    expect(tag).not.toContain('h-auto')
    expect(tag).not.toContain('justify-start')
    expect(tag).not.toContain('px-0 py-0 gap-0')
    expect(tag).not.toMatch(/\bh-[789]\b|\bw-[789]\b/)
  })

  it('停止按钮保留 relative 供激光光带贴边', () => {
    const stop = buttonTagByTestId('stop-button')
    expect(stop).toContain("'relative bg-cta text-cta-foreground hover:bg-cta/90'")
  })

  it('底栏 40px 最小点击区只作用于触屏设备,桌面窄面板保持 32×32', () => {
    expect(GLOBALS_CSS).toMatch(
      /@media \(max-width: 639px\) and \(pointer: coarse\) \{[\s\S]*?\.ai-input-toolbar-send > button[\s\S]*?min-width: 40px;[\s\S]*?min-height: 40px;/,
    )
    expect(GLOBALS_CSS).not.toMatch(/@media \(max-width: 639px\) \{\s*\.ai-input-toolbar/)
  })
})
