// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Android 被控端桥接（2026-12-05）。
//
// 分工：换票、拼 WS 地址、设备身份这些"纯网络"的事留在 JS；屏幕采集/编码/推流/手势注入
// 全在原生（plugins/templates/remotehost/android）。未 prebuild 或非 Android 时
// supported=false，UI 直接隐藏入口，不会点了没反应。

import { NativeModules, Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { resolveNativeRemoteWsBase } from './direct-ws'
import { fetchApi } from '@ihui/api-client'

type NativeStatus = { running: boolean; text: string; accessibilityReady: boolean; autoHost?: boolean }

type NativeModule = {
  start(wsUrl: string, fps: number, bitrate: number): Promise<boolean>
  stop(): Promise<boolean>
  status(): Promise<NativeStatus>
  openAccessibilitySettings(): Promise<boolean>
  openBatterySettings(): Promise<boolean>
}

const native = (NativeModules as Record<string, NativeModule | undefined>).RemoteHost

export const remoteHostSupported = Platform.OS === 'android' && Boolean(native)

const DEVICE_KEY = 'ihui.remote.hostDeviceId'

async function hostDeviceId(): Promise<string> {
  try {
    const saved = await SecureStore.getItemAsync(DEVICE_KEY)
    if (saved) return saved
  } catch {
    // SecureStore 不可用时退回内存内的稳定值
  }
  const id = `and-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
  try {
    await SecureStore.setItemAsync(DEVICE_KEY, id)
  } catch {
    // 落不了盘就本次会话内复用
  }
  return id
}

function deviceLabel(): string {
  const d = Platform.constants as { Brand?: string; Model?: string } | undefined
  const brand = d?.Brand ? String(d.Brand) : 'Android'
  const model = d?.Model ? String(d.Model) : '手机'
  return `${brand} ${model}`
}

/** 换一张被控端连接票：优先向服务端换 30 天 host 票（原生层断网重连复用）；
 *  旧版服务端没有该接口时回退 5 分钟一次性 WS 票，保证旧环境仍可上线。 */
async function wsTicket(token: string): Promise<string | null> {
  try {
    // 2026-12-12 门 73：改走 @ihui/api-client。基址由 initApi() 的 setBaseUrl(API_BASE_URL)
    // 注册，Bearer 由 createInMemoryTokenStore 注册的 tokenProvider 注入（与本函数入参同源）。
    void token
    const hostBody = await fetchApi<{ wsToken?: string }>('/api/remote/host-ticket', {
      method: 'POST',
    })
    // 旧版/脱敏异常的 host 票会变成三字符占位符，连 WS 必报 4003；不是三段式 JWT 就回退旧票。
    const hostTicket = hostBody.success ? (hostBody.data?.wsToken ?? '') : ''
    if (hostTicket.split('.').length === 3 && hostTicket.length > 80) return hostTicket
    const body = await fetchApi<{ wsToken?: string }>('/ws/ticket', { method: 'POST' })
    return body.success ? (body.data?.wsToken ?? null) : null
  } catch {
    try {
      const fallback = await fetchApi<{ wsToken?: string }>('/ws/ticket', { method: 'POST' })
      return fallback.success ? (fallback.data?.wsToken ?? null) : null
    } catch {
      return null
    }
  }
}

/**
 * 让这台手机进入"可被接管"状态。
 * 返回 false 表示用户拒绝了屏幕录制授权（这是正常选择，UI 只提示，不报错）。
 */
export async function startHosting(
  token: string,
  options?: { fps?: number; bitrate?: number },
): Promise<boolean> {
  if (!native) return false
  const ticket = await wsTicket(token)
  if (!ticket) throw new Error('换票失败，检查登录态与网络')
  const deviceId = await hostDeviceId()
  const params = new URLSearchParams({
    role: 'host',
    token: ticket,
    deviceId,
    name: deviceLabel(),
    platform: Platform.OS,
  })
  const wsBase = resolveNativeRemoteWsBase().replace(/\/+$/, '').replace(/^http/i, 'ws')
  const wsUrl = `${wsBase}/ws/remote?${params.toString()}`
  return native.start(wsUrl, options?.fps ?? 60, options?.bitrate ?? 8_000_000)
}

export async function stopHosting(): Promise<void> {
  if (!native) return
  try {
    await native.stop()
  } catch {
    // 服务没起来时 stop 失败无所谓
  }
}

export async function hostingStatus(): Promise<NativeStatus> {
  if (!native) return { running: false, text: '', accessibilityReady: false, autoHost: false }
  try {
    return await native.status()
  } catch {
    return { running: false, text: '状态读取失败', accessibilityReady: false, autoHost: false }
  }
}

export async function openAccessibilitySettings(): Promise<void> {
  if (!native) return
  try {
    await native.openAccessibilitySettings()
  } catch {
    // 打不开设置页时静默：用户可手动去系统设置
  }
}

export async function openBatterySettings(): Promise<void> {
  if (!native) return
  try {
    await native.openBatterySettings()
  } catch {
    // 同上
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
