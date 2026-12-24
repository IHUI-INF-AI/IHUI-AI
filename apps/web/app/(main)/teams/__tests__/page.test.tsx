import * as React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const fetchTeamsMock = vi.hoisted(() => vi.fn())
const createTeamMock = vi.hoisted(() => vi.fn())

vi.mock('../helpers', () => ({
  fetchTeams: fetchTeamsMock,
  createTeam: createTeamMock,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}))
vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) => <div data-testid="gate">{message}</div>,
  PageShell: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/lib/date-utils', () => ({ formatDate: (v: string) => (v ? v.slice(0, 10) : '') }))

import TeamsPage from '../page'

const TEAM = {
  id: 'tm1',
  name: '内容组',
  slug: 'content',
  description: '',
  memberCount: 3,
  createdAt: '2026-12-01T10:00:00.000Z',
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <TeamsPage />
    </QueryClientProvider>,
  )
}

describe('协作团队页', () => {
  beforeEach(() => {
    cleanup()
    fetchTeamsMock.mockReset()
    fetchTeamsMock.mockResolvedValue([TEAM])
    createTeamMock.mockReset()
    createTeamMock.mockResolvedValue({ ...TEAM, id: 'new-team' })
  })

  it('展示团队卡与进入链接，描述为空时回落到 slug', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('内容组')).toBeTruthy())
    expect(screen.getByText('content')).toBeTruthy()
    expect(screen.getByText('teams.memberCount')).toBeTruthy()
    expect(screen.getByText('teams.enter').closest('a')?.getAttribute('href')).toBe('/teams/tm1')
  })

  it('name 与 slug 分别校验，合法后 trim 再提交', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('内容组')).toBeTruthy())

    fireEvent.click(screen.getByText('teams.newTeam'))
    const submit = await screen.findByText('teams.create')
    fireEvent.submit(submit.closest('form')!)

    expect(await screen.findByText('teams.nameRequired')).toBeTruthy()
    expect(createTeamMock).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('teams.name'), { target: { value: ' 内容组 ' } })
    fireEvent.submit(submit.closest('form')!)
    expect(await screen.findByText('teams.slugRequired')).toBeTruthy()
    expect(createTeamMock).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('teams.slug'), { target: { value: ' content ' } })
    fireEvent.change(screen.getByLabelText('teams.description'), { target: { value: ' 组 ' } })
    fireEvent.submit(submit.closest('form')!)
    await waitFor(() => expect(createTeamMock).toHaveBeenCalledTimes(1))
    expect(createTeamMock.mock.calls[0]?.[0]).toEqual({
      name: '内容组',
      slug: 'content',
      description: '组',
    })
  })

  it('描述留空时按 undefined 传，不塞空串', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('内容组')).toBeTruthy())

    fireEvent.click(screen.getByText('teams.newTeam'))
    fireEvent.change(await screen.findByLabelText('teams.name'), { target: { value: 'a' } })
    fireEvent.change(screen.getByLabelText('teams.slug'), { target: { value: 'b' } })
    fireEvent.change(screen.getByLabelText('teams.description'), { target: { value: '   ' } })
    const create = screen.getByText('teams.create')
    fireEvent.submit(create.closest('form')!)

    await waitFor(() => expect(createTeamMock).toHaveBeenCalledTimes(1))
    expect(createTeamMock.mock.calls[0]?.[0]).toEqual({
      name: 'a',
      slug: 'b',
      description: undefined,
    })
  })
})
