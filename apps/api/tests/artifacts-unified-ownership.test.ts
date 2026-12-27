// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物统一 P2/P3/P4：归属模型、对象级隔离、用户态 API、MCP 归属与迁移脚本测试。
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import Fastify from 'fastify'

let currentUserId = 'alice'
vi.mock('../src/plugins/auth.js', () => ({
  authenticate: vi.fn(async () => ({ userId: currentUserId })),
}))

const execFileAsync = promisify(execFile)

const originalEnv = { ...process.env }
let workDir = ''
let artifactDir = ''
let g3Dir = ''

beforeAll(async () => {
  workDir = await mkdtemp(join(tmpdir(), 'ihui-artifacts-unified-'))
  artifactDir = join(workDir, 'magpie-artifacts')
  g3Dir = join(workDir, 'g3-artifacts')
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = artifactDir
  process.env.ARTIFACTS_DIR = g3Dir
  process.env.MAGPIE_SHARE_SITE = 'https://share.example.test'
})

afterAll(async () => {
  process.env = { ...originalEnv }
  await rm(workDir, { recursive: true, force: true })
})

beforeEach(() => {
  currentUserId = 'alice'
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = artifactDir
  process.env.ARTIFACTS_DIR = g3Dir
  delete process.env.ARTIFACTS_USER_RATE_LIMIT_MAX
})

afterEach(() => {
  delete process.env.ARTIFACTS_USER_RATE_LIMIT_MAX
})

describe('归属模型与对象级隔离（P2）', () => {
  it('发布写 owner；非本人/无主按不存在；管理员转移留审计', async () => {
    const core = await import('../src/services/relay-magpie-artifacts.js')
    const manage = await import('../src/services/relay-magpie-artifacts-manage.js')
    const alice = await core.publishArtifact(
      { html: '<h1>alice</h1>', title: 'Alice 报告' },
      { agent: 'test', userId: 'alice' },
      process.env,
    )
    const bob = await core.publishArtifact(
      { html: '<h1>bob</h1>', title: 'Bob 报告' },
      { agent: 'test', userId: 'bob' },
      process.env,
    )
    const system = await core.publishArtifact(
      { html: '<h1>legacy</h1>', title: '历史无主' },
      { agent: 'legacy' },
      process.env,
    )
    expect(alice.meta.ownerUserId).toBe('alice')
    expect(bob.meta.ownerUserId).toBe('bob')
    expect(system.meta.ownerUserId).toBeUndefined()

    const listedAlice = await manage.listUserManagedArtifacts('alice', process.env)
    expect(listedAlice.artifacts.map((a) => a.id)).toEqual([alice.meta.id])
    const listedBob = await manage.listUserManagedArtifacts('bob', process.env)
    expect(listedBob.artifacts.map((a) => a.id)).toEqual([bob.meta.id])

    await expect(
      manage.assertArtifactOwnedBy(bob.meta.id, 'alice', process.env),
    ).rejects.toMatchObject({
      code: 'not_found',
    })
    await expect(
      manage.assertArtifactOwnedBy(system.meta.id, 'alice', process.env),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      manage.updateUserManagedArtifactMeta(
        'alice',
        { id: bob.meta.id, title: '偷改' },
        process.env,
      ),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      manage.duplicateUserManagedArtifact('alice', bob.meta.id, process.env),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      manage.clearUserManagedArtifactStorage('alice', bob.meta.id, 'db', process.env),
    ).rejects.toMatchObject({ code: 'not_found' })

    // 管理员可看全量，并可按 owner 过滤；'system' 只匹配无主。
    const adminAll = await manage.listManagedArtifacts(process.env)
    expect(adminAll.artifacts.map((a) => a.id).sort()).toEqual(
      [alice.meta.id, bob.meta.id, system.meta.id].sort(),
    )
    const adminSystem = await manage.listManagedArtifacts(process.env, { ownerUserId: 'system' })
    expect(adminSystem.artifacts.map((a) => a.id)).toEqual([system.meta.id])
    const adminAlice = await manage.listManagedArtifacts(process.env, { ownerUserId: 'alice' })
    expect(adminAlice.artifacts.map((a) => a.id)).toEqual([alice.meta.id])

    // 管理员把 Bob 的制品转给 Alice，并写审计。
    const moved = await core.setArtifactOwner(bob.meta.id, 'alice', 'admin-1', process.env)
    expect(moved.from).toBe('bob')
    expect(moved.to).toBe('alice')
    const auditPath = join(artifactDir, '.owner-audit.jsonl')
    expect(existsSync(auditPath)).toBe(true)
    const auditLines = (await readFile(auditPath, 'utf8')).trim().split('\n')
    const last = JSON.parse(auditLines[auditLines.length - 1]!) as Record<string, unknown>
    expect(last).toMatchObject({ id: bob.meta.id, from: 'bob', to: 'alice', actor: 'admin-1' })

    // 回收为系统无主后普通用户不可见。
    const reclaimed = await core.setArtifactOwner(bob.meta.id, '', 'admin-1', process.env)
    expect(reclaimed.to).toBe('system')
    await expect(
      manage.assertArtifactOwnedBy(bob.meta.id, 'alice', process.env),
    ).rejects.toMatchObject({
      code: 'not_found',
    })
  })
})

describe('MCP 发布链路归属（P4）', () => {
  it('publish 写 owner；list/read/update 按调用者隔离；无身份旧路径只碰系统无主', async () => {
    const mcp = await import('../src/services/relay-magpie-artifacts-mcp.js')
    const core = await import('../src/services/relay-magpie-artifacts.js')

    const pubAlice = await mcp.callArtifactsMcpTool(
      'publish_artifact',
      { html: '<h1>alice mcp</h1>', title: 'Alice MCP' },
      { userId: 'alice' },
    )
    expect(pubAlice.isError).not.toBe(true)
    const pubBob = await mcp.callArtifactsMcpTool(
      'publish_artifact',
      { html: '<h1>bob mcp</h1>', title: 'Bob MCP' },
      { userId: 'bob' },
    )
    expect(pubBob.isError).not.toBe(true)

    const aliceList = await mcp.callArtifactsMcpTool('list_artifacts', {}, { userId: 'alice' })
    const aliceText = String(aliceList.content?.[0]?.text ?? '')
    expect(aliceText).toContain('Alice MCP')
    expect(aliceText).not.toContain('Bob MCP')

    const bobList = await mcp.callArtifactsMcpTool('list_artifacts', {}, { userId: 'bob' })
    const bobText = String(bobList.content?.[0]?.text ?? '')
    expect(bobText).toContain('Bob MCP')
    expect(bobText).not.toContain('Alice MCP')

    const aliceRecord = (await core.listArtifactMetas(process.env)).artifacts.find(
      (a) => a.title === 'Alice MCP',
    )!
    expect(aliceRecord.ownerUserId).toBe('alice')

    const bobReadAlice = await mcp.callArtifactsMcpTool(
      'read_artifact',
      { id: aliceRecord.id },
      { userId: 'bob' },
    )
    expect(bobReadAlice.isError).toBe(true)
    expect(String(bobReadAlice.content?.[0]?.text ?? '')).not.toContain('alice mcp')

    const bobOverwrite = await mcp.callArtifactsMcpTool(
      'publish_artifact',
      { id: aliceRecord.id, html: '<h1>hijack</h1>' },
      { userId: 'bob' },
    )
    expect(bobOverwrite.isError).toBe(true)
    const still = await core.readArtifactMeta(aliceRecord.id, process.env)
    expect(still.ownerUserId).toBe('alice')

    const bobMeta = await mcp.callArtifactsMcpTool(
      'publish_artifact',
      { id: aliceRecord.id, title: 'hijack-title' },
      { userId: 'bob' },
    )
    expect(bobMeta.isError).toBe(true)

    // 无身份旧路径（系统）列表看不到任何普通用户制品。
    const sysList = await mcp.callArtifactsMcpTool('list_artifacts', {}, {})
    const sysText = String(sysList.content?.[0]?.text ?? '')
    expect(sysText).not.toContain('Alice MCP')
    expect(sysText).not.toContain('Bob MCP')

    // 普通用户不能改全局分享站点配置。
    const site = await mcp.callArtifactsMcpTool(
      'share_artifact',
      { action: 'set_share_site', site: 'https://evil.example' },
      { userId: 'alice' },
    )
    expect(site.isError).toBe(true)
  })
})

describe('用户态 Magpie API + 统一列表（P3）', () => {
  async function buildApp() {
    const app = Fastify()
    const { artifactRoutes } = await import('../src/routes/artifacts.js')
    const { artifactsMagpieUserRoutes } = await import('../src/routes/artifacts-magpie-user.js')
    await app.register(artifactRoutes, { prefix: '/api' })
    await app.register(artifactsMagpieUserRoutes, { prefix: '/api' })
    await app.ready()
    return app
  }

  it('新建/改名/移动/置顶/归档/复制/清理/分享与跨用户隔离', async () => {
    await rm(artifactDir, { recursive: true, force: true })
    const app = await buildApp()
    try {
      // Alice 新建两件不同模板制品
      const created = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/new',
        payload: { type: 'docs', title: 'Alice 文档', description: '统一入口测试' },
      })
      expect(created.statusCode).toBe(200)
      const docId = String(created.json().data.id)
      expect(docId).toBeTruthy()

      // Bob 对 Alice 的所有写/读动作一律 404
      currentUserId = 'bob'
      const bobAttempts = [
        { url: '/api/artifacts/magpie/meta', payload: { id: docId, title: '偷改' } },
        { url: '/api/artifacts/magpie/duplicate', payload: { id: docId } },
        { url: '/api/artifacts/magpie/clear', payload: { id: docId, what: 'db', confirm: true } },
        { url: '/api/artifacts/magpie/share', payload: { id: docId, action: 'share' } },
      ]
      for (const attempt of bobAttempts) {
        const res = await app.inject({ method: 'POST', url: attempt.url, payload: attempt.payload })
        expect(res.statusCode).toBe(404)
      }
      const bobAccess = await app.inject({
        method: 'GET',
        url: `/api/artifacts/magpie/share-access?id=${docId}`,
      })
      expect(bobAccess.statusCode).toBe(404)
      const bobList = await app.inject({ method: 'GET', url: '/api/artifacts?page=1&pageSize=50' })
      expect(bobList.statusCode).toBe(200)
      expect(bobList.json().data.list.some((x: { id: string }) => x.id === docId)).toBe(false)

      // Alice 跨源统一列表包含自己的工作台制品，并带统一动作能力表
      currentUserId = 'alice'
      const list = await app.inject({ method: 'GET', url: '/api/artifacts?page=1&pageSize=50' })
      expect(list.statusCode).toBe(200)
      const listData = list.json().data
      const row = listData.list.find((x: { id: string }) => x.id === docId)
      expect(row).toMatchObject({ source: 'magpie', kind: 'web', title: 'Alice 文档', version: 1 })
      expect(row.actions).toContain('open')
      expect(row.actions).toContain('rename')
      expect(row.actions).toContain('clear_storage')
      // 网页制品必须带可直接打开的 /a/<id>/ 地址（相对或公共 API 绝对地址），否则页面无“打开”入口
      expect(new URL(String(row.open_url), 'http://localhost').pathname).toBe(`/a/${docId}/`)
      expect(row.preview_url).toBe(row.open_url)
      const prevPublic = process.env.RELAY_MAGPIE_PUBLIC_URL
      process.env.RELAY_MAGPIE_PUBLIC_URL = 'https://api.example.test'
      try {
        const absList = await app.inject({
          method: 'GET',
          url: '/api/artifacts?page=1&pageSize=50',
        })
        const absRow = absList.json().data.list.find((x: { id: string }) => x.id === docId)
        expect(absRow.open_url).toBe(`https://api.example.test/a/${docId}/`)
        expect(absRow.preview_url).toBe(absRow.open_url)
      } finally {
        if (prevPublic === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
        else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPublic
      }
      expect(listData.counts.magpie).toBeGreaterThanOrEqual(1)

      // 筛选：source/kind/status/q/folder/sort
      const filtered = await app.inject({
        method: 'GET',
        url: '/api/artifacts?page=1&pageSize=50&source=magpie&kind=web&status=pinned&q=Alice',
      })
      expect(filtered.statusCode).toBe(200)
      expect(filtered.json().data.list.length).toBe(0)

      // 改名 + 移动 + 置顶 + 归档
      const meta = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/meta',
        payload: {
          id: docId,
          title: 'Alice 重命名',
          folder: '项目A',
          pinned: true,
          archived: true,
        },
      })
      expect(meta.statusCode).toBe(200)
      expect(meta.json().data.item).toMatchObject({
        id: docId,
        title: 'Alice 重命名',
        folder: '项目A',
        pinned: true,
        archived: true,
        ownerUserId: 'alice',
      })
      const pinnedList = await app.inject({
        method: 'GET',
        url: '/api/artifacts?page=1&pageSize=50&status=pinned&folder=项目A',
      })
      expect(pinnedList.json().data.list.map((x: { id: string }) => x.id)).toEqual([docId])
      expect(pinnedList.json().data.folders).toContain('项目A')

      // 复制：副本仍归属 Alice
      const dup = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/duplicate',
        payload: { id: docId },
      })
      expect(dup.statusCode).toBe(200)
      const dupId = String(dup.json().data.id)
      expect(dupId).not.toBe(docId)

      // 清理存储必须显式 confirm:true
      const noConfirm = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/clear',
        payload: { id: docId, what: 'db' },
      })
      expect(noConfirm.statusCode).toBe(400)
      const cleared = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/clear',
        payload: { id: docId, what: 'db', confirm: true },
      })
      expect(cleared.statusCode).toBe(200)

      // 分享 -> 查访问状态 -> 取消分享
      const shared = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/share',
        payload: { id: docId, action: 'share' },
      })
      expect(shared.statusCode).toBe(200)
      expect(String(shared.json().data.url)).toContain('https://share.example.test/s/')
      const access = await app.inject({
        method: 'GET',
        url: `/api/artifacts/magpie/share-access?id=${docId}`,
      })
      expect(access.statusCode).toBe(200)
      const unshare = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/share',
        payload: { id: docId, action: 'unshare' },
      })
      expect(unshare.statusCode).toBe(200)
      expect(unshare.json().data.shared).toBe(false)

      // 路径穿越/非法 ID 不 500
      const badId = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/meta',
        payload: { id: '../../etc/passwd', title: 'x' },
      })
      expect([400, 404]).toContain(badId.statusCode)

      // 恶意 Origin 被拒
      const evil = await app.inject({
        method: 'POST',
        url: '/api/artifacts/magpie/meta',
        headers: { origin: 'https://evil.example' },
        payload: { id: docId, title: 'x' },
      })
      expect(evil.statusCode).toBe(403)

      // 限流：把阈值调到 2 后第 3 次请求 429
      process.env.ARTIFACTS_USER_RATE_LIMIT_MAX = '2'
      const { resetArtifactsUserRateLimitForTests } =
        await import('../src/routes/artifacts-magpie-user.js')
      currentUserId = 'ratelimit-user'
      resetArtifactsUserRateLimitForTests()
      for (let i = 0; i < 2; i++) {
        const ok = await app.inject({ method: 'GET', url: '/api/artifacts/magpie/types' })
        expect(ok.statusCode).toBe(200)
      }
      const limited = await app.inject({ method: 'GET', url: '/api/artifacts/magpie/types' })
      expect(limited.statusCode).toBe(429)
    } finally {
      await app.close()
    }
  })
})

describe('历史归属迁移脚本（P2）', () => {
  const scriptPath = fileURLToPath(
    new URL('../../../scripts/migrate-magpie-artifact-ownership.mjs', import.meta.url),
  )

  it('dry-run 不改盘；--assign 只补无主且幂等；已设归属不被覆盖', async () => {
    process.env.RELAY_MAGPIE_ARTIFACTS_DIR = artifactDir
    const core = await import('../src/services/relay-magpie-artifacts.js')
    const owned = await core.publishArtifact(
      { html: '<h1>owned</h1>', title: '已归属' },
      { agent: 'test', userId: 'alice' },
      process.env,
    )
    const orphan = await core.publishArtifact(
      { html: '<h1>orphan</h1>', title: '历史无主迁移' },
      { agent: 'legacy' },
      process.env,
    )
    const args = ['--artifacts-dir', artifactDir, '--assign', 'user-migrated']
    const dry = await execFileAsync(process.execPath, [scriptPath, ...args, '--dry-run'], {
      env: { ...process.env, RELAY_MAGPIE_ARTIFACTS_DIR: artifactDir },
    })
    const dryOut = JSON.parse(dry.stdout) as {
      changed: number
      changes: Array<{ id: string; to: string }>
    }
    expect(dryOut.changed).toBeGreaterThanOrEqual(1)
    expect(dryOut.changes.find((c) => c.id === orphan.meta.id)?.to).toBe('user-migrated')
    expect(dryOut.changes.some((c) => c.id === owned.meta.id)).toBe(false)
    const orphanAfterDry = await core.readArtifactMeta(orphan.meta.id, process.env)
    expect(orphanAfterDry.ownerUserId).toBeUndefined()

    const run1 = await execFileAsync(process.execPath, [scriptPath, ...args], {
      env: { ...process.env, RELAY_MAGPIE_ARTIFACTS_DIR: artifactDir },
    })
    const out1 = JSON.parse(run1.stdout) as { changed: number; backupDir: string }
    expect(out1.changed).toBeGreaterThanOrEqual(1)
    expect(out1.backupDir).toBeTruthy()
    expect(existsSync(join(out1.backupDir, 'manifest.json'))).toBe(true)

    const ownedAfter = await core.readArtifactMeta(owned.meta.id, process.env)
    expect(ownedAfter.ownerUserId).toBe('alice')
    const orphanAfter = await core.readArtifactMeta(orphan.meta.id, process.env)
    expect(orphanAfter.ownerUserId).toBe('user-migrated')

    const run2 = await execFileAsync(process.execPath, [scriptPath, ...args], {
      env: { ...process.env, RELAY_MAGPIE_ARTIFACTS_DIR: artifactDir },
    })
    expect((JSON.parse(run2.stdout) as { changed: number }).changed).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
