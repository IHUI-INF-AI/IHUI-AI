// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import {
  bigserial,
  boolean,
  date as pgDate,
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
import { desc } from 'drizzle-orm'
import { eduClass, eduEnrollment } from './edu-ai-management.js'
import { users } from './users.js'

/** 公司飞书历史数据归档批次。 */
export const companyHistoryBatch = pgTable('company_history_batch', {
  id: uuid('id').defaultRandom().primaryKey(),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  status: text('status').default('running').notNull(),
  manifest: jsonb('manifest').default({}).notNull(),
  normalizedAt: timestamp('normalized_at', { withTimezone: true }),
  normalizationStats: jsonb('normalization_stats').default({}).notNull(),
})

/** 公司飞书历史表格来源清单：一个工作表一行。 */
export const companyHistorySource = pgTable(
  'company_history_source',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    batchId: uuid('batch_id').references(() => companyHistoryBatch.id, { onDelete: 'set null' }),
    category: text('category').notNull(),
    workbookTitle: text('workbook_title'),
    sourceToken: text('source_token').notNull(),
    sheetId: text('sheet_id').notNull(),
    sheetName: text('sheet_name').notNull(),
    isHidden: boolean('is_hidden').default(false).notNull(),
    sourceUrl: text('source_url'),
    actualRange: text('actual_range'),
    physicalRows: integer('physical_rows'),
    colCount: integer('col_count'),
    nonemptyRows: integer('nonempty_rows').default(0).notNull(),
    rawSha256: text('raw_sha256'),
    metadata: jsonb('metadata').default({}).notNull(),
    importedAt: timestamp('imported_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    identityUidx: uniqueIndex('company_history_source_identity_uidx').on(t.sourceToken, t.sheetName),
    categoryIdx: index('company_history_source_category_idx').on(t.category, desc(t.importedAt)),
  }),
)

/** 公司飞书历史表格原始行归档：data 为按列顺序的单元格数组。 */
export const companyHistoryRow = pgTable(
  'company_history_row',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => companyHistorySource.id, { onDelete: 'cascade' }),
    rowNo: integer('row_no').notNull(),
    isBlank: boolean('is_blank').default(false).notNull(),
    data: jsonb('data').notNull(),
    rowSha256: text('row_sha256').notNull(),
    importedAt: timestamp('imported_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    sourceRowUidx: uniqueIndex('company_history_row_source_row_uidx').on(t.sourceId, t.rowNo),
    sourceIdx: index('company_history_row_source_idx').on(t.sourceId, t.rowNo),
    nonblankIdx: index('company_history_row_nonblank_idx').on(t.sourceId, t.isBlank),
  }),
)

/** 历史学生姓名别名：同学生在不同飞书表中的写法。 */
export const eduStudentAlias = pgTable(
  'edu_student_alias',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    aliasName: varchar('alias_name', { length: 100 }).notNull(),
    aliasKey: varchar('alias_key', { length: 100 }).notNull(),
    source: varchar('source', { length: 200 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    studentKeyUidx: uniqueIndex('edu_student_alias_student_key_uidx').on(t.studentId, t.aliasKey),
    keyIdx: index('edu_student_alias_key_idx').on(t.aliasKey),
  }),
)

/** 历史缴费事实：最小可核对缴费/退费单元。 */
export const eduPaymentFact = pgTable(
  'edu_payment_fact',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    classId: uuid('class_id')
      .notNull()
      .references(() => eduClass.id, { onDelete: 'cascade' }),
    enrollmentId: uuid('enrollment_id').references(() => eduEnrollment.id, { onDelete: 'set null' }),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => companyHistorySource.id, { onDelete: 'cascade' }),
    sourceSheet: varchar('source_sheet', { length: 120 }).notNull(),
    sourceRowNo: integer('source_row_no').notNull(),
    feeCategory: varchar('fee_category', { length: 50 }).notNull(),
    feeItem: varchar('fee_item', { length: 100 }).notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    occurredOn: pgDate('occurred_on'),
    datePrecision: varchar('date_precision', { length: 20 }).default('day').notNull(),
    rawDateText: varchar('raw_date_text', { length: 120 }),
    rawAmountText: varchar('raw_amount_text', { length: 120 }),
    confidence: numeric('confidence', { precision: 4, scale: 3 }).default('1.000').notNull(),
    reviewStatus: varchar('review_status', { length: 20 }).default('accepted').notNull(),
    remark: text('remark'),
    fingerprint: varchar('fingerprint', { length: 64 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    fingerprintUidx: uniqueIndex('edu_payment_fact_fingerprint_uidx').on(t.fingerprint),
    studentIdx: index('edu_payment_fact_student_idx').on(t.studentId, desc(t.occurredOn)),
    classIdx: index('edu_payment_fact_class_idx').on(t.classId, desc(t.occurredOn)),
    reviewIdx: index('edu_payment_fact_review_idx').on(t.reviewStatus, t.confidence),
  }),
)

/** 历史出勤事实：学生某天的一条可确认状态。 */
export const eduAttendanceFact = pgTable(
  'edu_attendance_fact',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    classId: uuid('class_id')
      .notNull()
      .references(() => eduClass.id, { onDelete: 'cascade' }),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => companyHistorySource.id, { onDelete: 'cascade' }),
    sourceSheet: varchar('source_sheet', { length: 120 }).notNull(),
    sourceRowNo: integer('source_row_no').notNull(),
    date: pgDate('date').notNull(),
    status: varchar('status', { length: 20 }).notNull(),
    rawStatus: varchar('raw_status', { length: 120 }).notNull(),
    remark: text('remark'),
    confidence: numeric('confidence', { precision: 4, scale: 3 }).default('1.000').notNull(),
    reviewStatus: varchar('review_status', { length: 20 }).default('accepted').notNull(),
    fingerprint: varchar('fingerprint', { length: 64 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    fingerprintUidx: uniqueIndex('edu_attendance_fact_fingerprint_uidx').on(t.fingerprint),
    studentDateIdx: index('edu_attendance_fact_student_date_idx').on(t.studentId, t.date),
    classDateIdx: index('edu_attendance_fact_class_date_idx').on(t.classId, t.date),
  }),
)

/** 幼儿园食谱周模板：第几周/星期几/餐次/第几道菜。 */
export const eduMealTemplate = pgTable(
  'edu_meal_template',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => companyHistorySource.id, { onDelete: 'cascade' }),
    weekIndex: integer('week_index').default(1).notNull(),
    dayOfWeek: integer('day_of_week').notNull(),
    mealType: varchar('meal_type', { length: 20 }).notNull(),
    dishName: varchar('dish_name', { length: 200 }).notNull(),
    position: integer('position').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    slotUidx: uniqueIndex('edu_meal_template_slot_uidx').on(
      t.sourceId,
      t.weekIndex,
      t.dayOfWeek,
      t.mealType,
      t.position,
    ),
    dayIdx: index('edu_meal_template_day_idx').on(t.weekIndex, t.dayOfWeek, t.mealType, t.position),
  }),
)

/** 历史数据导入待复核问题。 */
export const eduImportIssue = pgTable(
  'edu_import_issue',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    batchId: uuid('batch_id').references(() => companyHistoryBatch.id, { onDelete: 'set null' }),
    sourceId: uuid('source_id').references(() => companyHistorySource.id, { onDelete: 'cascade' }),
    sourceSheet: varchar('source_sheet', { length: 120 }),
    sourceRowNo: integer('source_row_no'),
    entity: varchar('entity', { length: 50 }).notNull(),
    severity: varchar('severity', { length: 20 }).default('warning').notNull(),
    code: varchar('code', { length: 60 }).notNull(),
    message: text('message').notNull(),
    payload: jsonb('payload').default({}).notNull(),
    status: varchar('status', { length: 20 }).default('open').notNull(),
    resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index('edu_import_issue_status_idx').on(t.status, t.severity, desc(t.createdAt)),
    sourceIdx: index('edu_import_issue_source_idx').on(t.sourceId, t.sourceRowNo),
  }),
)