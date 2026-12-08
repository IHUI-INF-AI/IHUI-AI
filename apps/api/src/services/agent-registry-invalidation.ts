// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 注册表失效广播（R2 / P2-03 / P2-04）。
 *
 * 写成功后发 `ihui:agent-registry:v1:changed`，ai-service 订阅后按
 * `{version, ids, action}` 判断是否重拉快照。version 用**快照口径**
 * （定义 updatedAt 的毫秒），不是定义自身的 version 计数；两者混用会让
 * `AgentRegistryClient` 的“低版本忽略”把真实更新丢掉。
 *
 * Redis 不可用只记 warning，不让业务写失败：缓存会按 TTL 自然收敛。
 */

import type { FastifyInstance } from 'fastify'
import type { Redis } from 'ioredis'
import { createRedisClient, FAST_FAIL_REDIS_OPTIONS } from '../plugins/redis.js'

export const AGENT_REGISTRY_CHANNEL = 'ihui:agent-registry:v1:changed'

export interface AgentRegistryChangedPayload {
  /** 快照版本：定义为 updatedAt 的毫秒；拿不到就退化为 Date.now() */
  version: number
  ids: string[]
  action: string
}

export function snapshotVersionFromUpdatedAt(updatedAt: unknown): number {
  if (typeof updatedAt === 'string' || updatedAt instanceof Date) {
    const parsed = updatedAt instanceof Date ? updatedAt.getTime() : Date.parse(updatedAt)
    if (Number.isFinite(parsed) && parsed > 0) return parsed
  }
  return Date.now()
}

export async function publishAgentRegistryChanged(
  server: FastifyInstance,
  payload: AgentRegistryChangedPayload,
): Promise<boolean> {
  try {
    const delivered = await server.redis.publish(
      AGENT_REGISTRY_CHANNEL,
      JSON.stringify(payload),
    )
    return delivered > 0
  } catch (error) {
    server.log.warn(
      { err: error, action: payload.action, version: payload.version },
      'agent-registry 失效广播失败，缓存将按 TTL 收敛',
    )
    return false
  }
}

/**
 * 不带 Fastify 实例的广播口（2026-12-06）：给服务层用。
 *
 * 有些写点（如 agent-service.deleteAgent 停用挂靠定义）没有 request/server，
 * 但它们同样必须让 ai-service 的注册表快照立即失效 —— 只靠 60s TTL 收敛
 * 会让"刚删完还能被派活"变成真事。
 *
 * 连接是模块级惰性单例：只发消息、不订阅，所以用失败快速档参数
 * （Redis 挂掉时立即抛错走降级，而不是把请求挂死在排队里）。
 * 进程退出时连接随进程关闭，不需要显式 quit —— 这里没有长连接语义。
 */
let publisher: Redis | null = null

function getPublisher(): Redis {
  if (!publisher) {
    publisher = createRedisClient(
      (err) => {
        console.warn(`agent-registry 广播连接错误: ${String(err)}`)
      },
      FAST_FAIL_REDIS_OPTIONS,
    )
  }
  return publisher
}

/**
 * 等服务端连接就绪再发。
 *
 * 首次调用时 ioredis 还在 connecting;而这块连接刻意用了
 * enableOfflineQueue:false(Redis 故障时必须快速失败,不能把请求挂死),
 * 代价就是"没 ready 就 publish"会立刻抛 Stream isn't writeable。
 * 所以这里显式等一次 ready 事件(最多 2 秒),超时才按失败处理。
 */
async function waitUntilReady(client: Redis, timeoutMs = 2000): Promise<void> {
  if (client.status === 'ready') return
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error(`redis 连接 ${timeoutMs}ms 内未就绪`))
    }, timeoutMs)
    const onReady = () => {
      cleanup()
      resolve()
    }
    function cleanup() {
      clearTimeout(timer)
      client.off('ready', onReady)
    }
    client.once('ready', onReady)
  })
}

export async function broadcastAgentRegistryChange(
  payload: AgentRegistryChangedPayload,
): Promise<boolean> {
  try {
    const client = getPublisher()
    await waitUntilReady(client)
    const delivered = await client.publish(AGENT_REGISTRY_CHANNEL, JSON.stringify(payload))
    return delivered > 0
  } catch (error) {
    console.warn(
      `agent-registry 失效广播失败 action=${payload.action} version=${payload.version}: ${String(error)}`,
    )
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
