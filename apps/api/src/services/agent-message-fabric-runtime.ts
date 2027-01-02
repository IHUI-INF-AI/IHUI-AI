// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​​‌​‍‌​‌​‌​‌‌‍​⁠

import type { FastifyInstance } from 'fastify'
import type { Redis } from 'ioredis'
import { createRedisClient, FAST_FAIL_REDIS_OPTIONS } from '../plugins/redis.js'
import { postgresAgentMessageRepository } from '../db/agent-message-queries.js'
import { postgresAgentTeamRepository } from '../db/agent-team-queries.js'
import {
  createAgentMessageFabricService,
  type AgentMessageFabricLogger,
  type AgentMessageFabricService,
} from './agent-message-fabric-service.js'
import {
  createAgentMessageStream,
  resolveAgentMessageStreamConfig,
  type AgentMessageStream,
  type AgentMessageStreamConfig,
} from './agent-message-stream.js'

/** 一组「传输流 + 传输服务」运行时（生产者与 worker 共用同一装配口径） */
export interface AgentMessageFabricRuntime {
  config: AgentMessageStreamConfig
  stream: AgentMessageStream
  fabric: AgentMessageFabricService
}

export function createAgentMessageFabricRuntime(
  redis: Redis,
  options: {
    config?: AgentMessageStreamConfig
    log?: AgentMessageFabricLogger
    maxAttempts?: number
  } = {},
): AgentMessageFabricRuntime {
  const config = options.config ?? resolveAgentMessageStreamConfig()
  const stream = createAgentMessageStream(redis, config)
  const fabric = createAgentMessageFabricService({
    stream,
    repo: postgresAgentMessageRepository,
    inboxRepo: postgresAgentTeamRepository,
    ...(options.maxAttempts !== undefined ? { maxAttempts: options.maxAttempts } : {}),
    ...(options.log ? { log: options.log } : {}),
  })
  return { config, stream, fabric }
}

const producerRuntimes = new WeakMap<
  FastifyInstance,
  { runtime: AgentMessageFabricRuntime; client: Redis }
>()

/**
 * 内部 ops 异步发布用运行时（进程内按 Fastify 实例缓存一次）：
 * - 用 FAST_FAIL 档 Redis：Redis 挂了写唤醒命令立即失败，不拖死请求；
 * - 发布前 PG 已落盘，唤醒失败由 worker 的回收扫描兜底，所以 Redis 故障不影响受理结果。
 */
export async function getAgentMessageProducerRuntime(
  server: FastifyInstance,
): Promise<AgentMessageFabricRuntime> {
  const cached = producerRuntimes.get(server)
  if (cached) return cached.runtime
  const client = createRedisClient(
    (err) => server.log.warn({ err }, 'agent-message producer redis error'),
    FAST_FAIL_REDIS_OPTIONS,
  )
  const runtime = createAgentMessageFabricRuntime(client, { log: server.log })
  producerRuntimes.set(server, { runtime, client })
  // 首次创建等连接就绪（最多 1 秒）；等不到也返回，命令会按 FAST_FAIL 立即失败并由回收兜底
  await new Promise<void>((resolve) => {
    if (client.status === 'ready') {
      resolve()
      return
    }
    const timer = setTimeout(resolve, 1000)
    timer.unref?.()
    client.once('ready', () => {
      clearTimeout(timer)
      resolve()
    })
  })
  // 运行时是首个请求到达时才懒创建的，此时 Fastify 已 listening，不能再 addHook('onClose')；
  // 直接挂在底层 http.Server 的 close 事件上做清理（与监听状态无关）。
  const httpServer = server.server as unknown as
    { once?: (event: string, cb: () => void) => void } | undefined
  httpServer?.once?.('close', () => {
    producerRuntimes.delete(server)
    try {
      client.disconnect()
    } catch {
      /* ignore */
    }
  })
  return runtime
}
