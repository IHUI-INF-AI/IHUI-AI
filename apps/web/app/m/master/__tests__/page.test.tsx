// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const withNs = (ns: string) => (key: string, values?: Record<string, unknown>) =>
    lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) => (values && k in values ? String(values[k]) : m))
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

/**
 * 手机浏览器里的总管（/m/master）是李总在手机上唯一的入口。
 *
 * 2026-12-15 重写：这一页早已收敛成"整页就是一场总管对话"（四个页签的壳子删掉了），
 * 旧测试还在按页签找按钮，5 项全红。现在钉的是这一页真正承担的四件事：
 *  1. 水合完就挂对话面板，并带上全局面板里记住的那场会话；
 *  2. 进页面把全局面板收起来，不然手机档的全屏抽屉会盖住整页；
 *  3. 面板换了会话要写回全局，回桌面还是同一场；
 *  4. 页头两个入口在（智能体 / 我的任务），不能是死链。
 */
vi.mock('@/components/master/MasterChatPanel', () => ({
  MasterChatPanel: ({
    initialSessionId,
    onSessionIdChange,
  }: {
    initialSessionId?: string
    onSessionIdChange?: (id: string) => void
  }) => (
    <div data-testid="chat-panel">
      <span>{initialSessionId ? `会话:${initialSessionId}` : '新会话'}</span>
      <button type="button" onClick={() => onSessionIdChange?.('sess-new')}>
        换会话
      </button>
    </div>
  ),
}))

vi.mock('@/components/master/MasterOperationLogDialog', () => ({
  MasterOperationLogDialog: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? (
      <div role="dialog" aria-label="操作记录" data-testid="mobile-operation-log">
        <button type="button" onClick={onClose}>
          关闭操作记录
        </button>
      </div>
    ) : null,
}))

vi.mock('@/components/master/master-cockpit-dialogs', () => ({
  MasterMemoryDialog: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? (
      <div role="dialog" aria-label="总管记忆" data-testid="mobile-memory-dialog">
        <button type="button" onClick={onClose}>
          关闭记忆
        </button>
      </div>
    ) : null,
  MasterPersonaDialog: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? (
      <div role="dialog" aria-label="沟通偏好" data-testid="mobile-persona-dialog">
        <button type="button" onClick={onClose}>
          关闭偏好
        </button>
      </div>
    ) : null,
}))

vi.mock('@/hooks/use-master-persona', () => ({
  useMasterPersona: () => ({ persona: null, save: async () => undefined, guest: false }),
}))

import { useAiPanelStore } from '@/stores/ai-panel'
import MobileMasterPage from '../page'

beforeEach(() => {
  window.localStorage.clear()
  useAiPanelStore.setState({ masterSessionId: null, open: false })
})

afterEach(cleanup)

describe('手机端总管页', () => {
  it('挂上对话面板，并把全局记住的会话带进来', async () => {
    useAiPanelStore.setState({ masterSessionId: 'sess-42' })
    render(<MobileMasterPage />)
    await waitFor(() => expect(screen.getByTestId('chat-panel').textContent).toContain('sess-42'))
  })

  it('进页面就收起全局面板，不盖住整页', async () => {
    useAiPanelStore.setState({ open: true })
    render(<MobileMasterPage />)
    await waitFor(() => expect(useAiPanelStore.getState().open).toBe(false))
  })

  it('面板换了会话会写回全局，回桌面还是同一场', async () => {
    render(<MobileMasterPage />)
    const panel = await screen.findByTestId('chat-panel')
    panel.querySelector('button')?.click()
    await waitFor(() => expect(useAiPanelStore.getState().masterSessionId).toBe('sess-new'))
  })

  it('页头给出智能体与我的任务两个去处，链接不是死的', async () => {
    render(<MobileMasterPage />)
    await screen.findByTestId('chat-panel')
    const agents = screen.getByRole('link', { name: '我的智能体' })
    const tasks = screen.getByRole('link', { name: '我的任务' })
    expect(agents.getAttribute('href')).toBe('/master')
    expect(tasks.getAttribute('href')).toBe('/master?view=tasks')
    expect(screen.getByRole('link', { name: '返回首页' }).getAttribute('href')).toBe('/')
  })

  it('2026-12-18 页头补齐为常驻 4 项 + 更多分组菜单，Esc 收起', async () => {
    render(<MobileMasterPage />)
    await screen.findByTestId('chat-panel')
    expect(screen.getByRole('link', { name: '当前对话产物' }).getAttribute('href')).toBe(
      '/master?view=artifacts',
    )
    expect(screen.getByRole('link', { name: '待你确认' }).getAttribute('href')).toBe(
      '/master/approvals',
    )
    const trigger = screen.getByTestId('mobile-master-more')
    const menu = screen.getByTestId('mobile-master-more-menu')
    expect(menu.hidden).toBe(true)
    fireEvent.click(trigger)
    expect(menu.hidden).toBe(false)
    expect(screen.getByRole('group', { name: '团队与人手' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: '定时任务' }).getAttribute('href')).toBe(
      '/master?view=schedule',
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(menu.hidden).toBe(true)
  })

  it('2026-12-18 更多菜单支持键盘上下键与 Home/End', async () => {
    render(<MobileMasterPage />)
    await screen.findByTestId('chat-panel')
    const moreTrigger = screen.getByTestId('mobile-master-more')
    fireEvent.click(moreTrigger)
    moreTrigger.focus()
    const menu = screen.getByTestId('mobile-master-more-menu')
    const items = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'))
    expect(items.length).toBeGreaterThan(2)
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(document, { key: 'End' })
    expect(document.activeElement).toBe(items[items.length - 1])
    fireEvent.keyDown(document, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[items.length - 2])
    fireEvent.keyDown(document, { key: 'Home' })
    expect(document.activeElement).toBe(items[0])
  })

  it('更多菜单里的操作记录打开服务端操作记录弹层，收起菜单后弹层再关', async () => {
    render(<MobileMasterPage />)
    await screen.findByTestId('chat-panel')
    fireEvent.click(screen.getByTestId('mobile-master-more'))
    fireEvent.click(screen.getByTestId('mobile-master-audit'))
    expect(screen.getByTestId('mobile-operation-log')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '关闭操作记录' }))
    expect(screen.queryByTestId('mobile-operation-log')).toBeNull()
  })

  it('2026-12-27 更多菜单补齐观察与设置：记忆、沟通偏好弹层与组织架构入口', async () => {
    render(<MobileMasterPage />)
    await screen.findByTestId('chat-panel')
    fireEvent.click(screen.getByTestId('mobile-master-more'))
    expect(screen.getByRole('group', { name: '观察与设置' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: '组织架构' }).getAttribute('href')).toBe('/master')

    fireEvent.click(screen.getByTestId('mobile-master-memory'))
    expect(screen.getByTestId('mobile-master-more-menu').hidden).toBe(true)
    expect(screen.getByTestId('mobile-memory-dialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '关闭记忆' }))
    expect(screen.queryByTestId('mobile-memory-dialog')).toBeNull()

    fireEvent.click(screen.getByTestId('mobile-master-more'))
    fireEvent.click(screen.getByTestId('mobile-master-persona'))
    expect(screen.getByTestId('mobile-master-more-menu').hidden).toBe(true)
    expect(screen.getByTestId('mobile-persona-dialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '关闭偏好' }))
    expect(screen.queryByTestId('mobile-persona-dialog')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
