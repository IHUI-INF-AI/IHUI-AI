// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 503 分支日志限流回归(2026-12-15)。
 *
 * 事故:GitHub 对 5xx 无限重投,1.1 次/秒持续数小时 ⇒ 每请求一条 warn ⇒ 日志 3 小时 228MB
 * ⇒ 写盘压力压死事件循环 ⇒ 除 /api/health 外全超时(APK 检查更新直接失效)。
 *
 * 本测只钉两件事,状态码语义一个字不动:
 *   1) secret 未配置时,**每一次**都必须 503(绝不因为日志限流而放行);
 *   2) 连打多次,警告日志被压到 ≤1 条(否则洪水照旧写爆磁盘)。
 * 断言用「≤1」而非「恰等 1」:模块级计数器在测试进程内共享,不假设初始相位。
 */
import { describe, it, expect } from 'vitest'
import Fastify from 'fastify'

import githubAppRoutes, { WEBHOOK_PATH } from '../src/routes/github-app'

const BASE = '/api/github-app'

function buildAppWithLogSink(lines: string[]) {
  const server = Fastify({
    logger: {
      level: 'warn',
      stream: { write: (s: string) => void lines.push(s) },
    },
  })
  void server.register(githubAppRoutes, {
    prefix: BASE,
    transport: async () => ({ status: 200, body: {} }),
    textModel: null,
    webhookSecret: null, // 故意不配 —— 事故现场就是这个状态
    deduper: undefined,
    store: null,
  })
  return server
}

describe('github-app webhook 503 分支日志限流', () => {
  it('连打 6 次:每次仍 503,但 warn 日志被压到 ≤1 条', async () => {
    const lines: string[] = []
    const server = buildAppWithLogSink(lines)
    await server.ready()
    try {
      for (let i = 0; i < 6; i++) {
        const res = await server.inject({
          method: 'POST',
          url: `${BASE}${WEBHOOK_PATH}`,
          headers: { 'content-type': 'application/json', 'x-github-event': 'pull_request' },
          payload: JSON.stringify({ action: 'opened' }),
        })
        expect(res.statusCode).toBe(503)
        expect(res.body).toContain('webhook secret 未配置')
      }
      const warns = lines.filter((l) => l.includes('webhook secret 未配置'))
      expect(warns.length).toBeLessThanOrEqual(1)
    } finally {
      await server.close()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
