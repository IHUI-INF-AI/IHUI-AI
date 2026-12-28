import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    listKnowledgeSpaces: (...a: unknown[]) => mocks.list(...a),
    createKnowledgeSpace: (...a: unknown[]) => mocks.create(...a),
  }
})

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))

vi.mock('../_components/SpaceMembersPanel', () => ({
  SpaceMembersPanel: ({ space }: { space: { id: string } }) => (
    <div data-testid="members-panel">{space.id}</div>
  ),
}))

vi.mock('../_components/KnowledgeItemList', () => ({
  KnowledgeItemList: ({ space }: { space: { id: string } }) => (
    <div data-testid="items-panel">{space.id}</div>
  ),
}))

import TeamKnowledgePage from '../page'

const SPACES = [
  { id: 's1', name: '空间一', myRole: 'owner', visibility: 'team' },
  { id: 's2', name: '空间二', myRole: 'viewer', visibility: 'restricted' },
]

async function searchTeam(teamId: string) {
  fireEvent.change(screen.getByLabelText('teamKnowledge.teamLabel'), {
    target: { value: teamId },
  })
  fireEvent.click(screen.getByText('teamKnowledge.searchBtn'))
}

describe('团队知识页', () => {
  beforeEach(() => {
    cleanup()
    window.localStorage.clear()
    mocks.list.mockReset()
    mocks.list.mockResolvedValue(SPACES)
    mocks.create.mockReset()
  })

  it('输入团队 ID 查询后展示空间列表，默认选中首个空间并挂载成员与条目面板', async () => {
    render(<TeamKnowledgePage />)
    await searchTeam('team-1')

    await waitFor(() => expect(mocks.list).toHaveBeenCalledWith({ teamId: 'team-1' }))
    expect(await screen.findByText('空间一')).toBeTruthy()
    expect(screen.getByText('空间二')).toBeTruthy()
    expect(screen.getByTestId('members-panel').textContent).toBe('s1')
    expect(screen.getByTestId('items-panel').textContent).toBe('s1')
    expect(window.localStorage.getItem('ihui:team-knowledge:teamId')).toBe('team-1')
  })

  it('切换空间后成员与条目面板跟着切到选中空间', async () => {
    render(<TeamKnowledgePage />)
    await searchTeam('team-1')
    await screen.findByText('空间二')

    fireEvent.click(screen.getByText('空间二'))
    await waitFor(() => expect(screen.getByTestId('members-panel').textContent).toBe('s2'))
    expect(screen.getByTestId('items-panel').textContent).toBe('s2')
  })
})
