// @vitest-environment node
// 全屏对话工作台入口回归锁（2026-12-24 页面体检 9.20）：
// /chat/workbench 此前全站无入口、进去后也无返回普通对话的出口；
// 现要求 AI 面板菜单提供常驻入口、工作台顶栏提供返回键，且两枚文案五语言齐全。
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const REPO = join(here, '../../../..')

describe('全屏对话工作台入口与出口', () => {
  it('工作台页面真实存在', () => {
    expect(existsSync(join(REPO, 'apps/web/app/(main)/chat/workbench/page.tsx'))).toBe(true)
  })

  it('AI 面板菜单提供全屏工作台入口', () => {
    const panel = readFileSync(join(REPO, 'apps/web/src/components/ai/ai-side-panel.tsx'), 'utf8')
    expect(panel).toContain('data-testid="ai-panel-open-workbench"')
    expect(panel).toContain("router.push('/chat/workbench')")
    expect(panel).toContain("tc('headerActions.openWorkbench')")
  })

  it('工作台顶栏提供返回普通对话的出口', () => {
    const header = readFileSync(
      join(REPO, 'apps/web/src/components/chat/workbench/workbench-pane-header.tsx'),
      'utf8',
    )
    expect(header).toContain('data-workbench-exit=""')
    expect(header).toContain("t('workbenchBackToChat')")
    const shell = readFileSync(
      join(REPO, 'apps/web/src/components/chat/workbench/workbench-shell.tsx'),
      'utf8',
    )
    expect(shell).toContain("onExit={() => router.push('/chat')}")
  })

  it('入口与返回文案在五种语言均非空', () => {
    const missing: string[] = []
    for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const shared = JSON.parse(
        readFileSync(join(REPO, `packages/i18n/messages/shared/${loc}.json`), 'utf8'),
      ) as { chat?: { workbenchBackToChat?: string } }
      const web = JSON.parse(
        readFileSync(join(REPO, `packages/i18n/messages/web/${loc}.json`), 'utf8'),
      ) as { aiChat?: { headerActions?: { openWorkbench?: string } } }
      if (!shared.chat?.workbenchBackToChat?.trim()) missing.push(`${loc} chat.workbenchBackToChat`)
      if (!web.aiChat?.headerActions?.openWorkbench?.trim()) {
        missing.push(`${loc} aiChat.headerActions.openWorkbench`)
      }
    }
    expect(missing).toEqual([])
  })
})