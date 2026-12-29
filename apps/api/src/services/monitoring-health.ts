// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 监控服务健康探活的单一真相源(2026-12-27)。
 * 供 /admin/monitor/services 与大屏服务矩阵直连兜底共用,口径只保留一份。
 */
import { sql } from 'drizzle-orm'
import { db } from '../db/index.js'

export interface MonitorServiceHealthItem {
  name: string
  status: string
  latency: number | null
}

export async function collectServiceHealth(srv: {
  redis: { ping: () => Promise<unknown> }
}): Promise<MonitorServiceHealthItem[]> {
  // latency:null = 未测到(不是 0ms)。api/web/ai-service 是"当前进程存活"的自报状态,
  // 没做过延迟测量 ⇒ 旧实现写 0,前端会把它显示成"0ms"(假读数)。
  const services: MonitorServiceHealthItem[] = []
  services.push({ name: 'api', status: 'running', latency: null })
  services.push({ name: 'web', status: 'running', latency: null })
  services.push({ name: 'ai-service', status: 'running', latency: null })
  // postgres:SELECT 1 检查连通性
  try {
    const start = Date.now()
    await db.execute(sql`SELECT 1`)
    services.push({ name: 'postgres', status: 'healthy', latency: Date.now() - start })
  } catch {
    services.push({ name: 'postgres', status: 'unhealthy', latency: null })
  }
  // redis:尝试 ping(若插件未注册则 ping 调用抛异常,捕获后标记 unhealthy)
  try {
    const start = Date.now()
    await srv.redis.ping()
    services.push({ name: 'redis', status: 'healthy', latency: Date.now() - start })
  } catch {
    services.push({ name: 'redis', status: 'unhealthy', latency: null })
  }
  return services
}
