// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保业务台(2026-12-14)。
 *
 * 官方「社保费管理客户端」的日常工作量集中在三件事:人(职工参保档案)、
 * 钱(缴费工资→应缴→申报→缴款)、票(完税证明与缴费记录)。本组表把这三件事
 * 的**业务数据**落在本系统,让经办人不必先开客户端再手工抄一遍。
 *
 * 边界:本组表只承载企业自己的业务数据与官方回执。完税证明等凭证仍只收
 * 官方原件(见 social_insurance_certificate.source='official'),不在这里造票。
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

import { users } from './users.js'

/** 职工参保档案:客户端「职工参保信息管理」的落点 */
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
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    employeeNoUq: uniqueIndex('uq_social_ins_employee_no').on(table.unitNo, table.employeeNo),
    statusIdx: index('ix_social_ins_employee_status').on(table.status),
    groupIdx: index('ix_social_ins_employee_group').on(table.groupName),
  }),
)

/** 缴费工资申报单:年度申报 / 年度调整 / 月度申报 */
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
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    periodIdx: index('ix_social_ins_wage_decl_period').on(table.periodMonth),
    statusIdx: index('ix_social_ins_wage_decl_status').on(table.status),
  }),
)

/** 缴费工资申报明细:一名职工一行 */
export const socialInsuranceWageItem = pgTable(
  'social_insurance_wage_item',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    declarationId: uuid('declaration_id')
      .notNull()
      .references(() => socialInsuranceWageDeclaration.id, { onDelete: 'cascade' }),
    employeeId: uuid('employee_id').references(() => socialInsuranceEmployee.id, {
      onDelete: 'set null',
    }),
    employeeName: varchar('employee_name', { length: 60 }).default('').notNull(),
    employeeNo: varchar('employee_no', { length: 40 }).default('').notNull(),
    wageBase: numeric('wage_base', { precision: 12, scale: 2 }).default('0').notNull(),
    previousWage: numeric('previous_wage', { precision: 12, scale: 2 }),
    effectiveMonth: varchar('effective_month', { length: 7 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    declIdx: index('ix_social_ins_wage_item_decl').on(table.declarationId),
  }),
)

/** 社保费申报单:按属期汇总应缴并申报 */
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
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    periodKindUq: uniqueIndex('uq_social_ins_decl_period_kind').on(table.periodMonth, table.kind),
    statusIdx: index('ix_social_ins_decl_status').on(table.status),
  }),
)

/** 缴款单:一次申报对应一笔缴款 */
export const socialInsurancePaymentOrder = pgTable(
  'social_insurance_payment_order',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    declarationId: uuid('declaration_id').references(() => socialInsuranceDeclaration.id, {
      onDelete: 'set null',
    }),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    method: varchar('method', { length: 20 }).default('agreement').notNull(),
    status: varchar('status', { length: 20 }).default('pending').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).default('0').notNull(),
    serialNo: varchar('serial_no', { length: 120 }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    message: varchar('message', { length: 500 }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    periodIdx: index('ix_social_ins_pay_order_period').on(table.periodMonth),
    statusIdx: index('ix_social_ins_pay_order_status').on(table.status),
  }),
)

/** 银行端缴费凭证打印记录(对应客户端「缴费凭证打印记录」) */
export const socialInsuranceBankVoucher = pgTable(
  'social_insurance_bank_voucher',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    paymentOrderId: uuid('payment_order_id').references(() => socialInsurancePaymentOrder.id, {
      onDelete: 'cascade',
    }),
    status: varchar('status', { length: 20 }).default('unpaid').notNull(),
    printedAt: timestamp('printed_at', { withTimezone: true }).defaultNow().notNull(),
    voidReason: varchar('void_reason', { length: 300 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orderIdx: index('ix_social_ins_bank_voucher_order').on(table.paymentOrderId),
  }),
)

/** 证明与记录归档:完税证明(官方原件)、单位/职工缴费记录 */
export const socialInsuranceCertificate = pgTable(
  'social_insurance_certificate',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodMonth: varchar('period_month', { length: 7 }),
    kind: varchar('kind', { length: 24 }).default('tax_proof').notNull(),
    source: varchar('source', { length: 20 }).default('official').notNull(),
    employeeId: uuid('employee_id').references(() => socialInsuranceEmployee.id, {
      onDelete: 'set null',
    }),
    employeeName: varchar('employee_name', { length: 60 }),
    filePath: text('file_path'),
    sha256: varchar('sha256', { length: 64 }),
    sourceUrl: text('source_url'),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    note: varchar('note', { length: 500 }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    periodIdx: index('ix_social_ins_cert_period').on(table.periodMonth),
    kindIdx: index('ix_social_ins_cert_kind').on(table.kind),
  }),
)

/** 单位三方协议台账(对应客户端「单位三方协议管理」) */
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
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('ix_social_ins_agreement_status').on(table.status),
  }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
