// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 社保台账的本地表定义(2026-12-14)。
 *
 * 为什么在 API 侧再声明一次:apps/api 的 `@ihui/database` 实际指向生产部署目录
 * (D:\DevEnv\ihui-prod\packages\database),主工作树新增的导出在类型检查期看不到。
 * 字段名、类型、索引名与 packages/database/src/schema 下的定义逐项一致;
 * 迁移仍由仓库正式 SQL 执行,这里只解决“代码已写、类型解析不到”。
 */
import { sql } from 'drizzle-orm'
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
    /** 停保类事项对应的单位职工档案与人员快照(非停保事项为空) */
    employeeId: uuid('employee_id'),
    /** 停保类事项对应的个人参保档案(灵活就业/城乡居民停保) */
    profileId: uuid('profile_id'),
    subjectName: varchar('subject_name', { length: 60 }),
    subjectIdCard: varchar('subject_id_card', { length: 32 }),
    stopReason: varchar('stop_reason', { length: 200 }),
    /** 停保备注(如城乡居民医保选其他原因中断缴费时的备注) */
    stopNote: varchar('stop_note', { length: 200 }),
    /** 停保日期(YYYY-MM-DD),灵活就业/居民停保办理时按官方表单填写 */
    stopDate: varchar('stop_date', { length: 10 }),
    /** 居民停保等需要上传的材料文件(private/uploads 下的相对路径) */
    materials: jsonb('materials').$type<{ path: string; name: string; mime?: string; size?: number; sha256?: string }[]>().default([]).notNull(),
    /** 官方页面办结后的结果摘要(只记录页面原文摘录) */
    resultSummary: varchar('result_summary', { length: 500 }),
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

/** 个人参保台账(灵活就业/城乡居民):一人一条,按登录用户归属 */
export const socialInsuranceProfile = pgTable(
  'social_insurance_profile',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    insuredName: varchar('insured_name', { length: 100 }).notNull(),
    insuredType: varchar('insured_type', { length: 20 }).notNull(),
    insuredIdCard: varchar('insured_id_card', { length: 32 }).default('').notNull(),
    insuredPhone: varchar('insured_phone', { length: 20 }).default('').notNull(),
    regionName: varchar('region_name', { length: 100 }).notNull(),
    pensionStatus: varchar('pension_status', { length: 20 }).default('active').notNull(),
    medicalStatus: varchar('medical_status', { length: 20 }).default('active').notNull(),
    pensionBase: numeric('pension_base', { precision: 12, scale: 2 }),
    medicalBase: numeric('medical_base', { precision: 12, scale: 2 }),
    monthlyPension: numeric('monthly_pension', { precision: 12, scale: 2 }),
    monthlyMedical: numeric('monthly_medical', { precision: 12, scale: 2 }),
    payDay: integer('pay_day').default(15).notNull(),
    startMonth: varchar('start_month', { length: 7 }),
    note: varchar('note', { length: 500 }),
    enabled: boolean('enabled').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userUq: uniqueIndex('uq_social_ins_profile_user').on(t.userId),
  }),
)

export const socialInsurancePayment = pgTable(
  'social_insurance_payment',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    profileId: uuid('profile_id').notNull(),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    pensionAmount: numeric('pension_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    medicalAmount: numeric('medical_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull(),
    status: varchar('status', { length: 20 }).default('paid').notNull(),
    paidAt: date('paid_at'),
    voucherNo: varchar('voucher_no', { length: 100 }),
    source: varchar('source', { length: 20 }).default('manual').notNull(),
    note: varchar('note', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    profileMonthUq: uniqueIndex('uq_social_ins_pay_profile_month').on(t.profileId, t.periodMonth),
    periodIdx: index('ix_social_ins_pay_period').on(t.periodMonth),
    statusIdx: index('ix_social_ins_pay_status').on(t.status),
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

/* 业务台(2026-12-14):职工档案、工资申报、社保费申报、缴款、凭证、证明、三方协议。 */

export const socialInsuranceEmployee = pgTable(
  'social_insurance_employee',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    unitNo: varchar('unit_no', { length: 40 }).default('').notNull(),
    employeeNo: varchar('employee_no', { length: 40 }).default('').notNull(),
    name: varchar('name', { length: 60 }).notNull(),
    idCard: varchar('id_card', { length: 32 }).default('').notNull(),
    phone: varchar('phone', { length: 20 }).default('').notNull(),
    groupName: varchar('group_name', { length: 40 }).default('').notNull(),
    socialOrg: varchar('social_org', { length: 80 }).default('').notNull(),
    insuranceTypes: jsonb('insurance_types').$type<string[]>().default([]).notNull(),
    status: varchar('status', { length: 20 }).default('active').notNull(),
    joinedMonth: varchar('joined_month', { length: 7 }),
    leftMonth: varchar('left_month', { length: 7 }),
    wageBase: numeric('wage_base', { precision: 12, scale: 2 }).default('0').notNull(),
    wageEffectiveMonth: varchar('wage_effective_month', { length: 7 }),
    note: varchar('note', { length: 500 }),
    enabled: boolean('enabled').default(true).notNull(),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    employeeNoUq: uniqueIndex('uq_social_ins_employee_no').on(t.unitNo, t.employeeNo),
    statusIdx: index('ix_social_ins_employee_status').on(t.status),
    groupIdx: index('ix_social_ins_employee_group').on(t.groupName),
  }),
)

export const socialInsuranceWageDeclaration = pgTable(
  'social_insurance_wage_declaration',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    kind: varchar('kind', { length: 20 }).default('annual').notNull(),
    status: varchar('status', { length: 20 }).default('draft').notNull(),
    itemCount: integer('item_count').default(0).notNull(),
    officialRef: varchar('official_ref', { length: 120 }),
    message: varchar('message', { length: 500 }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index('ix_social_ins_wage_decl_period').on(t.periodMonth),
    statusIdx: index('ix_social_ins_wage_decl_status').on(t.status),
  }),
)

export const socialInsuranceWageItem = pgTable(
  'social_insurance_wage_item',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    declarationId: uuid('declaration_id').notNull(),
    employeeId: uuid('employee_id'),
    employeeName: varchar('employee_name', { length: 60 }).default('').notNull(),
    employeeNo: varchar('employee_no', { length: 40 }).default('').notNull(),
    wageBase: numeric('wage_base', { precision: 12, scale: 2 }).default('0').notNull(),
    previousWage: numeric('previous_wage', { precision: 12, scale: 2 }),
    effectiveMonth: varchar('effective_month', { length: 7 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    declIdx: index('ix_social_ins_wage_item_decl').on(t.declarationId),
  }),
)

export const socialInsuranceDeclaration = pgTable(
  'social_insurance_declaration',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    kind: varchar('kind', { length: 20 }).default('daily').notNull(),
    status: varchar('status', { length: 20 }).default('draft').notNull(),
    personCount: integer('person_count').default(0).notNull(),
    pensionAmount: numeric('pension_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    medicalAmount: numeric('medical_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    injuryAmount: numeric('injury_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    unemploymentAmount: numeric('unemployment_amount', { precision: 12, scale: 2 })
      .default('0')
      .notNull(),
    maternityAmount: numeric('maternity_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    officialRef: varchar('official_ref', { length: 120 }),
    declaredAt: timestamp('declared_at', { withTimezone: true }),
    note: varchar('note', { length: 500 }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodKindUq: uniqueIndex('uq_social_ins_decl_period_kind').on(t.periodMonth, t.kind),
    statusIdx: index('ix_social_ins_decl_status').on(t.status),
  }),
)

export const socialInsurancePaymentOrder = pgTable(
  'social_insurance_payment_order',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    declarationId: uuid('declaration_id'),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    method: varchar('method', { length: 20 }).default('agreement').notNull(),
    status: varchar('status', { length: 20 }).default('pending').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).default('0').notNull(),
    serialNo: varchar('serial_no', { length: 120 }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    message: varchar('message', { length: 500 }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index('ix_social_ins_pay_order_period').on(t.periodMonth),
    statusIdx: index('ix_social_ins_pay_order_status').on(t.status),
  }),
)

export const socialInsuranceBankVoucher = pgTable(
  'social_insurance_bank_voucher',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    paymentOrderId: uuid('payment_order_id'),
    status: varchar('status', { length: 20 }).default('unpaid').notNull(),
    printedAt: timestamp('printed_at', { withTimezone: true }).defaultNow().notNull(),
    voidReason: varchar('void_reason', { length: 300 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    orderIdx: index('ix_social_ins_bank_voucher_order').on(t.paymentOrderId),
  }),
)

export const socialInsuranceCertificate = pgTable(
  'social_insurance_certificate',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodMonth: varchar('period_month', { length: 7 }),
    kind: varchar('kind', { length: 24 }).default('tax_proof').notNull(),
    source: varchar('source', { length: 20 }).default('official').notNull(),
    employeeId: uuid('employee_id'),
    employeeName: varchar('employee_name', { length: 60 }),
    filePath: text('file_path'),
    sha256: varchar('sha256', { length: 64 }),
    sourceUrl: text('source_url'),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    note: varchar('note', { length: 500 }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index('ix_social_ins_cert_period').on(t.periodMonth),
    kindIdx: index('ix_social_ins_cert_kind').on(t.kind),
  }),
)

export const socialInsuranceAgreement = pgTable(
  'social_insurance_agreement',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    unitNo: varchar('unit_no', { length: 40 }).default('').notNull(),
    bankName: varchar('bank_name', { length: 80 }).notNull(),
    accountName: varchar('account_name', { length: 80 }).default('').notNull(),
    accountNo: varchar('account_no', { length: 64 }).default('').notNull(),
    taxOrg: varchar('tax_org', { length: 80 }).default('').notNull(),
    status: varchar('status', { length: 20 }).default('pending').notNull(),
    signedAt: date('signed_at'),
    note: varchar('note', { length: 500 }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index('ix_social_ins_agreement_status').on(t.status),
  }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
