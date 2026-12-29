// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「记住密码，自动填充」保险箱的行为锁(2026-11-30 显式 opt-in 版)。
 *
 * 这台测试机(happy-dom)没有 IndexedDB;本文件用一个只实现
 * open/transaction/get/put/delete 的内存替身,把 WebCrypto 的真实加密路径跑通:
 *  ① 写盘的是 AES-GCM 密文,localStorage 里搜不到口令原文;
 *  ② 同账号读得回原文,换账号读不回;
 *  ③ clear 只删记录, purge 连非导出密钥一起删(删后再存会用新密钥)。
 *
 * 替身只在本测试内注入,生产代码没有测试分支。
 */
import { beforeEach, describe, expect, it } from 'vitest'

import {
  clearRememberedPassword,
  getRememberedPasswordForAccount,
  hasRememberedPasswordForAccount,
  migrateLegacyPlaintextPassword,
  purgeRememberedPasswordVault,
  saveRememberedPasswordForAccount,
} from '../remembered-password-vault'

const CIPHER_KEY = 'ihui-remember-password-v2'
const LEGACY_KEY = 'ihui-remember-password'
const SECRET = 'S3cret!pw-中文'

class FakeRequest<T> {
  result: T | undefined
  onsuccess: (() => void) | null = null
  onerror: (() => void) | null = null
}

class FakeObjectStore {
  constructor(private readonly map: Map<string, unknown>) {}

  get(key: string): FakeRequest<unknown> {
    const req = new FakeRequest<unknown>()
    req.result = this.map.get(key)
    queueMicrotask(() => req.onsuccess?.())
    return req
  }

  put(value: unknown, key: string): FakeRequest<unknown> {
    this.map.set(key, value)
    const req = new FakeRequest<unknown>()
    queueMicrotask(() => req.onsuccess?.())
    return req
  }

  delete(key: string): FakeRequest<unknown> {
    this.map.delete(key)
    const req = new FakeRequest<unknown>()
    queueMicrotask(() => req.onsuccess?.())
    return req
  }
}

class FakeTransaction {
  oncomplete: (() => void) | null = null
  onerror: (() => void) | null = null
  private readonly store: FakeObjectStore

  constructor(map: Map<string, unknown>) {
    this.store = new FakeObjectStore(map)
    // 两个微任务:让 objectStore 的 request 先回调,再触发事务完成。
    queueMicrotask(() => queueMicrotask(() => this.oncomplete?.()))
  }

  objectStore(): FakeObjectStore {
    return this.store
  }
}

function installFakeIndexedDb(): void {
  const map = new Map<string, unknown>()
  const db = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => new FakeObjectStore(map),
    transaction: () => new FakeTransaction(map),
    close: () => {},
  }
  const indexedDb = {
    open: () => {
      const req = new FakeRequest<typeof db>()
      req.result = db
      queueMicrotask(() => {
        // openDb 的 onupgradeneeded 只在缺 store 时做事;替身里 store 恒存在。
        req.onsuccess?.()
      })
      return req
    },
  }
  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    value: indexedDb,
  })
}

beforeEach(() => {
  localStorage.clear()
  installFakeIndexedDb()
})

describe('AES-GCM 保险箱', () => {
  it('写盘的是密文:localStorage 里没有口令原文,读得回原文', async () => {
    await expect(saveRememberedPasswordForAccount('alice@example.com', SECRET)).resolves.toBe(true)

    const raw = localStorage.getItem(CIPHER_KEY)
    expect(raw, '必须留下一条密文记录').toBeTruthy()
    expect(raw).not.toContain(SECRET)
    expect(JSON.parse(raw as string)).toMatchObject({
      v: 3,
      records: { 'alice@example.com': { iv: expect.any(String), data: expect.any(String) } },
    })

    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe(SECRET)
    expect(hasRememberedPasswordForAccount('alice@example.com')).toBe(true)
  })

  it('多个账号各自保存口令，互不覆盖；清除一个账号不误伤另一个', async () => {
    await expect(saveRememberedPasswordForAccount('alice@example.com', SECRET)).resolves.toBe(true)
    await expect(saveRememberedPasswordForAccount('bob@example.com', 'Bob-pass-2')).resolves.toBe(
      true,
    )

    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe(SECRET)
    await expect(getRememberedPasswordForAccount('bob@example.com')).resolves.toBe('Bob-pass-2')

    clearRememberedPassword('bob@example.com')
    expect(hasRememberedPasswordForAccount('bob@example.com')).toBe(false)
    await expect(getRememberedPasswordForAccount('bob@example.com')).resolves.toBe('')
    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe(SECRET)
  })

  it('历史 v2 单账号密文可继续读取，并与新增账号一并升级落盘', async () => {
    // 通过公开写入路径生成一份当前格式记录，再改写成历史 v2 单账号形态
    await saveRememberedPasswordForAccount('alice@example.com', SECRET)
    const current = JSON.parse(localStorage.getItem(CIPHER_KEY) as string) as {
      records: Record<string, { iv: string; data: string }>
    }
    const alice = current.records['alice@example.com']!
    localStorage.setItem(
      CIPHER_KEY,
      JSON.stringify({ v: 2, account: 'alice@example.com', iv: alice.iv, data: alice.data }),
    )

    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe(SECRET)
    await expect(saveRememberedPasswordForAccount('bob@example.com', 'Bob-pass-2')).resolves.toBe(
      true,
    )
    const upgraded = JSON.parse(localStorage.getItem(CIPHER_KEY) as string) as {
      v: number
      records: Record<string, unknown>
    }
    expect(upgraded.v).toBe(3)
    expect(Object.keys(upgraded.records).sort()).toEqual(['alice@example.com', 'bob@example.com'])
    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe(SECRET)
    await expect(getRememberedPasswordForAccount('bob@example.com')).resolves.toBe('Bob-pass-2')
  })

  it('账号是 additionalData:换一个账号读不回同一份密文', async () => {
    await saveRememberedPasswordForAccount('alice@example.com', SECRET)
    await expect(getRememberedPasswordForAccount('bob@example.com')).resolves.toBe('')
  })

  it('clear 只删记录,不删密钥;purge 连密钥一起删,删后可重新生成', async () => {
    await saveRememberedPasswordForAccount('alice@example.com', SECRET)
    clearRememberedPassword()
    expect(localStorage.getItem(CIPHER_KEY)).toBeNull()
    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe('')

    await expect(
      saveRememberedPasswordForAccount('alice@example.com', 'second-pass'),
    ).resolves.toBe(true)
    await purgeRememberedPasswordVault()
    expect(localStorage.getItem(CIPHER_KEY)).toBeNull()

    // 密钥已删;再存会走 generateKey 新密钥,仍能自洽解密
    await expect(saveRememberedPasswordForAccount('alice@example.com', SECRET)).resolves.toBe(true)
    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe(SECRET)
  })

  it('历史明文 key 读到即删,并迁移成密文;第二次仍读得回', async () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify({ account: 'a', password: SECRET }))
    await expect(getRememberedPasswordForAccount('a')).resolves.toBe(SECRET)
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
    // consumeLegacyRecord 已把明文迁移进保险箱;再次读取走密文路径
    await expect(getRememberedPasswordForAccount('a')).resolves.toBe(SECRET)
  })

  it('账号不匹配(用户还在逐字输入)时不得提前删除历史明文', async () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify({ account: 'alice', password: SECRET }))
    await expect(getRememberedPasswordForAccount('al')).resolves.toBe('')
    expect(localStorage.getItem(LEGACY_KEY), '输入到一半不得把真正账号的明文删掉').not.toBeNull()
    await expect(getRememberedPasswordForAccount('alice')).resolves.toBe(SECRET)
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
  })

  it('打开登录页统一迁移：不需要用户输入账号，旧明文也会转成密文并删除明文 key', async () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify({ account: 'never-typed', password: SECRET }))
    await migrateLegacyPlaintextPassword()
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
    expect(localStorage.getItem(CIPHER_KEY)).toContain('never-typed')
    expect(localStorage.getItem(CIPHER_KEY)).not.toContain(SECRET)
    await expect(getRememberedPasswordForAccount('never-typed')).resolves.toBe(SECRET)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
