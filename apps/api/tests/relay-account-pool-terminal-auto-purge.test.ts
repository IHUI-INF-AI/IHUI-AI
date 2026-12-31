/**
 * 终端死号自动停用/24h 自动清理规则回归锁(2027-01-01 立)。
 *
 * 李总定规:WorkBuddy 刷新令牌确认吊销且访问令牌也失效 ⇒ 先自动停用并进入待清理;
 * 满 24 小时仍没有新凭据进池(credVersion 未前进)⇒ 自动从号池删除,并同步停用签到侧
 * (pool_deleted 停用保历史)。
 *
 * 本文件钉 5 条边界:
 *  ① 判据只认 WorkBuddy + 无 cookie + 当前代次判死 + 访问票已失效(缺一不判死);
 *  ② 新凭据进池(credVersion 前进)旧台账自动失效,绝不误删刚回灌的新票;
 *  ③ 宽限期未满不删,满 24h 才删;
 *  ④ 删除带 credVersion + isEnabled=false 条件,且推送签到侧 pool_deleted;
 *  ⑤ 换票成功补丁会清掉 autoPurge* 台账键(清除单源不另写一份)。
 * 零真实 DB/网络:db 链式打桩 + 签到推送替换为记录桩。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'unit-test-credentials-encryption-key-0123456789ab'
  process.env.NODE_ENV = 'test'
  process.env.IHUI_POOL_SYNC_DIRTY_FILE = `${process.env.TEMP ?? '/tmp'}/ihui-test-pool-sync-dirty`
})

const state = vi.hoisted(() => ({
  selectRows: [] as Array<Record<string, unknown>>,
  updates: [] as Array<{ set: Record<string, unknown> }>,
  deletes: [] as Array<Record<string, unknown>>,
  tombstoneInserts: [] as Array<Record<string, unknown>>,
  updateReturning: [] as Array<Record<string, unknown>>,
  deleteReturning: [] as Array<Record<string, unknown>>,
}))

const pushPoolStateMock = vi.hoisted(() =>
  vi.fn(async () => ({ ok: true, error: null as string | null })),
)

vi.mock('../src/db/index.js', () => {
  const withSettlers = (
    step: Record<string, unknown>,
    resolver: () => unknown[],
  ): Record<string, unknown> => {
    step.then = (resolve: (v: unknown) => void, reject?: (e: unknown) => void) =>
      Promise.resolve().then(resolver).then(resolve, reject)
    step.catch = (reject?: (e: unknown) => void) => Promise.resolve().then(resolver).catch(reject)
    step.finally = (fn?: () => void) => Promise.resolve().then(resolver).finally(fn)
    return step
  }
  const chainSelect = () => {
    const step: Record<string, unknown> = {}
    for (const m of ['from', 'where', 'limit', 'offset', 'orderBy', 'groupBy']) {
      step[m] = vi.fn(() => step)
    }
    return withSettlers(step, () => state.selectRows)
  }
  const chainUpdate = () => {
    const step: Record<string, unknown> = {}
    const entry: { set: Record<string, unknown> } = { set: {} }
    step.set = vi.fn((payload: Record<string, unknown>) => {
      entry.set = payload
      state.updates.push(entry)
      return step
    })
    for (const m of ['from', 'where', 'returning', 'values']) {
      step[m] = vi.fn(() => step)
    }
    return withSettlers(step, () => state.updateReturning)
  }
  const chainDelete = () => {
    const step: Record<string, unknown> = {}
    const entry: Record<string, unknown> = {}
    state.deletes.push(entry)
    for (const m of ['from', 'where', 'returning']) {
      step[m] = vi.fn(() => step)
    }
    return withSettlers(step, () => state.deleteReturning)
  }
  const chainInsert = () => {
    const step: Record<string, unknown> = {}
    step.values = vi.fn((payload: Record<string, unknown>) => {
      state.tombstoneInserts.push(payload)
      return step
    })
    step.onConflictDoUpdate = vi.fn(() => step)
    step.onConflictDoNothing = vi.fn(() => step)
    step.returning = vi.fn(() => step)
    return withSettlers(step, () => [])
  }
  const dbMock: Record<string, unknown> = {
    select: chainSelect,
    execute: vi.fn(async () => []),
    update: chainUpdate,
    insert: chainInsert,
    delete: chainDelete,
    transaction: vi.fn(async (fn: (tx: Record<string, unknown>) => Promise<unknown>) => fn(dbMock)),
  }
  return {
    db: dbMock,
    dbRead: { select: chainSelect },
  }
})

vi.mock('../src/services/relay-account-pool-checkin-sync.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, pushPoolState: pushPoolStateMock }
})

const S = await import('../src/services/relay-account-pool-scheduler.js')
const { encryptField } = await import('../src/utils/crypto.js')
const T = await import('../src/services/relay-account-pool-tombstones.js')
const { PgDialect } = await import('drizzle-orm/pg-core')

const NOW = new Date('2027-01-01T04:00:00.000Z')
const HOUR = 60 * 60 * 1000
const iso = (d: Date) => d.toISOString()

function deadWorkbuddyRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'acct-wb-dead-1',
    ownerUserId: null,
    providerCode: 'workbuddy',
    uid: 'uid-wb-dead-1',
    name: '19269350269',
    tokenEnc: encryptField('wb-dead-access-token'),
    refreshTokenEnc: encryptField('wb-dead-refresh-token'),
    cookiesEnc: null,
    secretsEnc: null,
    isEnabled: true,
    healthStatus: 'down',
    tokenExpiresAt: new Date(NOW.getTime() - HOUR),
    credVersion: 7,
    extraMetadata: {
      keepalive: {
        rtDeadAt: iso(new Date(NOW.getTime() - 2 * HOUR)),
        rtDeadCredVersion: 7,
        rtError: '12153 refresh token revoked',
      },
    },
    ...overrides,
  }
}

beforeEach(() => {
  state.selectRows = []
  state.updates = []
  state.deletes = []
  state.tombstoneInserts = []
  state.updateReturning = []
  state.deleteReturning = []
  pushPoolStateMock.mockClear()
})

describe('终端死号判据 terminalDeadForAutoPurge', () => {
  it('① WorkBuddy + RT 当前代次判死 + 健康 down + 访问票到期 + 无 cookie ⇒ 判死', () => {
    expect(S.terminalDeadForAutoPurge(deadWorkbuddyRow(), NOW)).toBe(true)
  })

  it('② 访问票仍有效(到期列在未来或 accessTokenAliveUntil 未到)⇒ 不判死', () => {
    expect(
      S.terminalDeadForAutoPurge(
        deadWorkbuddyRow({ tokenExpiresAt: new Date(NOW.getTime() + HOUR) }),
        NOW,
      ),
    ).toBe(false)
    const row = deadWorkbuddyRow()
    ;(row.extraMetadata as Record<string, unknown>).keepalive = {
      ...((row.extraMetadata as Record<string, unknown>).keepalive as Record<string, unknown>),
      accessTokenAliveUntil: iso(new Date(NOW.getTime() + HOUR)),
    }
    expect(S.terminalDeadForAutoPurge(row, NOW)).toBe(false)
  })

  it('③ 非 AI 平台码、MiniMax broker 托管、带 cookie、非 down、非当前代次判死 ⇒ 一律不判死(fail-closed)', () => {
    // 2027-01-01 扩展:其它 RELAY_PROVIDERS 平台(如 trae)有完整终端证据同样纳入清理口径
    expect(S.terminalDeadForAutoPurge(deadWorkbuddyRow({ providerCode: 'trae' }), NOW)).toBe(true)
    // 不在 RELAY_PROVIDERS 的平台码(应用商店账号等)不纳入
    expect(S.terminalDeadForAutoPurge(deadWorkbuddyRow({ providerCode: '360-store' }), NOW)).toBe(false)
    // MiniMax broker 托管行生产单写,绝不自动判死删除
    const brokerRow = deadWorkbuddyRow({
      providerCode: 'minimax',
      extraMetadata: {
        minimaxBrokerManaged: true,
        keepalive: {
          rtDeadAt: iso(new Date(NOW.getTime() - 2 * HOUR)),
          rtDeadCredVersion: 7,
        },
      },
    })
    expect(S.terminalDeadForAutoPurge(brokerRow, NOW)).toBe(false)
    expect(
      S.terminalDeadForAutoPurge(
        deadWorkbuddyRow({ cookiesEnc: 'enc:some-cookie' }),
        NOW,
      ),
    ).toBe(false)
    expect(
      S.terminalDeadForAutoPurge(deadWorkbuddyRow({ healthStatus: 'degraded' }), NOW),
    ).toBe(false)
    // 旧 RT 判死台账(版本 6)遇上新凭据(版本 7)⇒ 不判死
    const staleMark = deadWorkbuddyRow({
      extraMetadata: {
        keepalive: { rtDeadAt: iso(new Date(NOW.getTime() - 2 * HOUR)), rtDeadCredVersion: 6 },
      },
    })
    expect(S.terminalDeadForAutoPurge(staleMark, NOW)).toBe(false)
  })

  it('④ terminalVerdict 当前代次判死同样成立;版本前进即失效', () => {
    const verdictRow = (credVersion: number) =>
      deadWorkbuddyRow({
        credVersion,
        extraMetadata: {
          terminalVerdict: {
            id: 'http401-auth-rejected',
            credVersion: 5,
            at: iso(new Date(NOW.getTime() - 3 * HOUR)),
          },
        },
      })
    expect(S.terminalDeadForAutoPurge(verdictRow(5), NOW)).toBe(true)
    expect(S.terminalDeadForAutoPurge(verdictRow(6), NOW)).toBe(false)
  })
})

describe('待清理台账 keepAliveAutoPurge*', () => {
  const marked = (overrides: Record<string, unknown> = {}) =>
    deadWorkbuddyRow({
      isEnabled: false,
      extraMetadata: {
        keepalive: {
          autoPurgeAfter: iso(new Date(NOW.getTime() + 24 * HOUR)),
          autoPurgeScheduledAt: iso(NOW),
          autoPurgeCredVersion: 7,
        },
      },
      ...overrides,
    })

  it('⑤ 台账解析与到期判断:宽限期未满不删、满 24h 才到期', () => {
    const row = marked()
    const mark = S.keepAliveAutoPurgeMarkOf(row)
    expect(mark).toEqual({
      after: iso(new Date(NOW.getTime() + 24 * HOUR)),
      scheduledAt: iso(NOW),
      credVersion: 7,
    })
    expect(S.keepAliveAutoPurgeMarkCurrent(row, mark)).toBe(true)
    expect(S.terminalAutoPurgeDue(row, NOW)).toBe(false)
    expect(S.terminalAutoPurgeDue(row, new Date(NOW.getTime() + 24 * HOUR))).toBe(true)
  })

  it('⑥ 凭据代次前进后旧台账不再对应当前凭据,不当到期', () => {
    const row = marked({ credVersion: 8 })
    expect(S.keepAliveAutoPurgeMarkCurrent(row, S.keepAliveAutoPurgeMarkOf(row))).toBe(false)
    expect(S.terminalAutoPurgeDue(row, new Date(NOW.getTime() + 48 * HOUR))).toBe(false)
  })

  it('⑦ 宽限期默认 24h;环境变量只接受正数,非法回落默认', () => {
    expect(S.TERMINAL_AUTO_PURGE_AFTER_HOURS).toBe(24)
    expect(S.terminalAutoPurgeAfterHours({})).toBe(24)
    expect(S.terminalAutoPurgeAfterHours({ RELAY_TERMINAL_AUTO_PURGE_HOURS: '12' })).toBe(12)
    expect(S.terminalAutoPurgeAfterHours({ RELAY_TERMINAL_AUTO_PURGE_HOURS: '0' })).toBe(24)
    expect(S.terminalAutoPurgeAfterHours({ RELAY_TERMINAL_AUTO_PURGE_HOURS: 'abc' })).toBe(24)
  })

  it('⑧ 换票成功补丁清除 autoPurge* 台账键(单源复用,不另写清除逻辑)', () => {
    const patch = S.refreshSuccessExtraMetadataPatch()
    const { sql } = new PgDialect().sqlToQuery(patch as never)
    for (const key of ['autoPurgeAfter', 'autoPurgeScheduledAt', 'autoPurgeCredVersion']) {
      expect(sql).toContain(`- '${key}'`)
    }
  })
})

describe('enforceTerminalDeadAccountCleanup 自动停用/删除/台账清理', () => {
  it('⑨ 终端死号首次命中 ⇒ 自动停用 + 写待清理台账 + 推签到侧 disabled', async () => {
    const row = deadWorkbuddyRow()
    state.selectRows = [row]
    state.updateReturning = [{ id: row.id }]
    const stats = await S.enforceTerminalDeadAccountCleanup(NOW)
    expect(stats).toEqual({ examined: 1, scheduled: 1, redisabled: 0, deleted: 0, cleared: 0 })
    expect(state.updates).toHaveLength(1)
    expect(state.updates[0]!.set['isEnabled']).toBe(false)
    expect(pushPoolStateMock).toHaveBeenCalledTimes(1)
    expect(pushPoolStateMock.mock.calls[0]![0]).toBe('workbuddy')
    expect(pushPoolStateMock.mock.calls[0]![2]).toBe('disabled')
  })

  it('⑩ 宽限期已满且处于停用态 ⇒ 物理删除 + 推签到侧 pool_deleted', async () => {
    const row = deadWorkbuddyRow({
      isEnabled: false,
      extraMetadata: {
        keepalive: {
          rtDeadAt: iso(new Date(NOW.getTime() - 2 * HOUR)),
          rtDeadCredVersion: 7,
          autoPurgeAfter: iso(new Date(NOW.getTime() - 1)),
          autoPurgeScheduledAt: iso(new Date(NOW.getTime() - 24 * HOUR)),
          autoPurgeCredVersion: 7,
        },
      },
    })
    state.selectRows = [row]
    state.deleteReturning = [
      {
        id: row.id,
        providerCode: 'workbuddy',
        ownerUserId: null,
        uid: row.uid,
        tokenEnc: row.tokenEnc,
        refreshTokenEnc: row.refreshTokenEnc,
        cookiesEnc: row.cookiesEnc,
        secretsEnc: row.secretsEnc,
      },
    ]
    const stats = await S.enforceTerminalDeadAccountCleanup(NOW)
    expect(stats).toEqual({ examined: 1, scheduled: 0, redisabled: 0, deleted: 1, cleared: 0 })
    expect(state.deletes).toHaveLength(1)
    expect(state.updates).toHaveLength(0)
    // 删除同事务写墓碑:值里只有 uid 摘要 + 凭据核心指纹,绝不能出现 uid/token 明文
    expect(state.tombstoneInserts).toHaveLength(1)
    const tombValue = JSON.parse(String(state.tombstoneInserts[0]!.value))
    expect(tombValue.providerCode).toBe('workbuddy')
    expect(tombValue.uidHash).toBe(T.poolTombstoneUidHash(row.uid))
    expect(tombValue.credFingerprint).toBe(
      T.credentialCoreFingerprintFromCreds({
        token: 'wb-dead-access-token',
        refreshToken: 'wb-dead-refresh-token',
        cookies: [],
      }),
    )
    expect(String(state.tombstoneInserts[0]!.value)).not.toContain('wb-dead-access-token')
    expect(String(state.tombstoneInserts[0]!.value)).not.toContain('wb-dead-refresh-token')
    expect(String(state.tombstoneInserts[0]!.value)).not.toContain(row.uid)
    expect(pushPoolStateMock).toHaveBeenCalledTimes(1)
    expect(pushPoolStateMock.mock.calls[0]![0]).toBe('workbuddy')
    expect(pushPoolStateMock.mock.calls[0]![2]).toBe('pool_deleted')
  })

  it('⑪ 宽限期未满 ⇒ 不删也不重复写台账', async () => {
    const row = deadWorkbuddyRow({
      isEnabled: false,
      extraMetadata: {
        keepalive: {
          rtDeadAt: iso(new Date(NOW.getTime() - 2 * HOUR)),
          rtDeadCredVersion: 7,
          autoPurgeAfter: iso(new Date(NOW.getTime() + 12 * HOUR)),
          autoPurgeScheduledAt: iso(new Date(NOW.getTime() - 12 * HOUR)),
          autoPurgeCredVersion: 7,
        },
      },
    })
    state.selectRows = [row]
    const stats = await S.enforceTerminalDeadAccountCleanup(NOW)
    expect(stats).toEqual({ examined: 1, scheduled: 0, redisabled: 0, deleted: 0, cleared: 0 })
    expect(state.updates).toHaveLength(0)
    expect(state.deletes).toHaveLength(0)
    expect(pushPoolStateMock).not.toHaveBeenCalled()
  })

  it('⑫ 新凭据进池(credVersion 前进)⇒ 清旧台账、不删号', async () => {
    const row = deadWorkbuddyRow({
      isEnabled: true,
      healthStatus: 'healthy',
      tokenExpiresAt: new Date(NOW.getTime() + 24 * HOUR),
      credVersion: 8,
      extraMetadata: {
        keepalive: {
          autoPurgeAfter: iso(new Date(NOW.getTime() - 1)),
          autoPurgeScheduledAt: iso(new Date(NOW.getTime() - 25 * HOUR)),
          autoPurgeCredVersion: 7,
        },
      },
    })
    state.selectRows = [row]
    const stats = await S.enforceTerminalDeadAccountCleanup(NOW)
    expect(stats).toEqual({ examined: 1, scheduled: 0, redisabled: 0, deleted: 0, cleared: 1 })
    expect(state.updates).toHaveLength(1)
    expect(state.deletes).toHaveLength(0)
    expect(pushPoolStateMock).not.toHaveBeenCalled()
  })
})
