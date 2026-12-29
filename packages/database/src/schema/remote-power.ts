// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
  uniqueIndex,
  jsonb,
} from 'drizzle-orm/pg-core'

/**
 * 远程主机电源状态表（RP-60）：
 * 与旧 IoT `remote_devices` 表按 `userId + deviceId` 逻辑关联，不混用旧字段。
 * 仅保存电源能力快照、最近状态、最近唤醒请求；不保存 token/密码/完整 IP。
 */
export const remoteHostPower = pgTable(
  'remote_host_power',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    deviceId: varchar('device_id', { length: 128 }).notNull(),
    powerCapsJson: jsonb('power_caps_json'),
    powerState: varchar('power_state', { length: 32 }).default('offline').notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    lastWakeRequestId: varchar('last_wake_request_id', { length: 64 }),
    lastPowerAction: varchar('last_power_action', { length: 32 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userDeviceUidx: uniqueIndex('remote_host_power_user_device_uidx').on(t.userId, t.deviceId),
    deviceIdx: index('remote_host_power_device_idx').on(t.deviceId),
    stateIdx: index('remote_host_power_state_idx').on(t.powerState),
  }),
)

/**
 * 远程电源审计表：每次 intent 执行 / 取消 / 唤醒尝试的终态或阶段结果。
 * 错误码只存白名单业务码，不存堆栈、路径或完整 IP。
 */
export const remotePowerAudit = pgTable(
  'remote_power_audit',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    requestId: varchar('request_id', { length: 64 }).notNull().unique(),
    userId: uuid('user_id').notNull(),
    deviceId: varchar('device_id', { length: 128 }).notNull(),
    action: varchar('action', { length: 32 }).notNull(),
    status: varchar('status', { length: 32 }).notNull(),
    errorCode: varchar('error_code', { length: 64 }),
    delaySec: integer('delay_sec'),
    relayDeviceId: varchar('relay_device_id', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => ({
    deviceTimeIdx: index('remote_power_audit_device_time_idx').on(t.deviceId, t.createdAt),
    userTimeIdx: index('remote_power_audit_user_time_idx').on(t.userId, t.createdAt),
    statusIdx: index('remote_power_audit_status_idx').on(t.status),
  }),
)