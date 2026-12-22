// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 存量口令清除的常驻锁(2026-11-30 零口令留存)。
 *
 * 上一版把「记住密码」从 AsyncStorage 明文迁进 SecureStore;本版把**那一条也删掉**:
 * 口令在换到 token 之后没有留在本地的理由,而留在 Keychain 的能力恰好是
 * "服务端判死会话后还能用口令静默重登" —— 会把「退出所有设备」重新绕开。
 *
 * 判据:
 *  ① 旧 Keychain 项 + 旧 AsyncStorage 明文记录,hydrate 之后**两处都不存在**;
 *  ② 账号本身保留(它是登录页回填/历史下拉的数据源),且不再带 password 字段;
 *  ③ 清除动作失败(Keychain 抛错)**不得**把 hydrate 打断 —— 账号仍在,原因必须喊出来;
 *  ④ 负向对照:登出标记 / 自动登录 / 登录历史 / 无关键逐一不变(它们与凭据不同寿命)。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

// 动态 import 在 4 worker 全量并发下冷转译可能超过 20s 默认上限；只放宽本文件等待时间，断言不改。
vi.setConfig({ testTimeout: 60_000 })

const { kv, secure, flags } = vi.hoisted(() => ({
  kv: { store: new Map<string, string>(), writes: [] as Array<[string, string]> },
  secure: { store: new Map<string, string>() },
  flags: { failDelete: false },
}))

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => kv.store.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      kv.store.set(k, v)
      kv.writes.push([k, v])
    },
    removeItem: async (k: string) => {
      kv.store.delete(k)
    },
  },
}))

vi.mock('../src/lib/auth/secure-store', () => ({
  getSecureItem: async (k: string) => secure.store.get(k) ?? null,
  setSecureItem: async (k: string, v: string) => {
    secure.store.set(k, v)
  },
  deleteSecureItem: async (k: string) => {
    if (flags.failDelete) throw new Error('keychain delete rejected')
    secure.store.delete(k)
  },
  isSecureBackendEncrypted: async () => true,
}))

const CRED_KEY = 'ihui-remember-credentials'
const PW_KEY = 'ihui-remember-password'
const MUST_SURVIVE: Record<string, string> = {
  'ihui-session-logged-out': '7',
  'ihui-auto-login': '1',
  'ihui-login-history': JSON.stringify(['someone@example.com']),
  'ihui-unrelated-business-flag': 'keep-me',
}
const LEGACY = { account: 'legacy@example.com', password: 'Old!pw' }

async function settle(rounds = 10): Promise<void> {
  for (let i = 0; i < rounds; i++) await new Promise((r) => setImmediate(r))
}

async function loadFresh() {
  vi.resetModules()
  const mod = await import('../src/lib/credential-storage')
  await settle()
  return mod.credentialStorage
}

function mismatch(): Record<string, string | null> {
  return Object.fromEntries(
    Object.entries(MUST_SURVIVE).filter(([k, v]) => (kv.store.get(k) ?? null) !== v),
  )
}

beforeEach(() => {
  kv.store.clear()
  kv.writes.length = 0
  secure.store.clear()
  flags.failDelete = false
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('存量口令清除', () => {
  it('① 旧 Keychain 口令 + 旧明文记录:hydrate 后两处都消失,账号保留', async () => {
    kv.store.set(CRED_KEY, JSON.stringify(LEGACY))
    secure.store.set(PW_KEY, LEGACY.password)
    const cs = await loadFresh()

    expect(secure.store.has(PW_KEY), 'Keychain 存量口令必须删除').toBe(false)
    const raw = kv.store.get(CRED_KEY)
    expect(raw).toBe(JSON.stringify({ account: LEGACY.account }))
    expect(cs.loadRemembered()).toEqual({ account: LEGACY.account, password: '' })
  })

  it('② 只有旧 Keychain 项、没有账号记录:口令删除,账号读成空', async () => {
    secure.store.set(PW_KEY, 'Solo!pw')
    const cs = await loadFresh()
    expect(secure.store.has(PW_KEY)).toBe(false)
    expect(cs.loadRemembered()).toBeNull()
  })

  it('③ 删除失败不得打断 hydrate:账号仍归一,原因必须喊出来', async () => {
    flags.failDelete = true
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    kv.store.set(CRED_KEY, JSON.stringify(LEGACY))
    secure.store.set(PW_KEY, LEGACY.password)
    const cs = await loadFresh()

    expect(cs.loadRemembered()).toEqual({ account: LEGACY.account, password: '' })
    expect(kv.store.get(CRED_KEY)).toBe(JSON.stringify({ account: LEGACY.account }))
    expect(warn.mock.calls.some((c) => String(c[0]).includes('legacy remembered password'))).toBe(
      true,
    )
  })

  it('④ 负向对照:登出标记 / 自动登录 / 登录历史 / 无关键逐一不变', async () => {
    for (const [k, v] of Object.entries(MUST_SURVIVE)) kv.store.set(k, v)
    kv.store.set(CRED_KEY, JSON.stringify(LEGACY))
    secure.store.set(PW_KEY, LEGACY.password)
    await loadFresh()
    expect(mismatch(), '清除口令不得连带删除与凭据不同寿命的业务位').toEqual({})
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
