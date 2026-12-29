// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WorkBuddy「登录本机」隔离回归(2026-12-29 根治重写)。
 *
 * 历史:2026-10-28 起 WorkBuddy 允许一键把号池票写回本机客户端(scripts/local-login.mjs),
 * 并在 relay-client-session-mirror / relay-workbuddy-session-sync 里双向镜像客户端与池票。
 * 实测同一枚轮换 refreshToken 被客户端与号池两端各自刷新/退出时顶成 401 判死。
 *
 * 根治口径:WorkBuddy 必须彻底移出「一键登录本机」与本机镜像 —— 号池走服务端独立会话续期,
 * 客户端独立登录,绝不再共用同一枚刷新票。本档锁死:
 * - LOCAL_LOGIN_UNSUPPORTED_REASONS 必须含 workbuddy(带禁止共用说明);
 * - loginAccountLocal(workbuddy) 必须同步抛 409 unsupported-provider,且绝不起子进程(spawn 0 次);
 * - loomy 等其它平台不受影响,lingma/grokbot 原不支持原因仍在。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { mockSpawn } = vi.hoisted(() => ({ mockSpawn: vi.fn() }))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: {
    select: () => ({
      from: () => ({ where: () => ({ limit: () => Promise.resolve([]) }) }),
    }),
    insert: () => ({ values: () => ({ returning: () => Promise.resolve([]) }) }),
    update: () => ({ set: () => ({ where: () => Promise.resolve() }) }),
  },
  dbRead: { select: () => ({ from: () => ({ where: () => Promise.resolve([]) }) }) },
  dbClient: {},
}))

vi.mock('../src/utils/crypto.js', () => ({
  encryptField: (s: string) => `enc:${s}`,
  decryptField: (s: string) => (s.startsWith('enc:') ? s.slice(4) : s),
}))

vi.mock('../src/services/relay-account-pool-scheduler.js', () => ({
  refreshOne: vi.fn(async () => false),
}))

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, spawn: mockSpawn }
})

import {
  LOCAL_LOGIN_UNSUPPORTED_REASONS,
  LocalLoginError,
  loginAccountLocal,
} from '../src/services/relay-local-login.js'

function fakeRow(over: Record<string, unknown> = {}): any {
  return {
    id: 'row-1',
    providerCode: 'workbuddy',
    uid: 'wb-uid-1',
    name: '19269350269',
    tokenEnc: 'enc:ACCESS-TOKEN',
    refreshTokenEnc: 'enc:REFRESH-TOKEN',
    cookiesEnc: null,
    secretsEnc: 'enc:{}',
    tokenExpiresAt: new Date(Date.now() + 3_600_000),
    refreshExpiresAt: new Date(Date.now() + 86_400_000),
    deviceId: null,
    ...over,
  }
}

beforeEach(() => {
  mockSpawn.mockClear()
})

describe('workbuddy 必须锁进本机不支持矩阵(禁止号池与客户端共用刷新票)', () => {
  it('矩阵含 workbuddy 且原因点名禁止共用/隔离;loomy 不受影响;lingma/grokbot 仍在', () => {
    expect(LOCAL_LOGIN_UNSUPPORTED_REASONS).toHaveProperty('workbuddy')
    expect(LOCAL_LOGIN_UNSUPPORTED_REASONS.workbuddy).toMatch(/共用|隔离|刷新票/)
    expect(LOCAL_LOGIN_UNSUPPORTED_REASONS).not.toHaveProperty('loomy')
    expect(LOCAL_LOGIN_UNSUPPORTED_REASONS).toHaveProperty('lingma')
    expect(LOCAL_LOGIN_UNSUPPORTED_REASONS).toHaveProperty('grokbot')
  })

  it('loginAccountLocal(workbuddy) 同步抛 409 unsupported-provider,绝不 spawn 写回脚本', async () => {
    const err = await loginAccountLocal(fakeRow()).catch((e) => e)
    expect(err).toBeInstanceOf(LocalLoginError)
    expect(err.code).toBe('unsupported-provider')
    expect(err.status).toBe(409)
    expect(err.message).toContain('workbuddy')
    expect(err.message).toMatch(/共用|隔离|刷新票/)
    expect(mockSpawn).not.toHaveBeenCalled()
  })
})
