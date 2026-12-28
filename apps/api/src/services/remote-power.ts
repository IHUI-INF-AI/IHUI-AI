// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 远程电源状态机与协议核心（RP-60/RP-63/RP-65）。
 *
 * 单一职责：
 *  - 维护被控端主机电源记录（在线状态由 ws-remote 通知，电源能力由 host_caps 上报）；
 *  - 管理一次性 intent、设备互斥、冷却/限流、状态机与审计；
 *  - 同局域网 WOL 中继选择、wol_send/wol_ack 重试与最终核销；
 *  - 通过注入的 transport 向 WS 房间下发 power_cmd/wol_send、向控制端广播 remote_device_power。
 *
 * 不执行任何真实系统命令；真实动作在被控端 power.py 中且默认关闭。
 */
import { createHash, randomBytes } from 'node:crypto'
import {
  REMOTE_POWER_COOLDOWN_SEC,
  REMOTE_POWER_INTENT_TTL_SEC,
  REMOTE_POWER_RATE_LIMIT_PER_MIN,
  REMOTE_WAKE_ACK_TIMEOUT_SEC,
  REMOTE_WAKE_MAX_ATTEMPTS,
  REMOTE_WAKE_TTL_SEC,
  REMOTE_POWER_ERROR_MESSAGES_ZH,
  REMOTE_POWER_CMD_TTL_SEC,
  isRemotePowerAction,
  isRemotePowerState,
  normalizeRemoteMac,
  normalizeRemotePowerDelay,
  remotePowerConfirmPhrase,
  remotePowerErrorMessageZh,
  resolveRemotePowerMode,
} from '@ihui/shared/constants/remote-power'
import type {
  RemotePowerAction,
  RemotePowerActiveRequest,
  RemotePowerCapabilities,
  RemotePowerDeviceFields,
  RemotePowerExecuteResult,
  RemotePowerIntentResult,
  RemotePowerMode,
  RemotePowerSessionState,
  RemotePowerState,
  RemoteWakeResult,
} from '@ihui/shared/constants/remote-power'
import {
  createDbPersistence,
  type AuditQuery,
  type AuditRecord,
  type AuditRow,
  type HostPowerSnapshot,
  type PersistenceAdapter,
} from './remote-power-persistence.js'

export interface RemotePowerTransport {
  sendToHost(userId: string, deviceId: string, message: Record<string, unknown>): boolean
  broadcastToViewers(userId: string, deviceId: string, message: Record<string, unknown>): void
}

export class RemotePowerError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message?: string) {
    super(message || remotePowerErrorMessageZh(code))
    this.name = 'RemotePowerError'
    this.status = status
    this.code = code
  }
}

interface IntentEntry {
  hash: string
  userId: string
  deviceId: string
  action: RemotePowerAction
  expiresAt: number
  used: boolean
}

interface IntentResultEntry {
  userId: string
  deviceId: string
  requestId: string
  action: RemotePowerAction
  state: RemotePowerState
  delaySec: number
  expiresAt: number
  createdAt: number
}

interface ActiveRequest {
  requestId: string
  action: RemotePowerAction
  delaySec: number
  issuedAt: number
  expiresAt: number
  intentHash: string
  executing: boolean
  cancelRequested: boolean
  settleTimer: ReturnType<typeof setTimeout> | null
}

interface WakeState {
  requestId: string
  userId: string
  targetDeviceId: string
  relayDeviceId: string | null
  relayName: string | null
  mac: string
  broadcast: string
  attempts: number
  ackReceived: boolean
  createdAt: number
  expiresAt: number
  overallTimer: ReturnType<typeof setTimeout> | null
  ackTimer: ReturnType<typeof setTimeout> | null
  retryTimer: ReturnType<typeof setTimeout> | null
}

interface HostRecord {
  userId: string
  deviceId: string
  name: string
  platform: string
  online: boolean
  connectedAt: number
  lastSeenAt: number | null
  caps: RemotePowerCapabilities | null
  lanId: string | null
  state: RemotePowerState
  active: ActiveRequest | null
  lastPowerAction: RemotePowerAction | null
  lastPowerErrorCode: string | null
  lastPowerFinishedAt: number | null
  lastWakeRequestId: string | null
  lastPowerStartedAt: number
  lastWakeStartedAt: number
  powerEvents: number[]
  intentEvents: number[]
  wakeEvents: number[]
  wakeRequest?: WakeState
}

const DEFAULT_CAPS: RemotePowerCapabilities = {
  actions: [],
  cancellable: false,
  sleepAvailable: false,
  hibernationEnabled: false,
  sessionState: 'unknown',
  powerMode: 'off',
  wol: {
    supported: false,
    mac: null,
    broadcast: null,
    ipv4: null,
    adapter: null,
    relayEligible: false,
  },
  probedAt: 0,
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function randomId(): string {
  return randomBytes(16).toString('hex')
}

function unrefTimer(timer: ReturnType<typeof setTimeout> | null): void {
  const maybe = timer as unknown as { unref?: () => void } | null
  maybe?.unref?.()
}

export interface RemotePowerManagerOptions {
  now?: () => number
  transport?: RemotePowerTransport
  persistence?: PersistenceAdapter
}

export class RemotePowerManager {
  private readonly now: () => number
  private transport: RemotePowerTransport
  private readonly persistence: PersistenceAdapter
  private readonly hosts = new Map<string, HostRecord>()
  private readonly intents = new Map<string, IntentEntry>()
  private readonly intentResults = new Map<string, IntentResultEntry>()
  private readonly wakes = new Map<string, WakeState>()
  private readonly auditLogs = new Map<string, AuditRecord>()
  private readonly hydratedUsers = new Set<string>()
  private readonly hydrating = new Map<string, Promise<void>>()

  constructor(options: RemotePowerManagerOptions = {}) {
    this.now = options.now ?? (() => Date.now())
    this.transport = options.transport ?? {
      sendToHost: () => false,
      broadcastToViewers: () => undefined,
    }
    this.persistence = options.persistence ?? createDbPersistence()
  }

  setTransport(transport: RemotePowerTransport): void {
    this.transport = transport
  }

  /** 仅供单测：清空内存状态、定时器与限流窗口。 */
  resetForTests(): void {
    for (const record of this.hosts.values()) {
      if (record.active) {
        if (record.active.settleTimer) clearTimeout(record.active.settleTimer)
        record.active = null
      }
    }
    for (const wake of this.wakes.values()) this.clearWakeTimers(wake)
    this.wakes.clear()
    this.hosts.clear()
    this.intents.clear()
    this.intentResults.clear()
    this.auditLogs.clear()
    this.hydratedUsers.clear()
    this.hydrating.clear()
  }

  private key(userId: string, deviceId: string): string {
    return `${userId}\u0000${deviceId}`
  }

  private getRecord(userId: string, deviceId: string): HostRecord | undefined {
    return this.hosts.get(this.key(userId, deviceId))
  }

  private ensureRecord(userId: string, deviceId: string): HostRecord {
    const existing = this.getRecord(userId, deviceId)
    if (existing) return existing
    const record: HostRecord = {
      userId,
      deviceId,
      name: deviceId,
      platform: 'windows',
      online: false,
      connectedAt: this.now(),
      lastSeenAt: null,
      caps: null,
      lanId: null,
      state: 'offline',
      active: null,
      lastPowerAction: null,
      lastPowerErrorCode: null,
      lastPowerFinishedAt: null,
      lastWakeRequestId: null,
      lastPowerStartedAt: 0,
      lastWakeStartedAt: 0,
      powerEvents: [],
      intentEvents: [],
      wakeEvents: [],
    }
    this.hosts.set(this.key(userId, deviceId), record)
    return record
  }

  /** 首次读取某用户时从主机表恢复离线电源记录；无数据库或测试环境无操作。 */
  async hydrate(userId: string): Promise<void> {
    if (!this.persistence.enabled || this.hydratedUsers.has(userId)) return
    const pending = this.hydrating.get(userId)
    if (pending) return pending
    const task = (async () => {
      try {
        const rows = await this.persistence.loadHosts(userId)
        for (const row of rows) {
          const key = this.key(userId, row.deviceId)
          if (this.hosts.has(key)) continue
          const record = this.ensureRecord(userId, row.deviceId)
          record.lastSeenAt = row.lastSeenAt
          record.lastPowerAction = isRemotePowerAction(row.lastPowerAction) ? row.lastPowerAction : null
          record.lastWakeRequestId = row.lastWakeRequestId
          record.name = row.snapshot?.name || row.deviceId
          record.platform = row.snapshot?.platform || 'windows'
          record.lanId = row.snapshot?.lanId ?? null
          if (row.snapshot?.caps) record.caps = { ...row.snapshot.caps, wol: { ...row.snapshot.caps.wol } }
          record.state = isRemotePowerState(row.powerState) && row.powerState !== 'online' ? row.powerState : 'offline'
        }
      } finally {
        this.hydratedUsers.add(userId)
        this.hydrating.delete(userId)
      }
    })()
    this.hydrating.set(userId, task)
    return task
  }

  private snapshotOf(record: HostRecord): HostPowerSnapshot {
    return {
      caps: record.caps ? { ...record.caps, wol: { ...record.caps.wol } } : null,
      lanId: record.lanId,
      name: record.name,
      platform: record.platform,
    }
  }

  private persistHost(record: HostRecord): void {
    if (!this.persistence.enabled) return
    void this.persistence.upsertHost({
      userId: record.userId,
      deviceId: record.deviceId,
      powerState: record.state,
      lastSeenAt: record.lastSeenAt,
      lastPowerAction: record.lastPowerAction,
      lastWakeRequestId: record.lastWakeRequestId,
      snapshot: this.snapshotOf(record),
    })
  }

  private auditRow(record: HostRecord, requestId: string, action: string): AuditRow {
    return {
      requestId,
      userId: record.userId,
      deviceId: record.deviceId,
      action,
      status: 'pending',
      errorCode: null,
      delaySec: null,
      relayDeviceId: null,
      finishedAt: null,
    }
  }

  private insertAudit(row: AuditRow): void {
    this.auditLogs.set(row.requestId, { ...row, createdAt: this.now() })
    if (this.auditLogs.size > 500) {
      const oldest = this.auditLogs.keys().next().value
      if (oldest) this.auditLogs.delete(oldest)
    }
    if (!this.persistence.enabled) return
    void this.persistence.insertAudit(row)
  }

  private updateAudit(requestId: string, patch: { status: string; errorCode?: string | null; relayDeviceId?: string | null; finishedAt?: number | null }): void {
    const existing = this.auditLogs.get(requestId)
    if (existing) {
      this.auditLogs.set(requestId, {
        ...existing,
        status: patch.status,
        ...(patch.errorCode !== undefined ? { errorCode: patch.errorCode } : {}),
        ...(patch.relayDeviceId !== undefined ? { relayDeviceId: patch.relayDeviceId } : {}),
        ...(patch.finishedAt !== undefined ? { finishedAt: patch.finishedAt } : {}),
      })
    }
    if (!this.persistence.enabled) return
    void this.persistence.updateAudit(requestId, patch)
  }

  /** 管理员审计查询（RP-65）：数据库与内存合并，内存态覆盖同 requestId 的更新，默认最近 50 条、上限 200 条。 */
  async listAuditLogs(query: AuditQuery = {}): Promise<AuditRecord[]> {
    const limit = Math.max(1, Math.min(200, Math.round(query.limit ?? 50)))
    const fromDb =
      this.persistence.enabled && this.persistence.listAudit
        ? await this.persistence.listAudit({ ...query, limit: 200 }).catch(() => [])
        : []
    const merged = new Map<string, AuditRecord>()
    for (const row of fromDb) merged.set(row.requestId, row)
    for (const row of this.auditLogs.values()) merged.set(row.requestId, row)
    return [...merged.values()]
      .filter((row) => {
        if (query.userId && row.userId !== query.userId) return false
        if (query.deviceId && row.deviceId !== query.deviceId) return false
        if (query.action && row.action !== query.action) return false
        if (query.status && row.status !== query.status) return false
        return true
      })
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit)
  }

  private publicCaps(record: HostRecord): RemotePowerCapabilities {
    const caps = record.caps
    if (!caps) return { ...DEFAULT_CAPS, wol: { ...DEFAULT_CAPS.wol } }
    const mac = normalizeRemoteMac(caps.wol.mac)
    return {
      ...caps,
      actions: [...caps.actions],
      wol: {
        ...caps.wol,
        mac,
        broadcast: caps.wol.broadcast,
        relayEligible: caps.wol.relayEligible,
      },
    }
  }

  private activeView(record: HostRecord): RemotePowerActiveRequest | null {
    const active = record.active
    if (!active) return null
    const cancellable =
      !active.executing &&
      !active.cancelRequested &&
      active.action !== 'lock' &&
      (record.state === 'power_pending' || record.state === 'power_countdown')
    return {
      requestId: active.requestId,
      action: active.action,
      state: record.state,
      delaySec: active.delaySec,
      expiresAt: active.expiresAt,
      issuedAt: active.issuedAt,
      cancellable,
    }
  }

  fieldsOf(record: HostRecord): RemotePowerDeviceFields {
    const caps = this.publicCaps(record)
    const hasWolInfo = Boolean(record.caps?.wol.supported && caps.wol.mac && caps.wol.broadcast && record.lanId)
    const relay = this.findRelay(record)
    let wakeUnavailableReason: RemotePowerDeviceFields['wakeUnavailableReason'] = null
    if (!record.online) {
      if (!record.caps || record.caps.powerMode === 'off' || !record.caps.wol.supported) {
        wakeUnavailableReason = 'wol_not_supported'
      } else if (!caps.wol.mac || !caps.wol.broadcast) {
        wakeUnavailableReason = 'no_mac'
      } else if (!relay) {
        wakeUnavailableReason = this.hasOfflineRelay(record) ? 'no_relay' : 'no_relay'
      }
    }
    return {
      powerState: record.state,
      powerCapabilities: caps,
      supportsWake: hasWolInfo,
      wakeRelayAvailable: Boolean(relay),
      wakeUnavailableReason,
      lastSeenAt: record.lastSeenAt,
      lastPowerAction: record.lastPowerAction,
      lastPowerErrorCode: record.lastPowerErrorCode,
      lastPowerFinishedAt: record.lastPowerFinishedAt,
      activePowerRequest: this.activeView(record),
    }
  }

  getDeviceFields(userId: string, deviceId: string): RemotePowerDeviceFields | null {
    const record = this.getRecord(userId, deviceId)
    return record ? this.fieldsOf(record) : null
  }

  /** 已知设备记录（含离线），供 GET /remote/devices?includeOffline=1 合并。 */
  listKnownHosts(userId: string): Array<{ deviceId: string; name: string; platform: string; lastSeenAt: number | null; fields: RemotePowerDeviceFields }> {
    const out: Array<{ deviceId: string; name: string; platform: string; lastSeenAt: number | null; fields: RemotePowerDeviceFields }> = []
    for (const record of this.hosts.values()) {
      if (record.userId !== userId) continue
      out.push({
        deviceId: record.deviceId,
        name: record.name,
        platform: record.platform,
        lastSeenAt: record.lastSeenAt,
        fields: this.fieldsOf(record),
      })
    }
    return out
  }

  private prune(list: number[], now: number, windowMs: number): number[] {
    return list.filter((t) => now - t < windowMs)
  }

  private enforceRate(events: number[], limit: number, code: string): number[] {
    const now = this.now()
    const pruned = this.prune(events, now, 60_000)
    if (pruned.length >= limit) throw new RemotePowerError(429, code)
    return [...pruned, now]
  }

  
  private assertOnlineAndSupported(record: HostRecord, action: RemotePowerAction): void {
    if (!record.online) throw new RemotePowerError(409, 'device_offline')
    const caps = record.caps
    if (!caps || caps.powerMode === 'off') throw new RemotePowerError(409, 'power_disabled')
    if (!caps.actions.includes(action)) {
      if (action === 'hibernate' && !caps.hibernationEnabled) {
        throw new RemotePowerError(409, 'hibernate_not_enabled')
      }
      throw new RemotePowerError(409, 'unsupported_action')
    }
  }

  createIntent(userId: string, deviceId: string, rawAction: unknown): RemotePowerIntentResult {
    if (!isRemotePowerAction(rawAction)) throw new RemotePowerError(400, 'invalid_request')
    const action = rawAction
    const record = this.getRecord(userId, deviceId)
    if (!record) throw new RemotePowerError(404, 'device_not_found')
    this.assertOnlineAndSupported(record, action)
    if (record.active) throw new RemotePowerError(409, 'device_busy')
    record.intentEvents = this.enforceRate(record.intentEvents, REMOTE_POWER_RATE_LIMIT_PER_MIN * 2, 'rate_limited')
    const now = this.now()
    this.pruneIntents(now)
    const intentId = randomId()
    const hash = sha256(intentId)
    const expiresAt = now + REMOTE_POWER_INTENT_TTL_SEC * 1000
    this.intents.set(hash, { hash, userId, deviceId, action, expiresAt, used: false })
    return {
      intentId,
      deviceId,
      action,
      expiresAt,
      confirmPhrase: remotePowerConfirmPhrase(action),
    }
  }

  private pruneIntents(now: number): void {
    for (const [hash, entry] of this.intents) {
      if (entry.expiresAt + 10 * 60_000 < now) this.intents.delete(hash)
    }
    for (const [hash, entry] of this.intentResults) {
      if (entry.createdAt + 10 * 60_000 < now) this.intentResults.delete(hash)
    }
  }

  executePower(
    userId: string,
    deviceId: string,
    rawIntentId: unknown,
    rawAction: unknown,
    rawDelay: unknown,
  ): RemotePowerExecuteResult {
    if (!isRemotePowerAction(rawAction) || typeof rawIntentId !== 'string' || !rawIntentId.trim()) {
      throw new RemotePowerError(400, 'invalid_request')
    }
    const action = rawAction
    const record = this.getRecord(userId, deviceId)
    if (!record) throw new RemotePowerError(404, 'device_not_found')
    const intentId = rawIntentId.trim()
    const hash = sha256(intentId)
    const prior = this.intentResults.get(hash)
    if (prior) {
      if (prior.userId === userId && prior.deviceId === deviceId && prior.action === action) {
        return {
          requestId: prior.requestId,
          deviceId,
          action,
          state: prior.state,
          delaySec: prior.delaySec,
          expiresAt: prior.expiresAt,
          duplicate: true,
        }
      }
      throw new RemotePowerError(409, 'intent_mismatch')
    }
    const intent = this.intents.get(hash)
    if (!intent) {
      // 已消费但结果已过期 / 伪造
      throw new RemotePowerError(409, 'intent_invalid')
    }
    if (intent.used) throw new RemotePowerError(409, 'intent_used')
    if (intent.expiresAt <= this.now()) {
      intent.used = true
      throw new RemotePowerError(409, 'intent_expired')
    }
    if (intent.userId !== userId || intent.deviceId !== deviceId) throw new RemotePowerError(409, 'intent_mismatch')
    if (intent.action !== action) throw new RemotePowerError(409, 'intent_mismatch')
    if (!record.online) throw new RemotePowerError(409, 'device_offline')
    this.assertOnlineAndSupported(record, action)
    if (record.active) throw new RemotePowerError(409, 'device_busy')
    const delaySec = normalizeRemotePowerDelay(action, rawDelay)
    if (delaySec === null) throw new RemotePowerError(400, 'invalid_request')
    const now = this.now()
    if (record.lastPowerStartedAt > 0 && now - record.lastPowerStartedAt < REMOTE_POWER_COOLDOWN_SEC * 1000) {
      throw new RemotePowerError(429, 'cooldown_active')
    }
    record.powerEvents = this.enforceRate(record.powerEvents, REMOTE_POWER_RATE_LIMIT_PER_MIN, 'rate_limited')
    intent.used = true
    const requestId = randomId()
    const expiresAt = now + Math.max(delaySec, 0) * 1000
    const active: ActiveRequest = {
      requestId,
      action,
      delaySec,
      issuedAt: now,
      expiresAt,
      intentHash: hash,
      executing: false,
      cancelRequested: false,
      settleTimer: null,
    }
    record.active = active
    record.state = 'power_pending'
    record.lastPowerAction = action
    record.lastPowerErrorCode = null
    record.lastPowerFinishedAt = null
    record.lastPowerStartedAt = now
    this.intentResults.set(hash, {
      userId,
      deviceId,
      requestId,
      action,
      state: record.state,
      delaySec,
      expiresAt,
      createdAt: now,
    })
    const sent = this.transport.sendToHost(userId, deviceId, {
      type: 'power_cmd',
      version: 1,
      requestId,
      action,
      delaySec,
      intentToken: intentId,
      issuedAt: now,
      expiresAt: now + REMOTE_POWER_CMD_TTL_SEC * 1000,
    })
    this.insertAudit({
      ...this.auditRow(record, requestId, action),
      status: 'pending',
      delaySec,
    })
    if (!sent) {
      record.active = null
      record.state = 'online'
      record.lastPowerErrorCode = 'host_unreachable'
      record.lastPowerFinishedAt = this.now()
      const resultEntry = this.intentResults.get(hash)
      if (resultEntry) {
        resultEntry.state = 'online'
      }
      this.finishAudit(record, requestId, 'failed', 'host_unreachable')
      this.broadcast(record)
      throw new RemotePowerError(409, 'host_unreachable')
    }
    this.broadcast(record)
    return {
      requestId,
      deviceId,
      action,
      state: record.state,
      delaySec,
      expiresAt,
      duplicate: false,
    }
  }

  cancelPower(userId: string, deviceId: string, rawRequestId: unknown): { requestId: string; deviceId: string; state: RemotePowerState; status: 'cancelling' } {
    if (typeof rawRequestId !== 'string' || !rawRequestId.trim()) throw new RemotePowerError(400, 'invalid_request')
    const requestId = rawRequestId.trim()
    const record = this.getRecord(userId, deviceId)
    if (!record) throw new RemotePowerError(404, 'device_not_found')
    const active = record.active
    if (!active || active.requestId !== requestId) throw new RemotePowerError(409, 'no_active_request')
    if (active.executing || (record.state !== 'power_pending' && record.state !== 'power_countdown') || active.action === 'lock') {
      throw new RemotePowerError(409, 'too_late')
    }
    if (!record.online) throw new RemotePowerError(409, 'device_offline')
    if (active.cancelRequested) {
      return { requestId, deviceId, state: record.state, status: 'cancelling' }
    }
    active.cancelRequested = true
    const sent = this.transport.sendToHost(userId, deviceId, {
      type: 'power_cancel',
      version: 1,
      requestId,
    })
    if (!sent) {
      active.cancelRequested = false
      throw new RemotePowerError(409, 'cancel_failed')
    }
    this.broadcast(record)
    return { requestId, deviceId, state: record.state, status: 'cancelling' }
  }

  private broadcast(record: HostRecord): void {
    // 未上报任何电源能力的旧被控端（含 Tauri 主机）不额外推送状态事件，保持既有 WS 消息顺序。
    if (!record.caps && !record.active && !record.wakeRequest && record.lastPowerAction === null) return
    const fields = this.fieldsOf(record)
    this.transport.broadcastToViewers(record.userId, record.deviceId, {
      type: 'remote_device_power',
      deviceId: record.deviceId,
      online: record.online,
      ...fields,
    })
  }

  private finishAudit(record: HostRecord, requestId: string, status: string, errorCode: string | null, finishedAt = this.now()): void {
    record.lastPowerErrorCode = errorCode
    record.lastPowerFinishedAt = finishedAt
    this.updateAudit(requestId, { status, errorCode, finishedAt })
  }

  private finishPower(record: HostRecord, active: ActiveRequest, outcome: 'succeeded' | 'cancelled' | 'failed' | 'rejected', errorCode: string | null = null): void {
    if (active.settleTimer) {
      clearTimeout(active.settleTimer)
      active.settleTimer = null
    }
    if (record.active === active) record.active = null
    if (outcome === 'failed' || outcome === 'rejected') {
      record.state = 'online'
      record.lastPowerErrorCode = errorCode || 'os_command_failed'
      this.finishAudit(record, active.requestId, outcome, record.lastPowerErrorCode)
    } else if (outcome === 'cancelled') {
      record.state = 'online'
      record.lastPowerErrorCode = null
      this.finishAudit(record, active.requestId, 'cancelled', null)
    } else {
      record.state = 'online'
      record.lastPowerErrorCode = null
      this.finishAudit(record, active.requestId, 'succeeded', null)
    }
    const resultEntry = this.intentResults.get(active.intentHash)
    if (resultEntry) resultEntry.state = record.state
    this.persistHost(record)
    this.broadcast(record)
  }

  // ───────────────────────── 被控端 WS 生命周期事件 ─────────────────────────

  hostOnline(userId: string, deviceId: string, name: string, platform: string, connectedAt: number): void {
    const record = this.ensureRecord(userId, deviceId)
    record.online = true
    record.name = name || record.name
    record.platform = platform || record.platform
    record.connectedAt = connectedAt
    record.lastSeenAt = this.now()
    record.state = 'online'
    const active = record.active
    if (active) {
      if (active.executing) {
        this.finishPower(record, active, 'succeeded')
      } else {
        this.finishPower(record, active, 'failed', 'device_offline')
      }
    }
    // 目标主机重新上线即视为本次唤醒成功
    for (const wake of this.wakes.values()) {
      if (wake.userId === userId && wake.targetDeviceId === deviceId) {
        this.completeWake(wake, true)
      }
    }
    this.persistHost(record)
    this.broadcast(record)
  }

  hostOffline(userId: string, deviceId: string): void {
    const record = this.getRecord(userId, deviceId)
    if (!record) return
    record.online = false
    record.lastSeenAt = this.now()
    const active = record.active
    if (active) {
      if (active.executing && active.action !== 'lock') {
        // 关机/重启/睡眠执行后连接断开属于正常；保留状态等待重新上线，超时后兜底失败。
        if (!active.settleTimer) {
          active.settleTimer = setTimeout(() => {
            const current = record.active
            if (current !== active || !record.online) {
              record.state = 'offline'
              this.finishPower(record, active, 'failed', 'timeout')
            }
          }, 180_000)
          unrefTimer(active.settleTimer)
        }
      } else {
        this.finishPower(record, active, 'failed', 'device_offline')
      }
    }
    if (!record.active) {
      record.state = record.state === 'waking' || record.state === 'wake_failed' ? record.state : 'offline'
    }
    this.handleRelayOffline(record)
    this.persistHost(record)
    this.broadcast(record)
  }

  private normalizeHostCaps(raw: Record<string, unknown>): { caps: RemotePowerCapabilities; lanId: string | null } | null {
    const mode: RemotePowerMode = resolveRemotePowerMode(raw.powerMode, raw.noPower === true)
    const actionsRaw = Array.isArray(raw.actions) ? raw.actions : []
    const actions: RemotePowerAction[] = []
    for (const item of actionsRaw) {
      if (isRemotePowerAction(item) && !actions.includes(item)) actions.push(item)
    }
    if (mode === 'off') actions.length = 0
    const sessionRaw = raw.sessionState
    const sessionState: RemotePowerSessionState =
      sessionRaw === 'logged_in' || sessionRaw === 'locked' || sessionRaw === 'logged_out' ? sessionRaw : 'unknown'
    const wolRaw = (raw.wol && typeof raw.wol === 'object' ? raw.wol : {}) as Record<string, unknown>
    const mac = normalizeRemoteMac(wolRaw.mac)
    const broadcast =
      typeof wolRaw.broadcast === 'string' && wolRaw.broadcast.trim() ? wolRaw.broadcast.trim() : null
    const ipv4 = typeof wolRaw.ipv4 === 'string' && wolRaw.ipv4.trim() ? wolRaw.ipv4.trim() : null
    const adapter = typeof wolRaw.adapter === 'string' && wolRaw.adapter.trim() ? wolRaw.adapter.trim().slice(0, 64) : null
    const lanId = typeof wolRaw.lanId === 'string' && wolRaw.lanId.trim() ? wolRaw.lanId.trim().slice(0, 64) : null
    const supported = mode !== 'off' && wolRaw.supported === true && Boolean(mac) && Boolean(broadcast)
    const relayEligible = mode !== 'off' && wolRaw.relayEligible === true && Boolean(lanId)
    const caps: RemotePowerCapabilities = {
      actions,
      cancellable: raw.cancellable === true && actions.length > 0,
      sleepAvailable: raw.sleepAvailable === true,
      hibernationEnabled: raw.hibernationEnabled === true,
      sessionState,
      powerMode: mode,
      wol: {
        supported,
        mac,
        broadcast: supported ? broadcast : null,
        ipv4: supported ? ipv4 : null,
        adapter: supported ? adapter : null,
        relayEligible,
      },
      probedAt: typeof raw.probedAt === 'number' && Number.isFinite(raw.probedAt) ? Math.round(raw.probedAt) : this.now(),
    }
    return { caps, lanId }
  }

  handleHostMessage(userId: string, deviceId: string, msg: Record<string, unknown>): void {
    const type = msg.type
    if (type === 'host_caps') {
      const record = this.getRecord(userId, deviceId)
      if (!record) return
      const parsed = this.normalizeHostCaps(msg)
      if (!parsed) return
      record.online = true
      record.caps = parsed.caps
      record.lanId = parsed.lanId
      record.lastSeenAt = this.now()
      if (record.state !== 'online' && !record.active && record.state !== 'waking') record.state = 'online'
      this.persistHost(record)
      this.broadcast(record)
      return
    }
    const record = this.getRecord(userId, deviceId)
    if (!record) return
    if (type === 'power_ack') {
      this.handlePowerAck(record, msg)
      return
    }
    if (type === 'power_countdown') {
      this.handlePowerCountdown(record, msg)
      return
    }
    if (type === 'power_cancelled') {
      this.handlePowerCancelled(record, msg)
      return
    }
    if (type === 'wol_ack') {
      this.handleWakeAck(userId, deviceId, msg)
    }
  }

  private handlePowerAck(record: HostRecord, msg: Record<string, unknown>): void {
    const requestId = typeof msg.requestId === 'string' ? msg.requestId : ''
    const active = record.active
    if (!active || !requestId || active.requestId !== requestId) return
    const status = msg.status
    const errorCode = typeof msg.errorCode === 'string' && msg.errorCode ? msg.errorCode : null
    if (status === 'accepted') {
      if (record.state === 'power_pending') {
        record.state = active.delaySec > 0 ? 'power_countdown' : 'power_pending'
      }
      this.updateAudit(requestId, { status: active.delaySec > 0 ? 'countdown' : 'accepted' })
      this.broadcast(record)
      return
    }
    if (status === 'rejected') {
      this.finishPower(record, active, 'rejected', errorCode || 'unsupported_action')
      return
    }
    if (status === 'failed') {
      this.finishPower(record, active, 'failed', errorCode || 'os_command_failed')
      return
    }
    if (status === 'cancelled') {
      this.finishPower(record, active, 'cancelled', null)
      return
    }
    if (status === 'executing') {
      active.executing = true
      if (active.settleTimer) {
        clearTimeout(active.settleTimer)
        active.settleTimer = null
      }
      if (active.action === 'lock') {
        this.finishPower(record, active, 'succeeded', null)
        return
      }
      const nextState: RemotePowerState =
        active.action === 'shutdown'
          ? 'shutting_down'
          : active.action === 'reboot'
            ? 'rebooting'
            : 'sleeping'
      record.state = nextState
      const resultEntry = this.intentResults.get(active.intentHash)
      if (resultEntry) resultEntry.state = nextState
      this.updateAudit(requestId, { status: 'executing' })
      this.persistHost(record)
      this.broadcast(record)
    }
  }

  private handlePowerCountdown(record: HostRecord, msg: Record<string, unknown>): void {
    const requestId = typeof msg.requestId === 'string' ? msg.requestId : ''
    const active = record.active
    if (!active || active.requestId !== requestId || active.executing) return
    if (record.state === 'power_pending' || record.state === 'power_countdown') {
      record.state = 'power_countdown'
      if (typeof msg.expiresAt === 'number' && Number.isFinite(msg.expiresAt)) {
        active.expiresAt = Math.max(active.issuedAt, Math.min(msg.expiresAt, active.issuedAt + 120_000))
      } else if (typeof msg.remainingSec === 'number' && Number.isFinite(msg.remainingSec)) {
        active.expiresAt = this.now() + Math.max(0, Math.min(msg.remainingSec, 120)) * 1000
      }
      const resultEntry = this.intentResults.get(active.intentHash)
      if (resultEntry) resultEntry.expiresAt = active.expiresAt
      this.broadcast(record)
    }
  }

  private handlePowerCancelled(record: HostRecord, msg: Record<string, unknown>): void {
    const requestId = typeof msg.requestId === 'string' ? msg.requestId : ''
    const active = record.active
    if (!active || active.requestId !== requestId) return
    this.finishPower(record, active, 'cancelled', null)
  }

  // ───────────────────────── 远程开机（同局域网中继） ─────────────────────────

  private findRelay(target: HostRecord): HostRecord | null {
    if (!target.lanId) return null
    for (const candidate of this.hosts.values()) {
      if (candidate.userId !== target.userId) continue
      if (candidate.deviceId === target.deviceId) continue
      if (!candidate.online || !candidate.caps) continue
      if (candidate.caps.powerMode === 'off') continue
      if (!candidate.caps.wol.supported || !candidate.caps.wol.relayEligible) continue
      if (!candidate.lanId || candidate.lanId !== target.lanId) continue
      return candidate
    }
    return null
  }

  private hasOfflineRelay(target: HostRecord): boolean {
    if (!target.lanId) return false
    for (const candidate of this.hosts.values()) {
      if (candidate.userId !== target.userId || candidate.deviceId === target.deviceId) continue
      if (candidate.online || !candidate.caps || candidate.caps.powerMode === 'off') continue
      if (!candidate.caps.wol.supported || !candidate.caps.wol.relayEligible) continue
      if (candidate.lanId === target.lanId) return true
    }
    return false
  }

  requestWake(userId: string, deviceId: string): RemoteWakeResult & { ok: boolean; reason?: string; relayDeviceId?: string | null } {
    const record = this.getRecord(userId, deviceId)
    if (!record) {
      return { ok: false, requestId: '', deviceId, via: null, mac: null, online: false, status: 'wake_failed', expiresAt: null, reason: 'device_not_found' }
    }
    if (record.online) {
      return {
        ok: true,
        requestId: randomId(),
        deviceId,
        via: null,
        mac: this.publicCaps(record).wol.mac,
        online: true,
        status: 'online',
        expiresAt: null,
      }
    }
    const caps = record.caps
    if (!caps || caps.powerMode === 'off' || !caps.wol.supported || !caps.wol.relayEligible) {
      return { ok: false, requestId: '', deviceId, via: null, mac: null, online: false, status: 'wake_failed', expiresAt: null, reason: 'wol_not_supported' }
    }
    const mac = normalizeRemoteMac(caps.wol.mac)
    const broadcast = caps.wol.broadcast
    if (!mac || !broadcast) {
      return { ok: false, requestId: '', deviceId, via: null, mac: null, online: false, status: 'wake_failed', expiresAt: null, reason: 'no_mac' }
    }
    const existing = [...this.wakes.values()].find((w) => w.userId === userId && w.targetDeviceId === deviceId)
    if (existing) {
      return {
        ok: true,
        requestId: existing.requestId,
        deviceId,
        via: existing.relayName,
        mac: existing.mac,
        online: false,
        status: 'waking',
        expiresAt: existing.expiresAt,
        relayDeviceId: existing.relayDeviceId,
        attempts: existing.attempts,
      }
    }
    const relay = this.findRelay(record)
    if (!relay) {
      const reason = this.hasOfflineRelay(record) ? 'relay_offline' : 'no_relay'
      return { ok: false, requestId: '', deviceId, via: null, mac, online: false, status: 'wake_failed', expiresAt: null, reason }
    }
    const now = this.now()
    record.wakeEvents = this.enforceRate(record.wakeEvents, REMOTE_POWER_RATE_LIMIT_PER_MIN, 'rate_limited')
    const requestId = randomId()
    const wake: WakeState = {
      requestId,
      userId,
      targetDeviceId: deviceId,
      relayDeviceId: relay.deviceId,
      relayName: relay.name,
      mac,
      broadcast,
      attempts: 0,
      ackReceived: false,
      createdAt: now,
      expiresAt: now + REMOTE_WAKE_TTL_SEC * 1000,
      overallTimer: null,
      ackTimer: null,
      retryTimer: null,
    }
    this.wakes.set(requestId, wake)
    record.wakeRequest = wake
    record.state = 'waking'
    record.lastWakeRequestId = requestId
    record.lastPowerErrorCode = null
    record.lastPowerFinishedAt = null
    record.lastWakeStartedAt = now
    this.insertAudit({
      ...this.auditRow(record, requestId, 'wake'),
      status: 'wake_requested',
      relayDeviceId: relay.deviceId,
    })
    wake.overallTimer = setTimeout(() => {
      if (this.wakes.get(requestId) === wake) this.completeWake(wake, false, 'target_timeout')
    }, REMOTE_WAKE_TTL_SEC * 1000)
    unrefTimer(wake.overallTimer)
    this.sendWakeAttempt(record, wake)
    if (!this.wakes.has(requestId)) {
      const failed = record.lastPowerErrorCode || 'relay_failed'
      return { ok: false, requestId, deviceId, via: null, mac, online: false, status: 'wake_failed', expiresAt: null, reason: failed }
    }
    this.persistHost(record)
    this.broadcast(record)
    return {
      ok: true,
      requestId,
      deviceId,
      via: wake.relayName,
      mac,
      online: false,
      status: 'waking',
      expiresAt: wake.expiresAt,
      relayDeviceId: wake.relayDeviceId,
      attempts: wake.attempts,
    }
  }

  private clearWakeTimers(wake: WakeState): void {
    for (const timer of [wake.overallTimer, wake.ackTimer, wake.retryTimer]) {
      if (timer) clearTimeout(timer)
    }
    wake.overallTimer = null
    wake.ackTimer = null
    wake.retryTimer = null
  }

  private sendWakeAttempt(record: HostRecord, wake: WakeState): void {
    const relay = this.getRecord(wake.userId, wake.relayDeviceId || '')
    if (!relay || !relay.online) {
      const next = this.findRelay(record)
      if (!next) {
        this.completeWake(wake, false, this.hasOfflineRelay(record) ? 'relay_offline' : 'no_relay')
        return
      }
      wake.relayDeviceId = next.deviceId
      wake.relayName = next.name
    }
    wake.attempts += 1
    wake.ackReceived = false
    const sent = this.transport.sendToHost(wake.userId, wake.relayDeviceId!, {
      type: 'wol_send',
      version: 1,
      requestId: wake.requestId,
      mac: wake.mac,
      broadcast: wake.broadcast,
      targetDeviceId: wake.targetDeviceId,
    })
    if (!sent) {
      if (wake.attempts >= REMOTE_WAKE_MAX_ATTEMPTS) {
        this.completeWake(wake, false, 'relay_offline')
        return
      }
      wake.retryTimer = setTimeout(() => {
        if (this.wakes.get(wake.requestId) === wake) this.sendWakeAttempt(record, wake)
      }, 1000)
      unrefTimer(wake.retryTimer)
      return
    }
    this.updateAudit(wake.requestId, { status: 'wake_sent', relayDeviceId: wake.relayDeviceId })
    if (wake.ackTimer) clearTimeout(wake.ackTimer)
    wake.ackTimer = setTimeout(() => {
      if (this.wakes.get(wake.requestId) !== wake || wake.ackReceived) return
      if (wake.attempts >= REMOTE_WAKE_MAX_ATTEMPTS) {
        this.completeWake(wake, false, 'relay_failed')
        return
      }
      wake.retryTimer = setTimeout(() => {
        if (this.wakes.get(wake.requestId) === wake) this.sendWakeAttempt(record, wake)
      }, 500)
      unrefTimer(wake.retryTimer)
    }, REMOTE_WAKE_ACK_TIMEOUT_SEC * 1000)
    unrefTimer(wake.ackTimer)
  }

  private handleWakeAck(userId: string, relayDeviceId: string, msg: Record<string, unknown>): void {
    const requestId = typeof msg.requestId === 'string' ? msg.requestId : ''
    const wake = this.wakes.get(requestId)
    if (!wake || wake.userId !== userId) return
    if (wake.relayDeviceId && wake.relayDeviceId !== relayDeviceId) return
    if (wake.ackTimer) {
      clearTimeout(wake.ackTimer)
      wake.ackTimer = null
    }
    if (msg.ok === true) {
      wake.ackReceived = true
      return
    }
    const record = this.getRecord(wake.userId, wake.targetDeviceId)
    if (!record) return
    if (wake.attempts >= REMOTE_WAKE_MAX_ATTEMPTS) {
      this.completeWake(wake, false, 'relay_failed')
      return
    }
    wake.retryTimer = setTimeout(() => {
      if (this.wakes.get(wake.requestId) === wake) this.sendWakeAttempt(record, wake)
    }, 1000)
    unrefTimer(wake.retryTimer)
  }

  private handleRelayOffline(relay: HostRecord): void {
    for (const wake of [...this.wakes.values()]) {
      if (wake.userId !== relay.userId || wake.relayDeviceId !== relay.deviceId) continue
      if (wake.ackReceived) continue
      const target = this.getRecord(wake.userId, wake.targetDeviceId)
      if (!target) continue
      if (wake.attempts >= REMOTE_WAKE_MAX_ATTEMPTS) {
        this.completeWake(wake, false, 'relay_offline')
        continue
      }
      const next = this.findRelay(target)
      if (!next) {
        this.completeWake(wake, false, 'relay_offline')
        continue
      }
      if (wake.ackTimer) {
        clearTimeout(wake.ackTimer)
        wake.ackTimer = null
      }
      wake.relayDeviceId = next.deviceId
      wake.relayName = next.name
      if (wake.retryTimer) clearTimeout(wake.retryTimer)
      wake.retryTimer = setTimeout(() => {
        if (this.wakes.get(wake.requestId) === wake) this.sendWakeAttempt(target, wake)
      }, 500)
      unrefTimer(wake.retryTimer)
    }
  }

  private completeWake(wake: WakeState, success: boolean, failureCode?: string): void {
    if (this.wakes.get(wake.requestId) !== wake) return
    this.clearWakeTimers(wake)
    this.wakes.delete(wake.requestId)
    const record = this.getRecord(wake.userId, wake.targetDeviceId)
    if (!record) return
    if (success) {
      record.state = 'online'
      record.lastPowerErrorCode = null
      this.updateAudit(wake.requestId, { status: 'wake_succeeded', errorCode: null, finishedAt: this.now() })
    } else {
      record.state = record.online ? 'online' : 'wake_failed'
      record.lastPowerErrorCode = failureCode || 'target_timeout'
      this.updateAudit(wake.requestId, {
        status: 'wake_failed',
        errorCode: failureCode || 'target_timeout',
        finishedAt: this.now(),
      })
    }
    record.lastPowerFinishedAt = this.now()
    this.persistHost(record)
    this.broadcast(record)
  }
}

/** 服务端全局单例（ws-remote 会把实际 WS transport 注入进来）。 */
export const remotePowerManager = new RemotePowerManager()

export function setRemotePowerTransport(transport: RemotePowerTransport): void {
  remotePowerManager.setTransport(transport)
}

export function errorBodyOf(err: unknown): { status: number; code: string; message: string } {
  if (err instanceof RemotePowerError) {
    return { status: err.status, code: err.code, message: remotePowerErrorMessageZh(err.code, err.message) }
  }
  return { status: 500, code: 'internal_error', message: REMOTE_POWER_ERROR_MESSAGES_ZH.os_command_failed || '电源操作失败' }
}