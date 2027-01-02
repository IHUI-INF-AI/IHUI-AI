import { afterEach, describe, expect, it, vi } from 'vitest'
import { createOfficeCollabSession } from '../src/lib/office-collab'

function response(payload: unknown): Response {
  return { ok: true, status: 200, json: async () => payload } as unknown as Response
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20))

describe('RN 办公文档实时协同会话', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('启动即心跳并应用快照状态；广播按序号去重、忽略自己/其它文件/其它作用域', async () => {
    const bodies: Array<Record<string, unknown>> = []
    const capturedHandlers: Array<(evt: unknown) => void> = []
    const closed = vi.fn()
    const fetchImpl = vi.fn(async (input: unknown, init?: { body?: string }) => {
      bodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>)
      expect(String(input)).toContain('/api/workspace/files/file-1/collab/heartbeat')
      return response({
        success: true,
        data: {
          seq: 3,
          peers: [{ peerId: 'peer-2', name: '小王', sheetName: null, ref: null }],
          cells: [],
          states: { imind: { document: { name: '远端' } } },
        },
      })
    })
    const onRemoteFields = vi.fn()
    const onPeers = vi.fn()
    const onStatus = vi.fn()
    const session = createOfficeCollabSession({
      fileId: 'file-1',
      scope: 'imind',
      peerId: 'peer-1',
      userName: '我',
      baseUrl: 'https://api.test',
      wsBaseUrl: 'wss://ws.test',
      tokenProvider: () => 'token-1',
      onRemoteFields,
      onPeers,
      onStatus,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      subscribeImpl: (config, handlers) => {
        expect(config.baseUrl).toBe('wss://ws.test')
        const collabHandler = handlers['office:collab']
        if (collabHandler) capturedHandlers.push(collabHandler)
        return { close: closed }
      },
      heartbeatIntervalMs: 60_000,
      stateDebounceMs: 5,
    })
    session.start()
    await flush()

    expect(bodies[0]).toMatchObject({ peerId: 'peer-1', name: '我', sheetName: null, ref: null })
    expect(onStatus).toHaveBeenCalledWith({ connected: true, synced: false })
    expect(onStatus).toHaveBeenCalledWith({ connected: true, synced: true })
    expect(onPeers.mock.calls.at(-1)?.[0]?.[0]).toMatchObject({
      peerId: 'peer-2',
      isSelf: false,
    })
    expect(onRemoteFields).toHaveBeenCalledWith({ document: { name: '远端' } })

    // 旧序号帧丢弃
    capturedHandlers[0]?.({
      data: {
        fileId: 'file-1',
        kind: 'state',
        scope: 'imind',
        peerId: 'peer-2',
        seq: 2,
        fields: { document: { name: '旧' } },
      },
    })
    expect(onRemoteFields).toHaveBeenCalledTimes(1)
    // 自己发出的帧忽略
    capturedHandlers[0]?.({
      data: {
        fileId: 'file-1',
        kind: 'state',
        scope: 'imind',
        peerId: 'peer-1',
        seq: 4,
        fields: { document: { name: '本机' } },
      },
    })
    expect(onRemoteFields).toHaveBeenCalledTimes(1)
    // 其它文件 / 其它作用域忽略
    capturedHandlers[0]?.({
      data: {
        fileId: 'file-2',
        kind: 'state',
        scope: 'imind',
        peerId: 'peer-2',
        seq: 5,
        fields: { document: { name: '别的文件' } },
      },
    })
    capturedHandlers[0]?.({
      data: {
        fileId: 'file-1',
        kind: 'state',
        scope: 'iboard',
        peerId: 'peer-2',
        seq: 6,
        fields: { document: { name: '别的格式' } },
      },
    })
    expect(onRemoteFields).toHaveBeenCalledTimes(1)
    // 新序号帧应用
    capturedHandlers[0]?.({
      data: {
        fileId: 'file-1',
        kind: 'state',
        scope: 'imind',
        peerId: 'peer-2',
        seq: 7,
        fields: { document: { name: '新远端' } },
      },
    })
    expect(onRemoteFields).toHaveBeenLastCalledWith({ document: { name: '新远端' } })

    session.stop()
    expect(closed).toHaveBeenCalled()
    await flush()
    expect(bodies.at(-1)).toMatchObject({ peerId: 'peer-1' })
    expect(String(fetchImpl.mock.calls.at(-1)?.[0])).toContain('/collab/leave')
  })

  it('本地改动去抖发送状态补丁；未确认前远端同字段命中冲突且不覆盖本机值，确认后恢复应用', async () => {
    const stateResolvers: Array<(value: Response) => void> = []
    const stateCalls: Array<{ url: string; body: Record<string, unknown> }> = []
    const capturedHandlers: Array<(evt: unknown) => void> = []
    const fetchImpl = vi.fn(async (input: unknown, init?: { body?: string }) => {
      const url = String(input)
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
      if (url.includes('/collab/heartbeat')) {
        return response({ success: true, data: { seq: 0, peers: [], cells: [], states: {} } })
      }
      if (url.includes('/collab/state')) {
        stateCalls.push({ url, body })
        return new Promise<Response>((resolve) => {
          stateResolvers.push(resolve)
        })
      }
      return response({ success: true })
    })
    const onRemoteFields = vi.fn()
    const onConflict = vi.fn()
    const session = createOfficeCollabSession({
      fileId: 'file-1',
      scope: 'ibase',
      peerId: 'peer-1',
      userName: '我',
      baseUrl: 'https://api.test',
      wsBaseUrl: 'wss://ws.test',
      tokenProvider: () => 'token-1',
      onRemoteFields,
      onConflict,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      subscribeImpl: (_config, handlers) => {
        const collabHandler = handlers['office:collab']
        if (collabHandler) capturedHandlers.push(collabHandler)
        return { close: vi.fn() }
      },
      heartbeatIntervalMs: 60_000,
      stateDebounceMs: 5,
    })
    session.start()
    await flush()

    session.sendState({ document: { name: '本机修改' } })
    await flush()
    expect(stateCalls).toHaveLength(1)
    expect(stateCalls[0]?.body).toMatchObject({
      peerId: 'peer-1',
      scope: 'ibase',
      fields: { document: { name: '本机修改' } },
    })

    // 待发未确认期间远端同字段补丁命中冲突，保留本机值不覆盖
    capturedHandlers[0]?.({
      data: {
        fileId: 'file-1',
        kind: 'state',
        scope: 'ibase',
        peerId: 'peer-2',
        seq: 1,
        fields: { document: { name: '远端修改' } },
      },
    })
    expect(onConflict).toHaveBeenCalledWith(['document'])
    expect(onRemoteFields).not.toHaveBeenCalled()

    stateResolvers[0]?.(response({ success: true }))
    await flush()
    // 确认后再收到新序号远端补丁正常应用
    capturedHandlers[0]?.({
      data: {
        fileId: 'file-1',
        kind: 'state',
        scope: 'ibase',
        peerId: 'peer-2',
        seq: 2,
        fields: { document: { name: '远端新值' } },
      },
    })
    expect(onRemoteFields).toHaveBeenCalledWith({ document: { name: '远端新值' } })
    session.stop()
  })

  it('无令牌不启动会话：不发任何请求也不订阅广播', () => {
    const fetchImpl = vi.fn()
    const subscribeImpl = vi.fn()
    const session = createOfficeCollabSession({
      fileId: 'file-1',
      scope: 'imind',
      peerId: 'peer-1',
      userName: '我',
      baseUrl: 'https://api.test',
      wsBaseUrl: 'wss://ws.test',
      tokenProvider: () => null,
      onRemoteFields: vi.fn(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      subscribeImpl: subscribeImpl as never,
    })
    session.start()
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(subscribeImpl).not.toHaveBeenCalled()
  })
})
