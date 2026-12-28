import { index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { hrEmployee } from './hr-ai-management.js';
import { hrPayrollItem, hrPayrollPeriod } from './hr-attendance-monthly.js';


/** 代发批次:一次发薪对应一个批次(同月可重出,以最新 exported 批次为准)。 */
export const hrPayrollPayout = pgTable(
  'hr_payroll_payout',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodId: uuid('period_id')
      .notNull()
      .references(() => hrPayrollPeriod.id, { onDelete: 'cascade' }),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    /** draft=已算出待导出 / exported=已生成文件 / submitted=已交银行 / paid=已到账 / failed=退回 */
    status: varchar('status', { length: 20 }).default('draft').notNull(),
    /** 导出文件指纹(sha256 前 32 位)与行数,用于"发出的到底是哪一份"追溯 */
    fileHash: varchar('file_hash', { length: 64 }),
    fileRows: integer('file_rows').default(0).notNull(),
    headCount: integer('head_count').default(0).notNull(),
    totalAmount: numeric('total_amount', { precision: 16, scale: 2 }).default('0.00').notNull(),
    /** 缺收款账户的员工(JSON 数组:工号+姓名),导出时逐条点名 */
    missingAccounts: jsonb('missing_accounts').$type<Array<{ employeeNo: string; name: string }>>(),
    exportedAt: timestamp('exported_at', { withTimezone: true }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    operatorId: uuid('operator_id').references(() => users.id, { onDelete: 'set null' }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index('ix_hr_payout_period').on(t.periodMonth, t.status),
  }),
)

/** 工资条:一人一月一条,内容在生成时冻结快照(后续改配置不影响已发工资条)。 */
export const hrPayslip = pgTable(
  'hr_payslip',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodId: uuid('period_id')
      .notNull()
      .references(() => hrPayrollPeriod.id, { onDelete: 'cascade' }),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    employeeId: uuid('employee_id')
      .notNull()
      .references(() => hrEmployee.id, { onDelete: 'cascade' }),
    payrollItemId: uuid('payroll_item_id')
      .notNull()
      .references(() => hrPayrollItem.id, { onDelete: 'cascade' }),
    /** generated=已生成 / pushed=已推送 / acknowledged=员工已签收 */
    status: varchar('status', { length: 20 }).default('generated').notNull(),
    /** 快照:姓名/工号/应发/各扣除/实发/计算明细摘要 */
    snapshot: jsonb('snapshot').$type<Record<string, unknown>>(),
    channel: varchar('channel', { length: 30 }),
    pushedAt: timestamp('pushed_at', { withTimezone: true }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
    /** 签收方式:inapp/email/sms/paper,争议时可追 */
    ackChannel: varchar('ack_channel', { length: 30 }),
    remark: text('remark'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodEmpUq: uniqueIndex('uq_hr_payslip_period_emp').on(t.periodId, t.employeeId),
    statusIdx: index('ix_hr_payslip_status').on(t.periodMonth, t.status),
  }),
)
export type HrPayslip = typeof hrPayslip.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
