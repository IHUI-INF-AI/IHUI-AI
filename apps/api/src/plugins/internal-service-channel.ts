// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyRequest } from 'fastify'

/**
 * 内部服务通道判定 —— 「这条请求是自家进程在调我」的唯一真相源。
 *
 * 存在的理由(2026-12-15 实测):本机 api 跑在生产档,全局限流 100 req/min/IP。浏览器面板
 * 每 5 秒轮询一轮、几个面板一起扇出就能把它打满;ai-service 调 /api/internal/** 走的是同一个
 * 127.0.0.1 来源,于是被用户轮询挤成 429。用户看到的是总管回「运行记录服务暂时不可用」,
 * 账本本身毫无问题 —— 一条会持续把排查带偏的假故障。
 *
 * 判据只认两条,都不来自客户端可伪造的语义:
 *   ① 路径必须落在 /api/internal/ 下(服务间通道,路由层另有内部票验签,伪造票只会 401);
 *   ② 必须带内部服务票头。
 * **不按来源 IP 判**:反代形态下所有浏览器流量都从 127.0.0.1 进来,按 IP 豁免等于给全站开闸。
 * 也就是说,豁免只让「本来就要过验签的服务通道」不占用户配额,不放宽任何鉴权。
 */
export const INTERNAL_ROUTE_PREFIX = '/api/internal/'

/** 与 ai-service `core/internal_ticket.py` 的 `internal_service_headers` 同名同义。 */
export const INTERNAL_SERVICE_TICKET_HEADER = 'x-internal-service-ticket'

export function isInternalServiceChannel(
  req: Pick<FastifyRequest, 'url' | 'headers'>,
): boolean {
  if (!req.url.startsWith(INTERNAL_ROUTE_PREFIX)) return false
  const ticket = req.headers[INTERNAL_SERVICE_TICKET_HEADER]
  return typeof ticket === 'string' && ticket.trim().length > 0
}

/**
 * 健康探针路径 —— 同样不占用户限流额度(2026-12-15 立)。
 *
 * 实测后果:面板轮询把 100/分钟打满后,`/api/health` 也回 429。三个连环伤害:
 *   ① `start-dev -Status` 把 api 读成「HTTP NO-RESP」,看起来像服务挂了;
 *   ② 前端健康横幅弹「暂时连不上服务器」,用户以为后端宕机;
 *   ③ 生产上负载均衡/监控会因 429 摘掉一个其实健康的节点。
 * 健康检查是运维地基,不是用户流量,按路径豁免。
 */
export function isHealthProbePath(req: Pick<FastifyRequest, 'url'>): boolean {
  const path = req.url.split('?')[0]
  return path === '/api/health' || path === '/health'
}

/**
 * 全局限流的豁免判定 —— 供 `@fastify/rate-limit` 的 `allowList` 直接接线。
 * 只表达「这一条不吃用户配额」,**不放宽任何鉴权**:内部通道仍要过内部票验签,
 * 健康探针本来就是公开只读。
 */
export function isRateLimitExempt(
  req: Pick<FastifyRequest, 'url' | 'headers'>,
): boolean {
  return isHealthProbePath(req) || isInternalServiceChannel(req)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
