// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * O64 号池↔签到同步推送侧单测(映射 / 载荷 / HTTP 推送 / pending / 重推)。
 * db/config/crypto/logger 全 mock;fetch 经 fetchImpl 参数注入,不污染全局。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { logger } from '../../utils/logger.js'

const hoisted = vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.NODE_ENV = 'test'
  return {
    cfg: {
      AI_CALLBACK_SECRET: 'test-internal-secret' as string | undefined,
      AI_SERVICE_URL: 'http://ai-service.test:8803',
    },
    updateCalls: [] as Array<{ values: Record<string, unknown> }>,
    pendingRows: [] as Array<Record<string, unknown>>,
    limitUsed: [] as number[],
  }
})

vi.mock('../../config/index.js', () => ({ config: hoisted.cfg }))
vi.mock('../../utils/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))
vi.mock('../../utils/crypto.js', () => ({
  encryptField: (v: string) => `enc:${v}`,
  decryptField: (v: string) => {
    if (typeof v !== 'string') throw new Error('decryptField: 非字符串输入')
    return v.replace(/^enc:/, '')
  },
}))
// drizzle-orm 只用到 sql/inArray:替换为可断言的轻量结构(真实 SQL 正确性由集成环境保证)
vi.mock('drizzle-orm', () => ({
  sql: (strings: TemplateStringsArray, ...vals: unknown[]) => ({
    __sql: strings.join('?'),
    __vals: vals,
  }),
  inArray: (_col: unknown, vals: unknown[]) => ({ __in: vals }),
}))
vi.mock('../../db/index.js', () => ({
  db: {
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          hoisted.updateCalls.push({ values })
          return []
        },
      }),
    }),
  },
  dbRead: {
    select: () => ({
      from: () => ({
        where: () => ({
          orderBy: () => ({
            limit: async (n: number) => {
              hoisted.limitUsed.push(n)
              return hoisted.pendingRows
            },
          }),
        }),
      }),
    }),
  },
}))
vi.mock('@ihui/database', () => ({
  // 2026-11-19 补:上游导出里新增 users,手抄 mock 缺它 ⇒ 模块加载期整片崩。
  // 纯表身份桩(列对象按属性名缓存,保证 eq(users.id) 两次取值同引用)。
  users: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) =>
      (cache[prop as string] ??= { name: String(prop), toString: () => String(prop) }),
  }),
  aiRelayAccountPool: new Proxy(
    {},
    { get: (_t, prop) => ({ __col: typeof prop === 'string' ? prop : String(prop) }) },
  ),
}))

// 升级告警出口:只记调用,不落渠道;动态 import 按模块 id 命中此 mock
const alertHoisted = vi.hoisted(() => ({ calls: [] as Array<Record<string, unknown>> }))
vi.mock('../alert-notification-service.js', () => ({
  pushAlertWithResult: async (n: Record<string, unknown>) => {
    alertHoisted.calls.push(n)
    return {}
  },
  pushAlert: async (n: Record<string, unknown>) => {
    alertHoisted.calls.push(n)
  },
}))

import {
  buildPoolSyncAccount,
  checkinPlatformFor,
  isCheckinEligiblePoolRow,
  isMinimaxOAuthToken,
  clearCheckinSyncPending,
  extractCosy,
  listCheckinSyncPending,
  markCheckinSyncPending,
  parseCheckinSyncMeta,
  parseCheckinSyncEscalation,
  shouldEscalateCheckinSyncFailure,
  escalateCheckinSyncFailureOnce,
  CHECKIN_SYNC_ESCALATE_ATTEMPTS,
  pushPoolState,
  fetchPoolStatus,
  postPoolRun,
  pushPoolSync,
  retryPendingCheckinSyncs,
  shouldAutoRecheckAfterCredentialSync,
  type PoolSyncAccount,
  type PoolStatusView,
  zcodePlanJwtFromSecrets,
} from '../relay-account-pool-checkin-sync.js'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function makeAccount(over: Partial<PoolSyncAccount> = {}): PoolSyncAccount {
  return {
    poolAccountId: 'pool-1',
    ownerUserId: null,
    uid: 'uid-1',
    name: '账号一',
    token: 'tok-1',
    refreshToken: 'ref-1',
    credVersion: 7,
    enabled: true,
    proxyUrl: null,
    deviceId: null,
    machineId: null,
    cosy: null,
    expiresAt: null,
    ...over,
  }
}

/** 按 URL 尾段分派的 fetch mock(pool-sync / pool-state 各自可覆写) */
function makeFetchMock(handlers: {
  sync?: (body: unknown) => Response | Promise<Response>
  state?: (body: unknown) => Response | Promise<Response>
}) {
  return vi.fn(async (input: unknown, init?: { body?: unknown }) => {
    const url = String(input)
    const body = init?.body ? JSON.parse(String(init.body)) : {}
    if (url.endsWith('/internal/checkin/pool-sync'))
      return handlers.sync ? handlers.sync(body) : jsonResponse({ results: [] })
    if (url.endsWith('/internal/checkin/pool-state'))
      return handlers.state ? handlers.state(body) : jsonResponse({ results: [] })
    return jsonResponse({ error: 'unexpected url' }, 404)
  })
}

beforeEach(() => {
  hoisted.cfg.AI_CALLBACK_SECRET = 'test-internal-secret'
  hoisted.updateCalls.length = 0
  hoisted.pendingRows.length = 0
  hoisted.limitUsed.length = 0
  alertHoisted.calls.length = 0
})

// =============================================================================
// 平台映射(D5 单一真相源)
// =============================================================================

describe('checkinPlatformFor(平台映射单一真相源)', () => {
  it('trae/workbuddy/qoder → 同名签到平台', () => {
    expect(checkinPlatformFor('trae')).toBe('trae')
    expect(checkinPlatformFor('workbuddy')).toBe('workbuddy')
    expect(checkinPlatformFor('qoder')).toBe('qoder')
  })

  it('codearts → codearts(华为云码道每日签到引擎 checkin_codearts.py,2027-01-01 接入)', () => {
    expect(checkinPlatformFor('codearts')).toBe('codearts')
  })

  // 2026-10-27 八平台扩容后 minimax 已是真签到引擎(ai-service checkin_minimax.py,
  // 映射表 comment 同批写明)⇒ 旧用例把 minimax 当"尚未启用"已失真,改钉"有引擎的必须映射、
  // 无引擎的必须拦截"两条边。
  it('有签到引擎的平台 → 映射到同名签到平台(minimax/doubao 已有引擎)', () => {
    expect(checkinPlatformFor('minimax')).toBe('minimax')
    // 2026-11-11 接入豆包签到(ai-service app/services/checkin_doubao.py 真实存在,
    // PROVIDER_TO_CHECKIN 已映射 'doubao')⇒ 旧用例把 doubao 当无引擎已失真。
    expect(checkinPlatformFor('doubao')).toBe('doubao')
  })

  it('zcode → 同名签到平台(2026-11-12 波谷额度引擎装车,契约取证见 checkin_zcode 头注)', () => {
    expect(checkinPlatformFor('zcode')).toBe('zcode')
  })

  it('loomy → 同名签到平台(2026-12-31 每日积分到账登记引擎 checkin_loomy.py)', () => {
    expect(checkinPlatformFor('loomy')).toBe('loomy')
  })

  it('qwenwork → 同名签到平台(2027-01-01 任务中心自动做任务领积分引擎 checkin_qwenwork.py)', () => {
    expect(checkinPlatformFor('qwenwork')).toBe('qwenwork')
  })

  it('未知/无签到引擎平台(杂串、codex 等无引擎平台)→ null', () => {
    expect(checkinPlatformFor('')).toBeNull()
    expect(checkinPlatformFor('unknown-provider')).toBeNull()
    expect(checkinPlatformFor('codex')).toBeNull()
  })
})

describe('签到资格判据(凭证形态)', () => {
  it('MiniMax 只认 mcode OAuth(mmoat_);API Key(sk-api-/sk-cp-)不算 OAuth', () => {
    expect(isMinimaxOAuthToken('mmoat_abc')).toBe(true)
    expect(isMinimaxOAuthToken('  mmoat_abc  ')).toBe(true)
    expect(isMinimaxOAuthToken('sk-api-xxx')).toBe(false)
    expect(isMinimaxOAuthToken('sk-cp-xxx')).toBe(false)
    expect(isMinimaxOAuthToken('')).toBe(false)
  })

  it('checkinUnsupported 标记(true/JSON 字符串)排除签到资格;未标记/其它平台照常', () => {
    expect(isCheckinEligiblePoolRow('minimax', { checkinUnsupported: true })).toBe(false)
    expect(isCheckinEligiblePoolRow('minimax', '{"checkinUnsupported":true}')).toBe(false)
    expect(isCheckinEligiblePoolRow('minimax', { checkinUnsupported: false })).toBe(true)
    expect(isCheckinEligiblePoolRow('minimax', {})).toBe(true)
    expect(isCheckinEligiblePoolRow('minimax', null)).toBe(true)
    expect(isCheckinEligiblePoolRow('trae', { checkinUnsupported: true })).toBe(false)
    expect(isCheckinEligiblePoolRow('codearts', {})).toBe(true)
    expect(isCheckinEligiblePoolRow('cursor', {})).toBe(false)
  })
})

// =============================================================================
// 载荷构造 / Cosy 抽取
// =============================================================================

describe('buildPoolSyncAccount', () => {
  it('tokenExpiresAt → ISO 字符串;无效日期按 null(不抛)', () => {
    const acc = buildPoolSyncAccount({
      id: 'p1',
      ownerUserId: null,
      uid: 'u1',
      name: 'n',
      token: 't',
      refreshToken: null,
      credVersion: 3,
      enabled: false,
      proxyUrl: 'http://proxy:1080',
      deviceId: 'd1',
      machineId: 'm1',
      cosy: { machine_token: 'x' },
      tokenExpiresAt: new Date('2026-10-23T12:00:00.000Z'),
    })
    expect(acc).toEqual({
      poolAccountId: 'p1',
      ownerUserId: null,
      uid: 'u1',
      name: 'n',
      token: 't',
      refreshToken: null,
      credVersion: 3,
      enabled: false,
      proxyUrl: 'http://proxy:1080',
      deviceId: 'd1',
      machineId: 'm1',
      cosy: { machine_token: 'x' },
      expiresAt: '2026-10-23T12:00:00.000Z',
    })
    const bad = buildPoolSyncAccount({
      id: 'p2',
      ownerUserId: null,
      uid: 'u2',
      name: 'n',
      token: 't',
      refreshToken: null,
      credVersion: 1,
      enabled: true,
      proxyUrl: null,
      deviceId: null,
      machineId: null,
      cosy: null,
      tokenExpiresAt: new Date(Number.NaN),
    })
    expect(bad.expiresAt).toBeNull()
  })

  // 2026-11-12 ZCode plan 票过桥:plan 端点(preview/claim/balance)实弹只认
  // zcodejwttoken;oauth access 打过去 401 ⇒ 票不过桥 = 引擎永远领不到。
  it('planToken 在 ⇒ 票位取 plan 票并带投影;不在 ⇒ 原样 oauth 且**不带**该键(他平台零变化)', () => {
    const base = {
      id: 'p1',
      ownerUserId: null,
      uid: 'u1',
      name: 'n',
      token: 'oauth-access',
      refreshToken: null,
      credVersion: 2,
      enabled: true,
      proxyUrl: null,
      deviceId: null,
      machineId: null,
      cosy: null,
      tokenExpiresAt: null,
    }
    const withPlan = buildPoolSyncAccount({ ...base, planToken: ' pj ' })
    expect(withPlan.token).toBe(' pj ')
    expect(withPlan.planToken).toBe(' pj ')
    const without = buildPoolSyncAccount(base)
    expect(without.token).toBe('oauth-access')
    expect('planToken' in without).toBe(false)
  })

  it('codearts 永久 AK/SK 经 secrets 投影过桥;非 codearts 或半套密钥不带该键', () => {
    const base = {
      id: 'p1',
      ownerUserId: null,
      uid: 'u1',
      name: '19390097993',
      token: '',
      refreshToken: null,
      credVersion: 2,
      enabled: true,
      proxyUrl: null,
      deviceId: null,
      machineId: null,
      cosy: null,
      tokenExpiresAt: null,
    }
    const acc = buildPoolSyncAccount({
      ...base,
      providerCode: 'codearts',
      secrets: { accessKeyId: ' AK1 ', secretAccessKey: ' SK1 ', domainId: 'dom-1' },
    })
    expect(acc.token).toBe('')
    expect(acc.codeartsSecrets).toEqual({
      accessKeyId: 'AK1',
      secretAccessKey: 'SK1',
      domainId: 'dom-1',
    })
    const half = buildPoolSyncAccount({
      ...base,
      providerCode: 'codearts',
      secrets: { accessKeyId: 'AK1' },
    })
    expect('codeartsSecrets' in half).toBe(false)
    const other = buildPoolSyncAccount({
      ...base,
      providerCode: 'trae',
      secrets: { accessKeyId: 'AK1', secretAccessKey: 'SK1' },
    })
    expect('codeartsSecrets' in other).toBe(false)
  })
})

describe('zcodePlanJwtFromSecrets', () => {
  it('credentialMap 嵌套形态与顶层形态都认,空白/缺失/坏形状 ⇒ null', () => {
    expect(zcodePlanJwtFromSecrets({ credentialMap: { zcodejwttoken: 'pj' } })).toBe('pj')
    expect(zcodePlanJwtFromSecrets({ zcodejwttoken: ' top ' })).toBe('top')
    expect(zcodePlanJwtFromSecrets({ credentialMap: { zcodejwttoken: '  ' } })).toBeNull()
    expect(zcodePlanJwtFromSecrets({ credentialMap: [] })).toBeNull()
    expect(zcodePlanJwtFromSecrets(null)).toBeNull()
  })
})

describe('extractCosy', () => {
  it('对象形态:蛇形键原样返回,非 string 值过滤', () => {
    expect(extractCosy({ cosy: { machine_token: 'x', version: '1', bad: 2 } })).toEqual({
      machine_token: 'x',
      version: '1',
    })
  })
  it('JSON 字符串形态可解析;坏 JSON / 非对象 / 空 → null', () => {
    expect(extractCosy(JSON.stringify({ cosy: { machine_code: 'c' } }))).toEqual({
      machine_code: 'c',
    })
    expect(extractCosy('{bad json')).toBeNull()
    expect(extractCosy(undefined)).toBeNull()
    expect(extractCosy({ cosy: 'str' })).toBeNull()
    expect(extractCosy({ cosy: [] })).toBeNull()
    expect(extractCosy({ cosy: {} })).toBeNull()
  })
})

// =============================================================================
// parseCheckinSyncMeta(纯函数,坏形状容错)
// =============================================================================

describe('parseCheckinSyncMeta', () => {
  it.each([
    ['undefined', undefined],
    ['坏 JSON 字符串', '{not json'],
    ['数组', []],
    ['无 checkinSync 键', { other: 1 }],
    ['checkinSync 非对象', { checkinSync: 'str' }],
  ])('坏形状 → 无待推(%s)', (_label, input) => {
    expect(parseCheckinSyncMeta(input)).toEqual({
      pending: false,
      pendingKind: null,
      pendingAt: null,
      attempts: 0,
      state: null,
    })
  })

  it('完整 pending 态:kind/state/attempts/pendingAt 全解析', () => {
    expect(
      parseCheckinSyncMeta({
        checkinSync: {
          pending: true,
          pendingKind: 'state',
          pendingAt: '2026-10-23T00:00:00Z',
          attempts: 3,
          state: 'disabled',
        },
      }),
    ).toEqual({
      pending: true,
      pendingKind: 'state',
      pendingAt: '2026-10-23T00:00:00Z',
      attempts: 3,
      state: 'disabled',
    })
  })

  it('枚举外值/坏 attempts → 逐字段兜底(attempts 负数归零、小数 floor)', () => {
    expect(
      parseCheckinSyncMeta({
        checkinSync: { pending: true, pendingKind: 'bogus', state: 'bogus', attempts: 'x' },
      }),
    ).toEqual({ pending: true, pendingKind: null, pendingAt: null, attempts: 0, state: null })
    expect(parseCheckinSyncMeta({ checkinSync: { pending: false, attempts: -5 } })).toEqual({
      pending: false,
      pendingKind: null,
      pendingAt: null,
      attempts: 0,
      state: null,
    })
    expect(parseCheckinSyncMeta({ checkinSync: { attempts: 2.7 } }).attempts).toBe(2)
  })
})

// =============================================================================
// pushPoolSync
// =============================================================================

describe('pushPoolSync', () => {
  it('成功:URL/方法/内网头/载荷断言;pushed 统计', async () => {
    const fetchMock = makeFetchMock({
      sync: (body) => {
        expect(body).toEqual({
          platform: 'trae',
          accounts: [
            expect.objectContaining({ poolAccountId: 'pool-1', credVersion: 7 }),
            expect.objectContaining({ poolAccountId: 'pool-2', credVersion: 7 }),
          ],
        })
        return jsonResponse({
          results: [
            { poolAccountId: 'pool-1', status: 'synced', checkinAccountId: 'ca-1' },
            { poolAccountId: 'pool-2', status: 'synced', checkinAccountId: 'ca-2' },
          ],
        })
      },
    })
    const r = await pushPoolSync(
      'trae',
      [makeAccount(), makeAccount({ poolAccountId: 'pool-2' })],
      fetchMock,
    )
    expect(r).toEqual({ ok: true, pushed: 2, skipped: 0, failed: 0, failedIds: [], error: null })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://ai-service.test:8803/internal/checkin/pool-sync')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>)['X-Internal-Secret']).toBe(
      'test-internal-secret',
    )
  })

  it('skipped 统计(接收侧白名单兜底语义透传)', async () => {
    const fetchMock = makeFetchMock({
      sync: () => jsonResponse({ results: [{ poolAccountId: 'pool-1', status: 'skipped' }] }),
    })
    const r = await pushPoolSync('trae', [makeAccount()], fetchMock)
    expect(r.ok).toBe(true)
    expect(r).toMatchObject({ pushed: 0, skipped: 1, failed: 0 })
  })

  it('部分失败:failedIds 反查供 pending 精确定位;ok=false', async () => {
    const fetchMock = makeFetchMock({
      sync: () =>
        jsonResponse({
          results: [
            { poolAccountId: 'pool-1', status: 'synced' },
            { poolAccountId: 'pool-2', status: 'failed', reason: 'boom' },
          ],
        }),
    })
    const r = await pushPoolSync(
      'qoder',
      [makeAccount(), makeAccount({ poolAccountId: 'pool-2' })],
      fetchMock,
    )
    expect(r.ok).toBe(false)
    expect(r.failedIds).toEqual(['pool-2'])
    expect(r.error).toContain('1 条签到同步失败')
  })

  it('响应条数不符 → ok=false(防半截响应被当成功)', async () => {
    const fetchMock = makeFetchMock({ sync: () => jsonResponse({ results: [] }) })
    const r = await pushPoolSync('trae', [makeAccount()], fetchMock)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('响应条数不符')
  })

  it('HTTP 500 → ok=false 且带状态码', async () => {
    const fetchMock = makeFetchMock({ sync: () => jsonResponse({ detail: '内部错误' }, 500) })
    const r = await pushPoolSync('trae', [makeAccount()], fetchMock)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('HTTP 500')
  })

  it('网络异常 → ok=false 不抛', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('ECONNREFUSED')
    })
    const r = await pushPoolSync('trae', [makeAccount()], fetchMock)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('网络错误')
  })

  it('AI_CALLBACK_SECRET 未配置 → 不发请求,ok=false(不裸奔)', async () => {
    hoisted.cfg.AI_CALLBACK_SECRET = undefined
    const fetchMock = vi.fn()
    const r = await pushPoolSync('trae', [makeAccount()], fetchMock)
    expect(r.ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('空 accounts → 不发请求,ok=true', async () => {
    const fetchMock = vi.fn()
    const r = await pushPoolSync('trae', [], fetchMock)
    expect(r.ok).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

// =============================================================================
// 新凭据同步后自动补签(2026-12-29 立,全签到平台通用)
// =============================================================================

function makePoolStatus(over: Partial<PoolStatusView> = {}): PoolStatusView {
  return {
    ok: true,
    found: true,
    accountId: 3654,
    name: '15754320340',
    enabled: true,
    poolAccountId: 'pool-1',
    poolCredVersion: 47,
    poolSyncedAt: '2026-12-29T09:30:03.000Z',
    poolDeletedAt: null,
    pendingCred: false,
    cooldownUntil: null,
    lastRecord: {
      ok: false,
      action: 'checkin',
      credits: null,
      message: 'HTTP 401: token 已过期或无权限',
      code: null,
      httpStatus: 401,
      classifiedErrorType: 'SessionDead',
      createdAt: '2026-12-29T06:15:14.055Z',
    },
    error: null,
    ...over,
  }
}

describe('shouldAutoRecheckAfterCredentialSync(自动补签判据)', () => {
  it('新凭据同步前的 401 失败 → 补签一次', () => {
    expect(shouldAutoRecheckAfterCredentialSync(makePoolStatus(), 47)).toEqual({
      retry: true,
      reason: 'auth_failed_before_new_credentials',
    })
  })

  it('当天已成功/今日已签 → 不补签', () => {
    const status = makePoolStatus()
    status.lastRecord = { ...status.lastRecord!, ok: true, httpStatus: 200, action: 'skip_already' }
    expect(shouldAutoRecheckAfterCredentialSync(status, 47).retry).toBe(false)
  })

  it('同步之后又失败过 → 不重复补签', () => {
    const status = makePoolStatus()
    status.lastRecord = { ...status.lastRecord!, createdAt: '2026-12-29T09:31:00.000Z' }
    expect(shouldAutoRecheckAfterCredentialSync(status, 47)).toEqual({
      retry: false,
      reason: 'failure_not_before_sync',
    })
  })

  it('业务失败(非 401/403/SessionDead)→ 不补签', () => {
    const status = makePoolStatus()
    status.lastRecord = {
      ...status.lastRecord!,
      httpStatus: 429,
      classifiedErrorType: 'BusinessError',
      message: '额度已用尽',
    }
    expect(shouldAutoRecheckAfterCredentialSync(status, 47)).toEqual({
      retry: false,
      reason: 'not_auth_failure',
    })
  })

  it('签到侧凭证版本落后/账号停用/无记录 → 不补签', () => {
    expect(
      shouldAutoRecheckAfterCredentialSync(makePoolStatus({ poolCredVersion: 46 }), 47).retry,
    ).toBe(false)
    expect(shouldAutoRecheckAfterCredentialSync(makePoolStatus({ enabled: false }), 47).retry).toBe(
      false,
    )
    expect(
      shouldAutoRecheckAfterCredentialSync(makePoolStatus({ lastRecord: null }), 47).retry,
    ).toBe(false)
  })
})

describe('pushPoolSync 新凭据自动补签闭环', () => {
  it('同步成功且当天旧票 401 → 自动调 pool-run 补签', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      const url = String(input)
      calls.push(url)
      if (url.endsWith('/internal/checkin/pool-sync')) {
        return jsonResponse({
          results: [{ poolAccountId: 'pool-1', status: 'synced', checkinAccountId: 'ca-1' }],
        })
      }
      if (url.includes('/internal/checkin/pool-status?')) {
        return jsonResponse({
          found: true,
          accountId: 3654,
          name: '15754320340',
          enabled: true,
          poolAccountId: 'pool-1',
          poolCredVersion: 7,
          poolSyncedAt: '2026-12-29T09:30:03.000Z',
          pendingCred: false,
          cooldownUntil: null,
          lastRecord: {
            ok: false,
            action: 'checkin',
            httpStatus: 401,
            classifiedErrorType: 'SessionDead',
            createdAt: '2026-12-29T06:15:14.055Z',
          },
        })
      }
      if (url.endsWith('/internal/checkin/pool-run')) {
        expect(JSON.parse(String(init?.body))).toMatchObject({
          platform: 'workbuddy',
          poolAccountId: 'pool-1',
          uid: 'uid-1',
        })
        return jsonResponse({ ok: true, action: 'checkin', code: '0', credits: 100 })
      }
      return jsonResponse({ error: 'unexpected url' }, 404)
    })
    const r = await pushPoolSync('workbuddy', [makeAccount()], fetchMock)
    expect(r).toEqual({ ok: true, pushed: 1, skipped: 0, failed: 0, failedIds: [], error: null })
    expect(calls.some((u) => u.includes('/internal/checkin/pool-status?'))).toBe(true)
    expect(calls.some((u) => u.endsWith('/internal/checkin/pool-run'))).toBe(true)
  })

  it('补签被限流/失败不影响同步结果', async () => {
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.endsWith('/internal/checkin/pool-sync')) {
        return jsonResponse({
          results: [{ poolAccountId: 'pool-1', status: 'synced', checkinAccountId: 'ca-1' }],
        })
      }
      if (url.includes('/internal/checkin/pool-status?')) {
        return jsonResponse({
          found: true,
          enabled: true,
          poolCredVersion: 7,
          poolSyncedAt: '2026-12-29T09:30:03.000Z',
          pendingCred: false,
          cooldownUntil: null,
          lastRecord: {
            ok: false,
            httpStatus: 401,
            classifiedErrorType: 'SessionDead',
            createdAt: '2026-12-29T06:15:14.055Z',
          },
        })
      }
      if (url.endsWith('/internal/checkin/pool-run')) {
        return jsonResponse({ detail: '签到接口限流冷却中' }, 429)
      }
      return jsonResponse({ error: 'unexpected url' }, 404)
    })
    const r = await pushPoolSync('workbuddy', [makeAccount()], fetchMock)
    expect(r.ok).toBe(true)
    expect(r.pushed).toBe(1)
  })

  it('其他签到平台(Trae)同样触发自动补签', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      const url = String(input)
      calls.push(url)
      if (url.endsWith('/internal/checkin/pool-sync')) {
        return jsonResponse({
          results: [{ poolAccountId: 'pool-1', status: 'synced', checkinAccountId: 'ca-1' }],
        })
      }
      if (url.includes('/internal/checkin/pool-status?')) {
        return jsonResponse({
          found: true,
          accountId: 3587,
          enabled: true,
          poolAccountId: 'pool-1',
          poolCredVersion: 7,
          poolSyncedAt: '2026-12-29T09:30:03.000Z',
          pendingCred: false,
          cooldownUntil: null,
          lastRecord: {
            ok: false,
            httpStatus: 401,
            classifiedErrorType: 'SessionDead',
            createdAt: '2026-12-29T06:15:14.055Z',
          },
        })
      }
      if (url.endsWith('/internal/checkin/pool-run')) {
        expect(JSON.parse(String(init?.body))).toMatchObject({
          platform: 'trae',
          poolAccountId: 'pool-1',
          uid: 'uid-1',
        })
        return jsonResponse({ ok: true, action: 'claim', code: '0' })
      }
      return jsonResponse({ error: 'unexpected url' }, 404)
    })
    const r = await pushPoolSync('trae', [makeAccount()], fetchMock)
    expect(r).toEqual({ ok: true, pushed: 1, skipped: 0, failed: 0, failedIds: [], error: null })
    expect(calls.some((u) => u.includes('/internal/checkin/pool-status?'))).toBe(true)
    expect(calls.some((u) => u.endsWith('/internal/checkin/pool-run'))).toBe(true)
  })
})

// =============================================================================
// pushPoolState
// =============================================================================

describe('pushPoolState', () => {
  it('成功:体断言 poolAccountId 寻址 + owner;found=true → ok', async () => {
    const fetchMock = makeFetchMock({
      state: (body) => {
        expect(body).toEqual({
          platform: 'qoder',
          items: [
            {
              poolAccountId: 'pool-1',
              ownerUserId: null,
              uid: 'uid-1',
              state: 'disabled',
            },
          ],
        })
        return jsonResponse({ results: [{ uid: 'uid-1', found: true, accountId: 'ca-1' }] })
      },
    })
    const r = await pushPoolState(
      'qoder',
      { poolAccountId: 'pool-1', ownerUserId: null, uid: 'uid-1' },
      'disabled',
      fetchMock,
    )
    expect(r).toEqual({ ok: true, error: null })
  })

  it('found=false(签到侧无此账号)→ ok=false', async () => {
    const fetchMock = makeFetchMock({
      state: () => jsonResponse({ results: [{ uid: 'uid-1', found: false }] }),
    })
    const r = await pushPoolState(
      'trae',
      { poolAccountId: 'pool-1', ownerUserId: null, uid: 'uid-1' },
      'pool_deleted',
      fetchMock,
    )
    expect(r.ok).toBe(false)
    expect(r.error).toContain('未命中')
  })

  it('HTTP 401(内网密钥错)→ ok=false', async () => {
    const fetchMock = makeFetchMock({ state: () => jsonResponse({ detail: '密钥不匹配' }, 401) })
    const r = await pushPoolState(
      'trae',
      { poolAccountId: 'pool-1', ownerUserId: null, uid: 'uid-1' },
      'enabled',
      fetchMock,
    )
    expect(r.ok).toBe(false)
    expect(r.error).toContain('HTTP 401')
  })
})

// =============================================================================
// pending 落盘 / 清除(jsonb 合并,attempts 原子 +1)
// =============================================================================

describe('markCheckinSyncPending / clearCheckinSyncPending', () => {
  it('空 ids → 不产生任何 update', async () => {
    await markCheckinSyncPending([], 'cred', null, 'x')
    await clearCheckinSyncPending([])
    expect(hoisted.updateCalls).toHaveLength(0)
  })

  it('mark cred:values 含 extraMetadata(jsonb 合并)+updatedAt;SQL 文本含 attempts+1 与 kind', async () => {
    await markCheckinSyncPending(['p1', 'p2'], 'cred', null, '网络错误: boom')
    expect(hoisted.updateCalls).toHaveLength(1)
    const { values } = hoisted.updateCalls[0]!
    expect(values.updatedAt).toBeInstanceOf(Date)
    const extra = values.extraMetadata as { __sql: string; __vals: unknown[] }
    expect(extra.__sql).toContain('jsonb_build_object')
    expect(extra.__sql).toContain("'checkinSync'")
    expect(extra.__sql).toContain('attempts')
    // 2027-01-02:历史脏行 extra_metadata 是数组时,裸 jsonb || 会无限追加;必须先判对象再合并
    expect(extra.__sql).toContain('jsonb_typeof')
    expect(extra.__vals).toContain('cred')
    expect(extra.__vals).toContain('网络错误: boom')
    expect(extra.__vals).toContain(null)
    // 失败当场必须进日志(ids/kind/原因),不能只写进 lastError 字段等 20 次/6h 升级
    expect(vi.mocked(logger.warn)).toHaveBeenCalledWith(
      expect.stringContaining('落待推'),
      expect.objectContaining({
        count: 2,
        ids: ['p1', 'p2'],
        kind: 'cred',
        error: '网络错误: boom',
      }),
    )
  })

  it('mark state:state 值进 SQL 参数', async () => {
    await markCheckinSyncPending(['p1'], 'state', 'disabled', '推送失败')
    const { values } = hoisted.updateCalls[0]!
    const extra = values.extraMetadata as { __vals: unknown[] }
    expect(extra.__vals).toContain('state')
    expect(extra.__vals).toContain('disabled')
  })

  it('clear:pending=false + lastSyncedAt,attempts 归零', async () => {
    await clearCheckinSyncPending(['p1'])
    const { values } = hoisted.updateCalls[0]!
    const extra = values.extraMetadata as { __sql: string; __vals: unknown[] }
    expect(extra.__sql).toContain('lastSyncedAt')
    // pending=false 是 SQL 字面量(非插值),断言落在模板文本
    expect(extra.__sql).toMatch(/'pending',\s*false/)
    expect(extra.__sql).toContain('attempts')
    // 2027-01-02:非对象 extra_metadata 先归一成对象再合并,避免数组越写越长
    expect(extra.__sql).toContain('jsonb_typeof')
  })
})

// =============================================================================
// retryPendingCheckinSyncs(断链重推)
// =============================================================================

function pendingCredRow(over: Record<string, unknown> = {}) {
  return {
    id: 'pool-1',
    ownerUserId: null,
    providerCode: 'trae',
    uid: 'uid-1',
    name: '账号一',
    tokenEnc: 'enc:tok-1',
    refreshTokenEnc: 'enc:ref-1',
    proxyUrl: null,
    deviceId: null,
    machineId: null,
    isEnabled: true,
    credVersion: 9,
    tokenExpiresAt: null,
    extraMetadata: {
      checkinSync: { pending: true, pendingKind: 'cred', attempts: 2 },
    },
    ...over,
  }
}

describe('retryPendingCheckinSyncs', () => {
  it('cred 行重推成功 → cleared,并清 pending(lastSyncedAt)', async () => {
    hoisted.pendingRows.push(pendingCredRow())
    const fetchMock = makeFetchMock({
      sync: () => jsonResponse({ results: [{ poolAccountId: 'pool-1', status: 'synced' }] }),
    })
    const r = await retryPendingCheckinSyncs(50, fetchMock)
    expect(r).toEqual({ retried: 1, cleared: 1, stillPending: 0, droppedNoEngine: 0 })
    expect(hoisted.updateCalls).toHaveLength(1) // 仅 clear
    expect(hoisted.limitUsed).toEqual([50])
    // 解密重建载荷:明文 token 经 mock decrypt 还原后进 body
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const body = JSON.parse(String(init.body)) as { accounts: Array<Record<string, unknown>> }
    expect(body.accounts[0]).toMatchObject({
      poolAccountId: 'pool-1',
      token: 'tok-1',
      refreshToken: 'ref-1',
      credVersion: 9,
    })
  })

  it('cred 行重推失败 → stillPending,并重标记(attempts 继续 +1)', async () => {
    hoisted.pendingRows.push(pendingCredRow())
    const fetchMock = makeFetchMock({ sync: () => jsonResponse({ detail: 'x' }, 502) })
    const r = await retryPendingCheckinSyncs(10, fetchMock)
    expect(r).toMatchObject({ retried: 1, cleared: 0, stillPending: 1 })
    expect(hoisted.updateCalls).toHaveLength(1)
    const extra = hoisted.updateCalls[0]!.values.extraMetadata as { __vals: unknown[] }
    expect(extra.__vals).toContain('cred')
  })

  it('停用行的 cred pending → 直接清腿:零 fetch、零 retried(停用不占重推位)', async () => {
    hoisted.pendingRows.push(pendingCredRow({ isEnabled: false }))
    const fetchMock = makeFetchMock({})
    const r = await retryPendingCheckinSyncs(10, fetchMock)
    expect(r).toEqual({ retried: 0, cleared: 1, stillPending: 0, droppedNoEngine: 0 })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(hoisted.updateCalls).toHaveLength(1) // 仅 clear
  })

  it('停用行的 state pending → 照常重推(停用/删除态载体绝不随停用清腿)', async () => {
    hoisted.pendingRows.push(
      pendingCredRow({
        isEnabled: false,
        extraMetadata: {
          checkinSync: { pending: true, pendingKind: 'state', state: 'disabled', attempts: 1 },
        },
      }),
    )
    const fetchMock = makeFetchMock({
      state: () => jsonResponse({ results: [{ uid: 'uid-1', found: true }] }),
    })
    const r = await retryPendingCheckinSyncs(10, fetchMock)
    expect(r).toMatchObject({ retried: 1, cleared: 1, stillPending: 0 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('state 行按 meta.state 原样重推(pool_deleted 也认)', async () => {
    hoisted.pendingRows.push(
      pendingCredRow({
        id: 'pool-2',
        providerCode: 'qoder',
        extraMetadata: {
          checkinSync: { pending: true, pendingKind: 'state', state: 'pool_deleted', attempts: 1 },
        },
      }),
    )
    let seen: unknown = null
    const fetchMock = makeFetchMock({
      state: (body) => {
        seen = body
        return jsonResponse({ results: [{ uid: 'uid-1', found: true }] })
      },
    })
    const r = await retryPendingCheckinSyncs(10, fetchMock)
    expect(r.cleared).toBe(1)
    expect(seen).toEqual({
      platform: 'qoder',
      items: [
        {
          poolAccountId: 'pool-2',
          ownerUserId: null,
          uid: 'uid-1',
          state: 'pool_deleted',
        },
      ],
    })
  })

  it('state 行 meta.state 缺失 → 按 enabled 兜底重推', async () => {
    hoisted.pendingRows.push(
      pendingCredRow({
        extraMetadata: { checkinSync: { pending: true, pendingKind: 'state', attempts: 0 } },
      }),
    )
    let seen: unknown = null
    const fetchMock = makeFetchMock({
      state: (body) => {
        seen = body
        return jsonResponse({ results: [{ uid: 'uid-1', found: true }] })
      },
    })
    await retryPendingCheckinSyncs(10, fetchMock)
    expect(seen).toEqual({
      platform: 'trae',
      items: [
        {
          poolAccountId: 'pool-1',
          ownerUserId: null,
          uid: 'uid-1',
          state: 'enabled',
        },
      ],
    })
  })

  it('无签到引擎平台(cursor)→ 不发请求,直接清并计 droppedNoEngine', async () => {
    hoisted.pendingRows.push(pendingCredRow({ providerCode: 'cursor' }))
    const fetchMock = vi.fn()
    const r = await retryPendingCheckinSyncs(10, fetchMock)
    expect(r).toEqual({ retried: 0, cleared: 0, stillPending: 0, droppedNoEngine: 1 })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(hoisted.updateCalls).toHaveLength(1) // 仅 clear
  })

  it('解密抛错 → stillPending + 重标记(不拖垮整轮)', async () => {
    hoisted.pendingRows.push(pendingCredRow({ tokenEnc: 123 as unknown as string }))
    const fetchMock = vi.fn()
    const r = await retryPendingCheckinSyncs(10, fetchMock)
    expect(r).toMatchObject({ retried: 1, cleared: 0, stillPending: 1 })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(hoisted.updateCalls).toHaveLength(1)
    const extra = hoisted.updateCalls[0]!.values.extraMetadata as { __vals: unknown[] }
    expect(extra.__vals).toContain('cred')
  })

  it('混合批次:各象限独立计数,互不拖垮', async () => {
    hoisted.pendingRows.push(
      pendingCredRow({ id: 'a1' }),
      pendingCredRow({ id: 'a2', providerCode: 'cursor' }),
      pendingCredRow({
        id: 'a3',
        extraMetadata: {
          checkinSync: { pending: true, pendingKind: 'state', state: 'enabled', attempts: 1 },
        },
      }),
    )
    const fetchMock = makeFetchMock({
      sync: () => jsonResponse({ results: [{ poolAccountId: 'a1', status: 'synced' }] }),
      state: () => jsonResponse({ results: [{ uid: 'uid-1', found: true }] }),
    })
    const r = await retryPendingCheckinSyncs(10, fetchMock)
    expect(r).toEqual({ retried: 2, cleared: 2, stillPending: 0, droppedNoEngine: 1 })
  })

  it('listCheckinSyncPending 透传 limit', async () => {
    hoisted.pendingRows.push(pendingCredRow())
    const rows = await listCheckinSyncPending(42)
    expect(hoisted.limitUsed).toEqual([42])
    expect(rows).toHaveLength(1)
  })
})

// =============================================================================
// admin 点查与手动触发(O64 提交 6:号池页签到列数据源与行操作)
// =============================================================================

describe('fetchPoolStatus(端点 4 点查)', () => {
  it('GET + 鉴权 + 查询串;解析 found/冷却/最近记录', async () => {
    let seenUrl = ''
    let seenAuth = ''
    const fetchMock = vi.fn(
      async (input: unknown, init?: { body?: unknown; headers?: unknown }) => {
        seenUrl = String(input)
        seenAuth = String(
          (init?.headers as Record<string, string> | undefined)?.['X-Internal-Secret'] ?? '',
        )
        return jsonResponse({
          found: true,
          accountId: 12,
          name: '池号 A',
          enabled: true,
          poolAccountId: 'pool-1',
          poolCredVersion: 5,
          poolSyncedAt: '2026-10-23T00:00:00Z',
          poolDeletedAt: null,
          pendingCred: true,
          cooldownUntil: '2026-10-24T01:00:00Z',
          lastRecord: {
            ok: true,
            action: 'checkin',
            credits: 120,
            createdAt: '2026-10-23T06:00:00Z',
          },
        })
      },
    )
    const r = await fetchPoolStatus(
      'qoder',
      { poolAccountId: 'pool-1', uid: 'u-9001' },
      fetchMock as unknown as typeof fetch,
    )
    expect(r.ok).toBe(true)
    expect(seenAuth).toBe('test-internal-secret')
    expect(seenUrl).toContain(
      '/internal/checkin/pool-status?platform=qoder&poolAccountId=pool-1&uid=u-9001',
    )
    expect(r.found).toBe(true)
    expect(r.accountId).toBe(12)
    expect(r.pendingCred).toBe(true)
    expect(r.cooldownUntil).toBe('2026-10-24T01:00:00Z')
    expect(r.lastRecord).toMatchObject({ ok: true, credits: 120 })
  })

  it('found:false(未同步)原样回传,不当作错误', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ found: false }))
    const r = await fetchPoolStatus(
      'trae',
      { poolAccountId: 'pool-1', uid: 'u-1' },
      fetchMock as unknown as typeof fetch,
    )
    expect(r).toMatchObject({ ok: true, found: false, error: null })
  })

  it('HTTP 500 / 网络错 → ok:false', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ detail: 'boom' }, 500))
    const r = await fetchPoolStatus(
      'trae',
      { poolAccountId: 'pool-1', uid: 'u-1' },
      fetchMock as unknown as typeof fetch,
    )
    expect(r.ok).toBe(false)
    expect(r.error).toContain('500')
  })

  it('密钥未配置 → ok:false 不发请求', async () => {
    hoisted.cfg.AI_CALLBACK_SECRET = undefined
    const fetchMock = vi.fn()
    const r = await fetchPoolStatus(
      'trae',
      { poolAccountId: 'pool-1', uid: 'u-1' },
      fetchMock as unknown as typeof fetch,
    )
    expect(r.ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('postPoolRun(立即签到转发)', () => {
  it('成功 → 回传 record', async () => {
    let seenBody: unknown
    const fetchMock = vi.fn(async (_input: unknown, init?: { body?: unknown }) => {
      seenBody = JSON.parse(String(init?.body))
      return jsonResponse({ ok: true, credits: 200 })
    })
    const r = await postPoolRun(
      'qoder',
      { poolAccountId: 'pool-1', ownerUserId: null, uid: 'u-9001' },
      fetchMock as unknown as typeof fetch,
    )
    expect(r.ok).toBe(true)
    expect(r.httpStatus).toBe(200)
    expect(r.record).toMatchObject({ credits: 200 })
    expect(seenBody).toEqual({
      platform: 'qoder',
      poolAccountId: 'pool-1',
      ownerUserId: null,
      uid: 'u-9001',
    })
  })

  it('429(冷却/限流)透传 httpStatus 与 detail', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ detail: '签到接口限流冷却中(120s),请稍后再试' }, 429),
    )
    const r = await postPoolRun(
      'qoder',
      { poolAccountId: 'pool-1', ownerUserId: null, uid: 'u-9001' },
      fetchMock as unknown as typeof fetch,
    )
    expect(r.ok).toBe(false)
    expect(r.httpStatus).toBe(429)
    expect(r.error).toContain('429')
    expect(r.error).toContain('限流冷却')
  })

  it('404(未同步)透传', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ detail: '签到账号不存在: qoder/u-9' }, 404))
    const r = await postPoolRun(
      'qoder',
      { poolAccountId: 'pool-1', ownerUserId: null, uid: 'u-9' },
      fetchMock as unknown as typeof fetch,
    )
    expect(r).toMatchObject({ ok: false, httpStatus: 404 })
  })

  it('网络错 → httpStatus 502', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('connect ECONNREFUSED')
    })
    const r = await postPoolRun(
      'qoder',
      { poolAccountId: 'pool-1', ownerUserId: null, uid: 'u-1' },
      fetchMock as unknown as typeof fetch,
    )
    expect(r).toMatchObject({ ok: false, httpStatus: 502 })
    expect(r.error).toContain('网络错误')
  })
})

// =============================================================================
// 2026-11-03 修复:逐条失败原因 / 阈值升级 / 四边界 / 反向例
// =============================================================================

describe('pushPoolSync 逐条失败原因(可定位到账号)', () => {
  it('失败条目的 name + poolAccountId 前 8 + reason 进 error;成功条目不写', async () => {
    const fetchMock = makeFetchMock({
      sync: () =>
        jsonResponse({
          results: [
            {
              poolAccountId: '709ea3a1-d81b-44f6-9756-4a513be825f6',
              status: 'failed',
              reason: '账号名已存在: minimax:cn',
            },
            { poolAccountId: 'ok-2', status: 'synced' },
          ],
        }),
    })
    const r = await pushPoolSync(
      'minimax',
      [
        makeAccount({ poolAccountId: '709ea3a1-d81b-44f6-9756-4a513be825f6', name: 'minimax:cn' }),
        makeAccount({ poolAccountId: 'ok-2', name: '正常号' }),
      ],
      fetchMock,
    )
    expect(r.ok).toBe(false)
    expect(r.error).toContain('minimax:cn')
    expect(r.error).toContain('709ea3a1')
    expect(r.error).toContain('账号名已存在')
    expect(r.error).not.toContain('正常号')
  })

  it('边界:接口 429 → 逐条原因透传,不抛', async () => {
    const fetchMock = makeFetchMock({
      sync: () => jsonResponse({ detail: 'rate limited' }, 429),
    })
    const r = await pushPoolSync('qoder', [makeAccount()], fetchMock)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('HTTP 429')
  })

  it('边界:token 过期 → 原因进 error(可被升级腿带到告警)', async () => {
    const r = await pushPoolSync(
      'trae',
      [makeAccount({ poolAccountId: 'exp-1', name: '过期号' })],
      makeFetchMock({
        sync: () =>
          jsonResponse({
            results: [{ poolAccountId: 'exp-1', status: 'failed', reason: 'token 已过期(401)' }],
          }),
      }),
    )
    expect(r.error).toContain('过期号')
    expect(r.error).toContain('token 已过期')
  })
})

describe('regression: 撤掉修复可复现(失败退化成无主语聚合句)', () => {
  // 反向例:旧实现只回 `1 条签到同步失败`。把 B 修复撤掉时本用例必红。
  it('错误串不得只是聚合句,必须含具体账号与原因', async () => {
    const r = await pushPoolSync(
      'minimax',
      [makeAccount({ poolAccountId: 'pool-1', name: 'minimax:cn' })],
      makeFetchMock({
        sync: () =>
          jsonResponse({
            results: [{ poolAccountId: 'pool-1', status: 'failed', reason: '账号名已存在' }],
          }),
      }),
    )
    expect(r.error).not.toBe('1 条签到同步失败')
    expect(r.error).toContain('minimax:cn')
    expect(r.error).toContain('账号名已存在')
  })
})

describe('parseCheckinSyncEscalation / shouldEscalateCheckinSyncFailure', () => {
  it('坏形状 → 两个时刻都为 null', () => {
    expect(parseCheckinSyncEscalation(undefined)).toEqual({
      firstPendingAt: null,
      escalatedAt: null,
    })
    expect(parseCheckinSyncEscalation({ checkinSync: 'x' })).toEqual({
      firstPendingAt: null,
      escalatedAt: null,
    })
  })

  it('阈值:19 不升、20 升;已升级过的不再升', () => {
    const now = new Date('2026-11-03T00:00:00Z')
    const base = { firstPendingAt: null, escalatedAt: null }
    expect(shouldEscalateCheckinSyncFailure(base, CHECKIN_SYNC_ESCALATE_ATTEMPTS - 1, now)).toBe(
      false,
    )
    expect(shouldEscalateCheckinSyncFailure(base, CHECKIN_SYNC_ESCALATE_ATTEMPTS, now)).toBe(true)
    expect(
      shouldEscalateCheckinSyncFailure(
        { ...base, escalatedAt: '2026-11-01T00:00:00Z' },
        CHECKIN_SYNC_ESCALATE_ATTEMPTS + 5,
        now,
      ),
    ).toBe(false)
  })

  it('时间窗:首次 pending 超 6h 也升级(attempts 未到阈值)', () => {
    const now = new Date('2026-11-03T00:00:00Z')
    expect(
      shouldEscalateCheckinSyncFailure(
        { firstPendingAt: '2026-11-02T17:00:00Z', escalatedAt: null },
        1,
        now,
      ),
    ).toBe(true)
    expect(
      shouldEscalateCheckinSyncFailure(
        { firstPendingAt: '2026-11-02T20:00:00Z', escalatedAt: null },
        1,
        now,
      ),
    ).toBe(false)
  })
})

describe('escalateCheckinSyncFailureOnce(单账号升级一次)', () => {
  function escalationRow(over: Record<string, unknown> = {}) {
    return {
      id: 'pool-1',
      providerCode: 'minimax',
      name: 'minimax:cn',
      extraMetadata: { checkinSync: { pending: true, pendingKind: 'cred', attempts: 19 } },
      ...over,
    }
  }

  it('19→20 触发:先写 escalatedAt 台账,再投递一封告警', async () => {
    const fired = await escalateCheckinSyncFailureOnce(
      escalationRow(),
      20,
      '账号名已存在: minimax:cn',
      new Date('2026-11-03T00:00:00Z'),
    )
    expect(fired).toBe(true)
    expect(hoisted.updateCalls).toHaveLength(1)
    const extra = hoisted.updateCalls[0]!.values.extraMetadata as {
      __sql: string
      __vals: unknown[]
    }
    expect(extra.__sql).toContain('escalatedAt')
    expect(alertHoisted.calls).toHaveLength(1)
    expect(alertHoisted.calls[0]!.title).toContain('minimax:cn')
    expect(alertHoisted.calls[0]!.message).toContain('账号名已存在')
  })

  it('已 escalatedAt → 不写台账、不告警(重复触发不刷屏)', async () => {
    const fired = await escalateCheckinSyncFailureOnce(
      escalationRow({
        extraMetadata: {
          checkinSync: { pending: true, attempts: 30, escalatedAt: '2026-11-01T00:00:00Z' },
        },
      }),
      31,
      'boom',
    )
    expect(fired).toBe(false)
    expect(hoisted.updateCalls).toHaveLength(0)
    expect(alertHoisted.calls).toHaveLength(0)
  })
})

describe('retryPendingCheckinSyncs 升级腿(单账号失败不影响同批)', () => {
  it('attempts=19 的账号失败 → mark + escalatedAt 两次写 + 1 封告警;另一账号照常成功', async () => {
    hoisted.pendingRows.push(
      pendingCredRow({
        id: 'bad-1',
        name: '坏号',
        extraMetadata: { checkinSync: { pending: true, pendingKind: 'cred', attempts: 19 } },
      }),
      pendingCredRow({ id: 'good-1', name: '好号' }),
    )
    const fetchMock = makeFetchMock({
      sync: (body) => {
        const accounts = (body as { accounts: Array<{ poolAccountId: string }> }).accounts
        const id = accounts[0]!.poolAccountId
        return id === 'bad-1'
          ? jsonResponse({
              results: [{ poolAccountId: 'bad-1', status: 'failed', reason: '账号名已存在: 坏号' }],
            })
          : jsonResponse({ results: [{ poolAccountId: 'good-1', status: 'synced' }] })
      },
    })
    const r = await retryPendingCheckinSyncs(10, fetchMock)
    expect(r).toMatchObject({ retried: 2, cleared: 1, stillPending: 1 })
    // bad-1:mark + escalatedAt;good-1:clear → 共 3 次写
    expect(hoisted.updateCalls).toHaveLength(3)
    expect(alertHoisted.calls).toHaveLength(1)
    expect(alertHoisted.calls[0]!.message).toContain('坏号')
  })
})
