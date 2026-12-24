// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'

const captured: { props?: Record<string, unknown> } = {}

vi.mock('@ihui/rn-app/pilot', () => ({
  TeamsScreen: (props: Record<string, unknown>) => {
    captured.props = props
    return <div data-testid="teams-screen">screen</div>
  },
}))

const createTeam = vi.fn()
vi.mock('../helpers', () => ({
  fetchTeams: vi.fn(),
  createTeam: (...a: unknown[]) => createTeam(...a),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}))
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) => <div data-testid="gate">{message}</div>,
  PageShell: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/lib/date-utils', () => ({ formatDate: (v: string) => (v ? v.slice(0, 10) : '') }))

const refetch = vi.fn(async () => undefined)
const invalidateQueries = vi.fn(async () => undefined)

vi.mock('@tanstack/react-query', async () => {
  // 用 Record 承接真实模块:避免 `typeof import()` 类型注解(consistent-type-imports 门禁)
  const actual = await vi.importActual<Record<string, unknown>>('@tanstack/react-query')
  return {
    ...actual,
    useQueryClient: () => ({ invalidateQueries }),
    useQuery: () => ({
      data: [
        {
          id: 'tm1',
          name: '内容组',
          slug: 'content',
          description: '',
          memberCount: 3,
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      isLoading: false,
      error: null,
      refetch,
    }),
    useMutation: ({
      mutationFn,
      onSuccess,
      onError,
    }: {
      mutationFn: (input: unknown) => Promise<unknown>
      onSuccess?: (data: unknown) => void
      onError?: (e: Error) => void
    }) => ({
      isPending: false,
      mutate: (input: unknown) => {
        void mutationFn(input)
          .then((data) => onSuccess?.(data))
          .catch((e: Error) => onError?.(e))
      },
    }),
  }
})

import TeamsPage from '../page'

describe('协作团队（共享屏承载器）', () => {
  beforeEach(() => {
    captured.props = undefined
    createTeam.mockReset()
    createTeam.mockResolvedValue({ id: 'new-team' })
    refetch.mockClear()
    invalidateQueries.mockClear()
  })

  it('团队按屏的契约传下去，日期在承载器侧格式化，列数交给屏', async () => {
    render(<TeamsPage />)
    await waitFor(() => expect(captured.props).toBeDefined())

    const props = captured.props as {
      teams: Array<{ id: string; name: string; createdAt: string }>
      loading: boolean
      numColumns: number
    }
    expect(props.teams).toEqual([
      {
        id: 'tm1',
        name: '内容组',
        slug: 'content',
        description: '',
        memberCount: 3,
        createdAt: '2026-12-01',
      },
    ])
    expect(props.loading).toBe(false)
    expect(props.numColumns).toBe(3)
  })

  it('name 与 slug 分别拦一次，合法后 trim 再提交', async () => {
    render(<TeamsPage />)
    await waitFor(() => expect(captured.props).toBeDefined())

    const patch = (p: Record<string, string>) => {
      act(() => {
        ;(captured.props as { onFormChange: (x: Record<string, string>) => void }).onFormChange(p)
      })
    }
    const submit = () => {
      act(() => {
        ;(captured.props as { onCreate: () => void }).onCreate()
      })
    }

    patch({ name: '   ', slug: 'x' })
    submit()
    expect(createTeam).not.toHaveBeenCalled()

    patch({ name: ' 内容组 ', slug: '  ' })
    submit()
    expect(createTeam).not.toHaveBeenCalled()

    patch({ name: ' 内容组 ', slug: ' content ', description: ' 组 ' })
    submit()
    expect(createTeam).toHaveBeenCalledWith({
      name: '内容组',
      slug: 'content',
      description: '组',
    })
  })

  it('描述留空时按 undefined 传，不塞空串', async () => {
    render(<TeamsPage />)
    await waitFor(() => expect(captured.props).toBeDefined())
    act(() => {
      ;(captured.props as { onFormChange: (x: Record<string, string>) => void }).onFormChange({
        name: 'a',
        slug: 'b',
        description: '   ',
      })
    })
    act(() => {
      ;(captured.props as { onCreate: () => void }).onCreate()
    })
    expect(createTeam).toHaveBeenCalledWith({ name: 'a', slug: 'b', description: undefined })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
