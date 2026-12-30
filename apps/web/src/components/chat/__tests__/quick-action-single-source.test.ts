// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8')

describe('快捷按钮单一实现与通用五连模板删除回归锁(2026-12-27)', () => {
  it('「帮我批改这份作业」等快捷按钮统一走 @ihui/ui-react 的 QuickActionButton', () => {
    const input = read('../message-input.tsx')
    expect(input).toContain('QuickActionButton')
    expect(input).toContain('<QuickActionButton')
    // 不再在输入框业务层手拼按钮外观 (边界类仍可供其它卡片族按规范引用)
    expect(input).not.toContain('SHARED_QUICK_ACTION_BORDER_CLASS')
    expect(input).not.toContain('hover:bg-accent hover:text-foreground')

    const empty = read('../message-list/ChatEmptyState.tsx')
    expect(empty).toContain('QuickActionButton')
    expect(empty).not.toContain('PromptTemplates')

    const workbench = read('../workbench/workbench-welcome.tsx')
    expect(workbench).not.toContain('PromptTemplates')
    expect(workbench).not.toContain('tplSummary')
    expect(workbench).not.toContain('hover:-translate-y-px')
  })

  it('总管欢迎语、空态开口示例、动态追问、分析本页等快捷提示也统一走 QuickActionButton', () => {
    for (const rel of [
      '../../master/master-chat-welcome.tsx',
      '../../master/created-agents-empty-starters.tsx',
      '../../ai/ambient-suggestions.tsx',
      '../../ai/page-assist-chip.tsx',
    ]) {
      const src = read(rel)
      expect(src, `${rel} 未使用共享 QuickActionButton`).toContain('<QuickActionButton')
      expect(src, `${rel} 仍手写本地快捷按钮描边/底色`).not.toContain(
        'SHARED_QUICK_ACTION_BORDER_CLASS',
      )
    }
    expect(read('../../master/master-chat-welcome.tsx')).not.toContain('MasterButton')
    expect(read('../../master/created-agents-empty-starters.tsx')).not.toContain(
      'bg-master-surface px-3 py-1.5 text-left text-size-caption',
    )
    expect(read('../../ai/ambient-suggestions.tsx')).not.toContain('<button')
    expect(read('../../ai/page-assist-chip.tsx')).not.toContain('TapTarget')
  })

  it('通用五连提示词按钮与添加菜单模板入口彻底删除,不留第二份模板数据源', () => {
    expect(existsSync(resolve(__dirname, '../../ai/prompt-templates.tsx'))).toBe(false)
    expect(existsSync(resolve(__dirname, '../prompt-template-data.ts'))).toBe(false)

    const empty = read('../message-list/ChatEmptyState.tsx')
    for (const key of ['tplSummary', 'tplTranslate', 'tplExplain', 'tplCode', 'tplPolish']) {
      expect(empty).not.toContain(key)
    }

    const menu = read('../add-menu-popover.tsx')
    expect(menu).not.toContain('PromptTemplates')
    expect(menu).not.toContain("onModeChange('prompt')")
    expect(menu).not.toContain("mode === 'prompt'")

    const slash = read('../../../hooks/use-slash-action.ts')
    expect(slash).not.toContain('promptTemplates')
    expect(slash).not.toContain('PROMPT_TEMPLATE_IDS')
  })
})
