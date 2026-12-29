// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 写页令牌（第三十二轮）：
 *  - 只有已发布 spec 才签发；
 *  - 令牌绑定 specId + 来源表 + 生产内容 sha，换表/换版本都必须拒绝；
 *  - `/api/gen-data` 只认令牌；自报的 x-gen-spec-id 与两个降级环境开关都已移除。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { SignJWT } from 'jose'

const mocks = vi.hoisted(() => ({
  findConfigByKey: vi.fn(),
  findConfigsByKeyPrefix: vi.fn(),
  loadTablePayload: vi.fn(),
}))

vi.mock('../../db/system-queries.js', () => ({
  findConfigByKey: mocks.findConfigByKey,
  findConfigsByKeyPrefix: mocks.findConfigsByKeyPrefix,
}))

vi.mock('../../services/gen-ui-drift-patrol.js', () => ({
  loadTablePayload: mocks.loadTablePayload,
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: async (request: { userId?: string }) => {
    request.userId = 'admin-1'
  },
}))

// 只替换 db 手柄：drizzle 的 eq/表对象仍用真货（不连库，纯构造）
const dbState = vi.hoisted(() => ({
  tables: [] as unknown[],
  columns: [] as unknown[],
}))

vi.mock('../../db/index.js', () => {
  const db = {
    select: () => {
      const builder: Record<string, unknown> = {}
      builder.from = () => builder
      builder.where = () => builder
      builder.orderBy = async () => dbState.columns
      builder.limit = async () => dbState.tables
      return builder
    },
    execute: async () => [],
  }
  return { db }
})

import {
  genUiSpecTokenRoutes,
  mintSpecToken,
  specSha256,
  specTokenTtlSeconds,
  verifySpecToken,
} from '../gen-ui-spec-token.js'
import { genDataRoutes } from '../gen-data.js'

const SPEC_ID = 'gen.e2e_gen_widget'
const TABLE = 'e2e_gen_widget'

const SPEC = {
  id: `gen.${TABLE}`,
  list: { capability: `gen.${TABLE}.list` },
  primaryKey: 'id',
  columns: [
    { key: 'name', label: { key: 'x', fallback: '名称' }, format: 'text' },
    { key: 'status', label: { key: 'x2', fallback: '状态' }, format: 'text' },
  ],
  form: {
    fields: [
      { key: 'name', label: { key: 'x', fallback: '名称' }, control: 'text', required: false },
    ],
  },
  actions: [
    { id: 'create', label: { key: 'c', fallback: '新建' }, capability: `gen.${TABLE}.create` },
    { id: 'delete', label: { key: 'd', fallback: '删除' }, capability: `gen.${TABLE}.delete` },
  ],
}

const COLUMNS = [
  {
    columnName: 'id',
    columnType: 'int4',
    isPk: '1',
    isRequired: '1',
    isInsert: '0',
    isEdit: '0',
    isList: '1',
    isQuery: '0',
    queryType: 'EQ',
    sort: 1,
  },
  {
    columnName: 'name',
    columnType: 'varchar',
    isPk: '0',
    isRequired: '0',
    isInsert: '1',
    isEdit: '1',
    isList: '1',
    isQuery: '1',
    queryType: 'EQ',
    sort: 2,
  },
  {
    columnName: 'status',
    columnType: 'varchar',
    isPk: '0',
    isRequired: '0',
    isInsert: '1',
    isEdit: '1',
    isList: '1',
    isQuery: '1',
    queryType: 'EQ',
    sort: 3,
  },
]

let app: FastifyInstance
let publishedRaw = JSON.stringify(SPEC)
let publishedSha = ''
const originalSecret = process.env.JWT_SECRET

function configFor(raw: string) {
  return { id: 'cfg-1', key: `admin_page_spec.${SPEC_ID}`, value: raw }
}

async function mintValid(specId = SPEC_ID, sha = publishedSha): Promise<string> {
  const minted = await mintSpecToken({
    specId,
    rootTable: TABLE,
    specSha: sha,
    userId: 'admin-1',
  })
  return minted.token
}

beforeAll(async () => {
  process.env.JWT_SECRET = 'gen-ui-spec-token-test-secret-32chars-min!!'

  publishedSha = specSha256(publishedRaw)

  app = Fastify()
  await app.register(genUiSpecTokenRoutes, { prefix: '/api/gen-ui' })
  await app.register(genDataRoutes, { prefix: '/api/gen-data' })
  await app.ready()
})

afterAll(async () => {
  await app.close()
  if (originalSecret === undefined) delete process.env.JWT_SECRET
  else process.env.JWT_SECRET = originalSecret
})

beforeEach(() => {
  dbState.tables = [{ tableId: 1, tableName: TABLE, options: null }]
  dbState.columns = COLUMNS

  mocks.findConfigByKey.mockImplementation(async (key: string) =>
    key === `admin_page_spec.${SPEC_ID}` ? configFor(publishedRaw) : undefined,
  )
  mocks.findConfigsByKeyPrefix.mockResolvedValue([])
  mocks.loadTablePayload.mockResolvedValue({
    table: { tableName: TABLE },
    columns: COLUMNS.map((column) => ({
      columnName: column.columnName,
      columnType: column.columnType,
      dictType: null,
      columnDefault: null,
      isNullable: true,
      actualDataType: column.columnType,
      characterMaximumLength: null,
    })),
    dictionaries: {},
    readOnly: false,
  })
})

describe('specTokenTtlSeconds', () => {
  it('默认 12 小时，非法值回落默认', () => {
    expect(specTokenTtlSeconds(undefined)).toBe(12 * 60 * 60)
    expect(specTokenTtlSeconds('abc')).toBe(12 * 60 * 60)
  })

  it('夹在 60 秒 ~ 24 小时之间', () => {
    expect(specTokenTtlSeconds('5')).toBe(60)
    expect(specTokenTtlSeconds(String(48 * 3600))).toBe(24 * 3600)
  })
})

describe('POST /api/gen-ui/spec-token', () => {
  it('未发布的 spec 返回 404，不签发', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-token',
      payload: { specId: 'gen.not_published' },
    })
    expect(response.statusCode).toBe(404)
  })

  it('非法 specId 返回 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-token',
      payload: { specId: 'bad id with space' },
    })
    expect(response.statusCode).toBe(400)
  })

  it('已发布 spec 返回令牌、来源表与 sha', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-token',
      payload: { specId: SPEC_ID },
    })
    expect(response.statusCode).toBe(200)
    // 票据属于凭据，禁止任何中间层缓存
    expect(response.headers['cache-control']).toBe('no-store')
    const body = response.json() as {
      data: {
        ticket: string
        rootTable: string
        specSha: string
        expiresAt: number
        ttlSeconds: number
      }
    }
    expect(body.data.rootTable).toBe(TABLE)
    expect(body.data.specSha).toBe(publishedSha)
    // 回归位：response-sanitizer 对含 "token" 的键名做子串打码，字段若叫 token
    // 浏览器只会收到 "***"（本轮真机 E2E 实测踩到），这里把“票据必须是真 JWT”钉住。
    expect(body.data.ticket).not.toBe('***')
    expect(body.data.ticket.split('.')).toHaveLength(3)
    expect(body.data.expiresAt).toBeGreaterThan(Date.now())

    const verified = await verifySpecToken(body.data.ticket)
    expect(verified.ok).toBe(true)
    if (verified.ok) {
      expect(verified.claims.specId).toBe(SPEC_ID)
      expect(verified.claims.specSha).toBe(publishedSha)
      expect(verified.claims.userId).toBe('admin-1')
    }
  })
})

describe('verifySpecToken', () => {
  it('过期令牌判 expired', async () => {
    const minted = await mintSpecToken({
      specId: SPEC_ID,
      rootTable: TABLE,
      specSha: publishedSha,
      userId: 'admin-1',
      ttlSeconds: 60,
    })
    // 直接把令牌的 exp 改成过去：用同一把密钥重签
    const expired = await new SignJWT({
      type: 'gen_spec',
      specId: SPEC_ID,
      table: TABLE,
      sha: publishedSha,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('ihui-ai-gen-ui')
      .setSubject('admin-1')
      .setAudience('gen-data')
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode(process.env.JWT_SECRET))

    expect(expired).not.toBe(minted.token)
    const result = await verifySpecToken(expired)
    expect(result).toEqual({ ok: false, reason: 'expired' })
  })

  it('用户 access token 不能当写页令牌用（audience/type 不同）', async () => {
    const accessToken = await new SignJWT({ type: 'access', roleId: 1 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('admin-1')
      .setAudience('ihui-api')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode(process.env.JWT_SECRET))

    const result = await verifySpecToken(accessToken)
    expect(result.ok).toBe(false)
  })

  it('issuer 不对（即使 aud/type/sha 全对）→ 不通过', async () => {
    const forged = await new SignJWT({
      type: 'gen_spec',
      specId: SPEC_ID,
      table: TABLE,
      sha: publishedSha,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('ihui-ai')
      .setSubject('admin-1')
      .setAudience('gen-data')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode(process.env.JWT_SECRET))

    expect((await verifySpecToken(forged)).ok).toBe(false)
  })

  it('乱码判 malformed', async () => {
    expect(await verifySpecToken('not-a-jwt')).toEqual({ ok: false, reason: 'malformed' })
  })
})

describe('POST /api/gen-data 写闸', () => {
  it('不带令牌 → 403 GEN_SPEC_TOKEN_REQUIRED', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/gen-data/${TABLE}`,
      payload: { name: 'no token' },
    })
    expect(response.statusCode).toBe(403)
    const body = response.json() as { errorCode?: string; message?: string }
    expect(body.errorCode).toBe('GEN_SPEC_TOKEN_REQUIRED')
    expect(body.message).toContain('x-gen-spec-token')
  })

  it('只伪造 x-gen-spec-id（旧头已移除）→ 403', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/gen-data/${TABLE}`,
      headers: { 'x-gen-spec-id': SPEC_ID },
      payload: { name: 'forged id' },
    })
    expect(response.statusCode).toBe(403)
    const body = response.json() as { errorCode?: string }
    expect(body.errorCode).toBe('GEN_SPEC_TOKEN_REQUIRED')
  })

  it('乱码令牌 → 403 GEN_SPEC_TOKEN_INVALID（避免触发全局 401 登录弹窗）', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/gen-data/${TABLE}`,
      headers: { 'x-gen-spec-token': 'garbage' },
      payload: { name: 'bad token' },
    })
    expect(response.statusCode).toBe(403)
    const body = response.json() as { errorCode?: string }
    expect(body.errorCode).toBe('GEN_SPEC_TOKEN_INVALID')
  })

  it('令牌指向别的表 → 403 TABLE_MISMATCH', async () => {
    const token = await mintSpecToken({
      specId: SPEC_ID,
      rootTable: 'other_table',
      specSha: publishedSha,
      userId: 'admin-1',
    })
    const response = await app.inject({
      method: 'POST',
      url: `/api/gen-data/${TABLE}`,
      headers: { 'x-gen-spec-token': token.token },
      payload: { name: 'wrong table' },
    })
    expect(response.statusCode).toBe(403)
    const body = response.json() as { errorCode?: string }
    expect(body.errorCode).toBe('GEN_SPEC_TOKEN_TABLE_MISMATCH')
  })

  it('spec 重新发布后旧令牌 → 403 GEN_SPEC_TOKEN_STALE（客户端据此静默重签）', async () => {
    const token = await mintValid()
    const nextRaw = JSON.stringify({ ...SPEC, title: { key: 't', fallback: '新标题' } })
    publishedRaw = nextRaw
    const nextSha = specSha256(nextRaw)

    try {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/gen-data/${TABLE}/1`,
        headers: { 'x-gen-spec-token': token },
        payload: { name: 'stale' },
      })
      expect(response.statusCode).toBe(403)
      const body = response.json() as { errorCode?: string }
      expect(body.errorCode).toBe('GEN_SPEC_TOKEN_STALE')

      // 重签后同一请求可以过身份闸（此处用漂移阻断证明：身份已通过，进到了结构复核）
      const fresh = await mintValid(SPEC_ID, nextSha)
      mocks.loadTablePayload.mockResolvedValueOnce({
        table: { tableName: TABLE },
        columns: [{ columnName: 'id', columnType: 'int4' }],
        dictionaries: {},
        readOnly: false,
      })
      const drifted = await app.inject({
        method: 'PATCH',
        url: `/api/gen-data/${TABLE}/1`,
        headers: { 'x-gen-spec-token': fresh },
        payload: { name: 'drift' },
      })
      expect(drifted.statusCode).toBe(409)
      expect((drifted.json() as { message?: string }).message).toContain('表结构阻断')
    } finally {
      publishedRaw = JSON.stringify(SPEC)
    }
  })

  it('令牌对应的 spec 已下线 → 403 STALE', async () => {
    const token = await mintValid()
    mocks.findConfigByKey.mockResolvedValue(undefined)
    const response = await app.inject({
      method: 'POST',
      url: `/api/gen-data/${TABLE}`,
      headers: { 'x-gen-spec-token': token },
      payload: { name: 'gone' },
    })
    expect(response.statusCode).toBe(403)
    expect((response.json() as { errorCode?: string }).errorCode).toBe('GEN_SPEC_TOKEN_STALE')
  })

  it('令牌被别的登录主体复用 → 403 SUBJECT_MISMATCH', async () => {
    const token = await mintSpecToken({
      specId: SPEC_ID,
      rootTable: TABLE,
      specSha: publishedSha,
      userId: 'another-admin-session',
    })
    const response = await app.inject({
      method: 'POST',
      url: `/api/gen-data/${TABLE}`,
      headers: { 'x-gen-spec-token': token.token },
      payload: { name: 'stolen token' },
    })
    expect(response.statusCode).toBe(403)
    expect((response.json() as { errorCode?: string }).errorCode).toBe(
      'GEN_SPEC_TOKEN_SUBJECT_MISMATCH',
    )
  })

  it('两个降级开关都已移除：设了环境变量也照样 403 REQUIRED', async () => {
    // 回归位：历史上 GEN_UI_SPEC_WRITE_LEGACY_ID=1 / WRITE_REQUIRED=0 能开洞。
    // 现在即使有人把这两个变量设上，写闸也必须 fail-closed。
    process.env.GEN_UI_SPEC_WRITE_LEGACY_ID = '1'
    process.env.GEN_UI_SPEC_WRITE_REQUIRED = '0'
    try {
      const legacy = await app.inject({
        method: 'POST',
        url: `/api/gen-data/${TABLE}`,
        headers: { 'x-gen-spec-id': SPEC_ID },
        payload: { name: 'legacy window must be dead' },
      })
      expect(legacy.statusCode).toBe(403)
      expect((legacy.json() as { errorCode?: string }).errorCode).toBe('GEN_SPEC_TOKEN_REQUIRED')

      const bare = await app.inject({
        method: 'POST',
        url: `/api/gen-data/${TABLE}`,
        payload: { name: 'no gate must be dead' },
      })
      expect(bare.statusCode).toBe(403)
      expect((bare.json() as { errorCode?: string }).errorCode).toBe('GEN_SPEC_TOKEN_REQUIRED')
    } finally {
      delete process.env.GEN_UI_SPEC_WRITE_LEGACY_ID
      delete process.env.GEN_UI_SPEC_WRITE_REQUIRED
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
