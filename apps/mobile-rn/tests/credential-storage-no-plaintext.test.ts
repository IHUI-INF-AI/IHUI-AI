// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 票 #27 的常驻锁(2026-11-30 零口令留存版):口令**不得**以任何形态留在本机。
 *
 * 旧版把 `{account, password}` 写 AsyncStorage(root / adb backup / 云备份可读);
 * 上一版把口令迁进 SecureStore。后者同样不满足"口令零留存":
 * expo-secure-store 只保证落盘加密,**不要求用户在场**,拿到应用沙箱/备份的一方就能读出,
 * 而它换来的唯一能力是"服务端判死会话后还能用口令静默重登" —— 那会把
 * 「退出所有设备 / 令牌被盗吊销」重新绕开。
 *
 * 四条必须同时成立:
 *  ① 新写入:AsyncStorage 那条记录**只有 account**,SecureStore 一个字节的口令都不收;
 *  ② 旧 AsyncStorage 明文:hydrate 就地抹掉 password 字段,账号保留;
 *  ③ 旧 SecureStore 口令:hydrate 删除该项,且不再回吐;
 *  ④ 登出/清除:账号与旧口令项都删干净。
 * 有牙证明见文件末条:任何一次 SecureStore 写入都会让 ① 变红。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'

// 动态 import 在 4 worker 全量并发下冷转译可能超过 20s 默认上限；只放宽本文件等待时间，断言不改。
vi.setConfig({ testTimeout: 60_000 })

const { kv, secure, calls } = vi.hoisted(() => ({
  /** AsyncStorage 的内容(键 → 值)与写入调用序列 */
  kv: { store: new Map<string, string>(), writes: [] as Array<[string, string]> },
  /** Keychain 侧的内容 */
  secure: { store: new Map<string, string>() },
  /** 安全存储的调用账本:新写入路径里 set 必须一笔都没有 */
  calls: { set: [] as string[], del: [] as string[] },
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
    calls.set.push(k)
    secure.store.set(k, v)
  },
  deleteSecureItem: async (k: string) => {
    calls.del.push(k)
    secure.store.delete(k)
  },
  isSecureBackendEncrypted: async () => true,
}))

const CRED_KEY = 'ihui-remember-credentials'
const PW_KEY = 'ihui-remember-password'

/** 等过模块加载期 fire-and-forget 的 hydrate 与各 fire-and-forget 写入。 */
async function settle(rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i++) await new Promise((r) => setImmediate(r))
}

async function loadFresh() {
  vi.resetModules()
  const mod = await import('../src/lib/credential-storage')
  await settle()
  return mod.credentialStorage
}

beforeEach(() => {
  kv.store.clear()
  kv.writes.length = 0
  secure.store.clear()
  calls.set.length = 0
  calls.del.length = 0
})

describe('口令零留存', () => {
  it('① 新写入:盘上只有账号,SecureStore 一个口令字节都不收', async () => {
    const cs = await loadFresh()
    cs.saveRemembered('tester@example.com', 'S3cret!pw')
    await settle()

    const raw = kv.store.get(CRED_KEY)
    expect(raw, '账号记录应仍在 AsyncStorage').toBeTruthy()
    expect(raw).not.toContain('S3cret!pw')
    expect(Object.keys(JSON.parse(raw as string) as Record<string, unknown>)).toEqual(['account'])
    expect(secure.store.has(PW_KEY), '口令不得落 SecureStore').toBe(false)
    expect(calls.set, '新路径不得有任何 SecureStore 写入').toEqual([])
    expect(cs.loadRemembered()).toEqual({ account: 'tester@example.com', password: '' })
    // 任何一次 AsyncStorage 写入都不得带上口令
    expect(kv.writes.some(([, v]) => v.includes('S3cret!pw'))).toBe(false)
  })

  it('② 旧 AsyncStorage 明文记录:hydrate 抹掉 password 字段,账号保留', async () => {
    kv.store.set(CRED_KEY, JSON.stringify({ account: 'legacy@example.com', password: 'Old!pw' }))
    const cs = await loadFresh()

    const raw = kv.store.get(CRED_KEY)
    expect(raw).not.toContain('Old!pw')
    expect(JSON.parse(raw as string) as { account?: string }).toEqual({
      account: 'legacy@example.com',
    })
    expect(cs.loadRemembered()).toEqual({ account: 'legacy@example.com', password: '' })
    expect(secure.store.has(PW_KEY)).toBe(false)
  })

  it('③ 旧 SecureStore 口令:hydrate 删除该项,不再回吐', async () => {
    secure.store.set(PW_KEY, 'Stored!pw')
    kv.store.set(CRED_KEY, JSON.stringify({ account: 'a@b.c' }))
    const cs = await loadFresh()

    expect(secure.store.has(PW_KEY), '存量口令必须被删除').toBe(false)
    expect(calls.del).toContain(PW_KEY)
    expect(cs.loadRemembered()).toEqual({ account: 'a@b.c', password: '' })
  })

  it('④ 清除:账号与旧口令项都删,不留孤本', async () => {
    const cs = await loadFresh()
    cs.saveRemembered('x@y.z', 'Tmp!pw')
    await settle()

    cs.clearRemembered()
    await settle()
    expect(kv.store.has(CRED_KEY)).toBe(false)
    expect(secure.store.has(PW_KEY)).toBe(false)
    expect(cs.loadRemembered()).toBeNull()
  })
})

describe('有牙证明', () => {
  it('任何一次 SecureStore 写入口令都会让 ① 变红(不是自我表扬)', async () => {
    const cs = await loadFresh()
    cs.saveRemembered('a@b.c', 'S3cret!pw')
    await settle()
    // ① 的判据:调用账本里 set 为空 —— 旧实现这里必然出现一条 ihui-remember-password
    expect(calls.set).toEqual([])
    expect(
      Object.keys(JSON.parse(kv.store.get(CRED_KEY) as string) as Record<string, unknown>),
    ).toEqual(['account'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
