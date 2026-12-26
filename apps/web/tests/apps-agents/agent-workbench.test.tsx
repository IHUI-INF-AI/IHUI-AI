// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChangeEvent, ReactNode } from 'react'

const fetchApiMock = vi.hoisted(() => vi.fn())
const confirmMock = vi.hoisted(() => vi.fn())
const toastSuccessMock = vi.hoisted(() => vi.fn())
const toastErrorMock = vi.hoisted(() => vi.fn())

vi.mock('next/dynamic', () => ({
  default: () => function MockDynamic() {
    return null
  },
}))

vi.mock('next-intl', () => {
  const translators = new Map<
    string,
    (key: string, values?: Record<string, unknown>) => string
  >()
  return {
    useTranslations: (ns: string) => {
      const cached = translators.get(ns)
      if (cached) return cached
      const translate = (key: string, values?: Record<string, unknown>) =>
        values ? `${ns}.${key}:${JSON.stringify(values)}` : `${ns}.${key}`
      translators.set(ns, translate)
      return translate
    },
  }
})

vi.mock('@/hooks/use-confirm', () => ({
  useConfirm: () => ({ confirm: confirmMock, ConfirmDialogRenderer: () => null }),
}))

vi.mock('@/hooks/use-agent-runtime', () => ({
  useAgentRuntime: () => ({
    sessionTree: [],
    tokenStream: [],
    connected: false,
    toolCallChain: [],
    healEvents: [],
    loading: false,
  }),
}))

vi.mock('@/components/common', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
  Empty: ({ title }: { title?: string }) => <div>{title}</div>,
}))

vi.mock('@/lib/api', () => ({
  fetchApi: fetchApiMock,
}))

vi.mock('@/lib/clipboard', () => ({
  copyTextToClipboard: vi.fn(async () => true),
}))

vi.mock('@ihui/ui-react/search-input', () => ({
  SearchInput: ({
    value,
    onChange,
    placeholder,
  }: {
    value?: string
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void
    placeholder?: string
  }) => <input value={value} onChange={onChange} placeholder={placeholder} />,
}))

vi.mock('@ihui/ui-react', () => {
  const Button = (props: { children?: ReactNode } & Record<string, unknown>) => {
    const dom: Record<string, unknown> = { ...props }
    for (const key of ['children', 'variant', 'size', 'loading', 'tone', 'asChild']) {
      delete dom[key]
    }
    if (props.asChild) return <>{props.children}</>
    return (
      <button type="button" {...dom}>
        {props.children}
      </button>
    )
  }
  const Card = (props: { children?: ReactNode } & Record<string, unknown>) => {
    const dom: Record<string, unknown> = { ...props }
    delete dom.children
    return <div {...dom}>{props.children}</div>
  }
  const CardContent = (props: { children?: ReactNode } & Record<string, unknown>) => {
    const dom: Record<string, unknown> = { ...props }
    delete dom.children
    return <div {...dom}>{props.children}</div>
  }
  const Select = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  const SelectTrigger = ({ children }: { children?: ReactNode }) => <span>{children}</span>
  const SelectValue = () => null
  const SelectContent = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  const SelectItem = ({ children }: { children?: ReactNode }) => <span>{children}</span>
  return {
    Button,
    Card,
    CardContent,
    Select,
    SelectTrigger,
    SelectValue,
    SelectContent,
    SelectItem,
    cn: (...values: Array<string | false | null | undefined>) => values.filter(Boolean).join(' '),
  }
})

vi.mock('../../app/(main)/agent-workbench/components/AgentCard', () => ({
  normalizeAgent: (raw: { agentId?: string; id?: string; name: string }) => ({
    ...raw,
    id: raw.agentId ?? raw.id ?? raw.name,
  }),
  AgentCard: ({
    agent,
    onAction,
  }: {
    agent: { id: string; name: string }
    onAction: (action: string) => void
  }) => (
    <div>
      <span>{agent.name}</span>
      <button type="button" onClick={() => onAction('delete')}>
        删除{agent.name}
      </button>
    </div>
  ),
  AgentDetailCard: () => null,
}))

import AgentWorkbenchPage from '../../app/(main)/agent-workbench/page'

function rawAgent(id: string, name: string) {
  return { agentId: id, id, name }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('AgentWorkbenchPage 智能体工作台', () => {
  it('首屏失败显示错误并可重试，请求固定分页参数', async () => {
    fetchApiMock
      .mockResolvedValueOnce({ success: false, error: '加载失败' })
      .mockResolvedValueOnce({
        success: true,
        data: { list: [rawAgent('a1', '智能体甲')], total: 1 },
      })

    render(<AgentWorkbenchPage />)

    expect(await screen.findByText('加载失败')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(await screen.findByText('智能体甲')).toBeTruthy()
    expect(String(fetchApiMock.mock.calls[0][0])).toContain('page=1&pageSize=50')
  })

  it('支持加载更多并去重追加，达到总数后隐藏按钮', async () => {
    fetchApiMock
      .mockResolvedValueOnce({
        success: true,
        data: { list: [rawAgent('a1', '智能体甲')], total: 2 },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { list: [rawAgent('a1', '智能体甲'), rawAgent('a2', '智能体乙')], total: 2 },
      })

    render(<AgentWorkbenchPage />)
    expect(await screen.findByText('智能体甲')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'agentWorkbench.loadMore' }))

    expect(await screen.findByText('智能体乙')).toBeTruthy()
    expect(screen.getAllByText('智能体甲')).toHaveLength(1)
    expect(String(fetchApiMock.mock.calls[1][0])).toContain('page=2&pageSize=50')
    expect(screen.queryByRole('button', { name: 'agentWorkbench.loadMore' })).toBeNull()
  })

  it('删除前必须二次确认，取消不请求，确认后提示已删除而非暂停', async () => {
    fetchApiMock
      .mockResolvedValueOnce({
        success: true,
        data: { list: [rawAgent('a1', '智能体甲')], total: 1 },
      })
      .mockResolvedValueOnce({ success: true, data: {} })
      .mockResolvedValueOnce({ success: true, data: { list: [], total: 0 } })

    render(<AgentWorkbenchPage />)
    expect(await screen.findByText('智能体甲')).toBeTruthy()

    confirmMock.mockResolvedValueOnce(false)
    fireEvent.click(screen.getByRole('button', { name: '删除智能体甲' }))
    await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1))
    expect(confirmMock.mock.calls[0][0]).toMatchObject({ variant: 'destructive' })
    expect(fetchApiMock).toHaveBeenCalledTimes(1)

    confirmMock.mockResolvedValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: '删除智能体甲' }))
    await waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(3))
    expect(String(fetchApiMock.mock.calls[1][0])).toContain('/api/agents/a1')
    expect(fetchApiMock.mock.calls[1][1]).toMatchObject({ method: 'DELETE' })
    expect(String(toastSuccessMock.mock.calls.at(-1)?.[0])).toContain('agentWorkbench.deleteSuccess')
    expect(String(toastSuccessMock.mock.calls.at(-1)?.[0])).not.toContain('actionPause')
  })
})