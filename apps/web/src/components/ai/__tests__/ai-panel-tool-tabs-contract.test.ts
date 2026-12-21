// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AI_PANEL_NODE_SPECS,
  AI_PANEL_TOOL_TABS,
  aiPanelNodeType,
  aiPanelTabOfNodeType,
  getCanvasNodeSpec,
} from '@ihui/shared/canvas/registry'

describe('AI 面板工具清单契约', () => {
  const source = readFileSync(resolve(__dirname, '../ai-side-panel-tools.tsx'), 'utf8')

  it('27 个页签键唯一，除任务中心外的 26 个工具都有画布组件节点与渲染分支', () => {
    const keys = AI_PANEL_TOOL_TABS.map((tab) => tab.key)
    expect(keys).toHaveLength(27)
    expect(new Set(keys).size).toBe(27)
    expect(keys.filter((key) => key !== 'unified')).toHaveLength(26)

    for (const tab of AI_PANEL_TOOL_TABS) {
      expect(source).toContain(`case '${tab.key}':`)
      const type = aiPanelNodeType(tab.key)
      expect(aiPanelTabOfNodeType(type)).toBe(tab.key)
      expect(getCanvasNodeSpec(type).type).toBe(type)
      expect(AI_PANEL_NODE_SPECS.some((spec) => spec.type === type)).toBe(true)
    }
  })

  it('对话侧仅保留任务中心浮层，不再挂载其余 26 个工具的入口', () => {
    expect(source).toContain("if (!open || activeTab !== 'unified')")
    expect(source).not.toContain('menu-tools-panel')
    expect(source).not.toContain('setActiveTab')
    expect(source).toMatch(
      /function ChatTaskCenterMount\(\)[\s\S]*?return <TaskCenterOverlay \/>[\s\S]*?function AiSidePanelToolsInner/,
    )
  })
})
