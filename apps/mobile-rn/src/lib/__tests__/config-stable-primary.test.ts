// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍‌​‌​‌​‌‍‍‌​​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​‌‌‌​‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主入口必须稳定可回落:即使构建环境把 EXPO_PUBLIC_API_BASE_URL 钉到 fast，
 * 运行时主基址也必须归一为 www 主入口，fast 只作为直连加速候选交给 direct-transport。
 * 否则国内 DNS 把 fast 解析到不可达的 Cloudflare IP 时，RN 没有任何回落路径（30s 超时）。
 */
import { describe, it, expect, vi, afterEach } from 'vitest'

const ENV_KEYS = [
  'EXPO_PUBLIC_API_BASE_URL',
  'EXPO_PUBLIC_API_DIRECT_BASE_URL',
  'EXPO_PUBLIC_WEB_DIRECT_BASE_URL',
  'EXPO_PUBLIC_WS_BASE_URL',
  'EXPO_PUBLIC_WEB_URL',
] as const

const ORIGINAL_ENV = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]))

async function loadConfig(env: Partial<Record<(typeof ENV_KEYS)[number], string>>) {
  vi.resetModules()
  for (const key of ENV_KEYS) {
    const value = env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  return import('../config')
}

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = ORIGINAL_ENV[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  vi.resetModules()
})

describe('config 稳定主入口', () => {
  it('主基址钉到 fast 时，API/WS/Web 归一为 www，直连候选仍为 fast', async () => {
    const cfg = await loadConfig({
      EXPO_PUBLIC_API_BASE_URL: 'https://fast.aizhs.top:8443',
      EXPO_PUBLIC_API_DIRECT_BASE_URL: 'https://fast.aizhs.top:8443',
      EXPO_PUBLIC_WEB_DIRECT_BASE_URL: 'https://fast.aizhs.top:8443',
      EXPO_PUBLIC_WS_BASE_URL: 'https://fast.aizhs.top:8443',
      EXPO_PUBLIC_WEB_URL: 'https://fast.aizhs.top:8443',
    })
    expect(cfg.API_BASE_URL).toBe('https://www.aizhs.top')
    expect(cfg.WS_BASE_URL).toBe('https://www.aizhs.top')
    expect(cfg.WEB_BASE_URL).toBe('https://www.aizhs.top')
    expect(cfg.DIRECT_API_BASE_URL).toBe('https://fast.aizhs.top:8443')
    expect(cfg.DIRECT_WEB_BASE_URL).toBe('https://fast.aizhs.top:8443')
  })

  it('主基址已是 www 时保持原值，并可显式关闭直连候选', async () => {
    const cfg = await loadConfig({
      EXPO_PUBLIC_API_BASE_URL: 'https://www.aizhs.top',
      EXPO_PUBLIC_API_DIRECT_BASE_URL: 'off',
      EXPO_PUBLIC_WEB_DIRECT_BASE_URL: 'off',
      EXPO_PUBLIC_WS_BASE_URL: undefined,
      EXPO_PUBLIC_WEB_URL: undefined,
    })
    expect(cfg.API_BASE_URL).toBe('https://www.aizhs.top')
    expect(cfg.WS_BASE_URL).toBe('https://www.aizhs.top')
    expect(cfg.DIRECT_API_BASE_URL).toBe('')
    expect(cfg.DIRECT_WEB_BASE_URL).toBe('')
  })
})
