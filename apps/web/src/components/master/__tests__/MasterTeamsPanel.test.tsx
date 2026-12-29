// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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

vi.mock('@/lib/agent-team', () => ({
  listAgentTeams: vi.fn(),
  createAgentTeam: vi.fn(),
  getAgentTeam: vi.fn(),
  dissolveAgentTeam: vi.fn(),
  addAgentTeamMember: vi.fn(),
  removeAgentTeamMember: vi.fn(),
  listTeamInbox: vi.fn(),
  sendTeamMessage: vi.fn(),
  discussTeam: vi.fn(),
  markTeamInboxRead: vi.fn(),
  markAllTeamInboxRead: vi.fn(),
}))

const panelMocks = vi.hoisted(() => ({
  setPendingAiPrompt: vi.fn(),
  openMaster: vi.fn(),
}))

vi.mock('@/lib/ai-handoff-pending', () => ({
  setPendingAiPrompt: panelMocks.setPendingAiPrompt,
}))

vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster: panelMocks.openMaster }) },
}))

vi.mock('@/components/master/master-api', () => ({
  masterApi: vi.fn(),
}))

import {
  addAgentTeamMember,
  createAgentTeam,
  discussTeam,
  dissolveAgentTeam,
  getAgentTeam,
  listAgentTeams,
  listTeamInbox,
  markAllTeamInboxRead,
  markTeamInboxRead,
  removeAgentTeamMember,
  sendTeamMessage,
  type AgentTeamInboxEntry,
  type AgentTeamMember,
} from '@/lib/agent-team'
import type { AgentTeam, AgentTeamView } from '@ihui/shared/agent-teams'
import { masterApi } from '@/components/master/master-api'
import { MasterTeamsPanel } from '../MasterTeamsPanel'

const activeTeam: AgentTeam = {
  id: 't-active',
  ownerId: 'u-owner',
  name: '内容生产线',
  status: 'active',
  createdAt: '2026-12-08T02:00:00.000Z',
  dissolvedAt: null,
}

const dissolvedTeam: AgentTeam = {
  id: 't-old',
  ownerId: 'u-owner',
  name: '旧项目组',
  status: 'dissolved',
  createdAt: '2026-12-01T02:00:00.000Z',
  dissolvedAt: '2026-12-05T02:00:00.000Z',
}

const members: AgentTeamMember[] = [
  {
    id: 'm-1',
    teamId: activeTeam.id,
    memberKind: 'human',
    memberId: 'u-owner',
    role: 'lead',
    joinedAt: '2026-12-08T02:00:00.000Z',
    leftAt: null,
  },
  {
    id: 'm-2',
    teamId: activeTeam.id,
    memberKind: 'agent',
    memberId: 'writer',
    role: 'member',
    joinedAt: '2026-12-08T02:10:00.000Z',
    leftAt: null,
  },
]

const activeView: AgentTeamView = { team: activeTeam, members }

const inboxEntries: AgentTeamInboxEntry[] = [
  {
    id: 'e-1',
    teamId: activeTeam.id,
    fromMemberKind: 'human',
    fromMemberId: 'u-owner',
    toMemberKind: 'agent',
    toMemberId: 'writer',
    kind: 'message',
    payload: { text: '把周报框架先搭出来' },
    readAt: null,
    createdAt: '2026-12-08T02:40:00.000Z',
  },
  {
    id: 'e-2',
    teamId: activeTeam.id,
    fromMemberKind: 'agent',
    fromMemberId: 'writer',
    toMemberKind: 'human',
    toMemberId: 'u-owner',
    kind: 'handoff',
    payload: { artifactPath: 'reports/weekly.md', sizeBytes: 2048 },
    readAt: null,
    createdAt: '2026-12-08T02:50:00.000Z',
  },
]

beforeEach(() => {
  vi.mocked(listAgentTeams).mockResolvedValue({
    items: [
      { team: activeTeam, memberCount: 2 },
      { team: dissolvedTeam, memberCount: 0 },
    ],
  })
  vi.mocked(getAgentTeam).mockResolvedValue(activeView)
  vi.mocked(createAgentTeam).mockResolvedValue({
    team: { ...activeTeam, name: '新团队' },
    members: [members[0]!],
  })
  vi.mocked(dissolveAgentTeam).mockResolvedValue({ ...activeTeam, status: 'dissolved' })
  vi.mocked(addAgentTeamMember).mockResolvedValue(members[1]!)
  vi.mocked(removeAgentTeamMember).mockResolvedValue({
    ...members[1]!,
    leftAt: '2026-12-08T02:20:00.000Z',
  })
  vi.mocked(listTeamInbox).mockResolvedValue({ entries: [] })
  vi.mocked(sendTeamMessage).mockResolvedValue({ entry: inboxEntries[0]!, duplicated: false })
  vi.mocked(discussTeam).mockResolvedValue({
    discussion: { state: 'pending', agents: 2, rounds: 2 },
  })
  vi.mocked(markTeamInboxRead).mockResolvedValue({
    ...inboxEntries[1]!,
    readAt: '2026-12-08T03:00:00.000Z',
  })
  vi.mocked(masterApi).mockResolvedValue({
    items: [
      { id: 'writer', name: 'writer', displayName: '写手' },
      { id: 'reviewer', name: 'reviewer', displayName: '审稿人' },
    ],
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterTeamsPanel', () => {
  it('把在用的和已解散的团队都列出来', async () => {
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    expect(screen.getByText('旧项目组')).toBeTruthy()
    expect(screen.getByText(/2 名成员/)).toBeTruthy()
  })

  it('输入名字建队，成功后直接进详情', async () => {
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())

    fireEvent.change(screen.getByLabelText('新团队名字'), { target: { value: '新团队' } })
    fireEvent.click(screen.getByRole('button', { name: /建队/ }))

    await waitFor(() => expect(createAgentTeam).toHaveBeenCalledWith('新团队'))
    await waitFor(() => expect(screen.getByText('新团队')).toBeTruthy())
  })

  it('打开详情能看成员，并可在确认后解散', async () => {
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))

    await waitFor(() => expect(getAgentTeam).toHaveBeenCalledWith('t-active'))
    // 「写手」在成员行和收件人下拉里各出现一次，取首个即可。
    await waitFor(() => expect(screen.getAllByText('写手').length).toBeGreaterThan(0))
    expect(screen.getByText('我')).toBeTruthy()
    expect(screen.getByRole('button', { name: '把写手移出团队' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '解散团队' }))
    expect(screen.getByText('解散这个团队？')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '解散' }))

    await waitFor(() => expect(dissolveAgentTeam).toHaveBeenCalledWith('t-active'))
  })

  it('可以把智能体拉进团队', async () => {
    vi.mocked(getAgentTeam)
      .mockResolvedValueOnce(activeView)
      .mockResolvedValueOnce({
        team: activeTeam,
        members: [
          ...members,
          {
            id: 'm-3',
            teamId: activeTeam.id,
            memberKind: 'agent',
            memberId: 'reviewer',
            role: 'member',
            joinedAt: '2026-12-08T02:30:00.000Z',
            leftAt: null,
          },
        ],
      })

    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(screen.getByText('写手')).toBeTruthy())

    fireEvent.change(screen.getByLabelText('选择要拉进团队的智能体'), {
      target: { value: 'reviewer' },
    })
    fireEvent.click(screen.getByRole('button', { name: '加入' }))

    await waitFor(() =>
      expect(addAgentTeamMember).toHaveBeenCalledWith('t-active', {
        memberKind: 'agent',
        memberId: 'reviewer',
        role: 'member',
      }),
    )
    await waitFor(() => expect(screen.getAllByText('审稿人').length).toBeGreaterThan(0))
  })

  it('可以把智能体移出团队', async () => {
    vi.mocked(getAgentTeam)
      .mockResolvedValueOnce(activeView)
      .mockResolvedValueOnce({ team: activeTeam, members: [members[0]!] })

    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(screen.getByText('写手')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '把写手移出团队' }))

    await waitFor(() =>
      expect(removeAgentTeamMember).toHaveBeenCalledWith('t-active', 'agent', 'writer'),
    )
    await waitFor(() => expect(screen.queryByRole('button', { name: '把写手移出团队' })).toBeNull())
  })

  it('没有团队时给建队指引', async () => {
    vi.mocked(listAgentTeams).mockResolvedValue({ items: [] })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('还没有协作团队。')).toBeTruthy())
    expect(screen.getByText(/在上面起一个名字/)).toBeTruthy()
  })

  it('详情里能看到团队通讯：消息正文、产物路径和未读', async () => {
    vi.mocked(listTeamInbox).mockResolvedValue({ entries: inboxEntries })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))

    await waitFor(() => expect(listTeamInbox).toHaveBeenCalledWith('t-active'))
    expect(screen.getByText('把周报框架先搭出来')).toBeTruthy()
    expect(screen.getByText(/reports\/weekly\.md/)).toBeTruthy()
    // 未读点只算投给本人的那条；投给智能体(写手)的那条不该冒红点，否则永远清不掉。
    expect(screen.getAllByLabelText('未读')).toHaveLength(1)
  })

  it('给成员发一条消息，幂等键由前端生成', async () => {
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(screen.getByText('写手')).toBeTruthy())

    fireEvent.change(screen.getByLabelText('选择消息收件人'), { target: { value: 'writer' } })
    fireEvent.change(screen.getByLabelText('团队消息内容'), {
      target: { value: '搭个框架先' },
    })
    fireEvent.click(screen.getByRole('button', { name: '发送团队消息' }))

    await waitFor(() => expect(sendTeamMessage).toHaveBeenCalledTimes(1))
    const [, input] = vi.mocked(sendTeamMessage).mock.calls[0] ?? []
    expect(input).toMatchObject({
      toMemberKind: 'agent',
      toMemberId: 'writer',
      text: '搭个框架先',
    })
    expect(String((input as { idempotencyKey: string }).idempotencyKey)).toMatch(/^web_/)
  })

  it('默认让收件智能体立刻执行：dispatch=true，成功后明说回复已回来', async () => {
    vi.mocked(sendTeamMessage).mockResolvedValue({
      entry: inboxEntries[0]!,
      duplicated: false,
      dispatch: { state: 'completed', entryId: 'e-reply' },
    })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(screen.getByText('写手')).toBeTruthy())

    fireEvent.change(screen.getByLabelText('选择消息收件人'), { target: { value: 'writer' } })
    fireEvent.change(screen.getByLabelText('团队消息内容'), {
      target: { value: '把周报框架搭出来' },
    })
    const toggle = screen.getByRole('checkbox', { name: /让 TA 立刻执行/ }) as HTMLInputElement
    expect(toggle.checked).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '发送团队消息' }))

    await waitFor(() => expect(sendTeamMessage).toHaveBeenCalledTimes(1))
    const [, input] = vi.mocked(sendTeamMessage).mock.calls[0] ?? []
    expect(input).toMatchObject({ dispatch: true })
    await waitFor(() => expect(screen.getByText(/它的回复已经回到团队通讯里/)).toBeTruthy())
  })

  it('取消勾选后只留言不执行：dispatch=false', async () => {
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(screen.getByText('写手')).toBeTruthy())

    fireEvent.change(screen.getByLabelText('选择消息收件人'), { target: { value: 'writer' } })
    fireEvent.change(screen.getByLabelText('团队消息内容'), { target: { value: '先看下这个' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /让 TA 立刻执行/ }))
    fireEvent.click(screen.getByRole('button', { name: '发送团队消息' }))

    await waitFor(() => expect(sendTeamMessage).toHaveBeenCalledTimes(1))
    const [, input] = vi.mocked(sendTeamMessage).mock.calls[0] ?? []
    expect(input).toMatchObject({ dispatch: false })
  })

  it('执行失败时把原因带回界面，不报成功', async () => {
    vi.mocked(sendTeamMessage).mockResolvedValue({
      entry: inboxEntries[0]!,
      duplicated: false,
      dispatch: { state: 'failed', error: '执行入口返回 HTTP 503' },
    })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(screen.getByText('写手')).toBeTruthy())

    fireEvent.change(screen.getByLabelText('选择消息收件人'), { target: { value: 'writer' } })
    fireEvent.change(screen.getByLabelText('团队消息内容'), { target: { value: '跑一下' } })
    fireEvent.click(screen.getByRole('button', { name: '发送团队消息' }))

    await waitFor(() => expect(screen.getByText(/执行没跑完：执行入口返回 HTTP 503/)).toBeTruthy())
  })

  it('本人收件箱的未读可以标记已读', async () => {
    vi.mocked(listTeamInbox).mockResolvedValue({ entries: inboxEntries })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))

    await waitFor(() => expect(screen.getByText(/reports\/weekly\.md/)).toBeTruthy())
    // 只有“写手转交给我的那条”能由我标记，发给 agent 的那条要 lead 代管，
    // 但当前登录人正是 lead，两条都可标。
    const buttons = screen.getAllByRole('button', { name: '标记已读' })
    expect(buttons.length).toBe(2)
    fireEvent.click(buttons[1]!)

    await waitFor(() => expect(markTeamInboxRead).toHaveBeenCalledWith('t-active', 'e-2'))
  })

  it('派单失败的那条在时间线上能被一眼认出', async () => {
    vi.mocked(listTeamInbox).mockResolvedValue({
      entries: [
        {
          ...inboxEntries[0]!,
          id: 'e-fail',
          kind: 'system',
          readAt: '2026-12-08T03:00:00.000Z',
          payload: { text: '派单没有跑完：执行入口返回 HTTP 503', dispatchFailed: true },
        },
      ],
    })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))

    await waitFor(() => expect(listTeamInbox).toHaveBeenCalledWith('t-active'))
    expect(screen.getByText('派单失败')).toBeTruthy()
    expect(screen.getByText(/派单没有跑完/)).toBeTruthy()
  })

  it('一次把未读全清：走批量端点并回执条数', async () => {
    vi.mocked(listTeamInbox).mockResolvedValue({ entries: inboxEntries })
    vi.mocked(markAllTeamInboxRead).mockResolvedValue({ marked: 2 })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(listTeamInbox).toHaveBeenCalledWith('t-active'))

    fireEvent.click(screen.getByRole('button', { name: '全部标记已读' }))

    await waitFor(() => expect(markAllTeamInboxRead).toHaveBeenCalledWith('t-active'))
    expect(screen.queryAllByLabelText('未读')).toHaveLength(0)
    expect(screen.getByText(/已把 2 条标成已读/)).toBeTruthy()
  })

  it('列表总览显示三组统计，并可把协调提示词交给总管后收起工作区', async () => {
    const onAfterHandoff = vi.fn()
    render(<MasterTeamsPanel onAfterHandoff={onAfterHandoff} />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())

    expect(screen.getByText(/进行中团队/)).toBeTruthy()
    expect(screen.getByText(/在队成员/)).toBeTruthy()
    expect(screen.getAllByText(/已解散/).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: /让总管统一协调/ }))
    expect(panelMocks.setPendingAiPrompt).toHaveBeenCalledTimes(1)
    const prompt = panelMocks.setPendingAiPrompt.mock.calls[0]?.[0] as string
    expect(prompt).toContain('1 支进行中团队')
    expect(prompt).toContain('2 名成员')
    expect(prompt).toContain('催办和接管')
    expect(panelMocks.openMaster).toHaveBeenCalledTimes(1)
    expect(onAfterHandoff).toHaveBeenCalledTimes(1)
  })

  it('队内至少两个智能体时可发起全队研讨，并用幂等键提交', async () => {
    vi.mocked(getAgentTeam).mockResolvedValue({
      team: activeTeam,
      members: [
        ...members,
        {
          id: 'm-3',
          teamId: activeTeam.id,
          memberKind: 'agent',
          memberId: 'reviewer',
          role: 'member',
          joinedAt: '2026-12-08T02:30:00.000Z',
          leftAt: null,
        },
      ],
    })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(screen.getByText('写手')).toBeTruthy())

    fireEvent.change(screen.getByLabelText('团队消息内容'), {
      target: { value: '围绕新品发布讨论一下' },
    })
    fireEvent.click(screen.getByRole('button', { name: /全队研讨/ }))

    await waitFor(() => expect(discussTeam).toHaveBeenCalledTimes(1))
    const [teamId, input] = vi.mocked(discussTeam).mock.calls[0] ?? []
    expect(teamId).toBe('t-active')
    expect(input).toMatchObject({ text: '围绕新品发布讨论一下' })
    expect(String((input as { idempotencyKey: string }).idempotencyKey)).toMatch(/^web_discuss_/)
    await waitFor(() =>
      expect(screen.getByText(/已交给全队 2 个智能体，自动 2 轮研讨/)).toBeTruthy(),
    )
    expect((screen.getByLabelText('团队消息内容') as HTMLInputElement).value).toBe('')
  })

  it('全队研讨汇总在团队通讯里显示成专门条目', async () => {
    vi.mocked(listTeamInbox).mockResolvedValue({
      entries: [
        {
          ...inboxEntries[0]!,
          id: 'e-summary',
          kind: 'system',
          readAt: '2026-12-08T03:00:00.000Z',
          payload: { text: '全队研讨汇总：2 轮 · 2 名成员', teamDiscussionSummary: true },
        },
      ],
    })
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))

    await waitFor(() => expect(screen.getByText('全队研讨汇总')).toBeTruthy())
    expect(screen.getByText(/2 轮 · 2 名成员/)).toBeTruthy()
  })

  it('团队详情打开后每 5 秒自动刷新团队通讯', async () => {
    render(<MasterTeamsPanel />)
    await waitFor(() => expect(screen.getByText('内容生产线')).toBeTruthy())
    fireEvent.click(screen.getByText('内容生产线'))
    await waitFor(() => expect(listTeamInbox).toHaveBeenCalledTimes(1))

    await waitFor(
      () => expect(vi.mocked(listTeamInbox).mock.calls.length).toBeGreaterThanOrEqual(2),
      { timeout: 7000 },
    )
  }, 10000)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
