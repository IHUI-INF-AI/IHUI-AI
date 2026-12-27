// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 远程电源持久化适配层（RP-60）。
 * 只在配置了 DATABASE_URL 且非 Vitest 环境时懒加载数据库，纯逻辑单测不触发连接池；
 * 所有写失败均吞掉并降级为内存状态机，不影响实时远程控制。
 */
import { and, eq, desc, type SQL } from 'drizzle-orm'
import { remoteHostPower, remotePowerAudit } from '@ihui/database'
import type { RemotePowerMode, RemotePowerSessionState, RemotePowerState, RemotePowerAction, RemotePowerWolInfo } from '@ihui/shared/constants/remote-power'

export interface HostPowerSnapshot {
  caps: {
    actions: RemotePowerAction[]
    cancellable: boolean
    sleepAvailable: boolean
    hibernationEnabled: boolean
    sessionState: RemotePowerSessionState
    powerMode: RemotePowerMode
    wol: RemotePowerWolInfo
    probedAt: number
  } | null
  lanId: string | null
  name: string
  platform: string
}

export interface AuditRow {
  requestId: string
  userId: string
  deviceId: string
  action: string
  status: string
  errorCode: string | null
  delaySec: number | null
  relayDeviceId: string | null
  finishedAt: number | null
}

export interface AuditRecord extends AuditRow {
  createdAt: number
}

export interface AuditQuery {
  userId?: string
  deviceId?: string
  action?: string
  status?: string
  limit?: number
}

export interface PersistenceAdapter {
  enabled: boolean
  loadHosts(userId: string): Promise<Array<{ deviceId: string; powerState: string; lastSeenAt: number | null; lastPowerAction: string | null; lastWakeRequestId: string | null; snapshot: HostPowerSnapshot | null }>>
  upsertHost(row: { userId: string; deviceId: string; powerState: RemotePowerState; lastSeenAt: number | null; lastPowerAction: string | null; lastWakeRequestId: string | null; snapshot: HostPowerSnapshot | null }): Promise<void>
  insertAudit(row: AuditRow): Promise<void>
  updateAudit(requestId: string, patch: { status: string; errorCode?: string | null; relayDeviceId?: string | null; finishedAt?: number | null }): Promise<void>
  listAudit?(query: AuditQuery): Promise<AuditRecord[]>
}

const noopPersistence: PersistenceAdapter = {
  enabled: false,
  async loadHosts() {
    return []
  },
  async upsertHost() {},
  async insertAudit() {},
  async updateAudit() {},
  async listAudit() {
    return []
  },
}

function dbAvailable(): boolean {
  return Boolean(process.env.DATABASE_URL) && !process.env.VITEST
}

async function getDb() {
  const mod = await import('../db/index.js')
  return mod.db
}

export function createDbPersistence(): PersistenceAdapter {
  if (!dbAvailable()) return noopPersistence
  return {
    enabled: true,
    async loadHosts(userId) {
      try {
        const db = await getDb()
        const rows = await db
          .select({
            deviceId: remoteHostPower.deviceId,
            powerState: remoteHostPower.powerState,
            lastSeenAt: remoteHostPower.lastSeenAt,
            lastPowerAction: remoteHostPower.lastPowerAction,
            lastWakeRequestId: remoteHostPower.lastWakeRequestId,
            powerCapsJson: remoteHostPower.powerCapsJson,
          })
          .from(remoteHostPower)
          .where(eq(remoteHostPower.userId, userId))
          .orderBy(desc(remoteHostPower.lastSeenAt))
          .limit(200)
        return rows.map((row) => ({
          deviceId: row.deviceId,
          powerState: row.powerState,
          lastSeenAt: row.lastSeenAt ? row.lastSeenAt.getTime() : null,
          lastPowerAction: row.lastPowerAction,
          lastWakeRequestId: row.lastWakeRequestId,
          snapshot: (row.powerCapsJson as HostPowerSnapshot | null) ?? null,
        }))
      } catch {
        return []
      }
    },
    async upsertHost(row) {
      try {
        const db = await getDb()
        const snapshotJson = row.snapshot as unknown as Record<string, unknown> | null
        await db
          .insert(remoteHostPower)
          .values({
            userId: row.userId,
            deviceId: row.deviceId,
            powerCapsJson: snapshotJson,
            powerState: row.powerState,
            lastSeenAt: row.lastSeenAt ? new Date(row.lastSeenAt) : null,
            lastWakeRequestId: row.lastWakeRequestId,
            lastPowerAction: row.lastPowerAction,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [remoteHostPower.userId, remoteHostPower.deviceId],
            set: {
              powerCapsJson: snapshotJson,
              powerState: row.powerState,
              lastSeenAt: row.lastSeenAt ? new Date(row.lastSeenAt) : null,
              lastWakeRequestId: row.lastWakeRequestId,
              lastPowerAction: row.lastPowerAction,
              updatedAt: new Date(),
            },
          })
      } catch {
        // 持久化失败不影响实时状态机
      }
    },
    async insertAudit(row) {
      try {
        const db = await getDb()
        await db
          .insert(remotePowerAudit)
          .values({
            requestId: row.requestId,
            userId: row.userId,
            deviceId: row.deviceId,
            action: row.action,
            status: row.status,
            errorCode: row.errorCode,
            delaySec: row.delaySec,
            relayDeviceId: row.relayDeviceId,
            finishedAt: row.finishedAt ? new Date(row.finishedAt) : null,
          })
          .onConflictDoNothing()
      } catch {
        // 审计失败不影响实时状态机
      }
    },
    async updateAudit(requestId, patch) {
      try {
        const db = await getDb()
        await db
          .update(remotePowerAudit)
          .set({
            status: patch.status,
            ...(patch.errorCode !== undefined ? { errorCode: patch.errorCode } : {}),
            ...(patch.relayDeviceId !== undefined ? { relayDeviceId: patch.relayDeviceId } : {}),
            ...(patch.finishedAt !== undefined
              ? { finishedAt: patch.finishedAt ? new Date(patch.finishedAt) : null }
              : {}),
          })
          .where(and(eq(remotePowerAudit.requestId, requestId)))
      } catch {
        // 审计失败不影响实时状态机
      }
    },
    async listAudit(query) {
      try {
        const db = await getDb()
        const conditions: SQL[] = []
        if (query.userId) conditions.push(eq(remotePowerAudit.userId, query.userId))
        if (query.deviceId) conditions.push(eq(remotePowerAudit.deviceId, query.deviceId))
        if (query.action) conditions.push(eq(remotePowerAudit.action, query.action))
        if (query.status) conditions.push(eq(remotePowerAudit.status, query.status))
        const limit = Math.max(1, Math.min(200, Math.round(query.limit ?? 50)))
        const rows = await db
          .select()
          .from(remotePowerAudit)
          .where(conditions.length ? and(...conditions) : undefined)
          .orderBy(desc(remotePowerAudit.createdAt))
          .limit(limit)
        return rows.map((row) => ({
          requestId: row.requestId,
          userId: row.userId,
          deviceId: row.deviceId,
          action: row.action,
          status: row.status,
          errorCode: row.errorCode,
          delaySec: row.delaySec,
          relayDeviceId: row.relayDeviceId,
          finishedAt: row.finishedAt ? row.finishedAt.getTime() : null,
          createdAt: row.createdAt.getTime(),
        }))
      } catch {
        return []
      }
    },
  }
}