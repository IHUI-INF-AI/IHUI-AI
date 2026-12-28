// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 远程控制台共享契约:阶段/设备/画质/监视器类型,画质档位与纯工具函数。
// 从 remote/page.tsx 抽出,供页面、设备选择器与后续拆出的面板共用。

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import type { RemotePowerDeviceView } from '@ihui/shared/constants/remote-power'
import { isFastDirectWindow } from '@/lib/direct-route'

export type Phase = 'idle' | 'connecting' | 'waiting' | 'streaming' | 'error'

export interface RemoteStats {
  fps: number
  kbps: number
  width: number
  height: number
}

export interface HostStatus {
  connected: boolean
  sessionActive: boolean
  framesSent: number
  bytesSent: number
  lastError?: string | null
}

/** 控制端拉回来的设备画像（含远程电源字段），类型单一真相源在 @ihui/shared/constants/remote-power。 */
export type OnlineDevice = RemotePowerDeviceView
/** 离线设备与在线设备共用同一服务端画像（RP-64 起不再用本地 localStorage 缓存 MAC）。 */
export type KnownDevice = RemotePowerDeviceView

/** 画质档位：控制端只选一档，具体 fps/码率/编码宽度随 start 传给被控端。 */
export type QualityKey = 'smooth' | 'hd' | 'uhd' | 'origin' | 'custom'

interface QualityPreset {
  label: string
  labelKey: string
  fps: number
  bitrateMbps: number
  width: number
  hint: string
  hintKey: string
}

export const QUALITY_PRESETS: Record<Exclude<QualityKey, 'custom'>, QualityPreset> = {
  // 2026-12-13 生产实测：公网经 Cloudflare Tunnel 的 WS 单连接实际吞吐约 0.7~1.2Mbps，
  // 旧默认「超清 20Mbps / 原画 1440p」实测只有 1fps，用户看到的是冻屏。默认改走
  // 960x540/1.2Mbps（同一台 2560x1440 被控端实测 25.9fps、1.04Mbps），局域网再手动升档。
  smooth: {
    label: '流畅',
    labelKey: 'qualitySmooth',
    fps: 30,
    bitrateMbps: 1.2,
    width: 960,
    hint: '弱网 / 手机流量',
    hintKey: 'qualitySmoothHint',
  },
  hd: {
    label: '高清',
    labelKey: 'qualityHd',
    fps: 30,
    bitrateMbps: 3,
    width: 1280,
    hint: '日常办公',
    hintKey: 'qualityHdHint',
  },
  uhd: {
    label: '超清',
    labelKey: 'qualityUhd',
    fps: 30,
    bitrateMbps: 8,
    width: 1920,
    hint: '局域网 / 看代码',
    hintKey: 'qualityUhdHint',
  },
  origin: {
    label: '原画',
    labelKey: 'qualityOrigin',
    fps: 60,
    bitrateMbps: 30,
    width: 0,
    hint: '局域网 / 大屏',
    hintKey: 'qualityOriginHint',
  },
}

export interface MonitorInfo {
  index: number
  width: number
  height: number
  left: number
  top: number
}

/** 手机端鼠标操作方式：触控直点 / 触控板推指针 / 虚拟鼠标。 */
export type TouchMode = 'direct' | 'trackpad' | 'vpointer'

/** 两处入口（PC 底栏、手机悬浮面板）共用同一套文案，避免同一功能两种叫法。 */
export const TOUCH_MODE_OPTIONS: ReadonlyArray<{
  value: TouchMode
  label: string
  labelKey: string
}> = [
  { value: 'direct', label: '触控', labelKey: 'touchDirect' },
  { value: 'trackpad', label: '触控板', labelKey: 'touchTrackpad' },
  { value: 'vpointer', label: '虚拟鼠标', labelKey: 'touchVpointer' },
]

export const DEVICE_ID_KEY = 'ihui.remote.deviceId'

/**
 * 服务端 5xx 的英文原文（Internal Server Error / Bad Gateway…）不能直接甩给用户
 * ——2026-12-10 真机上就出现过页面上孤零零一行 "Internal Server Error"。
 * 连不上时人只需要知道「现在连不上，等会儿自动重试」。
 */
export interface RemoteDownloadSink {
  name: string
  writable: {
    write(data: Uint8Array): Promise<void>
    close(): Promise<void>
    abort(): Promise<void>
  }
}

export interface RemoteUploadAckState {
  id: string
  bytes: number
  offset?: number
}

export function friendlyError(raw: unknown): string {
  const text = toFriendlyOr(raw, '操作失败，请稍后重试')
  const t = text.trim()
  if (!t) return '连接失败，请稍后重试'
  if (
    /^(internal server error|bad gateway|service unavailable|gateway time-?out|failed to fetch|network error)$/i.test(
      t,
    ) ||
    /^error:\s*(internal server error|bad gateway|service unavailable|failed to fetch)$/i.test(t)
  ) {
    return '服务暂时不可用，正在自动重试…'
  }
  return t.length > 120 ? `${t.slice(0, 120)}…` : t
}

// 游戏键位：开启后 WASD 转成方向键，老游戏/模拟器里直接能走位
export const GAME_KEY_MAP: Record<string, string> = {
  KeyW: 'ArrowUp',
  KeyA: 'ArrowLeft',
  KeyS: 'ArrowDown',
  KeyD: 'ArrowRight',
}

/**
 * 本机设备身份：deviceId 落 localStorage 持久化，同一台电脑每次上线都是同一个身份，
 * 控制端列表里不会出现一串"新设备"。名字用平台 + 屏幕分辨率，够人认出来是哪台。
 */
export function deviceIdentity() {
  let id = ''
  try {
    id = window.localStorage.getItem(DEVICE_ID_KEY) ?? ''
    if (!id) {
      id = window.crypto?.randomUUID?.() ?? `dev-${Date.now()}`
      window.localStorage.setItem(DEVICE_ID_KEY, id)
    }
  } catch {
    id = `dev-${Date.now()}`
  }
  const platform = navigator.platform || 'windows'
  return {
    id,
    name: `${platform.includes('Win') ? 'Windows' : platform} 桌面`,
    platform: platform.includes('Win') ? 'windows' : platform.toLowerCase(),
    width: window.screen?.width ?? 0,
    height: window.screen?.height ?? 0,
  }
}

export function wsBaseUrl(): string {
  const { protocol, hostname, port, host } = window.location
  const scheme = protocol === 'https:' ? 'wss' : 'ws'
  // 2026-12-18:页面位于 IPv6 直连入口时,远程控制信令也必须同源直连(不走 Cloudflare 的 api 子域)
  if (isFastDirectWindow()) return `${scheme}://${host}`
  const explicit = process.env.NEXT_PUBLIC_WS_BASE_URL
  // 环境里配的是 http(s) 基址，WebSocket 只认 ws/wss —— 原样用会直接抛
  // "URL scheme not supported"（Rust 侧）或构造失败（浏览器侧）。
  if (explicit) {
    return explicit
      .replace(/\/$/, '')
      .replace(/^http:/, 'ws:')
      .replace(/^https:/, 'wss:')
  }
  // 开发态 Next 跑 3000、API 跑 8080，直连 API；生产同域走当前 host。
  if (port === '3000') return `${scheme}://${hostname}:8080`
  return `${scheme}://${host}`
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** 上传分块要转 base64：切片后逐块转，避免 String.fromCharCode 一次吃几十万参数爆栈。 */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const step = 0x8000
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step))
  }
  return btoa(binary)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
