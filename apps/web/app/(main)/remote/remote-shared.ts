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

export interface RemotePoint {
  x: number
  y: number
}

/** 画面按 object-fit: contain 绘制后的真实可见矩形（已扣掉四周黑边）。 */
export function fitRemoteContentRect(
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  videoWidth: number,
  videoHeight: number,
) {
  const boxWidth = Math.max(0, rect.width)
  const boxHeight = Math.max(0, rect.height)
  if (!videoWidth || !videoHeight || boxWidth <= 0 || boxHeight <= 0) {
    return {
      left: rect.left,
      top: rect.top,
      width: Math.max(1, boxWidth),
      height: Math.max(1, boxHeight),
    }
  }
  const scale = Math.min(boxWidth / videoWidth, boxHeight / videoHeight)
  const width = videoWidth * scale
  const height = videoHeight * scale
  return {
    left: rect.left + (boxWidth - width) / 2,
    top: rect.top + (boxHeight - height) / 2,
    width,
    height,
  }
}

/**
 * 把视口鼠标坐标换算成被控端 0~1 归一化坐标。
 * canvas/video 在窄屏会按 contain 出现上下或左右黑边，不能拿完整元素矩形归一化，
 * 否则点画面顶部会落到桌面中间，底部按钮也会点偏；落在黑边上的点夹到画面边缘。
 */
export function normalizeRemotePoint(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  videoWidth: number,
  videoHeight: number,
): RemotePoint {
  const box = fitRemoteContentRect(rect, videoWidth, videoHeight)
  return {
    x: Math.min(1, Math.max(0, (clientX - box.left) / box.width)),
    y: Math.min(1, Math.max(0, (clientY - box.top) / box.height)),
  }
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
  // 2026-12-29 李总明确要求远程控制必须是 60 帧：所有档位统一 60fps，差异只在
  // 码率和编码宽度（弱网/手机流量用低码率小画面，超清/看代码升清晰度；所有档位公网中继可用）。
  // 被控端 DXGI 抓屏 + NVENC 实测 960×402 每帧约 9.5ms，60fps 有充足余量。
  smooth: {
    label: '流畅',
    labelKey: 'qualitySmooth',
    fps: 60,
    bitrateMbps: 1.2,
    width: 960,
    hint: '弱网 / 手机流量',
    hintKey: 'qualitySmoothHint',
  },
  hd: {
    label: '高清',
    labelKey: 'qualityHd',
    fps: 60,
    bitrateMbps: 3,
    width: 1280,
    hint: '日常办公',
    hintKey: 'qualityHdHint',
  },
  uhd: {
    label: '超清',
    labelKey: 'qualityUhd',
    fps: 60,
    bitrateMbps: 8,
    width: 1920,
    hint: '1080P / 看代码',
    hintKey: 'qualityUhdHint',
  },
  origin: {
    label: '原画',
    labelKey: 'qualityOrigin',
    fps: 60,
    bitrateMbps: 30,
    width: 0,
    hint: '原始画质 / 大屏',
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

export type RemoteFmp4FragmentKind = 'init' | 'key' | 'delta'

interface RemoteBoxHeader {
  type: string
  size: number
  headerSize: number
}

function readRemoteBoxHeader(view: DataView, offset: number): RemoteBoxHeader | null {
  if (offset + 8 > view.byteLength) return null
  let size = view.getUint32(offset)
  let headerSize = 8
  if (size === 1) {
    if (offset + 16 > view.byteLength) return null
    const high = view.getUint32(offset + 8)
    const low = view.getUint32(offset + 12)
    if (high > 0x1fffff) return null
    size = high * 0x100000000 + low
    headerSize = 16
  } else if (size === 0) {
    size = view.byteLength - offset
  }
  if (size < headerSize || offset + size > view.byteLength) return null
  const type = String.fromCharCode(
    view.getUint8(offset + 4),
    view.getUint8(offset + 5),
    view.getUint8(offset + 6),
    view.getUint8(offset + 7),
  )
  return { type, size, headerSize }
}

/** 解析 trun 首个样本的同步标志；没有显式标志时退回 tfhd 的 default_sample_flags。 */
function trunFirstSampleIsSync(
  view: DataView,
  start: number,
  end: number,
  defaultFlags: number,
): boolean | null {
  if (start + 12 > end) return null
  const flags = view.getUint32(start) & 0xffffff
  let p = start + 4
  const sampleCount = view.getUint32(p)
  p += 4
  if (sampleCount <= 0) return null
  if (flags & 0x1) p += 4
  let firstFlags = defaultFlags
  if (flags & 0x4) {
    if (p + 4 > end) return null
    firstFlags = view.getUint32(p)
  } else if (flags & 0x400) {
    let sampleFlagsOffset = p
    if (flags & 0x100) sampleFlagsOffset += 4
    if (flags & 0x200) sampleFlagsOffset += 4
    if (sampleFlagsOffset + 4 > end) return null
    firstFlags = view.getUint32(sampleFlagsOffset)
  }
  return (firstFlags & 0x00010000) === 0
}

function tfhdDefaultFlags(view: DataView, start: number, end: number): number {
  if (start + 12 > end) return 0
  const flags = view.getUint32(start) & 0xffffff
  let p = start + 8
  if (flags & 0x1) p += 8
  if (flags & 0x2) p += 4
  if (flags & 0x8) p += 4
  if (flags & 0x10) p += 4
  if (flags & 0x20 && p + 4 <= end) return view.getUint32(p)
  return 0
}

function inspectRemoteTraf(view: DataView, start: number, end: number): boolean | null {
  let defaultFlags = 0
  const truns: Array<{ start: number; end: number }> = []
  let p = start
  while (p + 8 <= end) {
    const box = readRemoteBoxHeader(view, p)
    if (!box || p + box.size > end) break
    if (box.type === 'tfhd') {
      defaultFlags = tfhdDefaultFlags(view, p + box.headerSize, p + box.size)
    } else if (box.type === 'trun') {
      truns.push({ start: p + box.headerSize, end: p + box.size })
    }
    p += box.size
  }
  for (const trun of truns) {
    const sync = trunFirstSampleIsSync(view, trun.start, trun.end, defaultFlags)
    if (sync !== null) return sync
  }
  return null
}

function inspectRemoteMoof(view: DataView, start: number, end: number): RemoteFmp4FragmentKind {
  let p = start
  while (p + 8 <= end) {
    const box = readRemoteBoxHeader(view, p)
    if (!box || p + box.size > end) break
    if (box.type === 'traf') {
      const sync = inspectRemoteTraf(view, p + box.headerSize, p + box.size)
      if (sync !== null) return sync ? 'key' : 'delta'
    }
    p += box.size
  }
  return 'delta'
}

/**
 * 识别被控端 fMP4 分片类型：初始化段（ftyp/moov）、随机访问关键帧分片、普通 P 帧分片。
 * 手机 MSE 队列只能整段丢到下一个关键帧，不能把半截 GOP 的 P 帧硬塞给解码器。
 */
export function fmp4FragmentKind(buffer: ArrayBuffer): RemoteFmp4FragmentKind {
  const view = new DataView(buffer)
  let offset = 0
  while (offset + 8 <= view.byteLength) {
    const box = readRemoteBoxHeader(view, offset)
    if (!box) return 'delta'
    if (box.type === 'ftyp' || box.type === 'moov') return 'init'
    if (box.type === 'moof') {
      return inspectRemoteMoof(view, offset + box.headerSize, offset + box.size)
    }
    offset += box.size
  }
  return 'delta'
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
