// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * relay-account-pool-scheduler 巡检分布式锁测试(2026-10-22 多实例改造)。
 * 零真实 Redis/DB:shared-state 走内存兜底档(REDIS_URL 指死端口)+ drizzle 链式 mock。
 */
import type * as __relayClientSessionMirrorType from '../src/services/relay-client-session-mirror.js'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

let accountRows: unknown[] = []
let selectCalls = 0
const updateCalls: Array<Record<string, unknown>> = []

vi.mock('../src/db/index.js', () => {
  const withSettlers = (step: Record<string, unknown>, resolver: () => unknown[]) => {
    step.then = (resolve: (v: unknown) => void, reject?: (e: unknown) => void) =>
      Promise.resolve(resolver()).then(resolve, reject)
    step.catch = (reject?: (e: unknown) => void) => Promise.resolve(resolver()).catch(reject)
    step.finally = (fn?: () => void) => Promise.resolve(resolver()).finally(fn)
    return step
  }
  const chainSelect = () => {
    selectCalls++
    const step: Record<string, unknown> = {}
    for (const m of ['from', 'where', 'limit', 'offset', 'orderBy', 'groupBy', 'having']) {
      step[m] = vi.fn(() => step)
    }
    return withSettlers(step, () => accountRows)
  }
  const chainWrite = () => {
    const step: Record<string, unknown> = {}
    for (const m of ['from', 'where', 'returning', 'values']) {
      step[m] = vi.fn(() => step)
    }
    step.set = vi.fn((arg?: unknown) => {
      if (arg && typeof arg === 'object') updateCalls.push(arg as Record<string, unknown>)
      return step
    })
    // 健康回写走 credVersion CAS(生产只在 applied.length>0 才计 healthChecked);
    // 写桩默认返回命中一行,代表"版本未变、落库成功"的正常路径。
    return withSettlers(step, () => [{ id: 'ok' }])
  }
  return {
    db: {
    execute: vi.fn(async () => []), select: chainSelect, update: chainWrite, insert: chainWrite, delete: chainWrite },
    dbRead: { select: chainSelect },
  }
})

vi.mock('../src/utils/crypto.js', () => ({
  encryptField: (v: string) => `enc:${v}`,
  decryptField: (v: string) => (v.startsWith('enc:') ? v.slice(4) : v),
}))

// shared-state 强制「内存兜底」档:内存锁表即等价多实例互斥语义(单进程视角)
vi.mock('../src/config/index.js', () => ({
  config: { REDIS_URL: 'redis://127.0.0.1:1/0' },
}))

// 台账清理单独 mock:验证 sweep 每轮触发 + 24h 节流,不牵扯真实删除
const mockPurgeAccountUsage = vi.hoisted(() => vi.fn().mockResolvedValue(0))
vi.mock('../src/services/relay-account-usage.js', () => ({
  purgeAccountUsage: mockPurgeAccountUsage,
}))

// 客户端会话镜像单独隔离:调度器 refreshOne 咽喉会对 minimax/qoder/workbuddy 调
// pullClientSession/pushClientSession,真实实现要 spawn scripts/client-session-mirror-bridge.mjs
// (Windows 经 run-as-user.ps1,内部 60s 上限)⇒ 用例必 15s 超时。这里只换掉两个会落进程的
// IO 函数:pull 恒「未匹配」(null ⇒ 调用方走「客户端不在位」分支),push 恒不写;纯函数
// (shouldAdoptClientRt / shouldPushAfterRefresh / buildPushPayload / MIRROR_PROVIDERS)保留真实实现。
vi.mock('../src/services/relay-client-session-mirror.js', async (importOriginal) => ({
  ...(await importOriginal<typeof __relayClientSessionMirrorType>()),
  pullClientSession: vi.fn(async () => null),
  pushClientSession: vi.fn(async () => false),
}))

import {
  SWEEP_LOCK_NAME,
  REFRESH_EXPIRY_WARN_MS,
  __test__,
  degradedHealthHoldDecision,
  healthStatusOf,
  refreshExpiresAtOf,
  refreshExpiryWarningOf,
  renewalPolicyOf,
  shouldDeferRefresh,
  nextQoderRefreshLegState,
  nextWorkbuddyRefreshLegState,
  sweepAccountPool,
} from '../src/services/relay-account-pool-scheduler.js'
import {
  __test__ as sharedState,
  tryAcquireSharedLock,
} from '../src/services/relay-account-shared-state.js'
import { ACCOUNT_SCHEDULABLE_HEALTH_STATES } from '../src/services/relay-pool-stats-service.js'
import { registerRelayAdapter } from '../src/services/relay-upstream-adapters.js'
import type {
  AdapterAccountContext,
  HealthCheckResult,
} from '../src/services/relay-upstream-adapters.js'

function sweepRow(overrides: Record<string, unknown> = {}): unknown {
  return {
    id: `acct-sweep-${Math.random().toString(36).slice(2)}`,
    providerCode: 'trae',
    uid: 'uid-1',
    name: '巡检号',
    tokenEnc: 'enc:jwt',
    refreshTokenEnc: null,
    cookiesEnc: null,
    secretsEnc: null,
    tokenExpiresAt: new Date(Date.now() + 86_400_000),
    priority: 0,
    weight: 1,
    isEnabled: true,
    tempUnschedulable: false,
    healthStatus: 'unknown',
    lastErrorMessage: null,
    lastUsedAt: null,
    refreshFailureCount: 0,
    consecutiveFailures: 0,
    proxyUrl: null,
    ...overrides,
  }
}

beforeEach(async () => {
  accountRows = []
  selectCalls = 0
  updateCalls.length = 0
  mockPurgeAccountUsage.mockClear()
  __test__.resetUsagePurgeThrottle()
  await sharedState.reset()
})

describe('sweepAccountPool 分布式锁', () => {
  it('锁空闲 → 正常执行本轮,结束后锁已释放', async () => {
    accountRows = []
    const out = await sweepAccountPool()
    expect(out.skipped).toBe(false)
    // finally 释放:紧接着还能再抢到同一把锁
    const l = await tryAcquireSharedLock(SWEEP_LOCK_NAME, 1_000)
    expect(l).not.toBeNull()
    await l!.release()
  })

  it('锁被其他实例持有 → 本轮整体跳过(零 DB 查询)', async () => {
    const holder = await tryAcquireSharedLock(SWEEP_LOCK_NAME, 60_000)
    expect(holder).not.toBeNull()
    accountRows = [sweepRow()] // 即便有活可干,拿不到锁也不许动
    selectCalls = 0
    const out = await sweepAccountPool()
    expect(out.skipped).toBe(true)
    expect(out.refreshed).toBe(0)
    expect(out.healthChecked).toBe(0)
    expect(selectCalls).toBe(0)
    expect(updateCalls.length).toBe(0)
    await holder!.release()
  })

  it('跳过一轮后锁仍在持有者手里;释放后下一轮恢复执行', async () => {
    const holder = await tryAcquireSharedLock(SWEEP_LOCK_NAME, 60_000)
    const skipped = await sweepAccountPool()
    expect(skipped.skipped).toBe(true)
    // sweep 不得把别人的锁释放掉(token 校验)
    const again = await tryAcquireSharedLock(SWEEP_LOCK_NAME, 60_000)
    expect(again).toBeNull()
    await holder!.release()
    const ran = await sweepAccountPool()
    expect(ran.skipped).toBe(false)
  })

  it('正常巡检行为不因加锁回归:unknown 定级 + 无 refreshToken 跳过刷新', async () => {
    const checkHealth = vi.fn(async () => ({ ok: true }))
    registerRelayAdapter({
      providerCode: 'trae',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth,
      isAuthFailure: (status: number) => status === 401,
    } as never)
    accountRows = [sweepRow()]
    const out = await sweepAccountPool()
    expect(out.skipped).toBe(false)
    // mock 的 select 不执行 where ⇒ 同一行会同时被「临期刷新」与「空闲保活」两档捞到,
    // 两档都在 shouldDeferRefresh 处跳过(trae client-first 且票未过期)⇒ 2。
    // 2026-10-30 对齐:保活档 2026-10-26 上线后本断言一直停在旧值(HEAD 上本用例就是红的)。
    expect(out.refreshSkipped).toBe(2)
    expect(out.healthChecked).toBe(1) // unknown → checkHealth 定级
    await vi.waitFor(() => expect(updateCalls.length).toBeGreaterThan(0))
    expect(updateCalls.some((s) => s.healthStatus === 'healthy')).toBe(true)
  })

  it('健康检查未判定(上游 5xx/网络)→ 保留 unknown,不写 down', async () => {
    const checkHealth = vi.fn(async () => ({
      ok: false,
      indeterminate: true,
      error: 'model_list HTTP 500: Internal Server Error',
    }))
    registerRelayAdapter({
      providerCode: 'trae',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth,
      isAuthFailure: (status: number) => status === 401,
    } as never)
    accountRows = [sweepRow()]
    const out = await sweepAccountPool()
    expect(out.healthChecked).toBe(1)
    await vi.waitFor(() => expect(updateCalls.length).toBeGreaterThan(0))
    const healthUpdate = updateCalls.find((s) => s.healthStatus !== undefined)
    expect(healthUpdate?.healthStatus).toBe('unknown')
    expect(String(healthUpdate?.lastErrorMessage)).toContain('500')
  })
})

describe('client-first 续期策略(trae 池不与客户端抢轮换)', () => {
  function adapterWithRefresh(refreshToken: ReturnType<typeof vi.fn>): Record<string, unknown> {
    return {
      providerCode: 'trae',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth: vi.fn(async () => ({ ok: true })),
      refreshToken,
      isAuthFailure: (status: number) => status === 401,
    }
  }

  it('纯函数:trae/workbuddy=client-first;qoder 2027-01-01 起=server;其他平台=server;开关 0/false/off 退回 server', () => {
    expect(renewalPolicyOf('trae')).toBe('client-first')
    expect(renewalPolicyOf('workbuddy')).toBe('client-first')
    expect(renewalPolicyOf('workbuddy', { RELAY_WORKBUDDY_CLIENT_FIRST_REFRESH: '0' })).toBe('server')
    expect(renewalPolicyOf('workbuddy', { RELAY_WORKBUDDY_CLIENT_FIRST_REFRESH: 'off' })).toBe('server')
    // 2027-01-01:qoder 移出 client-first(本机客户端不在位 ⇒ 号池刷新器自己续期),旧开关不再生效
    expect(renewalPolicyOf('qoder')).toBe('server')
    expect(renewalPolicyOf('qoder', { RELAY_QODER_CLIENT_FIRST_REFRESH: '1' })).toBe('server')
    expect(renewalPolicyOf('trae', { RELAY_TRAE_CLIENT_FIRST_REFRESH: '0' })).toBe('server')
    expect(renewalPolicyOf('trae', { RELAY_TRAE_CLIENT_FIRST_REFRESH: 'false' })).toBe('server')
    expect(renewalPolicyOf('trae', { RELAY_TRAE_CLIENT_FIRST_REFRESH: 'off' })).toBe('server')
    expect(renewalPolicyOf('trae', { RELAY_TRAE_CLIENT_FIRST_REFRESH: '1' })).toBe('client-first')
  })

  it('纯函数:trae 票未过期 ⇒ 延迟;已过期 ⇒ 放行;无到期时刻 ⇒ 放行(无法证明客户端在养票,兜底)', () => {
    const now = new Date('2026-10-24T12:00:00.000Z')
    expect(
      shouldDeferRefresh(
        { providerCode: 'trae', tokenExpiresAt: new Date(now.getTime() + 60_000) },
        now,
      ),
    ).toBe(true)
    expect(
      shouldDeferRefresh(
        { providerCode: 'trae', tokenExpiresAt: new Date(now.getTime() - 60_000) },
        now,
      ),
    ).toBe(false)
    expect(shouldDeferRefresh({ providerCode: 'trae', tokenExpiresAt: null }, now)).toBe(false)
    expect(
      shouldDeferRefresh(
        { providerCode: 'workbuddy', tokenExpiresAt: new Date(now.getTime() + 60_000) },
        now,
      ),
    ).toBe(true)
    expect(
      shouldDeferRefresh(
        { providerCode: 'workbuddy', tokenExpiresAt: new Date(now.getTime() - 60_000) },
        now,
      ),
    ).toBe(false)
    // qoder(2027-01-01 起 server):票未过期也不让位 ⇒ 号池刷新器 refreshExpiring/keepalive/down 自己刷
    expect(
      shouldDeferRefresh(
        { providerCode: 'qoder', tokenExpiresAt: new Date(now.getTime() + 60_000) },
        now,
      ),
    ).toBe(false)
    expect(
      shouldDeferRefresh(
        { providerCode: 'qoder', tokenExpiresAt: new Date(now.getTime() - 60_000) },
        now,
      ),
    ).toBe(false)
  })

  it('qoder 票未过期(临期窗口内)⇒ 不再让位,号池自己刷新并记入分平台计数', async () => {
    const refreshToken = vi.fn(async () => ({
      token: 'qoder-new-token',
      refreshToken: 'qoder-new-rt',
      expiresAt: new Date(Date.now() + 86_400_000),
    }))
    registerRelayAdapter({
      providerCode: 'qoder',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth: vi.fn(async () => ({ ok: true })),
      refreshToken,
      isAuthFailure: (status: number) => status === 401,
    } as never)
    accountRows = [
      sweepRow({
        providerCode: 'qoder',
        tokenExpiresAt: new Date(Date.now() + 5 * 60_000),
        extraMetadata: {},
      }),
    ]
    const out = await sweepAccountPool()
    expect(refreshToken).toHaveBeenCalled()
    expect(out.qoderRefreshed).toBeGreaterThan(0)
    expect(out.qoderRefreshFailed).toBe(0)
  })

  it('qoder 刷新腿状态推演:成功记 lastSuccessAt、失败连续计数、idle 轮不洗掉上次结果', () => {
    const T0 = Date.parse('2027-01-01T10:00:00.000Z')
    const ok1 = nextQoderRefreshLegState(null, { qoderRefreshed: 2, qoderRefreshFailed: 0 }, T0)
    expect(ok1.lastResult).toBe('ok')
    expect(ok1.lastSuccessAt).toBe('2027-01-01T10:00:00.000Z')
    expect(ok1.consecutiveFailedSweeps).toBe(0)
    // idle(无 qoder 尝试):只刷 at,不覆盖结果也不清连续失败
    const idle = nextQoderRefreshLegState(ok1, { qoderRefreshed: 0, qoderRefreshFailed: 0 }, T0 + 300_000)
    expect(idle.at).toBe('2027-01-01T10:05:00.000Z')
    expect(idle.lastResult).toBe('ok')
    expect(idle.lastSuccessAt).toBe('2027-01-01T10:00:00.000Z')
    // 失败一轮 ⇒ 连续失败=1,lastSuccessAt 保留
    const fail1 = nextQoderRefreshLegState(idle, { qoderRefreshed: 0, qoderRefreshFailed: 1 }, T0 + 600_000)
    expect(fail1.lastResult).toBe('failed')
    expect(fail1.consecutiveFailedSweeps).toBe(1)
    expect(fail1.lastSuccessAt).toBe('2027-01-01T10:00:00.000Z')
    expect(fail1.lastFailureAt).toBe('2027-01-01T10:10:00.000Z')
    // 再失败一轮 ⇒ 连续失败=2
    const fail2 = nextQoderRefreshLegState(fail1, { qoderRefreshed: 0, qoderRefreshFailed: 1 }, T0 + 900_000)
    expect(fail2.consecutiveFailedSweeps).toBe(2)
    // 成功一轮 ⇒ 归零并刷新 lastSuccessAt
    const ok2 = nextQoderRefreshLegState(fail2, { qoderRefreshed: 1, qoderRefreshFailed: 0 }, T0 + 1_200_000)
    expect(ok2.lastResult).toBe('ok')
    expect(ok2.consecutiveFailedSweeps).toBe(0)
    expect(ok2.lastSuccessAt).toBe('2027-01-01T10:20:00.000Z')
    // 坏 prev / 非数计数 ⇒ 不炸,默认 0
    const bad = nextQoderRefreshLegState('nope', { qoderRefreshed: 'x', qoderRefreshFailed: null }, T0)
    expect(bad.refreshed).toBe(0)
    expect(bad.failed).toBe(0)
    expect(bad.lastResult).toBeNull()
  })

  it('workbuddy 同 qoder 口径:池刷新记入 workbuddy 分账,状态推演复用同一判据', async () => {
    const refreshToken = vi.fn(async () => ({
      token: 'workbuddy-new-token',
      refreshToken: 'workbuddy-new-rt',
      expiresAt: new Date(Date.now() + 86_400_000),
    }))
    registerRelayAdapter({
      providerCode: 'workbuddy',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth: vi.fn(async () => ({ ok: true })),
      refreshToken,
      isAuthFailure: (status: number) => status === 401,
    } as never)
    accountRows = [
      sweepRow({
        providerCode: 'workbuddy',
        // 票已过期 ⇒ 即使 client-first 也让位失效、池兜底续期(同 qoder 的"票真过期就不再让位")
        tokenExpiresAt: new Date(Date.now() - 60_000),
        extraMetadata: {},
      }),
    ]
    const out = await sweepAccountPool()
    expect(refreshToken).toHaveBeenCalled()
    expect(out.workbuddyRefreshed).toBeGreaterThan(0)
    expect(out.workbuddyRefreshFailed).toBe(0)

    const T0 = Date.parse('2027-01-02T10:00:00.000Z')
    const ok1 = nextWorkbuddyRefreshLegState(
      null,
      { workbuddyRefreshed: 1, workbuddyRefreshFailed: 0 },
      T0,
    )
    expect(ok1.providerCode).toBe('workbuddy')
    expect(ok1.lastResult).toBe('ok')
    expect(ok1.lastSuccessAt).toBe('2027-01-02T10:00:00.000Z')
    // idle(本轮没有 workbuddy 刷新尝试):只刷 at,不洗掉上次结果
    const idle = nextWorkbuddyRefreshLegState(
      ok1,
      { workbuddyRefreshed: 0, workbuddyRefreshFailed: 0 },
      T0 + 300_000,
    )
    expect(idle.at).toBe('2027-01-02T10:05:00.000Z')
    expect(idle.lastResult).toBe('ok')
    expect(idle.lastSuccessAt).toBe('2027-01-02T10:00:00.000Z')
    const fail1 = nextWorkbuddyRefreshLegState(
      idle,
      { workbuddyRefreshed: 0, workbuddyRefreshFailed: 1 },
      T0 + 600_000,
    )
    expect(fail1.lastResult).toBe('failed')
    expect(fail1.consecutiveFailedSweeps).toBe(1)
    // qoder 计数不串到 workbuddy 状态件
    const cross = nextWorkbuddyRefreshLegState(
      null,
      { qoderRefreshed: 3, qoderRefreshFailed: 0 },
      T0,
    )
    expect(cross.refreshed).toBe(0)
    expect(cross.lastResult).toBeNull()
  })

  it('trae 票未过期(临期窗口内)⇒ refreshToken 不被调用,refreshSkipped+1', async () => {
    const refreshToken = vi.fn(async () => ({
      token: 'x',
      refreshToken: 'y',
      expiresAt: new Date(),
    }))
    registerRelayAdapter(adapterWithRefresh(refreshToken) as never)
    accountRows = [sweepRow({ tokenExpiresAt: new Date(Date.now() + 5 * 60_000) })]
    const out = await sweepAccountPool()
    expect(out.refreshed).toBe(0)
    // 临期档 + 空闲保活档各跳过一次(两档同源 shouldDeferRefresh;mock 不筛查询)
    expect(out.refreshSkipped).toBe(2)
    expect(refreshToken).not.toHaveBeenCalled()
  })

  it('trae 票已过期 ⇒ 池兜底刷新(refreshToken 恰好一次)', async () => {
    const refreshToken = vi.fn(async () => ({
      token: 'new-token',
      refreshToken: 'new-rt',
      expiresAt: new Date(Date.now() + 86_400_000),
    }))
    registerRelayAdapter(adapterWithRefresh(refreshToken) as never)
    accountRows = [sweepRow({ tokenExpiresAt: new Date(Date.now() - 60_000) })]
    const out = await sweepAccountPool()
    // 票已过期 ⇒ 临期档放行(1)+ 空闲保活档放行(1);down 恢复档的那次记进 healthRecovered
    expect(out.refreshed).toBe(2)
    // mock 的 select 不执行 where:同一行同时命中临期/保活/down 恢复三档 ⇒ 3 次调用
    expect(refreshToken).toHaveBeenCalledTimes(3)
  })

  it('workbuddy 临期未过期 ⇒ client-first 让位不抢刷;过期 ⇒ 兜底放行', async () => {
    const refreshToken = vi.fn(async () => ({
      token: 'wb-new',
      refreshToken: 'wb-rt',
      expiresAt: new Date(Date.now() + 86_400_000),
    }))
    registerRelayAdapter({
      providerCode: 'workbuddy',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth: vi.fn(async () => ({ ok: true })),
      refreshToken,
      isAuthFailure: (status: number) => status === 401,
    } as never)
    accountRows = [
      sweepRow({ providerCode: 'workbuddy', tokenExpiresAt: new Date(Date.now() + 5 * 60_000) }),
    ]
    const out = await sweepAccountPool()
    expect(out.refreshed).toBe(0)
    expect(refreshToken).not.toHaveBeenCalled()
    updateCalls.length = 0
    refreshToken.mockClear()
    accountRows = [
      sweepRow({ providerCode: 'workbuddy', tokenExpiresAt: new Date(Date.now() - 60_000) }),
    ]
    const expiredOut = await sweepAccountPool()
    expect(expiredOut.refreshed).toBeGreaterThan(0)
    expect(refreshToken).toHaveBeenCalled()
  })
})

/**
 * 非续期平台(doubao/loomy)在保活档不得被白记失败(2026-11-10,能力判据单源)。
 * 它们的 refreshToken 是恒 null 空壳(声明 refreshTokenSupported:false):按「方法存在」判能力,
 * 空闲保活档会把行放进 refreshOne,每轮白记一次 refreshFailed(f16d6dc 只收了临期/down 两档,
 * 保活档是同型残留)。三档必须统一走 isRefreshableProviderCode。
 */
describe('非续期平台(doubao/loomy)保活档跳过', () => {
  function shellAdapter(providerCode: string, refreshToken: ReturnType<typeof vi.fn>) {
    return {
      providerCode,
      // 镜像生产形态:方法存在但恒 null 空壳,且显式声明不可续期
      refreshTokenSupported: false,
      refreshToken,
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth: vi.fn(async () => ({ ok: true })),
      isAuthFailure: (status: number) => status === 401,
    }
  }

  for (const providerCode of ['doubao', 'loomy']) {
    it(`${providerCode} 空闲行:计入 refreshSkipped、refreshFailed=0、空壳不被调用、不涨失败计数`, async () => {
      const refreshToken = vi.fn(async () => null)
      registerRelayAdapter(shellAdapter(providerCode, refreshToken) as never)
      accountRows = [sweepRow({ providerCode })]
      const out = await sweepAccountPool()
      expect(out.keepalive).toBe(1)
      // 临期档 + 空闲保活档各按 isRefreshableProviderCode 跳过一次(mock 不筛查询,同一行两档都捞到)
      expect(out.refreshSkipped).toBe(2)
      expect(out.refreshFailed).toBe(0)
      expect(out.refreshed).toBe(0)
      expect(refreshToken).not.toHaveBeenCalled()
      // 不得记失败:没有任何写入把 refreshFailureCount 涨到 >=1,也没有任何写入置 tempUnschedulable=true
      expect(updateCalls.some((s) => Number(s.refreshFailureCount ?? 0) >= 1)).toBe(false)
      expect(updateCalls.some((s) => s.tempUnschedulable === true)).toBe(false)
    })
  }

  it('refreshToken 返回 null(设备令牌暂不可用等跳过)计入 refreshSkipped,绝不记 refreshFailed、不涨失败计数', async () => {
    const refreshToken = vi.fn(async () => null)
    registerRelayAdapter({
      ...shellAdapter('trae', refreshToken),
      refreshTokenSupported: true,
    } as never)
    accountRows = [
      sweepRow({
        providerCode: 'trae',
        refreshTokenEnc: 'enc:rt',
        tokenExpiresAt: new Date(Date.now() - 60_000),
      }),
    ]
    const out = await sweepAccountPool(() => false)
    expect(out.refreshFailed).toBe(0)
    expect(out.refreshSkipped).toBeGreaterThan(0)
    expect(refreshToken).toHaveBeenCalled()
    expect(updateCalls.some((s) => Number(s.refreshFailureCount ?? 0) >= 1)).toBe(false)
    expect(updateCalls.some((s) => s.tempUnschedulable === true)).toBe(false)
  })

  it('能力判据单源锁:sweep 三档不得各带一份「方法存在」判据', () => {
    // 由本文件自身位置推导(禁 process.cwd() 定根,§15)
    const src = fs.readFileSync(
      fileURLToPath(new URL('../src/services/relay-account-pool-scheduler.ts', import.meta.url)),
      'utf8',
    )
    // adapter?.refreshToken 只许留在 refreshOne 的最终兜底一处;临期/保活/down 恢复三档全部走单源判据
    expect((src.match(/adapter\?\.refreshToken/g) ?? []).length).toBe(1)
    expect((src.match(/isRefreshableProviderCode\(row\.providerCode\)/g) ?? []).length).toBe(3)
  })
})

describe('refresh 绝对寿命(60 天)落库与提前预警', () => {
  const NOW = new Date('2026-11-03T12:00:00.000Z')

  function adapterWithRefresh(refreshToken: ReturnType<typeof vi.fn>): Record<string, unknown> {
    return {
      providerCode: 'workbuddy',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: unknown, body: unknown) => (body ?? {}) as Record<string, unknown>,
      checkHealth: vi.fn(async () => ({ ok: true })),
      refreshToken,
      isAuthFailure: (status: number) => status === 401,
    }
  }

  it('纯函数:合法秒数 → now + 秒数;缺失/0/负/NaN/Infinity → null(禁止 Invalid Date)', () => {
    const at = refreshExpiresAtOf(5_183_999, NOW)
    expect(at).not.toBeNull()
    expect(at!.getTime() - NOW.getTime()).toBe(5_183_999_000)
    for (const bad of [undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(refreshExpiresAtOf(bad, NOW), String(bad)).toBeNull()
    }
  })

  it('纯函数:最早到期 < 7 天才告警;恰好 7 天/未知不告警;过期给「已耗尽」', () => {
    const inDays = (d: number) => new Date(NOW.getTime() + d * 24 * 60 * 60 * 1000)
    expect(refreshExpiryWarningOf(null, NOW)).toBeNull()
    expect(refreshExpiryWarningOf(inDays(20), NOW)).toBeNull()
    // 恰好 7 天 = 未越过阈值(< 才告警)
    expect(refreshExpiryWarningOf(inDays(7), NOW)).toBeNull()
    expect(refreshExpiryWarningOf(inDays(6.5), NOW)).toContain('7 天阈值')
    expect(refreshExpiryWarningOf(inDays(-0.1), NOW)).toContain('已耗尽')
    expect(REFRESH_EXPIRY_WARN_MS).toBe(7 * 24 * 60 * 60 * 1000)
  })

  it('workbuddy 刷新回传 refreshExpiresIn ⇒ 回写 refresh_expires_at = now + 秒数', async () => {
    const before = Date.now()
    const refreshToken = vi.fn(async () => ({
      token: 'wb-new',
      refreshToken: 'wb-rt',
      expiresAt: new Date(Date.now() + 86_400_000),
      refreshExpiresIn: 5_183_999,
    }))
    registerRelayAdapter(adapterWithRefresh(refreshToken) as never)
    accountRows = [
      sweepRow({ providerCode: 'workbuddy', tokenExpiresAt: new Date(Date.now() - 60_000) }),
    ]
    const out = await sweepAccountPool()
    expect(out.refreshed).toBeGreaterThan(0)
    const writes = updateCalls.filter((s) => 'refreshExpiresAt' in s)
    expect(writes.length).toBeGreaterThan(0)
    const at = writes[0]?.refreshExpiresAt as Date
    expect(at).toBeInstanceOf(Date)
    expect(Number.isNaN(at.getTime())).toBe(false)
    expect(at.getTime()).toBeGreaterThanOrEqual(before + 5_183_999_000)
    expect(at.getTime()).toBeLessThanOrEqual(Date.now() + 5_183_999_000)
  })

  it('refreshExpiresIn 缺失 ⇒ 跳过 refresh_expires_at 写入(不得落 null/Invalid Date)', async () => {
    const refreshToken = vi.fn(async () => ({
      token: 'wb-new',
      refreshToken: 'wb-rt',
      expiresAt: new Date(Date.now() + 86_400_000),
    }))
    registerRelayAdapter(adapterWithRefresh(refreshToken) as never)
    accountRows = [
      sweepRow({ providerCode: 'workbuddy', tokenExpiresAt: new Date(Date.now() - 60_000) }),
    ]
    await sweepAccountPool()
    expect(refreshToken).toHaveBeenCalled()
    expect(updateCalls.some((s) => 'refreshExpiresAt' in s)).toBe(false)
  })

  it('refreshExpiresIn 非法(0/NaN)⇒ 跳过写入(不把 Invalid Date 落库)', async () => {
    for (const bad of [0, Number.NaN]) {
      updateCalls.length = 0
      const refreshToken = vi.fn(async () => ({
        token: 'wb-new',
        refreshToken: 'wb-rt',
        expiresAt: new Date(Date.now() + 86_400_000),
        refreshExpiresIn: bad,
      }))
      registerRelayAdapter(adapterWithRefresh(refreshToken) as never)
      accountRows = [
        sweepRow({ providerCode: 'workbuddy', tokenExpiresAt: new Date(Date.now() - 60_000) }),
      ]
      await sweepAccountPool()
      expect(
        updateCalls.some((s) => 'refreshExpiresAt' in s),
        String(bad),
      ).toBe(false)
    }
  })

  it('sweep 结果带 refreshExpiresAt/refreshExpiryWarn 键(无已登记行时 null,不冒绿)', async () => {
    const out = await sweepAccountPool()
    expect(out).toHaveProperty('refreshExpiresAt')
    expect(out).toHaveProperty('refreshExpiryWarn')
    expect(out.refreshExpiresAt).toBeNull()
    expect(out.refreshExpiryWarn).toBeNull()
  })
})

describe('健康三态定级(取不到 ≠ 失效)', () => {
  it('healthStatusOf:ok → healthy;未判定 → unknown;明确拒收 → down', () => {
    expect(healthStatusOf({ ok: true })).toBe('healthy')
    expect(healthStatusOf({ ok: false, indeterminate: true })).toBe('unknown')
    expect(healthStatusOf({ ok: false })).toBe('down')
    const rejected: HealthCheckResult = { ok: false, indeterminate: false, error: '401' }
    expect(healthStatusOf(rejected)).toBe('down')
  })

  it('业务降级观察期:探活通过也不立刻洗回 healthy,2 小时后放行重测', () => {
    const now = Date.parse('2026-12-30T12:00:00+08:00')
    // 刚降级失败计数≥3且无观察期 → 开启观察期并继续保留 degraded
    const started = degradedHealthHoldDecision(
      { healthStatus: 'degraded', consecutiveFailures: 3, extraMetadata: {} },
      now,
    )
    expect(started.hold).toBe(true)
    expect(started.degradedHoldUntil).toBe(new Date(now + 2 * 60 * 60 * 1000).toISOString())
    // 观察期内再次探活成功 → 继续保留降级
    expect(
      degradedHealthHoldDecision(
        {
          healthStatus: 'degraded',
          consecutiveFailures: 3,
          extraMetadata: { degradedHoldUntil: started.degradedHoldUntil },
        },
        now + 30 * 60 * 1000,
      ).hold,
    ).toBe(true)
    // 观察期到期 → 放行一次恢复为 healthy 并清掉标记
    const expired = degradedHealthHoldDecision(
      {
        healthStatus: 'degraded',
        consecutiveFailures: 3,
        extraMetadata: { degradedHoldUntil: started.degradedHoldUntil },
      },
      now + 2 * 60 * 60 * 1000 + 1,
    )
    expect(expired).toEqual({ hold: false, clearHold: true })
    // 正常 healthy 号不受影响
    expect(
      degradedHealthHoldDecision({ healthStatus: 'healthy', consecutiveFailures: 0 }, now),
    ).toEqual({ hold: false })
  })

  it('巡检遇到未判定结果保留 unknown,不得写 down', async () => {
    const checkHealth = vi.fn(async () => ({
      ok: false,
      indeterminate: true,
      error: 'model_list HTTP 500(未判定)',
    }))
    registerRelayAdapter({
      providerCode: 'trae',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth,
      isAuthFailure: (status: number) => status === 401,
    } as never)
    accountRows = [sweepRow()]
    const out = await sweepAccountPool()
    expect(out.healthChecked).toBe(1)
    await vi.waitFor(() => expect(updateCalls.length).toBeGreaterThan(0))
    const healthWrites = updateCalls.filter((s) => 'healthStatus' in s)
    expect(healthWrites.some((s) => s.healthStatus === 'down')).toBe(false)
    expect(healthWrites.some((s) => s.healthStatus === 'unknown')).toBe(true)
    expect(String(healthWrites[0]?.lastErrorMessage)).toContain('未判定')
  })
})

describe('sweepAccountPool 台账清理与并发上限', () => {
  it('每轮 sweep 触发一次台账清理;24h 内第二轮不再 delete', async () => {
    await sweepAccountPool()
    expect(mockPurgeAccountUsage).toHaveBeenCalledTimes(1)
    await sweepAccountPool()
    expect(mockPurgeAccountUsage).toHaveBeenCalledTimes(1)
    // 重置节流后恢复
    __test__.resetUsagePurgeThrottle()
    await sweepAccountPool()
    expect(mockPurgeAccountUsage).toHaveBeenCalledTimes(2)
  })

  it('健康检查并发不超过 5', async () => {
    let inFlight = 0
    let maxInFlight = 0
    const checkHealth = vi.fn(async () => {
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await new Promise((r) => setTimeout(r, 5))
      inFlight--
      return { ok: true }
    })
    registerRelayAdapter({
      providerCode: 'trae',
      buildChatRequest: () => ({ url: 'https://x.test', method: 'POST', headers: {}, body: {} }),
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        (body ?? {}) as Record<string, unknown>,
      checkHealth,
      isAuthFailure: (status: number) => status === 401,
    } as never)
    accountRows = Array.from({ length: 8 }, () => sweepRow())
    const out = await sweepAccountPool()
    expect(out.healthChecked).toBe(8)
    expect(maxInFlight).toBeLessThanOrEqual(5)
    expect(maxInFlight).toBeGreaterThan(1)
  })
})

/**
 * 候选谓词的形状锁(2026-10-23 立)。
 * 为什么单独锁这一格:调度器测试的 DB 桩是"给它什么行它就当查到了什么行",
 * 结构上**证不了 WHERE**。而这一票修的正是 WHERE ——
 * Trae web 号只有 cookiesEnc、没有 refreshTokenEnc,谓词写死 rt 非空时它既不进临期刷新、
 * 也不进 down 恢复,掉进 down 后永久停摆(盘上现读那枚 trae-web-real 就是这个形态)。
 * 所以这里直接渲染查询实际使用的那两个条件对象(与生产同一份,§0.6 不复写判据)。
 */
describe('可再取凭据的候选谓词(cookie 通道必须在内)', () => {
  const render = (sql: unknown) => {
    const q = new PgDialect().sqlToQuery(sql as never)
    return { text: q.sql.toLowerCase(), params: (q.params as unknown[]).map(String) }
  }

  it('临期刷新候选:rt 与 cookie 两条通道都以 OR 并存,且仍受到期界限约束', async () => {
    const { expiringRefreshWhere } = await import('../src/services/relay-account-pool-scheduler.js')
    const { text, params } = render(expiringRefreshWhere(new Date('2026-10-23T00:00:00Z')))
    expect(text).toContain(' or ')
    expect(text).toContain('refresh_token_enc')
    expect(text).toContain('cookies_enc')
    expect(text).toContain('is not null')
    expect(text).toContain('token_expires_at')
    expect(text).toContain('<=')
    expect(text).toContain('is_enabled')
    expect(params).toContain('true')
  })

  it('临期刷新候选:已判死/已摘除的号必须被排除(2026-10-29 实测死号被打了 327 次)', async () => {
    const m = await import('../src/services/relay-account-pool-scheduler.js')
    const { text, params } = render(m.expiringRefreshWhere(new Date('2026-10-23T00:00:00Z')))
    // 接缝单源:排除条件不得是这里再抄一份,而必须是 accountHealthyCondition 本体。
    // 2026-10-31 拆层:这一档刻意**不用** accountSchedulableCondition —— 后者带票面条件,
    // 接上来就等于「过期的号永远不进刷新候选」,票过期后结构性修不回来。
    expect(text).toContain(render(m.accountHealthyCondition()).text)
    // 反向牙:票面条件一旦出现在这一档,过期的号就永远进不了刷新候选(结构性修不回来)。
    expect(text).not.toContain('is null or')
    expect(text).toContain('health_status')
    expect(text).toContain('temp_unschedulable')
    // 白名单单源(2026-10-30):排除 down 由 ACCOUNT_SCHEDULABLE_HEALTH_STATES 表达 ——
    // 这里 import 同一个常量断言,不在测试里复制第二份词表(§0.6/§22c)。
    expect(params).not.toContain('down')
    for (const state of ACCOUNT_SCHEDULABLE_HEALTH_STATES) expect(params).toContain(state)
    // 反向牙:排除只发生在「临期主动刷」这一档。down 恢复档若也被这条接缝拦死,
    // 等于把判死的号彻底遗忘 —— 那是另一类缺陷(摘了就再也回不来)。
    expect(render(m.downRecoveryWhere()).text).not.toContain('temp_unschedulable')
  })

  it('down 恢复候选:含 cookie 通道且按 down/degraded 定级筛,不受到期界限拦', async () => {
    const { downRecoveryWhere } = await import('../src/services/relay-account-pool-scheduler.js')
    const { text, params } = render(downRecoveryWhere())
    expect(text).toContain('cookies_enc')
    expect(text).toContain('refresh_token_enc')
    expect(text).toContain('health_status')
    expect(text).toContain(' in ')
    expect(params).toContain('down')
    expect(params).toContain('degraded')
    // 正向对照:恢复档刻意不加到期条件(down 号的到期字段本就可信度存疑)
    expect(text).not.toContain('token_expires_at')
  })

  it('谓词单源:两档都不得自带一份 rt 判空(全文件只许出现一次)', async () => {
    const m = await import('../src/services/relay-account-pool-scheduler.js')
    // 由本文件自身位置推导(禁 process.cwd() 定根,§15)
    const src = fs.readFileSync(
      fileURLToPath(new URL('../src/services/relay-account-pool-scheduler.ts', import.meta.url)),
      'utf8',
    )
    const sites = (src.match(/isNotNull\(aiRelayAccountPool\.refreshTokenEnc\)/g) ?? []).length
    expect(sites).toBe(1)
    // 且那一处必须在 recredentialableCondition 里(两档渲染片段都含它)
    const both = new PgDialect().sqlToQuery(m.recredentialableCondition() as never).sql
    expect(render(m.expiringRefreshWhere(new Date())).text).toContain(both.toLowerCase())
    expect(render(m.downRecoveryWhere()).text).toContain(both.toLowerCase())
  })

  it('codearts 永久密钥行(rt 与 cookie 双空)被四档候选面全部排除(sweep 捞不到、不记失败、不被空转解摘)', async () => {
    const m = await import('../src/services/relay-account-pool-scheduler.js')
    // 2026-11-10 该号已切永久 AK/SK:refreshTokenEnc=null、tokenExpiresAt=null(凭据在 secretsEnc)。
    // 四档候选面都嵌同一把「可再取凭据」谓词 ⇒ rt/cookie 双空的行根本进不了任何刷新档,
    // 不存在「无 refresh token 却被 sweep 记失败」的路径;本文件 mock 不筛 WHERE,所以锁形状。
    const rec = render(m.recredentialableCondition()).text
    expect(rec).toContain('is not null')
    expect(render(m.expiringRefreshWhere(new Date())).text).toContain(rec)
    expect(render(m.keepaliveIdleWhere(new Date())).text).toContain(rec)
    expect(render(m.keepaliveIdleWhere(new Date(), new Date())).text).toContain(rec)
    expect(render(m.downRecoveryWhere()).text).toContain(rec)
    // 2026-11-12 补第四档:解摘档过去是唯一漏网的一格 —— 无凭据的号被 6h 退避反复解摘,
    // 解摘后却进不了上面三档(它们都要求 rec),于是每 6h 写一次库、把 lastErrorMessage
    // 冲成「自动解摘」、白造一次跨环境同步,号依旧 down。现读现场:workbuddy 三枚
    // (14f939c3-889b / auto:1421991245… / auto:cb69a7be695d…) 正是这个形态。
    expect(render(m.keepAliveReviveWhere(new Date())).text).toContain(rec)
    // 临期档还有第二重排除:tokenExpiresAt=null ⇒ lte(null, deadline) 不成立,行不会被捞出
    expect(render(m.expiringRefreshWhere(new Date())).text).toContain('token_expires_at')
  })
})

/**
 * 刷新失败原因的可见性(2026-10-23 立)。
 * 原形态:catch 把异常整个吞掉,只有撞上限那一次写一句"连续 N 次刷新失败",
 * 于是"cookie 死了 / 票被顶掉 / 代码错"三种成因在账面上一模一样 —— 本机为分辨它们
 * 跑了四型对照才定下来。失效方向必须是"多留一条可读原因",不能是静默。
 */
describe('refreshOne 失败原因必须带出来', () => {
  it('未超限 ⇒ 写原因、不写摘除;超限 ⇒ 原因与摘除并列', async () => {
    const { refreshOne } = await import('../src/services/relay-account-pool-scheduler.js')
    registerRelayAdapter({
      providerCode: 'trae',
      refreshToken: vi.fn(async () => {
        throw new Error('Trae GetUserToken 失败(HTTP 401): code=1001')
      }),
    } as never)

    await refreshOne(sweepRow({ refreshFailureCount: 0 }) as never)
    const first = updateCalls[updateCalls.length - 1] as Record<string, unknown>
    expect(String(first.lastErrorMessage)).toContain('GetUserToken 失败(HTTP 401)')
    expect(String(first.lastErrorMessage)).toContain('第 1/')
    expect(String(first.lastErrorMessage)).not.toContain('已自动摘除')
    expect(first.tempUnschedulable).not.toBe(true)

    updateCalls.length = 0
    await refreshOne(sweepRow({ refreshFailureCount: 99 }) as never)
    const last = updateCalls[updateCalls.length - 1] as Record<string, unknown>
    expect(String(last.lastErrorMessage)).toContain('GetUserToken 失败(HTTP 401)')
    expect(String(last.lastErrorMessage)).toContain('已自动摘除')
    expect(last.tempUnschedulable).toBe(true)
  })
})

/**
 * 刷新成功必须涨 cred_version(2026-10-23 立)。
 * 对账收敛器只在「号池 cred_version > 签到 pool_cred_version」时补推 ⇒ 适配器换出来的新票
 * 若不涨版本,签到侧会永远持有导入那一刻的旧凭证,而号池自己看着 healthy:两面都绿、
 * 上游天天 401。涨版本与写凭证必须是同一笔 UPDATE;失败档不涨(凭证没变,无新东西可推)。
 */
describe('refreshOne 成功必须涨 credVersion', () => {
  const renderSql = (frag: unknown) => new PgDialect().sqlToQuery(frag as never).sql.toLowerCase()

  it('刷新成功 ⇒ 同一笔 UPDATE 里写新凭证 + cred_version 原子自增', async () => {
    const { refreshOne } = await import('../src/services/relay-account-pool-scheduler.js')
    registerRelayAdapter({
      providerCode: 'trae',
      refreshToken: vi.fn(async () => ({
        token: 'new-jwt',
        refreshToken: 'new-rt',
        expiresAt: new Date(Date.now() + 86_400_000),
      })),
    } as never)

    const ok = await refreshOne(sweepRow({ refreshTokenEnc: 'enc:rt' }) as never)
    expect(ok).toBe(true)
    const written = updateCalls[updateCalls.length - 1] as Record<string, unknown>
    expect(String(written.tokenEnc)).toBe('enc:new-jwt')
    expect(written.credVersion).toBeTruthy()
    const text = renderSql(written.credVersion)
    expect(text).toContain('cred_version')
    expect(text).toContain('+ 1')
  })

  it('刷新失败 ⇒ 不涨版本(凭证没变就不许制造版本差)', async () => {
    const { refreshOne } = await import('../src/services/relay-account-pool-scheduler.js')
    registerRelayAdapter({
      providerCode: 'trae',
      refreshToken: vi.fn(async () => {
        throw new Error('Qoder deviceToken/refresh HTTP 400')
      }),
    } as never)
    updateCalls.length = 0

    const ok = await refreshOne(sweepRow({ refreshTokenEnc: 'enc:rt' }) as never)
    expect(ok).toBe(false)
    const written = updateCalls[updateCalls.length - 1] as Record<string, unknown>
    expect(written.credVersion).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
