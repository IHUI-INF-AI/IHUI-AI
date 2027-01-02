// AT6-P2-03 真库真流验证用独立 worker 进程：按分片池槽位启动消费组 worker
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..')

async function main() {
  const envPath = path.join(REPO, 'apps/api/.env')
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (!m) continue
    if (process.env[m[1]!] === undefined) {
      process.env[m[1]!] = m[2]!.trim().replace(/^["']|["']$/g, '')
    }
  }

  const { createRedisClient } = await import(`file://${path.join(REPO, 'apps/api/src/plugins/redis.ts')}`)
  const { startAgentMessageWorker } = await import(
    `file://${path.join(REPO, 'apps/api/src/workers/agent-message-worker.ts')}`
  )

  const redis = createRedisClient((err: Error) => console.error('redis-client-error', err.message))
  const log = {
    info: (obj: Record<string, unknown>, msg?: string) =>
      console.log('[info]', msg ?? '', JSON.stringify(obj)),
    warn: (obj: Record<string, unknown>, msg?: string) =>
      console.warn('[warn]', msg ?? '', JSON.stringify(obj)),
    error: (obj: Record<string, unknown>, msg?: string) =>
      console.error('[error]', msg ?? '', JSON.stringify(obj)),
  }

  const envInt = (name: string, fallback: number): number => {
    const raw = process.env[name]
    if (raw === undefined || raw === '') return fallback
    const n = Number(raw)
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
  }
  const handle = startAgentMessageWorker({ redis, log } as never, {
    blockMs: envInt('AGENT_MESSAGE_WORKER_BLOCK_MS', 200),
    batchSize: envInt('AGENT_MESSAGE_WORKER_BATCH_SIZE', 50),
    claimIdleMs: envInt('AGENT_MESSAGE_WORKER_CLAIM_IDLE_MS', 2000),
    claimEveryMs: envInt('AGENT_MESSAGE_WORKER_CLAIM_EVERY_MS', 1500),
    requeueEveryMs: envInt('AGENT_MESSAGE_WORKER_REQUEUE_EVERY_MS', 5000),
    requeueAfterMs: 30000,
    requeueLimit: 500,
    maxAttempts: 2,
  })

  if (!handle) {
    console.error('worker disabled')
    process.exit(1)
  }
  console.log(
    `WORKER_READY ${handle.consumerName} shards=${handle.shards} owned=${handle.ownedShards.join(',')} pool=${handle.poolIndex}/${handle.poolSize}`,
  )

  const shutdown = async () => {
    await handle.stop()
    try {
      redis.disconnect()
    } catch {
      /* ignore */
    }
    process.exit(0)
  }
  process.on('SIGTERM', () => void shutdown())
  process.on('SIGINT', () => void shutdown())
  setInterval(() => {}, 1000)
}

void main().catch((err) => {
  console.error('worker fatal', err)
  process.exit(1)
})
