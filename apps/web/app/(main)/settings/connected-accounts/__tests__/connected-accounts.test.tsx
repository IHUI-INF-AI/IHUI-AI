// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 已连接账号 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 ConnectedAccountsScreen;
 *  ② Web 的 settings.* 词条与三平台中文名走 labels / platformLabelOf 注入,屏内不硬取另一套键;
 *  ③ 解绑先弹二次确认,确认后才 DELETE /auth/bindings/:id。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import ConnectedAccountsPage from '../page'

interface CapturedProps {
  bindings: { id: string; platform: string; createdAtText: string }[]
  loading: boolean
  labels?: Record<string, string>
  platformLabelOf?: (platform: string) => string
  onUnbind: (b: { id: string }) => void
  onBindOnWeb: (platform: string) => void
  error: string | null
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  deletes: [] as string[],
  data: {
    items: [{ id: 'b1', platform: 'wechat', createdAt: '2026-12-02T08:30:00Z' }],
  },
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))

vi.mock('@/components/feedback', () => ({
  ConfirmDialog: (props: { open: boolean; onConfirm: () => void }) =>
    props.open
      ? React.createElement(
          'button',
          { 'data-testid': 'confirm', onClick: props.onConfirm },
          'confirm',
        )
      : null,
}))

vi.mock('@/lib/api', () => ({
  fetchApi: (url: string, init?: { method?: string }) => {
    if (init?.method === 'DELETE') {
      mocks.deletes.push(url)
      return Promise.resolve({ success: true })
    }
    return Promise.resolve({ success: true, data: mocks.data })
  },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: mocks.data.items,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useMutation: (opts: {
    mutationFn: (id: string) => Promise<unknown>
    onSuccess?: (r: unknown) => void
  }) => ({
    mutate: (id: string) => {
      void opts.mutationFn(id).then((r) => opts.onSuccess?.(r))
    },
    isPending: false,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  ConnectedAccountsScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'connected-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 ConnectedAccountsScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.deletes.length = 0
})

describe('已连接账号 × ConnectedAccountsScreen 装配', () => {
  it('渲染体交给共享屏,词条与平台名按 Web 那套注入', () => {
    const { getByTestId } = render(React.createElement(ConnectedAccountsPage))
    expect(getByTestId('connected-screen')).toBeTruthy()
    const props = lastProps()
    expect(props.labels?.title).toBe('connectedAccountsPlatform')
    expect(props.labels?.unbind).toBe('connectedAccountsUnbind')
    expect(props.platformLabelOf?.('wechat')).toBe('微信')
    expect(props.platformLabelOf?.('github')).toBe('GitHub')
  })

  it('绑定时间注入前已按 locale 格式化', () => {
    render(React.createElement(ConnectedAccountsPage))
    const b = lastProps().bindings[0]
    expect(b?.createdAtText).toBeTruthy()
    expect(b?.createdAtText).not.toContain('T08:30')
  })

  it('解绑先弹确认,确认后才 DELETE', async () => {
    const { queryByTestId, getByTestId } = render(React.createElement(ConnectedAccountsPage))
    expect(queryByTestId('confirm')).toBeNull()
    await act(async () => {
      lastProps().onUnbind({ id: 'b1' })
    })
    expect(mocks.deletes).toEqual([])
    await act(async () => {
      getByTestId('confirm').click()
    })
    expect(mocks.deletes).toEqual(['/auth/bindings/b1'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
