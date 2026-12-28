import { describe, it, expect, beforeEach, vi } from 'vitest'
import Fastify from 'fastify'

const state = vi.hoisted(() => ({
  userId: 'user-1',
  findFileById: vi.fn(),
  canAccessFile: vi.fn(),
  broadcastToUser: vi.fn(),
  membersTable: { projectId: 'pm.projectId', userId: 'pm.userId' },
  projectsTable: { id: 'p.id', userId: 'p.userId' },
  select: vi.fn(),
}))

vi.mock('../src/plugins/require-route-auth.js', () => ({
  requireRouteAuth: async (request: { userId?: string }) => {
    request.userId = state.userId
  },
}))
vi.mock('../src/db/workspace-queries.js', () => ({ findFileById: state.findFileById }))
vi.mock('../src/db/file-queries.js', () => ({ canAccessFile: state.canAccessFile }))
vi.mock('drizzle-orm', () => ({ eq: (col: unknown, val: unknown) => ({ col, val }) }))
vi.mock('@ihui/database', () => ({
  projectMembers: state.membersTable,
  projects: state.projectsTable,
}))
vi.mock('../src/db/index.js', () => ({ db: { select: state.select } }))

import { workspaceCollabRoutes } from '../src/routes/workspace-collab.js'
import { officeCollabHub } from '../src/services/office-collab-hub.js'

const FILE_ID = '11111111-1111-4111-8111-111111111111'

async function buildApp() {
  const app = Fastify()
  app.decorate('broadcastToUser', state.broadcastToUser)
  await app.register(workspaceCollabRoutes, { prefix: '/api/workspace' })
  await app.ready()
  return app
}

describe('workspace collab routes · 鉴权与广播', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    officeCollabHub.reset()
    state.userId = 'user-1'
    state.findFileById.mockResolvedValue({
      id: FILE_ID,
      projectId: 'project-1',
      uploadedBy: 'uploader-1',
    })
    state.canAccessFile.mockResolvedValue(true)
    state.select.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () =>
          Promise.resolve(
            table === state.membersTable
              ? [{ userId: 'user-1' }, { userId: 'user-2' }, { userId: 'owner-1' }]
              : [{ userId: 'owner-1' }],
          ),
      }),
    }))
  })

  it('心跳返回在线快照', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/heartbeat`,
      payload: { peerId: 'peer-a', name: '张三', sheetName: 'Sheet1', ref: 'A1' },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data.peers).toEqual([
      { peerId: 'peer-a', name: '张三', sheetName: 'Sheet1', ref: 'A1' },
    ])
    expect(body.data.cells).toEqual([])
    await app.close()
  })

  it('无文件权限返回 403,不写房间也不广播', async () => {
    state.canAccessFile.mockResolvedValue(false)
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/op`,
      payload: { peerId: 'peer-a', sheetName: 'Sheet1', ref: 'A1', raw: '1' },
    })
    expect(res.statusCode).toBe(403)
    expect(officeCollabHub.peek(FILE_ID).cells).toEqual([])
    expect(state.broadcastToUser).not.toHaveBeenCalled()
    await app.close()
  })

  it('非法单元格地址返回 400,不广播', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/op`,
      payload: { peerId: 'peer-a', sheetName: 'Sheet1', ref: '1A', raw: '1' },
    })
    expect(res.statusCode).toBe(400)
    expect(state.broadcastToUser).not.toHaveBeenCalled()
    await app.close()
  })

  it('单元格操作成功落房间,并按项目成员+属主去重广播,载荷不含 userId', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/op`,
      payload: { peerId: 'peer-a', name: '张三', sheetName: 'Sheet1', ref: 'b2', raw: '你好' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({ seq: 1, sheetName: 'Sheet1', ref: 'B2', raw: '你好' })
    expect(state.broadcastToUser.mock.calls.map((call) => call[0]).sort()).toEqual([
      'owner-1',
      'uploader-1',
      'user-1',
      'user-2',
    ])
    for (const call of state.broadcastToUser.mock.calls) {
      expect(call[1]).toBe('office:collab')
      expect(call[2]).toMatchObject({
        fileId: FILE_ID,
        peerId: 'peer-a',
        sheetName: 'Sheet1',
        ref: 'B2',
        raw: '你好',
        seq: 1,
      })
      expect(call[2]).not.toHaveProperty('userId')
    }
    await app.close()
  })

  it('单条广播失败不影响响应与其他收信人', async () => {
    state.broadcastToUser.mockImplementation((userId: string) => {
      if (userId === 'user-1') throw new Error('socket down')
    })
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/op`,
      payload: { peerId: 'peer-a', sheetName: 'Sheet1', ref: 'A1', raw: 'x' },
    })
    expect(res.statusCode).toBe(200)
    expect(state.broadcastToUser).toHaveBeenCalledTimes(4)
    expect(officeCollabHub.peek(FILE_ID).cells[0]?.raw).toBe('x')
    await app.close()
  })

  it('文档状态补丁成功落房间并广播 kind=state 帧,心跳快照携带 states', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/state`,
      payload: {
        peerId: 'peer-a',
        name: '张三',
        scope: 'docx',
        fields: { html: '<p>协同正文</p>', tableDrafts: { 1: { rows: [['A']] } } },
      },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({
      seq: 1,
      scope: 'docx',
      fields: { html: '<p>协同正文</p>', tableDrafts: { 1: { rows: [['A']] } } },
    })
    expect(state.broadcastToUser).toHaveBeenCalledTimes(4)
    for (const call of state.broadcastToUser.mock.calls) {
      expect(call[1]).toBe('office:collab')
      expect(call[2]).toMatchObject({
        fileId: FILE_ID,
        kind: 'state',
        scope: 'docx',
        peerId: 'peer-a',
        fields: { html: '<p>协同正文</p>' },
        seq: 1,
      })
      expect(call[2]).not.toHaveProperty('userId')
    }
    const snap = await app.inject({
      method: 'GET',
      url: `/api/workspace/files/${FILE_ID}/collab`,
    })
    expect(snap.statusCode).toBe(200)
    expect(snap.json().data.states.docx.html).toBe('<p>协同正文</p>')
    await app.close()
  })

  it('文档状态补丁含身份键或非法格式返回 400,不落房间不广播', async () => {
    const app = await buildApp()
    const badScope = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/state`,
      payload: { peerId: 'peer-a', scope: 'pdf', fields: { html: 'x' } },
    })
    expect(badScope.statusCode).toBe(400)
    const badFields = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/state`,
      payload: { peerId: 'peer-a', scope: 'pptx', fields: { nested: { userId: 'u-1' } } },
    })
    expect(badFields.statusCode).toBe(400)
    expect(officeCollabHub.peek(FILE_ID).seq).toBe(0)
    expect(state.broadcastToUser).not.toHaveBeenCalled()
    await app.close()
  })

  it('离开接口剔除在线状态', async () => {
    const app = await buildApp()
    await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/heartbeat`,
      payload: { peerId: 'peer-a' },
    })
    const res = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/collab/leave`,
      payload: { peerId: 'peer-a' },
    })
    expect(res.statusCode).toBe(200)
    expect(officeCollabHub.peek(FILE_ID).peers).toEqual([])
    await app.close()
  })
})
