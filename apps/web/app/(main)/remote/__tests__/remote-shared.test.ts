// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  DEVICE_ID_KEY,
  GAME_KEY_MAP,
  QUALITY_PRESETS,
  TOUCH_MODE_OPTIONS,
  base64ToBytes,
  bytesToBase64,
  deviceIdentity,
  friendlyError,
  wsBaseUrl,
} from '../remote-shared'

afterEach(() => {
  vi.unstubAllEnvs()
  window.localStorage.clear()
  ;(window as unknown as { happyDOM?: { setURL: (url: string) => void } }).happyDOM?.setURL(
    'http://localhost:3000/',
  )
})

describe('friendlyError', () => {
  it('空错误给可读兜底', () => {
    expect(friendlyError(undefined)).toBe('连接失败，请稍后重试')
    expect(friendlyError('   ')).toBe('连接失败，请稍后重试')
  })

  it.each([
    'Internal Server Error',
    'Bad Gateway',
    'Service Unavailable',
    'Gateway Timeout',
    'Failed to fetch',
    'Network Error',
    'Error: Internal Server Error',
    'error: failed to fetch',
  ])('服务端英文原文 %s 不直接甩给用户', (raw) => {
    expect(friendlyError(new Error(raw))).toBe('服务暂时不可用，正在自动重试…')
  })

  it('普通业务错误原样保留并截断到 120 字', () => {
    expect(friendlyError(new Error('设备未上线'))).toBe('设备未上线')
    const long = 'x'.repeat(200)
    expect(friendlyError(long)).toBe(`${'x'.repeat(120)}…`)
  })
})

describe('wsBaseUrl', () => {
  it('环境变量 http(s) 基址转成 ws(s)', () => {
    vi.stubEnv('NEXT_PUBLIC_WS_BASE_URL', 'https://api.example.com/')
    expect(wsBaseUrl()).toBe('wss://api.example.com')
    vi.stubEnv('NEXT_PUBLIC_WS_BASE_URL', 'http://api.example.com/')
    expect(wsBaseUrl()).toBe('ws://api.example.com')
  })

  it('生产同域沿用当前 host，开发 3000 端口直连 8080', () => {
    const happy = (window as unknown as { happyDOM: { setURL: (url: string) => void } }).happyDOM
    happy.setURL('https://aizhs.top/remote')
    expect(wsBaseUrl()).toBe('wss://aizhs.top')
    happy.setURL('http://localhost:3000/remote')
    expect(wsBaseUrl()).toBe('ws://localhost:8080')
  })
})

describe('base64 编解码', () => {
  it('空字节与普通字节往返一致', () => {
    expect(bytesToBase64(new Uint8Array())).toBe('')
    expect(base64ToBytes('')).toEqual(new Uint8Array())
    const bytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255])
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
  })

  it('跨 0x8000 分块的大数组不爆栈且内容一致', () => {
    const bytes = new Uint8Array(0x8000 * 2 + 17)
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = i % 251
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
  })
})

describe('deviceIdentity', () => {
  it('同一台机器重复调用复用同一个 deviceId', () => {
    const first = deviceIdentity()
    const second = deviceIdentity()
    expect(first.id).toBeTruthy()
    expect(second.id).toBe(first.id)
    expect(window.localStorage.getItem(DEVICE_ID_KEY)).toBe(first.id)
  })

  it('localStorage 里已有身份时不再生成新 id', () => {
    window.localStorage.setItem(DEVICE_ID_KEY, 'fixed-device-id')
    expect(deviceIdentity().id).toBe('fixed-device-id')
  })
})

describe('画质档位与游戏键位', () => {
  it('四档画质按流畅到原画递增，原画宽度交由被控端决定', () => {
    expect(Object.keys(QUALITY_PRESETS)).toEqual(['smooth', 'hd', 'uhd', 'origin'])
    expect(QUALITY_PRESETS.smooth.bitrateMbps).toBeLessThan(QUALITY_PRESETS.hd.bitrateMbps)
    expect(QUALITY_PRESETS.hd.bitrateMbps).toBeLessThan(QUALITY_PRESETS.uhd.bitrateMbps)
    expect(QUALITY_PRESETS.uhd.bitrateMbps).toBeLessThan(QUALITY_PRESETS.origin.bitrateMbps)
    expect(QUALITY_PRESETS.origin.width).toBe(0)
    for (const preset of Object.values(QUALITY_PRESETS)) {
      expect(preset.fps).toBe(60)
    }
  })

  it('游戏模式只映射 WASD 四键', () => {
    expect(GAME_KEY_MAP).toEqual({
      KeyW: 'ArrowUp',
      KeyA: 'ArrowLeft',
      KeyS: 'ArrowDown',
      KeyD: 'ArrowRight',
    })
  })

  it('手机两处入口共用同一套鼠标操作文案，不再出现「屏幕触控/鼠标指针」旧叫法', () => {
    expect(TOUCH_MODE_OPTIONS.map((o) => o.value)).toEqual(['direct', 'trackpad', 'vpointer'])
    expect(TOUCH_MODE_OPTIONS.map((o) => o.label)).toEqual(['触控', '触控板', '虚拟鼠标'])
    expect(new Set(TOUCH_MODE_OPTIONS.map((o) => o.label)).size).toBe(3)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
