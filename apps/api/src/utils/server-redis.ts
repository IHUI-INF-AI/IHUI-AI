/** 从 Fastify 实例防御式读取已注册的 Redis 客户端(测试环境可能未挂 redis 插件)。 */
import type { Redis } from 'ioredis'

export function getServerRedis(server: unknown): Redis | null {
  return (server as { redis?: Redis } | null | undefined)?.redis ?? null
}
