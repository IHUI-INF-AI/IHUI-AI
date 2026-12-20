// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IM 入站队列写入 —— `im:inbound:<userId>:<platform>` 的唯一写入口（2026-12-20 抽公共出口）。
 *
 * 队列消费者唯一：ai-service 的 im_bridge.py（SCAN `im:inbound:*` → peek → 处理 → 成功才摘）。
 * 原来只有 im-gateway 的 webhook 入站会写这份队列；微信智联（wechat-hub）接管 AI 总管后，
 * 它的私聊入站也要进同一条队列、由同一个 im_bridge 消费，故把写入收在这里，
 * 两处不得各写一份（§0.6 单一真相源）。
 */

import type { ImInboundMessage } from '@ihui/types'

/** 队列 key 前缀；im_bridge.py 的 `_INBOUND_KEY_PREFIX` 与之一致。 */
export const IM_INBOUND_KEY_PREFIX = 'im:inbound:'

/** 单队列保留条数上限，防止 Redis 值无限增长。 */
const IM_INBOUND_QUEUE_MAX = 100

/** 只需要读写两个操作，Fastify 的 server.redis 与测试替身都满足。 */
export interface ImInboundQueueRedis {
  get: (key: string) => Promise<string | null>
  set: (key: string, value: string) => Promise<unknown>
}

export interface ImInboundEnqueueResult {
  queued: boolean
  reason?: string
}

/**
 * 把一条入站消息追加到 `im:inbound:<userId>:<platform>` 队列。
 *
 * Redis 不可用时**不得**静默 return：如实回 `queued=false` + 原因，由调用方写进响应/日志。
 */
export async function enqueueImInbound(
  redis: ImInboundQueueRedis | null | undefined,
  userId: string,
  platform: string,
  inbound: ImInboundMessage | Record<string, unknown>,
): Promise<ImInboundEnqueueResult> {
  if (!redis) return { queued: false, reason: 'Redis 未就绪' }
  try {
    const key = `${IM_INBOUND_KEY_PREFIX}${userId}:${platform}`
    const raw = await redis.get(key)
    const list: unknown[] = raw ? (JSON.parse(raw) as unknown[]) : []
    list.push(inbound)
    if (list.length > IM_INBOUND_QUEUE_MAX) list.splice(0, list.length - IM_INBOUND_QUEUE_MAX)
    await redis.set(key, JSON.stringify(list))
    return { queued: true }
  } catch (e) {
    return { queued: false, reason: (e as Error).message || '写入入站队列失败' }
  }
}
