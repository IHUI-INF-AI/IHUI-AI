// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保官方渠道代办(2026-12-14)。
 *
 * 两张表:
 *   · social_insurance_official_job    代办任务:某账期要办申报/缴款/取证明,执行到哪一步、拿到什么官方回执
 *   · social_insurance_official_script 步骤脚本:每类业务在官方页面上怎么点,校准通过后才允许自动执行
 *
 * 关键约束:脚本未校准(calibrated=false)时不执行、不落回执;
 * 金额与流水号一律来自官方页面或官方文件,本系统不生成。
 */
import { sql } from 'drizzle-orm'
import {
  boolean,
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

import { users } from './users.js'

export const JOB_TYPES = [
  'salary',
  'personnel',
  'personnel_change',
  'personnel_stop',
  'medical_stop',
  'flexible_hrss_stop',
  'flexible_medical_stop',
  'resident_medical_stop',
  'declaration',
  'assessment',
  'payment',
  'proof',
  'records',
  'agreement',
  'statistics',
  'project',
  'transfer',
  'refund',
  'personal',
] as const
export type OfficialJobType = (typeof JOB_TYPES)[number]

export const JOB_STATUS = [
  'pending',
  'running',
  'succeeded',
  'failed',
  'needs_calibration',
  'session_missing',
] as const
export type OfficialJobStatus = (typeof JOB_STATUS)[number]

export const socialInsuranceOfficialJob = pgTable(
  'social_insurance_official_job',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    jobType: varchar('job_type', { length: 20 }).notNull(),
    status: varchar('status', { length: 24 }).default('pending').notNull(),
    /** 官方页面/文件里拿到的流水号或凭证书号 */
    officialRef: varchar('official_ref', { length: 120 }),
    amount: numeric('amount', { precision: 12, scale: 2 }),
    /** 官方证据文件(private/uploads 下的相对路径) */
    evidencePath: text('evidence_path'),
    evidenceSha256: varchar('evidence_sha256', { length: 64 }),
    evidenceSourceUrl: text('evidence_source_url'),
    /** 停保类事项对应的单位职工档案与人员快照(非停保事项为空) */
    employeeId: uuid('employee_id'),
    /** 个人停保类事项对应的个人参保档案(灵活就业/城乡居民停保) */
    profileId: uuid('profile_id'),
    subjectName: varchar('subject_name', { length: 60 }),
    subjectIdCard: varchar('subject_id_card', { length: 32 }),
    stopReason: varchar('stop_reason', { length: 200 }),
    /** 停保备注(如城乡居民医保暂停原因选“其他原因中断缴费”时备注转参灵活就业职工保险) */
    stopNote: varchar('stop_note', { length: 200 }),
    /** 停保日期(YYYY-MM-DD),个人停保按官方表单填写 */
    stopDate: varchar('stop_date', { length: 10 }),
    /** 居民停保等需要上传的材料文件(private/uploads 下的相对路径) */
    materials: jsonb('materials').$type<OfficialJobMaterial[]>().default([]).notNull(),
    /** 官方页面办结后的结果摘要(不编造,只记录页面原文摘录) */
    resultSummary: varchar('result_summary', { length: 500 }),
    /** 失败/阻断原因,面向业务中文 */
    message: varchar('message', { length: 500 }),
    logLines: jsonb('log_lines').$type<string[]>().default([]).notNull(),
    attempts: integer('attempts').default(0).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    operatorId: uuid('operator_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index('ix_social_ins_official_job_period').on(t.periodMonth),
    statusIdx: index('ix_social_ins_official_job_status').on(t.status),
    profileIdx: index('ix_social_ins_official_job_profile').on(t.profileId),
    periodTypeUq: uniqueIndex('uq_social_ins_official_job_period_type_plain')
      .on(t.periodMonth, t.jobType)
      .where(sql`${t.employeeId} IS NULL AND ${t.profileId} IS NULL`),
    periodTypeEmployeeUq: uniqueIndex('uq_social_ins_official_job_period_type_employee')
      .on(t.periodMonth, t.jobType, t.employeeId)
      .where(sql`${t.employeeId} IS NOT NULL`),
    periodTypeProfileUq: uniqueIndex('uq_social_ins_official_job_period_type_profile')
      .on(t.periodMonth, t.jobType, t.profileId)
      .where(sql`${t.profileId} IS NOT NULL`),
  }),
)

export interface OfficialJobMaterial {
  path: string
  name: string
  mime?: string
  size?: number
  sha256?: string
}

export interface OfficialStep {
  type:
    | 'goto'
    | 'waitFor'
    | 'click'
    | 'clickText'
    | 'clickAnyText'
    | 'type'
    | 'typeByLabel'
    | 'typeOptionalByLabel'
    | 'selectByLabel'
    | 'selectOptionalByLabel'
    | 'checkRowByText'
    | 'uploadFile'
    | 'waitForAnyText'
    | 'assertAnyText'
    | 'extract'
    | 'assertText'
    | 'sleep'
    | 'fetchFile'
  /** 页面地址,支持 ${period} 等占位符 */
  url?: string
  /** 在页面里求值的表达式 */
  expression?: string
  selector?: string
  /** 按可见文字定位控件(官网改版后仍可用,比写死选择器稳) */
  text?: string
  /** 多个候选文字任选其一(兼容官网菜单/按钮改版后的不同叫法) */
  texts?: string[]
  /** 按字段名定位输入框/下拉框 */
  label?: string
  value?: string
  name?: string
  ms?: number
  timeoutMs?: number
  /** 缺少控件或为空时跳过,不阻断后续步骤 */
  optional?: boolean
  /** 上传承控件的序号(从 0 开始,默认 0) */
  index?: number
  /** 最终提交类步骤,预检时在它之前停住,不发送业务申请 */
  commit?: boolean
  /** assertText 期望包含的文本,或 extract 结果必须匹配的正则 */
  expect?: string
}

export const socialInsuranceOfficialScript = pgTable(
  'social_insurance_official_script',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobType: varchar('job_type', { length: 20 }).notNull(),
    version: integer('version').default(1).notNull(),
    /** false = 尚未在真实页面校准,禁止自动执行 */
    calibrated: boolean('calibrated').default(false).notNull(),
    steps: jsonb('steps').$type<OfficialStep[]>().default([]).notNull(),
    note: varchar('note', { length: 500 }),
    calibratedBy: uuid('calibrated_by').references(() => users.id, { onDelete: 'set null' }),
    calibratedAt: timestamp('calibrated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    typeUq: uniqueIndex('uq_social_ins_official_script_type').on(t.jobType),
  }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
