// 健康板块（AI 健康）数据表：health_profiles（健康档案，1 用户 1 行）+ health_records（指标流水）。
// 设计取舍：
// - 指标用「一行一条记录」的窄表而不是每指标一列：手动录入与设备同步（Health Connect / HealthKit）走同一张表，
//   趋势图只需按 metric + measured_at 范围查询；指标词典与参考范围在 @ihui/shared/health 单一真相源。
// - external_id 用于设备/导入去重：同一用户 + 同一来源 + 同一外部 ID 只留一行（Postgres 唯一索引里 NULL 互不相等，
//   手动记录 external_id 为 NULL 不受约束）。

import {
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const healthProfiles = pgTable(
  'health_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    heightCm: doublePrecision('height_cm'),
    birthYear: integer('birth_year'),
    sex: varchar('sex', { length: 10 }),
    bloodType: varchar('blood_type', { length: 8 }),
    allergies: text('allergies'),
    chronicConditions: text('chronic_conditions'),
    medications: text('medications'),
    familyHistory: text('family_history'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userUnique: uniqueIndex('ux_health_profiles_user').on(t.userId),
  }),
)

export const healthRecords = pgTable(
  'health_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    /** 指标 key，取值见 @ihui/shared/health HEALTH_METRICS */
    metric: varchar('metric', { length: 24 }).notNull(),
    /** 数值型指标的值（文本型为 NULL） */
    value: doublePrecision('value'),
    /** 文本型指标（如症状记录）内容 */
    valueText: text('value_text'),
    unit: varchar('unit', { length: 16 }).notNull().default(''),
    measuredAt: timestamp('measured_at', { withTimezone: true }).notNull(),
    /** manual | health_connect | healthkit | wearable | import */
    source: varchar('source', { length: 24 }).notNull().default('manual'),
    /** 外部来源唯一 ID（设备同步去重用）；手动记录为 NULL */
    externalId: varchar('external_id', { length: 160 }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userTimeIdx: index('ix_health_records_user_time').on(t.userId, t.measuredAt),
    userMetricTimeIdx: index('ix_health_records_user_metric_time').on(t.userId, t.metric, t.measuredAt),
    externalUnique: uniqueIndex('ux_health_records_user_source_external').on(
      t.userId,
      t.source,
      t.externalId,
    ),
  }),
)

export type HealthProfileRow = typeof healthProfiles.$inferSelect
export type HealthRecordRow = typeof healthRecords.$inferSelect