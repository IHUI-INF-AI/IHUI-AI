/**
 * 社保台账的本地表定义(2026-12-14)。
 *
 * 为什么在 API 侧再声明一次:apps/api 的 `@ihui/database` 实际指向生产部署目录
 * (D:\DevEnv\ihui-prod\packages\database),主工作树新增的导出在类型检查期看不到。
 * 字段名、类型、索引名与 packages/database/src/schema 下的定义逐项一致;
 * 迁移仍由仓库正式 SQL 执行,这里只解决“代码已写、类型解析不到”。
 */
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const socialInsuranceUnitReceipt = pgTable(
  'social_insurance_unit_receipt',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    receiptType: varchar('receipt_type', { length: 20 }).notNull(),
    platformRef: varchar('platform_ref', { length: 100 }),
    amount: numeric('amount', { precision: 12, scale: 2 }).default('0').notNull(),
    paidAt: date('paid_at'),
    voucherNo: varchar('voucher_no', { length: 100 }),
    note: varchar('note', { length: 500 }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index('ix_social_ins_unit_receipt_period').on(t.periodMonth),
    typeIdx: index('ix_social_ins_unit_receipt_type').on(t.receiptType),
  }),
)

export const socialInsuranceOfficialJob = pgTable(
  'social_insurance_official_job',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    jobType: varchar('job_type', { length: 20 }).notNull(),
    status: varchar('status', { length: 24 }).default('pending').notNull(),
    officialRef: varchar('official_ref', { length: 120 }),
    amount: numeric('amount', { precision: 12, scale: 2 }),
    evidencePath: text('evidence_path'),
    evidenceSha256: varchar('evidence_sha256', { length: 64 }),
    evidenceSourceUrl: text('evidence_source_url'),
    message: varchar('message', { length: 500 }),
    logLines: jsonb('log_lines').$type<string[]>().default([]).notNull(),
    attempts: integer('attempts').default(0).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    operatorId: uuid('operator_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index('ix_social_ins_official_job_period').on(t.periodMonth),
    statusIdx: index('ix_social_ins_official_job_status').on(t.status),
    periodTypeUq: uniqueIndex('uq_social_ins_official_job_period_type').on(
      t.periodMonth,
      t.jobType,
    ),
  }),
)

export const socialInsuranceOfficialScript = pgTable(
  'social_insurance_official_script',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobType: varchar('job_type', { length: 20 }).notNull(),
    version: integer('version').default(1).notNull(),
    calibrated: boolean('calibrated').default(false).notNull(),
    steps: jsonb('steps').$type<unknown[]>().default([]).notNull(),
    note: varchar('note', { length: 500 }),
    calibratedBy: uuid('calibrated_by'),
    calibratedAt: timestamp('calibrated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    typeUq: uniqueIndex('uq_social_ins_official_script_type').on(t.jobType),
  }),
)
