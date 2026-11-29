// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * F-474:Coze SSE 代理必须有超时,并且客户端断开时 abort 上游。
 * 端到端需要 hijack + 假上游,这里锁住关键结构(与 F-428 同口径的结构断言)。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'

const src = readFileSync(fileURLToPath(new URL('../src/routes/chat.ts', import.meta.url)), 'utf-8')

function streamBlock(): string {
  const at = src.indexOf("server.post('/agent/stream'")
  expect(at).toBeGreaterThan(-1)
  const end = src.indexOf("server.post('/conversations/:id/share'", at)
  expect(end).toBeGreaterThan(at)
  return src.slice(at, end)
}

describe('F-474 Agent SSE 超时与断连取消', () => {
  it('客户端 close 时 abort 上游,并在收尾移除监听', () => {
    const body = streamBlock()
    expect(body).toContain("request.raw.on('close', onClose)")
    expect(body).toContain('controller.abort()')
    expect(body).toContain('signal: controller.signal')
    expect(body).toContain("request.raw.removeListener('close', onClose)")
  })

  it('5 分钟兜底超时会清理,不泄漏定时器', () => {
    const body = streamBlock()
    expect(body).toContain(
      'const timeoutGuard = setTimeout(() => controller.abort(), 5 * 60 * 1000)',
    )
    expect(body).toContain('clearTimeout(timeoutGuard)')
  })

  it('上游流读取在 finally 内收尾,异常也不留半开连接', () => {
    const body = streamBlock()
    expect(body).toContain('} finally {')
    expect(body).toContain('reply.raw.end()')
  })
})
