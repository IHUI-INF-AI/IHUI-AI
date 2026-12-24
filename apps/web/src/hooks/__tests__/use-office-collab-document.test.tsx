import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  close: vi.fn(),
  handlers: null as Record<string, ((evt: unknown) => void) | undefined> | null,
  auth: { token: 'token-1', user: { nickname: '张三', username: 'zhangsan' } },
}))

vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }))
vi.mock('@/lib/api-base-url', () => ({ resolveWsApiBaseUrl: () => 'ws://localhost:8800' }))
vi.mock('@ihui/api-client', () => ({
  subscribeUserBroadcast: (
    _config: unknown,
    handlers: Record<string, ((evt: unknown) => void) | undefined>,
  ) => {
    mocks.handlers = handlers
    return { close: mocks.close }
  },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (state: typeof mocks.auth) => unknown) => selector(mocks.auth),
    { getState: () => mocks.auth },
  ),
}))

import { useOfficeCollabDocument } from '../use-office-collab-document'

describe('useOfficeCollabDocument', () => {
  beforeEach(() => {
    mocks.fetchApi.mockReset()
    mocks.handlers = null
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return Promise.resolve({
          success: true,
          data: { seq: 1, peers: [], cells: [] },
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
  })

  it('首次同步不回放初始字段,本地字段变化才上报,远端补丁应用后不产生回声', async () => {
    const onRemoteFields = vi.fn()
    const { result, rerender } = renderHook(
      ({ fields }: { fields: Record<string, unknown> }) =>
        useOfficeCollabDocument({
          fileId: 'file-1',
          scope: 'docx',
          fields,
          onRemoteFields,
        }),
      { initialProps: { fields: { html: '<p>原始</p>' } } },
    )
    await waitFor(() => expect(result.current.synced).toBe(true))
    expect(
      mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/state')),
    ).toHaveLength(0)

    rerender({ fields: { html: '<p>本地修改</p>' } })
    await waitFor(() => {
      const calls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/state'),
      )
      expect(calls).toHaveLength(1)
    })
    const stateCall = mocks.fetchApi.mock.calls.find(([url]) =>
      String(url).endsWith('/collab/state'),
    )!
    expect(JSON.parse(stateCall[1].body as string)).toMatchObject({
      scope: 'docx',
      fields: { html: '<p>本地修改</p>' },
    })

    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'docx',
          peerId: 'peer-remote',
          fields: { html: '<p>远端正文</p>' },
          seq: 2,
          at: new Date().toISOString(),
        },
      })
    })
    expect(onRemoteFields).toHaveBeenCalledWith({ html: '<p>远端正文</p>' })
    // 面板把远端补丁写入状态后重新渲染,字段与基线一致不应再次上报。
    rerender({ fields: { html: '<p>远端正文</p>' } })
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect(
      mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/state')),
    ).toHaveLength(1)
  })

  it('首次同步完成前的本地输入不被远端旧状态覆盖,同步后立即补发', async () => {
    let resolveHeartbeat: ((value: unknown) => void) | null = null
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return new Promise((resolve) => {
          resolveHeartbeat = resolve
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
    const onRemoteFields = vi.fn()
    const { result, rerender } = renderHook(
      ({ fields }: { fields: Record<string, unknown> }) =>
        useOfficeCollabDocument({
          fileId: 'file-1',
          scope: 'docx',
          fields,
          onRemoteFields,
        }),
      { initialProps: { fields: { html: '<p>原始正文</p>' } } },
    )
    expect(result.current.synced).toBe(false)

    rerender({ fields: { html: '<p>抢先输入</p>' } })
    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'docx',
          peerId: 'peer-remote',
          fields: { html: '<p>远端旧正文</p>' },
          seq: 1,
          at: new Date().toISOString(),
        },
      })
    })
    expect(onRemoteFields).not.toHaveBeenCalledWith(
      expect.objectContaining({ html: '<p>远端旧正文</p>' }),
    )

    act(() => {
      resolveHeartbeat?.({
        success: true,
        data: {
          seq: 1,
          peers: [],
          cells: [],
          states: { docx: { html: '<p>远端旧正文</p>' } },
        },
      })
    })
    await waitFor(() => expect(result.current.synced).toBe(true))
    await waitFor(() => {
      const calls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/state'),
      )
      expect(calls).toHaveLength(1)
    })
    const stateCall = mocks.fetchApi.mock.calls.find(([url]) =>
      String(url).endsWith('/collab/state'),
    )!
    expect(JSON.parse(stateCall[1].body as string)).toMatchObject({
      scope: 'docx',
      fields: { html: '<p>抢先输入</p>' },
    })
    expect(onRemoteFields).not.toHaveBeenCalledWith(
      expect.objectContaining({ html: '<p>远端旧正文</p>' }),
    )
  })
})
