// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 本机自有服务白名单判据（2026-12-05）。
 *
 * 这层是 relay SSRF 守卫的**唯一**豁免入口：放宽只放宽「本进程自己 spawn 并握手成功」的
 * 那个 origin，其余回环目标仍由 ssrf-guard 恒拦。用例要钉住的正是这条边界。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

async function fresh() {
  vi.resetModules()
  return await import('../loopback-self-service-allowlist.js')
}

describe('loopback self-service allowlist', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('未注册的一律不放行', async () => {
    const m = await fresh()
    expect(m.isLoopbackSelfService('http://127.0.0.1:12345/v1/chat/completions')).toBe(false)
  })

  it('注册后同 origin 的任何路径都放行', async () => {
    const m = await fresh()
    expect(m.registerLoopbackSelfService('http://127.0.0.1:43210')).toBe(true)
    expect(m.isLoopbackSelfService('http://127.0.0.1:43210/v1/chat/completions')).toBe(true)
    expect(m.isLoopbackSelfService('http://127.0.0.1:43210/healthz')).toBe(true)
    expect(m.isLoopbackSelfService('http://127.0.0.1:43210')).toBe(true)
  })

  it('端口必须精确：同主机换端口不放行', async () => {
    const m = await fresh()
    m.registerLoopbackSelfService('http://127.0.0.1:43211')
    expect(m.isLoopbackSelfService('http://127.0.0.1:43212/v1/chat/completions')).toBe(false)
    expect(m.isLoopbackSelfService('http://127.0.0.1')).toBe(false)
  })

  it('协议必须一致：http 注册不覆盖 https', async () => {
    const m = await fresh()
    m.registerLoopbackSelfService('http://127.0.0.1:43213')
    expect(m.isLoopbackSelfService('https://127.0.0.1:43213/v1')).toBe(false)
  })

  it('非回环主机拒绝注册（防止把白名单当通用放行用）', async () => {
    const m = await fresh()
    expect(m.registerLoopbackSelfService('http://10.0.0.8:8080')).toBe(false)
    expect(m.registerLoopbackSelfService('http://example.com')).toBe(false)
    expect(m.isLoopbackSelfService('http://example.com/')).toBe(false)
  })

  it('非 http(s) 协议拒绝注册', async () => {
    const m = await fresh()
    expect(m.registerLoopbackSelfService('file:///etc/passwd')).toBe(false)
    expect(m.registerLoopbackSelfService('ws://127.0.0.1:9000')).toBe(false)
  })

  it('非法 URL 与空串一律判否（判不出就多拦一次）', async () => {
    const m = await fresh()
    m.registerLoopbackSelfService('http://127.0.0.1:43214')
    expect(m.isLoopbackSelfService('')).toBe(false)
    expect(m.isLoopbackSelfService('not-a-url')).toBe(false)
    expect(m.isLoopbackSelfService('/relative/path')).toBe(false)
  })

  it('::1 与 localhost 同样是合法回环目标', async () => {
    const m = await fresh()
    expect(m.registerLoopbackSelfService('http://[::1]:43215')).toBe(true)
    expect(m.isLoopbackSelfService('http://[::1]:43215/v1')).toBe(true)
    expect(m.registerLoopbackSelfService('http://localhost:43216')).toBe(true)
    expect(m.isLoopbackSelfService('http://localhost:43216/v1')).toBe(true)
  })

  it('注册表只读快照能反映已登记项', async () => {
    const m = await fresh()
    m.registerLoopbackSelfService('http://127.0.0.1:43217')
    expect(m.listLoopbackSelfServices()).toContain('http://127.0.0.1:43217')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
