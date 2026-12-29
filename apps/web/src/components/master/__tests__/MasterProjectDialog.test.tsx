// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { masterApiMock, openLoginMock } = vi.hoisted(() => ({
  masterApiMock: vi.fn(),
  openLoginMock: vi.fn(() => true),
}))
vi.mock('../master-api', () => ({ masterApi: masterApiMock }))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: openLoginMock }))

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { __resetOverlayStack } from '@ihui/ui-react'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { MasterProjectDialog } from '../MasterProjectDialog'

const CATALOG = {
  roots: ['/srv'],
  items: [
    {
      path: '/srv/alpha',
      name: 'alpha',
      git: { branch: 'main', head: 'abcdef1234567890' },
      package: { name: 'alpha', version: '1.0.0' },
      plan: { openCount: 2, closedCount: 1 },
    },
    {
      path: '/srv/beta',
      name: 'beta',
      git: { branch: 'dev', head: '1234567890abcdef' },
      package: { name: 'beta', version: '0.2.0' },
      plan: { openCount: 0, closedCount: 4 },
    },
  ],
}

function briefOf(path: string) {
  const name = path.split('/').pop() ?? ''
  return {
    project: path,
    name,
    git: { branch: name === 'alpha' ? 'main' : 'dev', head: 'abcdef1234567890' },
    package: { name, version: '1.0.0', scripts: ['dev'] },
    plan: { openCount: 2, closedCount: 1, openTasks: [`${name} 的待办`] },
    brief: `项目：${name}\n路径：${path}`,
    sources: [`${path}/AGENTS.md`, `${path}/package.json`],
  }
}

function wireApi() {
  masterApiMock.mockImplementation(async (path: string) => {
    if (path === '/api/master/projects') return CATALOG
    if (path.startsWith('/api/master/projects/brief?')) {
      const projectPath = new URLSearchParams(path.split('?')[1]).get('projectPath') ?? ''
      return briefOf(projectPath)
    }
    throw new Error(`unexpected path ${path}`)
  })
}

beforeEach(() => {
  __resetOverlayStack()
  masterApiMock.mockReset()
  openLoginMock.mockClear()
  window.localStorage.removeItem('master.project-path')
  useAiPanelStore.setState({ masterMode: false, open: false, floatMode: false })
  useMasterFollowupStore.setState({ pending: null })
  wireApi()
})
afterEach(() => {
  cleanup()
  __resetOverlayStack()
})

describe('MasterProjectDialog', () => {
  it('打开后读取项目列表与首个项目档案，展示 Git / 计划 / 摘要与读取来源', async () => {
    render(<MasterProjectDialog open onClose={() => {}} />)

    expect(await screen.findByTestId('master-project-brief')).toBeTruthy()
    expect(masterApiMock).toHaveBeenCalledWith('/api/master/projects')
    expect(masterApiMock).toHaveBeenCalledWith(
      `/api/master/projects/brief?projectPath=${encodeURIComponent('/srv/alpha')}`,
    )
    const briefText = screen.getByTestId('master-project-brief-text')
    expect(briefText.textContent).toContain('项目：alpha')
    expect(screen.getByText(/Git main/)).toBeTruthy()
    expect(screen.getByText(/待办 2 · 已完成 1/)).toBeTruthy()
    expect(screen.getByText('alpha 的待办')).toBeTruthy()
    expect(screen.getByText(/读取来源：AGENTS\.md、package\.json/)).toBeTruthy()
  })

  it('切换项目会重读档案并按编码后的路径请求，同时记住选择', async () => {
    render(<MasterProjectDialog open onClose={() => {}} />)
    await screen.findByTestId('master-project-brief')

    fireEvent.click(screen.getByRole('button', { name: /beta dev/ }))

    await waitFor(() =>
      expect(screen.getByTestId('master-project-brief-text').textContent).toContain('项目：beta'),
    )
    expect(masterApiMock).toHaveBeenCalledWith(
      `/api/master/projects/brief?projectPath=${encodeURIComponent('/srv/beta')}`,
    )
    expect(window.localStorage.getItem('master.project-path')).toBe('/srv/beta')
  })

  it('「让总管读这个项目」把项目档案提示词交给总管并打开面板', async () => {
    const onClose = vi.fn()
    render(<MasterProjectDialog open onClose={onClose} />)
    await screen.findByTestId('master-project-brief')

    fireEvent.click(screen.getByRole('button', { name: /让总管读这个项目/ }))

    expect(useMasterFollowupStore.getState().pending).toContain('「alpha」（/srv/alpha）')
    expect(useAiPanelStore.getState().masterMode).toBe(true)
    expect(onClose).toHaveBeenCalled()
  })

  it('复制档案把摘要正文写入剪贴板并给出已复制反馈', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    render(<MasterProjectDialog open onClose={() => {}} />)
    await screen.findByTestId('master-project-brief')

    fireEvent.click(screen.getByRole('button', { name: '复制项目档案' }))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('项目：alpha\n路径：/srv/alpha'))
    expect(await screen.findByText('已复制')).toBeTruthy()
  })

  it('游客看到登录引导且不发请求', () => {
    render(<MasterProjectDialog open guest onClose={() => {}} />)

    expect(screen.getByText(/登录后可以查看总管能读取的项目档案/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /登录后查看/ }))
    expect(openLoginMock).toHaveBeenCalledWith('/master')
    expect(masterApiMock).not.toHaveBeenCalled()
  })

  it('列表为空时提示配置 MASTER_PROJECT_ROOTS 而不是留白', async () => {
    masterApiMock.mockImplementationOnce(async () => ({ items: [], roots: [] }))
    render(<MasterProjectDialog open onClose={() => {}} />)

    expect(await screen.findByText(/MASTER_PROJECT_ROOTS/)).toBeTruthy()
    expect(masterApiMock).toHaveBeenCalledTimes(1)
  })

  it('Esc 收起弹层并把焦点还给打开它的按钮', async () => {
    function Host() {
      const [open, setOpen] = React.useState(false)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            打开项目档案
          </button>
          <MasterProjectDialog open={open} onClose={() => setOpen(false)} />
        </>
      )
    }
    render(<Host />)
    const trigger = screen.getByRole('button', { name: '打开项目档案' })
    trigger.focus()
    fireEvent.click(trigger)
    await screen.findByTestId('master-project-brief')

    fireEvent.keyDown(document, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByTestId('master-project-dialog')).toBeNull())
    expect(document.activeElement).toBe(trigger)
  })

  it('Tab 在弹层内循环，焦点不逃到背后的页面', async () => {
    render(<MasterProjectDialog open onClose={() => {}} />)
    await screen.findByTestId('master-project-brief')

    const closeButton = screen.getByRole('button', { name: '关闭项目档案' })
    const primary = screen.getByRole('button', { name: /让总管读这个项目/ })
    primary.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(closeButton)
    closeButton.focus()
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(primary)
  })
})
