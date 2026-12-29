import { sql } from 'drizzle-orm';
import { index, integer, pgTable, timestamp, uniqueIndex, uuid, varchar, date, text } from 'drizzle-orm/pg-core';
import { hrEmployee } from './hr-ai-management.js';
import { users } from './users.js';


export const GRADE_REASONS = ['hire', 'promotion', 'transfer', 'demotion', 'other'] as const
export type GradeReason = (typeof GRADE_REASONS)[number]

/** 职级字典(如 P1..P9 / M1..M4),level 用于排序与比较,不判薪资 */
export const hrJobGrade = pgTable(
  'hr_job_grade',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 40 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    level: integer('level').notNull(),
    note: text('note'),
    status: varchar('status', { length: 20 }).default('active').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    codeUq: uniqueIndex('uq_hr_job_grade_code').on(t.code),
    levelIdx: index('ix_hr_job_grade_level').on(t.level),
  }),
)

/** 员工职级生效史:endedAt=null 即当前在职级;同人至多一条未闭(部分唯一索引兜底) */
export const hrEmployeeGrade = pgTable(
  'hr_employee_grade',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    employeeId: uuid('employee_id')
      .notNull()
      .references(() => hrEmployee.id, { onDelete: 'restrict' }),
    gradeId: uuid('grade_id')
      .notNull()
      .references(() => hrJobGrade.id, { onDelete: 'restrict' }),
    /** 字典改名不断史:快照 */
    gradeCode: varchar('grade_code', { length: 40 }).notNull(),
    effectiveFrom: date('effective_from').notNull(),
    reason: varchar('reason', { length: 20 }).notNull(),
    note: text('note'),
    operatorId: uuid('operator_id').references(() => users.id, { onDelete: 'set null' }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    empOpenUq: uniqueIndex('uq_hr_employee_grade_open')
      .on(t.employeeId)
      .where(sql`${t.endedAt} IS NULL`),
    empIdx: index('ix_hr_employee_grade_emp').on(t.employeeId, t.effectiveFrom),
  }),
)
export type HrEmployeeGrade = typeof hrEmployeeGrade.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
