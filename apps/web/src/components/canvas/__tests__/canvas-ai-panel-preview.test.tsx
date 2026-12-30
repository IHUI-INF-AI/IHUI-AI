// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AI_PANEL_TOOL_TABS } from '@ihui/shared/canvas/registry'
import { aiPanelPreviewKindOf } from '@ihui/shared/canvas'
import { CanvasAiPanelPreview } from '@/components/canvas/canvas-ai-panel-preview'

afterEach(() => {
  cleanup()
})

describe('CanvasAiPanelPreview · 画布总览内容缩略预览', () => {
  it('按组件用途映射到对应预览形态', () => {
    expect(aiPanelPreviewKindOf('chat')).toBe('chat')
    expect(aiPanelPreviewKindOf('goal')).toBe('goal')
    expect(aiPanelPreviewKindOf('tasks')).toBe('steps')
    expect(aiPanelPreviewKindOf('memory')).toBe('docs')
    expect(aiPanelPreviewKindOf('memorygraph')).toBe('graph')
    expect(aiPanelPreviewKindOf('agents')).toBe('team')
    expect(aiPanelPreviewKindOf('trace')).toBe('timeline')
    expect(aiPanelPreviewKindOf('checkpoints')).toBe('stack')
    expect(aiPanelPreviewKindOf('tokens')).toBe('bars')
    expect(aiPanelPreviewKindOf('kanban')).toBe('board')
    expect(aiPanelPreviewKindOf('progress')).toBe('progress')
  })

  it('27 个 AI 面板组件全部落入 10 种预览形态,无遗漏', () => {
    const kinds = new Set(AI_PANEL_TOOL_TABS.map((tab) => aiPanelPreviewKindOf(tab.key)))
    expect(AI_PANEL_TOOL_TABS).toHaveLength(27)
    expect(kinds).toEqual(
      new Set([
        'goal',
        'steps',
        'docs',
        'graph',
        'team',
        'timeline',
        'stack',
        'bars',
        'board',
        'progress',
      ]),
    )
  })

  it('AI 对话总览展示真实对话缩略内容,且不挂载输入交互', () => {
    render(<CanvasAiPanelPreview tab="chat" />)
    const preview = screen.getByTestId('canvas-ai-preview-chat')
    expect(preview.getAttribute('data-preview-kind')).toBe('chat')
    expect(preview.getAttribute('aria-hidden')).toBe('true')
    expect(preview.textContent).toContain('整理成周报')
  })

  it('27 个面板都有实质内容文本,不再是空白骨架占位', () => {
    for (const { key } of AI_PANEL_TOOL_TABS) {
      const { container, unmount } = render(<CanvasAiPanelPreview tab={key} />)
      const preview = container.querySelector(`[data-testid="canvas-ai-preview-${key}"]`)
      expect(preview, key).not.toBeNull()
      const text = preview?.textContent?.replace(/\s+/g, '') ?? ''
      expect(text.length, key).toBeGreaterThanOrEqual(8)
      expect(text, key).not.toBe('暂无内容')
      unmount()
    }
  })

  it('每个 AI 面板 tab 都有独立的内容缩略变体,避免多张卡片共用同一骨架', () => {
    const htmls = AI_PANEL_TOOL_TABS.map(({ key }) => {
      const { container, unmount } = render(<CanvasAiPanelPreview tab={key} />)
      const preview = container.querySelector(`[data-testid="canvas-ai-preview-${key}"]`)
      expect(preview?.getAttribute('data-preview-variant')).toBe(key)
      const html = preview?.innerHTML ?? ''
      unmount()
      return html
    })
    expect(new Set(htmls).size).toBe(AI_PANEL_TOOL_TABS.length)
  })

  it('预览只用中性灰弱对比语义令牌,并禁止胶囊形圆角回潮', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/components/canvas/canvas-ai-panel-preview.tsx'),
      'utf8',
    )
    expect(source).not.toMatch(/\b(?:bg|text|fill|stroke|border|ring)-(?:foreground|primary)\b/)
    expect(source).not.toMatch(/\b(?:bg|text)-muted-foreground(?![/\w-])/)
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\s*\(/)
    expect(source).not.toMatch(/\brounded-(?:full|pill)\b/)
  })

  it('预览文字对比度不低于 90% 灰阶,避免回潮成看不清的浅灰字', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/components/canvas/canvas-ai-panel-preview.tsx'),
      'utf8',
    )
    const low = source.split('\n').filter((line) => {
      if (!/text-size-(?:badge|caption|label)/.test(line)) return false
      const match = line.match(/text-muted-foreground\/(\d+)/)
      return match ? Number(match[1]) < 90 : false
    })
    expect(low).toEqual([])
  })

  it('节点卡片与 AI 面板详情体文字对比度不低于 90% 灰阶', () => {
    const files = [
      'src/components/canvas/canvas-node-card.tsx',
      'src/components/canvas/canvas-ai-panel-body.tsx',
    ]
    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8')
      const low = source.split('\n').filter((line) => {
        if (!/text-size-(?:badge|caption|label)/.test(line)) return false
        const match = line.match(/text-muted-foreground\/(\d+)/)
        return match ? Number(match[1]) < 90 : false
      })
      expect(low, file).toEqual([])
    }
  })
})
