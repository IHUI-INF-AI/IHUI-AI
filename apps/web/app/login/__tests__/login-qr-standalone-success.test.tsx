import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'

const h = vi.hoisted(() => ({
  replace: vi.fn(),
  requestChoice: vi.fn(),
  captured: { onAppQrSuccess: undefined as (() => void) | undefined },
  authState: { user: null as { roleId?: number } | null },
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: h.replace }) }))
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('@ihui/ui-react', () => ({
  QrTab: ({
    QrComponent,
  }: {
    QrComponent: (p: { platform: string; refreshKey: number }) => unknown
  }) => QrComponent({ platform: 'app', refreshKey: 0 }),
}))
vi.mock('@/components/login/LoginFormContent', () => ({
  QR_PLATFORMS: [{ key: 'app' }, { key: 'wechat' }],
}))
vi.mock('@/components/login/QrCodeLogin', () => ({
  QrCodeLogin: (props: { onAppQrSuccess?: () => void }) => {
    h.captured.onAppQrSuccess = props.onAppQrSuccess
    return null
  },
}))
vi.mock('@/components/login/WallboardChoiceDialog', () => ({
  requestWallboardChoice: h.requestChoice,
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: { getState: () => h.authState },
}))

import LoginQrPanel from '../LoginQrPanel'

beforeEach(() => {
  window.history.replaceState({}, '', '/login?method=qr&platform=app')
  h.replace.mockReset()
  h.requestChoice.mockReset()
  h.captured.onAppQrSuccess = undefined
  h.authState.user = null
})

afterEach(() => cleanup())

function renderAndTrigger(redirect: string | null = null) {
  render(<LoginQrPanel platform="app" refreshKey={0} embed={false} redirect={redirect} />)
  expect(h.captured.onAppQrSuccess).toBeTypeOf('function')
  h.captured.onAppQrSuccess?.()
}

describe('独立登录页 App 扫码成功收尾', () => {
  it('普通用户扫码成功 → 跳回首页,不停在登录页', () => {
    renderAndTrigger()
    expect(h.replace).toHaveBeenCalledWith('/')
  })

  it('管理员扫码成功 → 弹出大屏选择(先不用回落首页)', () => {
    h.authState.user = { roleId: 1 }
    renderAndTrigger()
    expect(h.requestChoice).toHaveBeenCalledWith('/admin/monitor/panels?view=wallboard', {
      stayFallback: '/',
    })
    expect(h.replace).not.toHaveBeenCalled()
  })

  it('带站内 redirect 参数 → 登录后回到指定站内页', () => {
    renderAndTrigger('/chat/history?tab=recent')
    expect(h.replace).toHaveBeenCalledWith('/chat/history?tab=recent')
  })

  it('带外站 redirect 参数 → 安全判据回落站内首页', () => {
    renderAndTrigger('https://evil.example/phish')
    expect(h.replace).toHaveBeenCalledWith('/')
  })
})
