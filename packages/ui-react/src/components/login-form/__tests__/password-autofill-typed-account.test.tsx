// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「输入账号后密码自动回填」行为锁(2026-12-29 修)
 *
 * 缺陷形态:口令回填 effect 以 `savePassword` 状态为前置闸;本机没有记住账号
 * (或用户自己重新输入账号)时 savePassword 初始为 false ⇒ 用户把账号输完了,
 * 也永远不会去保险箱查这个账号的口令 ⇒ 密码框一直空着。
 *
 * 本用例走真实 AES-GCM 保险箱(内存 IndexedDB 替身 + 真实 WebCrypto),只模拟
 * 浏览器存储中"有该账号密文、但没有记住账号记录"的现场,断言输入账号后密码框真的出现密文解出的口令。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { PasswordLoginForm } from '../password-login-form'
import type { ApiResult, LoginApiClient, LoginResult } from '../types'
import { saveAutoLogin, saveRememberPasswordPreference } from '../../../lib/remember-credentials'
import { saveRememberedPasswordForAccount } from '../../../lib/remembered-password-vault'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const t = (key: string) => key

const apiClient: LoginApiClient = {
  loginByAccount: async (): Promise<ApiResult<LoginResult>> => ({
    success: false,
    error: 'not-used-in-this-test',
  }),
  loginByEmailCode: async () => ({ success: false, error: 'not-used-in-this-test' }),
  loginBySms: async () => ({ success: false, error: 'not-used-in-this-test' }),
  sendEmailCode: async () => ({ success: false, error: 'not-used-in-this-test' }),
  sendSmsCode: async () => ({ success: false, error: 'not-used-in-this-test' }),
}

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
      queueMicrotask(() => req.onsuccess?.())
      return req
    },
  }
  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    value: indexedDb,
  })
}

const roots: Root[] = []

beforeEach(() => {
  localStorage.clear()
  installFakeIndexedDb()
})

afterEach(() => {
  while (roots.length > 0) {
    const root = roots.pop()
    React.act(() => {
      root?.unmount()
    })
  }
  document.body.replaceChildren()
})

function renderForm(): HTMLElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  roots.push(root)
  React.act(() => {
    root.render(
      <PasswordLoginForm
        t={t}
        apiClient={apiClient}
        enableCredentialPersistence
        canAutoSubmitCredentials={() => false}
      />,
    )
  })
  return host
}

async function flushUntil(check: () => boolean, timeoutMs = 1500): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    await React.act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
    })
    if (check()) return
  }
  throw new Error('waitFor timeout')
}

function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  React.act(() => {
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('输入账号后自动回填加密口令', () => {
  it('本机没有记住账号、只存了该账号的加密口令:手动输入账号后密码自动出现', async () => {
    await saveRememberedPasswordForAccount('typed-account', 'S3cret!pw')
    const host = renderForm()
    const accountInput = host.querySelector<HTMLInputElement>('#login-form-account')
    const passwordInput = host.querySelector<HTMLInputElement>('#login-form-password')
    expect(accountInput).not.toBeNull()
    expect(passwordInput).not.toBeNull()
    expect(passwordInput?.value).toBe('')

    typeInto(accountInput as HTMLInputElement, 'typed-account')
    await flushUntil(() => passwordInput?.value === 'S3cret!pw')
    expect(passwordInput?.value).toBe('S3cret!pw')
    const saveBox = host.querySelector('[data-testid="save-password-checkbox-box"]')
    expect(saveBox?.getAttribute('aria-checked')).toBe('true')
  })

  it('本机保存了多个账号口令:输入任意已保存账号都能回填对应口令', async () => {
    await saveRememberedPasswordForAccount('alice-account', 'Alice-pw-1')
    await saveRememberedPasswordForAccount('bob-account', 'Bob-pw-2')
    const host = renderForm()
    const accountInput = host.querySelector<HTMLInputElement>('#login-form-account')
    const passwordInput = host.querySelector<HTMLInputElement>('#login-form-password')
    typeInto(accountInput as HTMLInputElement, 'alice-account')
    await flushUntil(() => passwordInput?.value === 'Alice-pw-1')
    expect(passwordInput?.value).toBe('Alice-pw-1')

    typeInto(accountInput as HTMLInputElement, 'bob-account')
    await flushUntil(() => passwordInput?.value === 'Bob-pw-2')
    expect(passwordInput?.value).toBe('Bob-pw-2')
  })

  it('设置页已打开自动登录时:即使没有记住账号,登录表单也默认勾上自动登录与密码自动填充', () => {
    saveAutoLogin(true)
    const host = renderForm()
    const autoBox = host.querySelector('[data-testid="remember-password-checkbox-box"]')
    const saveBox = host.querySelector('[data-testid="save-password-checkbox-box"]')
    expect(autoBox?.getAttribute('aria-checked')).toBe('true')
    expect(saveBox?.getAttribute('aria-checked')).toBe('true')
    expect(host.textContent).toContain('auth.autoLogin')
  })

  it('用户手动取消过「记住密码」后:即使「自动登录」还开着，下次打开也不再自动勾回来', () => {
    saveAutoLogin(true)
    saveRememberPasswordPreference(false)
    const host = renderForm()
    const autoBox = host.querySelector('[data-testid="remember-password-checkbox-box"]')
    const saveBox = host.querySelector('[data-testid="save-password-checkbox-box"]')
    expect(autoBox?.getAttribute('aria-checked')).toBe('true')
    expect(saveBox?.getAttribute('aria-checked')).toBe('false')
  })

  it('用户取消「记住密码」但保险箱仍有旧口令:输入账号也不再自动回填或重新勾选', async () => {
    await saveRememberedPasswordForAccount('opted-out-account', 'Old-secret')
    saveAutoLogin(true)
    saveRememberPasswordPreference(false)
    const host = renderForm()
    const accountInput = host.querySelector<HTMLInputElement>('#login-form-account')
    const passwordInput = host.querySelector<HTMLInputElement>('#login-form-password')
    typeInto(accountInput as HTMLInputElement, 'opted-out-account')
    await React.act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 150))
    })
    expect(passwordInput?.value).toBe('')
    const saveBox = host.querySelector('[data-testid="save-password-checkbox-box"]')
    expect(saveBox?.getAttribute('aria-checked')).toBe('false')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
