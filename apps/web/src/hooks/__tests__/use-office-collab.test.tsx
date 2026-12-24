import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  subscribe: vi.fn(),
  handlers: null as Record<string, ((evt: unknown) => void) | undefined> | null,
  auth: {
    token: 'token-1' as string | null,
    user: { nickname: '张三', username: 'zhangsan' },
  },
}))

vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }))
vi.mock('@/lib/api-base-url', () => ({ resolveWsApiBaseUrl: () => 'ws://localhost:8800' }))
vi.mock('@ihui/api-client', () => ({
  subscribeUserBroadcast: (
    _config: unknown,
    handlers: Record<string, ((evt: unknown) => void) | undefined>,
  ) => {
    mocks.handlers = handlers
    return { close: mocks.subscribe }
  },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (state: typeof mocks.auth) => unknown) => selector(mocks.auth),
    { getState: () => mocks.auth },
  ),
}))

import { officeCollabPeerColor, useOfficeCollab } from '../use-office-collab'

describe('useOfficeCollab', () => {
  beforeEach(() => {
    mocks.fetchApi.mockReset()
    mocks.subscribe.mockReset()
    mocks.handlers = null
    mocks.auth.token = 'token-1'
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return Promise.resolve({
          success: true,
          data: {
            seq: 1,
            peers: [
              { peerId: 'peer-remote', name: '李四', sheetName: 'Sheet1', ref: 'A1' },
              { peerId: 'self-id', name: '张三', sheetName: 'Sheet1', ref: 'B2' },
            ],
            cells: [
              { sheetName: 'Sheet1', ref: 'A1', raw: '远端值', seq: 1, peerId: 'peer-remote' },
            ],
          },
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
  })

  it('同一 peerId 颜色稳定;不同 peerId 映射到调色板', () => {
    expect(officeCollabPeerColor('peer-a')).toBe(officeCollabPeerColor('peer-a'))
    expect(officeCollabPeerColor('peer-a')).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('心跳快照同步远端单元格、广播实时事件、本地改值去抖上报并支持离开', async () => {
    const onRemoteCell = vi.fn()
    const { result, unmount } = renderHook(() => useOfficeCollab('file-1', { onRemoteCell }))
    expect(result.current.active).toBe(true)

    await waitFor(() => expect(result.current.peers).toHaveLength(2))
    expect(result.current.connected).toBe(true)
    expect(result.current.peers.find((p) => p.peerId === 'peer-remote')).toMatchObject({
      name: '李四',
      sheetName: 'Sheet1',
      ref: 'A1',
      isSelf: false,
    })
    expect(onRemoteCell).toHaveBeenCalledWith({
      sheetName: 'Sheet1',
      ref: 'A1',
      raw: '远端值',
      peerId: 'peer-remote',
      seq: 1,
    })

    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'op',
          peerId: 'peer-remote',
          sheetName: 'Sheet1',
          ref: 'C3',
          raw: '实时值',
          seq: 2,
          at: new Date().toISOString(),
        },
      })
      // 其他文件的事件必须忽略
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-2',
          kind: 'op',
          peerId: 'peer-remote',
          sheetName: 'Sheet1',
          ref: 'D4',
          raw: '别的文件',
          seq: 3,
          at: new Date().toISOString(),
        },
      })
    })
    expect(onRemoteCell).toHaveBeenLastCalledWith({
      sheetName: 'Sheet1',
      ref: 'C3',
      raw: '实时值',
      peerId: 'peer-remote',
      seq: 2,
    })

    act(() => {
      result.current.sendCell('Sheet1', 'B2', '42')
      result.current.sendCell('Sheet1', 'B2', '43')
    })
    await waitFor(() => {
      const opCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/op'),
      )
      expect(opCalls).toHaveLength(1)
    })
    const opCalls = mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/op'))
    expect(JSON.parse(opCalls[0]![1].body as string)).toMatchObject({
      name: '张三',
      sheetName: 'Sheet1',
      ref: 'B2',
      raw: '43',
    })

    unmount()
    expect(mocks.subscribe).toHaveBeenCalled()
    expect(mocks.fetchApi.mock.calls.some(([url]) => String(url).endsWith('/collab/leave'))).toBe(
      true,
    )
  })

  it('未登录或不是工作区文件时不启用协同', () => {
    mocks.auth.token = null
    const { result } = renderHook(() => useOfficeCollab('file-1'))
    expect(result.current.active).toBe(false)
    expect(mocks.fetchApi).not.toHaveBeenCalled()
  })
})
