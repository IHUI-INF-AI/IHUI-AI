import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import Fastify, { type FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const q = vi.hoisted(() => ({
  findFileById: vi.fn(),
  findProjectById: vi.fn(),
  listFilesByProject: vi.fn(),
  updateFileName: vi.fn(),
  createFile: vi.fn(),
  canAccessFile: vi.fn(),
}))

vi.mock('../../plugins/auth.js', () => ({
  authenticate: async (request: { userId?: string }) => {
    request.userId = 'u1'
  },
}))

vi.mock('../../db/index.js', () => ({ db: {} }))

vi.mock('../../db/workspace-queries.js', () => ({
  listProjectsByUserWithFileCount: vi.fn(),
  findProjectById: q.findProjectById,
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  listFilesByProject: q.listFilesByProject,
  listFilesByProjectIncludeTrashed: vi.fn(),
  findFileById: q.findFileById,
  findFileByIdIncludeTrashed: vi.fn(),
  createFile: q.createFile,
  softDeleteFile: vi.fn(),
  restoreFile: vi.fn(),
  hardDeleteFile: vi.fn(),
  findTrashedFiles: vi.fn(),
  batchSoftDelete: vi.fn(),
  batchRestore: vi.fn(),
  findFileOwnershipBatch: vi.fn(),
  findFileVersions: vi.fn(),
  getLatestVersion: vi.fn(),
  createFileVersion: vi.fn(),
  updateFileStorage: vi.fn(),
  updateFileName: q.updateFileName,
}))

vi.mock('../../db/file-queries.js', () => ({ canAccessFile: q.canAccessFile }))

vi.mock('../../plugins/resilience-extended.js', () => ({
  getBulkhead: () => ({ execute: <T>(fn: () => Promise<T>) => fn() }),
}))

vi.mock('../../utils/file-type-validator.js', () => ({
  validateUploadFile: () => ({ ok: true }),
}))

vi.mock('../../utils/upload-paths.js', async () => {
  const osModule = await import('node:os')
  const pathModule = await import('node:path')
  return {
    privateUploadsDir: () => pathModule.join(osModule.tmpdir(), 'ihui-p16-upload-test'),
  }
})

import { workspaceRoutes } from '../workspace.js'

const FILE_ID = '11111111-1111-4111-8111-111111111111'
const PROJECT_ID = '22222222-2222-4222-8222-222222222222'
const PROJECT = { id: PROJECT_ID, userId: 'u1', name: '测试项目' }

function fileRow(overrides: Record<string, unknown> = {}) {
  return {
    id: FILE_ID,
    projectId: PROJECT_ID,
    name: '报告.docx',
    path: '',
    size: 6,
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    uploadedBy: 'u1',
    createdAt: new Date('2026-11-01T00:00:00Z'),
    deletedAt: null,
    deletedBy: null,
    ...overrides,
  }
}

describe('P16 工作区文件重命名与创建副本接口', () => {
  let app: FastifyInstance
  let tmp: string
  let srcPath: string
  const uploadDir = path.join(os.tmpdir(), 'ihui-p16-upload-test')

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(workspaceRoutes, { prefix: '/api/workspace' })
    await app.ready()
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-p16-src-'))
    srcPath = path.join(tmp, 'src-blob')
    fs.writeFileSync(srcPath, 'docx!!')
  })

  afterAll(async () => {
    await app.close()
    fs.rmSync(tmp, { recursive: true, force: true })
    fs.rmSync(uploadDir, { recursive: true, force: true })
  })

  beforeEach(() => {
    vi.clearAllMocks()
    q.findProjectById.mockResolvedValue(PROJECT)
    q.findFileById.mockResolvedValue(fileRow({ path: srcPath }))
    q.listFilesByProject.mockResolvedValue([fileRow({ path: srcPath })])
    q.updateFileName.mockImplementation(async (id: string, name: string) =>
      fileRow({ id, name }),
    )
    q.createFile.mockImplementation(async (data: Record<string, unknown>) =>
      fileRow({ id: '33333333-3333-4333-8333-333333333333', ...data }),
    )
  })

  it('PATCH /files/:id 重命名：保留扩展名、去非法字符，只传规范化名称入库', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/workspace/files/${FILE_ID}`,
      payload: { name: '季度/总结' },
    })
    expect(res.statusCode).toBe(200)
    expect(q.updateFileName).toHaveBeenCalledWith(FILE_ID, '季度_总结.docx')
    const body = res.json() as { data: { file: { name: string; id: string } } }
    expect(body.data.file.name).toBe('季度_总结.docx')
    expect(body.data.file.id).toBe(FILE_ID)
  })

  it('PATCH /files/:id 空名 400、非属主 403、不存在 404', async () => {
    const empty = await app.inject({
      method: 'PATCH',
      url: `/api/workspace/files/${FILE_ID}`,
      payload: { name: '   ' },
    })
    expect(empty.statusCode).toBe(400)
    expect(q.updateFileName).not.toHaveBeenCalled()

    q.findProjectById.mockResolvedValueOnce({ ...PROJECT, userId: 'other' })
    const forbidden = await app.inject({
      method: 'PATCH',
      url: `/api/workspace/files/${FILE_ID}`,
      payload: { name: '越权名' },
    })
    expect(forbidden.statusCode).toBe(403)

    q.findFileById.mockResolvedValueOnce(undefined)
    const missing = await app.inject({
      method: 'PATCH',
      url: `/api/workspace/files/${FILE_ID}`,
      payload: { name: '任意' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('POST /files/:id/copy 创建独立副本：新路径新内容、默认名自动避让重名', async () => {
    q.listFilesByProject.mockResolvedValue([
      fileRow({ path: srcPath }),
      fileRow({ id: '44444444-4444-4444-8444-444444444444', name: '报告 副本.docx' }),
    ])
    const res = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/copy`,
      payload: {},
    })
    expect(res.statusCode).toBe(201)
    expect(q.createFile).toHaveBeenCalledTimes(1)
    const created = q.createFile.mock.calls[0]![0] as {
      name: string
      path: string
      size: number
      mimeType: string
    }
    expect(created.name).toBe('报告 副本 (2).docx')
    expect(created.path).not.toBe(srcPath)
    expect(created.size).toBe(6)
    expect(fs.readFileSync(created.path, 'utf8')).toBe('docx!!')
    expect(fs.existsSync(srcPath)).toBe(true)
  })

  it('POST /files/:id/copy 支持传入本地化副本名；源文件缺失 404', async () => {
    const localized = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/copy`,
      payload: { name: '报告 copy.docx' },
    })
    expect(localized.statusCode).toBe(201)
    expect(q.createFile.mock.calls[0]![0]).toMatchObject({ name: '报告 copy.docx' })

    q.findFileById.mockResolvedValueOnce(fileRow({ path: path.join(tmp, 'missing-blob') }))
    const missing = await app.inject({
      method: 'POST',
      url: `/api/workspace/files/${FILE_ID}/copy`,
      payload: {},
    })
    expect(missing.statusCode).toBe(404)
  })
})