// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 记住账号 / 账号历史 / 「保持登录」开关的落盘行为锁(2026-11-30 零口令留存版)。
 *
 * 契约:
 *  ① "记住账号"那把 key 结构上永远不含口令,传入口令一律丢弃;
 *  ② 任何"记住密码"入口都不再产生可解回的密文,读到即清存量并返回空串;
 *  ③ 历史 base64 形态(可能带口令)读到后必须就地改写成只含账号的 JSON;
 *  ④ 历史明文 `ihui-remember-password` 读到即删除,不回吐;
 *  ⑤ 自动登录开关与账号历史不被这次收口改坏(它们是"记住账号"的功能面)。
 *
 * 有牙证明:末条源码锁直接断言保险箱模块里**不存在**加密写入路径 ——
 * 把 `crypto.subtle.encrypt` 加回去,该例必红。
 */
import { LOGIN_HISTORY_MAX } from '@ihui/shared/constants/storage-keys'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'

import {
  clearAutoLogin,
  clearLoginHistory,
  clearRememberedCredentials,
  getRememberedPasswordForAccount,
  hasRememberedPasswordForAccount,
  loadAutoLogin,
  loadLoginHistory,
  loadRememberedCredentials,
  loadRememberedCredentialsWithPassword,
  removeFromLoginHistory,
  saveAutoLogin,
  saveLoginHistory,
  saveRememberedCredentials,
  saveRememberedCredentialsWithPassword,
} from '../remember-credentials'

const ACCOUNT_KEY = 'ihui-remember-credentials'
const LEGACY_PASSWORD_KEY = 'ihui-remember-password'
const PASSWORD_V2_KEY = 'ihui-remember-password-v2'
const AUTO_LOGIN_KEY = 'ihui-auto-login'
const HISTORY_KEY = 'ihui-login-history'

/** 历史传输形态:`btoa(unescape(encodeURIComponent(text)))` 的等价实现。 */
function legacyTransport(text: string): string {
  const binary = String.fromCharCode(...new TextEncoder().encode(text))
  return btoa(binary)
}

beforeEach(() => {
  localStorage.clear()
})

describe('记住账号:盘上永不含口令', () => {
  it('saveRememberedCredentials 只写账号,传进来的口令被丢弃', () => {
    saveRememberedCredentials('alice@example.com', 'hunter2')
    const raw = localStorage.getItem(ACCOUNT_KEY)
    expect(raw).toBe(JSON.stringify({ account: 'alice@example.com' }))
    expect(raw).not.toContain('hunter2')
    expect(localStorage.getItem(LEGACY_PASSWORD_KEY)).toBeNull()
    expect(localStorage.getItem(PASSWORD_V2_KEY)).toBeNull()
  })

  it('saveRememberedCredentialsWithPassword 也**不再写密文**,恒返回 false,并清掉存量', async () => {
    localStorage.setItem(
      PASSWORD_V2_KEY,
      JSON.stringify({ v: 2, account: 'a', iv: 'x', data: 'y' }),
    )
    await expect(
      saveRememberedCredentialsWithPassword('alice@example.com', 'hunter2'),
    ).resolves.toBe(false)
    expect(localStorage.getItem(PASSWORD_V2_KEY)).toBeNull()
    expect(localStorage.getItem(ACCOUNT_KEY)).toBe(JSON.stringify({ account: 'alice@example.com' }))
  })

  it('读口令的三个入口一律空值:本地没有可回填的口令', async () => {
    await saveRememberedCredentialsWithPassword('alice@example.com', 'hunter2')
    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe('')
    expect(hasRememberedPasswordForAccount('alice@example.com')).toBe(false)
    await expect(loadRememberedCredentialsWithPassword()).resolves.toEqual({
      account: 'alice@example.com',
      password: '',
    })
  })

  it('同步读账号永远不带口令', () => {
    saveRememberedCredentials('alice@example.com', 'hunter2')
    expect(loadRememberedCredentials({ keepPassword: true })).toEqual({
      account: 'alice@example.com',
      password: '',
    })
  })
})

describe('历史口令痕迹:读到即清除', () => {
  it('旧 ihui-remember-password 明文:读取后删除,不回吐', async () => {
    localStorage.setItem(
      LEGACY_PASSWORD_KEY,
      JSON.stringify({ account: 'alice@example.com', password: 'hunter2' }),
    )
    await expect(getRememberedPasswordForAccount('alice@example.com')).resolves.toBe('')
    expect(localStorage.getItem(LEGACY_PASSWORD_KEY)).toBeNull()
  })

  it('旧 ihui-remember-password-v2 密文:读取后删除', async () => {
    localStorage.setItem(
      PASSWORD_V2_KEY,
      JSON.stringify({ v: 2, account: 'a', iv: 'x', data: 'y' }),
    )
    await expect(getRememberedPasswordForAccount('a')).resolves.toBe('')
    expect(localStorage.getItem(PASSWORD_V2_KEY)).toBeNull()
  })
})

describe('历史传输形态迁移(读到即改写)', () => {
  it('旧 base64 记录读到后:账号保留,盘上被就地改写成 JSON 且口令消失', () => {
    localStorage.setItem(
      ACCOUNT_KEY,
      legacyTransport(JSON.stringify({ account: 'alice@example.com', password: 'hunter2' })),
    )
    expect(loadRememberedCredentials({ keepPassword: true })).toEqual({
      account: 'alice@example.com',
      password: '',
    })
    const migrated = localStorage.getItem(ACCOUNT_KEY)
    expect(migrated).toBe(JSON.stringify({ account: 'alice@example.com' }))
    expect(migrated).not.toContain('hunter2')
    expect(localStorage.getItem(LEGACY_PASSWORD_KEY)).toBeNull()
    expect(localStorage.getItem(PASSWORD_V2_KEY)).toBeNull()
  })

  it('新传输里若残留 password 字段,同样被就地抹成"只含账号"', () => {
    localStorage.setItem(
      ACCOUNT_KEY,
      JSON.stringify({ account: 'alice@example.com', password: 'hunter2' }),
    )
    expect(loadRememberedCredentials()?.account).toBe('alice@example.com')
    expect(localStorage.getItem(ACCOUNT_KEY)).toBe(JSON.stringify({ account: 'alice@example.com' }))
  })

  it('解不出的垃圾记录:删除该 key 并返回 null(可能含口令 ⇒ 删除是唯一安全方向)', () => {
    localStorage.setItem(ACCOUNT_KEY, '%%%not-base64%%%')
    expect(loadRememberedCredentials()).toBeNull()
    expect(localStorage.getItem(ACCOUNT_KEY)).toBeNull()
  })

  it('从未记住过时返回 null 且不写任何 key', () => {
    expect(loadRememberedCredentials()).toBeNull()
    expect(localStorage.getItem(ACCOUNT_KEY)).toBeNull()
  })

  it('clearRememberedCredentials 清账号与口令痕迹,不碰账号历史', () => {
    localStorage.setItem(PASSWORD_V2_KEY, '{"v":2}')
    saveRememberedCredentials('alice@example.com', 'x')
    saveLoginHistory('alice@example.com')
    clearRememberedCredentials()
    expect(localStorage.getItem(ACCOUNT_KEY)).toBeNull()
    expect(localStorage.getItem(PASSWORD_V2_KEY)).toBeNull()
    expect(loadLoginHistory()).toEqual(['alice@example.com'])
  })
})

describe('自动登录开关', () => {
  it('只有落盘值为 1 才算开;缺省/其它值一律读成关', () => {
    expect(loadAutoLogin()).toBe(false)
    saveAutoLogin(true)
    expect(localStorage.getItem(AUTO_LOGIN_KEY)).toBe('1')
    expect(loadAutoLogin()).toBe(true)
    saveAutoLogin(false)
    expect(localStorage.getItem(AUTO_LOGIN_KEY)).toBe('0')
    expect(loadAutoLogin()).toBe(false)
    localStorage.setItem(AUTO_LOGIN_KEY, 'yes')
    expect(loadAutoLogin()).toBe(false)
  })

  it('clearAutoLogin 清掉开关', () => {
    saveAutoLogin(true)
    clearAutoLogin()
    expect(localStorage.getItem(AUTO_LOGIN_KEY)).toBeNull()
    expect(loadAutoLogin()).toBe(false)
  })
})

describe('账号历史:去重 → 置顶 → 截断', () => {
  it('新账号置顶,重复账号不产生第二条', () => {
    saveLoginHistory('a@example.com')
    saveLoginHistory('b@example.com')
    saveLoginHistory('a@example.com')
    expect(loadLoginHistory()).toEqual(['a@example.com', 'b@example.com'])
  })

  it('上限取共享常量,超出后最老的被挤出(不写第二份字面量)', () => {
    for (let i = 0; i < LOGIN_HISTORY_MAX + 3; i += 1) saveLoginHistory(`u${i}@example.com`)
    const list = loadLoginHistory()
    expect(list).toHaveLength(LOGIN_HISTORY_MAX)
    expect(list[0]).toBe(`u${LOGIN_HISTORY_MAX + 2}@example.com`)
    expect(list).not.toContain('u0@example.com')
  })

  it('历史 base64 传输仍可读(旧版本写的是 base64 的数组)', () => {
    localStorage.setItem(
      HISTORY_KEY,
      legacyTransport(JSON.stringify(['a@example.com', 'b@example.com'])),
    )
    expect(loadLoginHistory()).toEqual(['a@example.com', 'b@example.com'])
  })

  it('损坏的历史读成空数组而不是抛', () => {
    localStorage.setItem(HISTORY_KEY, '{broken')
    expect(loadLoginHistory()).toEqual([])
  })

  it('removeFromLoginHistory 删除单个账号并回写', () => {
    saveLoginHistory('a@example.com')
    saveLoginHistory('b@example.com')
    expect(removeFromLoginHistory('a@example.com')).toEqual(['b@example.com'])
    expect(loadLoginHistory()).toEqual(['b@example.com'])
  })

  it('clearLoginHistory 清空并返回空数组', () => {
    saveLoginHistory('a@example.com')
    expect(clearLoginHistory()).toEqual([])
    expect(loadLoginHistory()).toEqual([])
  })
})

describe('有牙证明:保险箱里不得再有加密写入路径', () => {
  it('remembered-password-vault 必须不含 crypto.subtle.encrypt / 密钥生成', () => {
    const src = readFileSync(
      path.resolve(import.meta.dirname, '..', 'remembered-password-vault.ts'),
      'utf-8',
    )
    expect(src, '口令加密写入路径必须已下线').not.toMatch(/crypto\.subtle\.encrypt/)
    expect(src, '非导出密钥生成路径必须已下线').not.toMatch(/generateKey/)
    expect(src, '只保留清除能力').toMatch(/purgeRememberedPasswordVault/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
