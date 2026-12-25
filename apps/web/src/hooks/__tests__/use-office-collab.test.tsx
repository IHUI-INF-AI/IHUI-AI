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

  it('心跳快照同步 states 并置 synced,状态补丁支持广播、实时事件与去抖上报', async () => {
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return Promise.resolve({
          success: true,
          data: {
            seq: 5,
            peers: [{ peerId: 'peer-remote', name: '李四', sheetName: null, ref: null }],
            cells: [],
            states: { docx: { html: '<p>远端正文</p>' } },
          },
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
    const onRemoteState = vi.fn()
    const { result } = renderHook(() => useOfficeCollab('file-1', { onRemoteState }))
    await waitFor(() => expect(result.current.synced).toBe(true))
    expect(onRemoteState).toHaveBeenCalledWith('docx', { html: '<p>远端正文</p>' })

    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'pptx',
          peerId: 'peer-remote',
          fields: { slides: [{ key: 'remote-slide' }] },
          seq: 6,
          at: new Date().toISOString(),
        },
      })
    })
    expect(onRemoteState).toHaveBeenLastCalledWith('pptx', { slides: [{ key: 'remote-slide' }] })

    act(() => {
      result.current.sendState('xlsx', { sheets: [{ id: 's1' }] })
      result.current.sendState('xlsx', { charts: { drafts: [], removed: [] } })
    })
    await waitFor(() => {
      const stateCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/state'),
      )
      expect(stateCalls).toHaveLength(1)
    })
    const stateCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
      String(url).endsWith('/collab/state'),
    )
    expect(JSON.parse(stateCalls[0]![1].body as string)).toMatchObject({
      name: '张三',
      scope: 'xlsx',
      fields: { sheets: [{ id: 's1' }], charts: { drafts: [], removed: [] } },
    })
  })

  it('实时状态广播不覆盖尚未发出的本地同名字段,其他字段正常应用', async () => {
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return Promise.resolve({
          success: true,
          data: {
            seq: 5,
            peers: [{ peerId: 'peer-remote', name: '李四', sheetName: null, ref: null }],
            cells: [],
            states: { docx: { html: '<p>旧正文</p>' } },
          },
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
    const onRemoteState = vi.fn()
    const { result } = renderHook(() => useOfficeCollab('file-1', { onRemoteState }))
    await waitFor(() => expect(result.current.synced).toBe(true))
    onRemoteState.mockClear()

    act(() => {
      result.current.sendState('docx', { html: '<p>本地正在输入</p>' })
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'docx',
          peerId: 'peer-remote',
          fields: { html: '<p>远端旧正文</p>', tocEnabled: true },
          seq: 6,
          at: new Date().toISOString(),
        },
      })
    })

    expect(onRemoteState).toHaveBeenCalledWith('docx', { tocEnabled: true })
    expect(onRemoteState).not.toHaveBeenCalledWith(
      'docx',
      expect.objectContaining({ html: '<p>远端旧正文</p>' }),
    )
    await waitFor(() => {
      const stateCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/state'),
      )
      expect(stateCalls).toHaveLength(1)
    })
    const stateCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
      String(url).endsWith('/collab/state'),
    )
    expect(JSON.parse(stateCalls[0]![1].body as string)).toMatchObject({
      scope: 'docx',
      fields: { html: '<p>本地正在输入</p>' },
    })
  })

  it('切换文件时丢弃上一个文件尚未发出的状态补丁', async () => {
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return Promise.resolve({
          success: true,
          data: {
            seq: 1,
            peers: [{ peerId: 'peer-remote', name: '李四', sheetName: null, ref: null }],
            cells: [],
          },
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
    const { result, rerender } = renderHook(
      ({ fileId }: { fileId: string }) => useOfficeCollab(fileId),
      { initialProps: { fileId: 'file-1' } },
    )
    await waitFor(() => expect(result.current.synced).toBe(true))

    act(() => {
      result.current.sendState('docx', { html: '<p>旧文件改动</p>' })
    })
    rerender({ fileId: 'file-2' })
    await new Promise((resolve) => setTimeout(resolve, 220))
    const stateCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
      String(url).endsWith('/collab/state'),
    )
    expect(stateCalls).toHaveLength(0)
  })
  it('首次心跳快照序号落后于已收到的实时广播时不覆盖较新状态与单元格', async () => {
    let resolveHeartbeat: ((value: unknown) => void) | null = null
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return new Promise((resolve) => {
          resolveHeartbeat = resolve
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
    const onRemoteState = vi.fn()
    const onRemoteCell = vi.fn()
    const { result } = renderHook(() => useOfficeCollab('file-1', { onRemoteState, onRemoteCell }))

    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'pptx',
          peerId: 'peer-remote',
          fields: { slides: [{ key: 'new-slide' }] },
          seq: 2,
          at: new Date().toISOString(),
        },
      })
    })
    expect(onRemoteState).toHaveBeenCalledWith('pptx', { slides: [{ key: 'new-slide' }] })

    act(() => {
      resolveHeartbeat?.({
        success: true,
        data: {
          seq: 1,
          peers: [],
          cells: [{ sheetName: 'Sheet1', ref: 'A1', raw: '旧快照', seq: 1, peerId: 'peer-remote' }],
          states: { docx: { html: '<p>旧快照</p>' } },
        },
      })
    })
    await waitFor(() => expect(result.current.synced).toBe(true))
    expect(onRemoteState).toHaveBeenCalledTimes(1)
    expect(onRemoteState).not.toHaveBeenCalledWith('docx', { html: '<p>旧快照</p>' })
    expect(onRemoteCell).not.toHaveBeenCalled()
  })

  it('状态发送失败自动重试,确认前远端旧状态不覆盖本地同名字段', async () => {
    let stateAttempts = 0
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return Promise.resolve({
          success: true,
          data: { seq: 1, peers: [], cells: [] },
        })
      }
      if (url.endsWith('/collab/state')) {
        stateAttempts += 1
        return Promise.resolve(
          stateAttempts === 1 ? { success: false, data: null } : { success: true, data: {} },
        )
      }
      return Promise.resolve({ success: true, data: {} })
    })
    const onRemoteState = vi.fn()
    const { result } = renderHook(() => useOfficeCollab('file-1', { onRemoteState }))
    await waitFor(() => expect(result.current.synced).toBe(true))

    act(() => {
      result.current.sendState('docx', { html: '<p>本地新正文</p>' })
    })
    await waitFor(
      () =>
        expect(
          mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/state')),
        ).toHaveLength(1),
      { timeout: 2000 },
    )

    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'docx',
          peerId: 'peer-remote',
          fields: { html: '<p>远端旧正文</p>' },
          seq: 5,
          at: new Date().toISOString(),
        },
      })
    })
    expect(onRemoteState).not.toHaveBeenCalledWith('docx', { html: '<p>远端旧正文</p>' })

    await waitFor(
      () =>
        expect(
          mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/state')),
        ).toHaveLength(2),
      { timeout: 3000 },
    )
    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'docx',
          peerId: 'peer-remote',
          fields: { html: '<p>远端更新正文</p>' },
          seq: 6,
          at: new Date().toISOString(),
        },
      })
    })
    expect(onRemoteState).toHaveBeenCalledWith('docx', { html: '<p>远端更新正文</p>' })
  })

  it('未登录或不是工作区文件时不启用协同', () => {
    mocks.auth.token = null
    const { result } = renderHook(() => useOfficeCollab('file-1'))
    expect(result.current.active).toBe(false)
    expect(mocks.fetchApi).not.toHaveBeenCalled()
  })
})
