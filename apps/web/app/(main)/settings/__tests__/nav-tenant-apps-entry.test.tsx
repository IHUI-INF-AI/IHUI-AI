// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * 设置中心侧栏「企业应用凭据」入口显隐测试:
 * 与设置总览同一套可见性谓词,管理员可见、普通成员隐藏、租户角色未加载时保守隐藏。
 */
const authUserRef = vi.hoisted(() => ({ current: { roleId: 0 } as { roleId?: number } }))
const rolesRef = vi.hoisted(() => ({ current: [] as string[] }))
const loadedRef = vi.hoisted(() => ({ current: true }))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { user?: { roleId?: number } }) => unknown) =>
    sel({ user: authUserRef.current }),
}))
vi.mock('@/hooks/use-my-tenant-roles', () => ({
  useMyTenantRoles: () => ({ roles: rolesRef.current, loaded: loadedRef.current }),
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/settings/llm',
}))
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))
vi.mock('lucide-react', () => {
  const base: Record<PropertyKey, unknown> = { __esModule: true }
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop]
      if (typeof prop === 'symbol' || prop === 'then' || prop === 'default') return undefined
      return () => null
    },
    has() {
      return true
    },
  })
})
vi.mock('@/components/layout', () => ({
  CategoryShell: ({
    navGroups,
  }: {
    navGroups: Array<{ items: Array<{ href: string; label: string }> }>
  }) => (
    <nav>
      {navGroups
        .flatMap((group) => group.items)
        .map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
    </nav>
  ),
}))

import SettingsLayout from '../layout'

function renderLayout() {
  return render(
    <SettingsLayout>
      <div>content</div>
    </SettingsLayout>,
  )
}

beforeEach(() => {
  cleanup()
  authUserRef.current = { roleId: 0 }
  rolesRef.current = []
  loadedRef.current = true
})

afterEach(() => {
  cleanup()
})

describe('设置中心侧栏「企业应用凭据」入口显隐', () => {
  it('平台管理员(roleId >= 1)侧栏出现入口', () => {
    authUserRef.current = { roleId: 1 }
    renderLayout()
    expect(document.querySelector('a[href="/settings/tenant-apps"]')).toBeTruthy()
  })

  it('普通用户仅为 member → 侧栏不出现入口', () => {
    authUserRef.current = { roleId: 0 }
    rolesRef.current = ['member']
    renderLayout()
    expect(document.querySelector('a[href="/settings/tenant-apps"]')).toBeNull()
  })

  it('非平台管理员但担任租户 admin → 侧栏出现入口', () => {
    authUserRef.current = { roleId: 0 }
    rolesRef.current = ['admin']
    renderLayout()
    expect(document.querySelector('a[href="/settings/tenant-apps"]')).toBeTruthy()
  })

  it('租户角色尚未加载完成 → 保守隐藏入口', () => {
    authUserRef.current = { roleId: 0 }
    loadedRef.current = false
    rolesRef.current = undefined as unknown as string[]
    renderLayout()
    expect(document.querySelector('a[href="/settings/tenant-apps"]')).toBeNull()
  })

  it('原有设置项不受影响', () => {
    authUserRef.current = { roleId: 1 }
    renderLayout()
    expect(document.querySelector('a[href="/settings/llm"]')).toBeTruthy()
  })
})