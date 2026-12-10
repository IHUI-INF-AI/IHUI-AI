// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * NativeBridgeBanner(2026-11-27 dev 壳误报收口；2026-12-10 改为项目统一弹窗)
 *
 * 三态锁定：① dev 壳(8801)不握手、不弹提示、桌面入口禁用；② 浏览器里不弹提示；
 * ③ 远程窗口握手失败仍照旧弹提示并整体禁用 —— 生产旧壳告警不能被本次修改削弱。
 * 提示出口已统一为 `@/components/common` 的 toast，不再自绘顶部横幅。
 */

import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const hoisted = vi.hoisted(() => ({
  isTauri: true,
  isLocalDev: false,
  handshake: vi.fn(),
  toastWarning: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('@/lib/api-base-url', () => ({
  isTauriRuntime: () => hoisted.isTauri,
  isLocalWebDevOrigin: () => hoisted.isLocalDev,
}))

vi.mock('@/lib/native-bridge-handshake', () => ({
  NATIVE_BRIDGE_PROTOCOL_VERSION: 1,
  runNativeBridgeHandshake: (...args: unknown[]) => hoisted.handshake(...args),
}))

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))

vi.mock('@/components/common', () => ({
  toast: {
    success: vi.fn(),
    error: hoisted.toastError,
    warning: hoisted.toastWarning,
    info: vi.fn(),
    message: vi.fn(),
    dismiss: vi.fn(),
    loading: vi.fn(),
    promise: vi.fn(),
    custom: vi.fn(),
  },
}))

import {
  isNativeBridgeFeaturesEnabled,
  setNativeBridgeFeaturesEnabled,
} from '@/lib/native-bridge-state'

import { NativeBridgeBanner } from '../native-bridge-banner'

beforeEach(() => {
  hoisted.isTauri = true
  hoisted.isLocalDev = false
  hoisted.handshake.mockReset()
  hoisted.toastWarning.mockReset()
  hoisted.toastError.mockReset()
  setNativeBridgeFeaturesEnabled(true)
})

afterEach(() => {
  cleanup()
})

describe('NativeBridgeBanner', () => {
  it('dev 壳(8801):不握手、不弹提示,桌面入口保持禁用', async () => {
    hoisted.isLocalDev = true
    render(<NativeBridgeBanner />)
    await waitFor(() => expect(isNativeBridgeFeaturesEnabled()).toBe(false))
    expect(hoisted.handshake).not.toHaveBeenCalled()
    expect(hoisted.toastWarning).not.toHaveBeenCalled()
    expect(hoisted.toastError).not.toHaveBeenCalled()
  })

  it('浏览器(非 Tauri):不弹提示,也不改桌面入口开关', async () => {
    hoisted.isTauri = false
    render(<NativeBridgeBanner />)
    await new Promise((r) => setTimeout(r, 20))
    expect(hoisted.toastWarning).not.toHaveBeenCalled()
    expect(hoisted.toastError).not.toHaveBeenCalled()
    expect(isNativeBridgeFeaturesEnabled()).toBe(true)
  })

  it('远程窗口缺命令:只说人话、不点名命令/版本,桌面入口保持可用(降级)', async () => {
    hoisted.handshake.mockResolvedValue({
      ok: true,
      degraded: true,
      reason: 'command-mismatch',
      nativeVersion: '1.28.5',
      missing: ['remote_transport_connect'],
      extra: [],
      available: ['get_native_bridge_manifest'],
      detail: 'missing=remote_transport_connect',
    })
    render(<NativeBridgeBanner />)
    await waitFor(() => expect(hoisted.toastWarning).toHaveBeenCalledTimes(1))
    const message = hoisted.toastWarning.mock.calls[0][0] as string
    const extra = hoisted.toastWarning.mock.calls[0][1] as { description?: string } | undefined
    const rendered = `${message} ${extra?.description ?? ''}`
    expect(message).toContain('正在准备中')
    expect(rendered).not.toContain('remote_transport_connect')
    expect(rendered).not.toContain('1.28.5')
    expect(isNativeBridgeFeaturesEnabled()).toBe(true)
  })

  it('桥整体不可用:只说人话,不暴露协议号/命令名', async () => {
    hoisted.handshake.mockResolvedValue({
      ok: false,
      reason: 'invoke-failed',
      nativeVersion: '1.28.5',
      missing: [],
      extra: [],
      available: [],
      detail: 'Command get_native_bridge_manifest not allowed by ACL',
    })
    render(<NativeBridgeBanner />)
    await waitFor(() => expect(hoisted.toastError).toHaveBeenCalledTimes(1))
    const message = hoisted.toastError.mock.calls[0][0] as string
    expect(message).toContain('暂时不可用')
    expect(message).not.toContain('ACL')
    expect(message).not.toContain('get_native_bridge_manifest')
    expect(isNativeBridgeFeaturesEnabled()).toBe(false)
  })

  it('远程窗口握手通过:不弹提示,桌面入口保持启用', async () => {
    hoisted.handshake.mockResolvedValue({
      ok: true,
      nativeVersion: '0.1.97',
      missing: [],
      extra: [],
    })
    render(<NativeBridgeBanner />)
    await waitFor(() => expect(hoisted.handshake).toHaveBeenCalledTimes(1))
    expect(hoisted.toastWarning).not.toHaveBeenCalled()
    expect(hoisted.toastError).not.toHaveBeenCalled()
    expect(isNativeBridgeFeaturesEnabled()).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌​‌‍‌​‌‌‌‍​‌​‌​‌‌​‍‌‌​​‌‌‌​‍‍​‌‌​​‌​‍​​​​‌‍​‌​‌‌​⁠
