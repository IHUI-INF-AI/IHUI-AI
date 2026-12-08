// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

/** 捕获传给共享屏的 props，只验证承载器接线，不渲染 RN 实体。 */
const captured: { props?: Record<string, unknown> } = {}

vi.mock('@ihui/rn-app/pilot', () => ({
  TeamKnowledgeScreen: (props: Record<string, unknown>) => {
    captured.props = props
    return <div data-testid="tk-screen">screen</div>
  },
}))

const listKnowledgeSpaces = vi.fn()
const createKnowledgeSpace = vi.fn()

vi.mock('@ihui/api-client', () => ({
  listKnowledgeSpaces: (...args: unknown[]) => listKnowledgeSpaces(...args),
  createKnowledgeSpace: (...args: unknown[]) => createKnowledgeSpace(...args),
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('@/components/feedback', () => ({
  confirmDialog: vi.fn(async () => true),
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

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

import TeamKnowledgePage from '../page'

type ScreenProps = {
  teamId: string
  spaces: Array<{ id: string }>
  selectedSpaceId: string
  onChangeTeamId: (v: string) => void
  onSearch: () => Promise<void>
  renderMembers: (id: string) => React.ReactNode
  renderItems: (id: string) => React.ReactNode
}

const spaces = [
  { id: 's1', name: '空间一', myRole: 'owner', visibility: 'team' },
  { id: 's2', name: '空间二', myRole: 'viewer', visibility: 'restricted' },
]

/** 改完 teamId 后必须等一次重渲染，拿到的 onSearch 才用新值。 */
async function setTeamAndSearch(value: string) {
  const before = captured.props as ScreenProps
  before.onChangeTeamId(value)
  await waitFor(() => expect((captured.props as ScreenProps).teamId).toBe(value))
  await (captured.props as ScreenProps).onSearch()
}

describe('团队知识页（共享屏承载器）', () => {
  beforeEach(() => {
    captured.props = undefined
    listKnowledgeSpaces.mockReset()
    createKnowledgeSpace.mockReset()
    window.localStorage.clear()
  })

  it('查询后把空间列表与首个选中项传给共享屏', async () => {
    listKnowledgeSpaces.mockResolvedValue(spaces)
    render(<TeamKnowledgePage />)

    await waitFor(() => expect(captured.props).toBeDefined())
    await setTeamAndSearch('team-1')

    await waitFor(() => expect((captured.props as ScreenProps).spaces).toHaveLength(2))
    expect(listKnowledgeSpaces).toHaveBeenCalledWith({ teamId: 'team-1' })
    expect((captured.props as ScreenProps).selectedSpaceId).toBe('s1')
    expect(screen.getByTestId('tk-screen')).toBeTruthy()
  })

  it('两个注入槽按空间取到各自的 web 富面板', async () => {
    listKnowledgeSpaces.mockResolvedValue(spaces)
    render(<TeamKnowledgePage />)

    await waitFor(() => expect(captured.props).toBeDefined())
    await setTeamAndSearch('team-1')
    await waitFor(() => expect((captured.props as ScreenProps).spaces).toHaveLength(2))

    const { renderMembers, renderItems } = captured.props as ScreenProps

    const members = render(<>{renderMembers('s2')}</>)
    expect(members.getByTestId('members-panel').textContent).toBe('s2')
    members.unmount()

    const items = render(<>{renderItems('s2')}</>)
    expect(items.getByTestId('items-panel').textContent).toBe('s2')
    items.unmount()

    // 不存在的空间不渲染任何东西
    expect(renderMembers('nope')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
