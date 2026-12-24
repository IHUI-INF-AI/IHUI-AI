import * as React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import AccountPoolPage from '../page'

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  checkin: vi.fn(),
  remove: vi.fn(),
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    listAccountPool: (...a: unknown[]) => mocks.list(...a),
    createAccountPool: (...a: unknown[]) => mocks.create(...a),
    updateAccountPool: (...a: unknown[]) => mocks.update(...a),
    checkinAccountPool: (...a: unknown[]) => mocks.checkin(...a),
    deleteAccountPool: (...a: unknown[]) => mocks.remove(...a),
  }
})

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/components/common/Toaster', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true, ready: true }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) => <div data-testid="gate">{message}</div>,
  Empty: ({ title }: { title: string }) => <div>{title}</div>,
  PageShell: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/chat/fallback-models', () => ({
  resolveVendorDisplayName: (code: string) => code,
}))

const ROW = {
  id: 'a1',
  providerCode: 'trae',
  uid: 'u1',
  name: '主号',
  isEnabled: true,
  healthStatus: 'healthy',
  tokenExpiresAt: null,
  totalCalls: 12,
  checkinPending: false,
  checkinSyncedAt: null,
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AccountPoolPage />
    </QueryClientProvider>,
  )
}

describe('账号池页', () => {
  beforeEach(() => {
    cleanup()
    mocks.calls.length = 0
    mocks.list.mockReset()
    mocks.list.mockImplementation(() => {
      mocks.calls.push('list')
      return Promise.resolve({ success: true, data: { list: [ROW], total: 1 } })
    })
    mocks.create.mockReset()
    mocks.create.mockImplementation(() => {
      mocks.calls.push('create')
      return Promise.resolve({ success: true, data: {} })
    })
    mocks.update.mockReset()
    mocks.update.mockImplementation((id: string) => {
      mocks.calls.push(`toggle:${id}`)
      return Promise.resolve({ success: true, data: {} })
    })
    mocks.checkin.mockReset()
    mocks.checkin.mockImplementation((id: string) => {
      mocks.calls.push(`checkin:${id}`)
      return Promise.resolve({ success: true, data: {} })
    })
    mocks.remove.mockReset()
    mocks.remove.mockImplementation((id: string) => {
      mocks.calls.push(`delete:${id}`)
      return Promise.resolve({ success: true, data: {} })
    })
  })

  it('渲染列表与汇总信息，列表取数走 listAccountPool', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('主号')).toBeTruthy())
    expect(screen.getByText(/u1/)).toBeTruthy()
    expect(screen.getByText('accountPool.summary')).toBeTruthy()
    expect(mocks.calls).toContain('list')
  })

  it('新增表单：必填为空时保存禁用，填写后 trim 提交并走 createAccountPool', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('主号')).toBeTruthy())

    fireEvent.click(screen.getByText('accountPool.add'))
    const save = screen.getByText('accountPool.save').closest('button') as HTMLButtonElement
    expect(save.disabled).toBe(true)

    fireEvent.change(screen.getByLabelText('accountPool.name'), { target: { value: ' 新号 ' } })
    fireEvent.change(screen.getByLabelText('accountPool.token'), { target: { value: ' tok ' } })
    expect(save.disabled).toBe(false)
    fireEvent.click(save)

    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        providerCode: 'trae',
        name: '新号',
        token: 'tok',
        refreshToken: undefined,
      }),
    )
  })

  it('签到 / 启停 / 删除各自命中对应接口，删除需要二次确认', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('主号')).toBeTruthy())

    fireEvent.click(screen.getByText('accountPool.checkin'))
    await waitFor(() => expect(mocks.calls).toContain('checkin:a1'))

    fireEvent.click(screen.getByText('accountPool.disable'))
    await waitFor(() => expect(mocks.calls).toContain('toggle:a1'))
    expect(mocks.update).toHaveBeenCalledWith('a1', { isEnabled: false })

    fireEvent.click(screen.getByText('accountPool.delete'))
    expect(mocks.remove).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('accountPool.confirmDelete'))
    await waitFor(() => expect(mocks.calls).toContain('delete:a1'))
  })

  it('返回签到助手入口指向 /checkin', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('主号')).toBeTruthy())
    expect(screen.getByText('accountPool.backToCheckin').closest('a')?.getAttribute('href')).toBe(
      '/checkin',
    )
  })
})
