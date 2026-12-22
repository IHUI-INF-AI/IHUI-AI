// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 批改记录表(ai_marking_record,2026-12-22 立)。
 *
 * 拍照/文字批改成功后由 API 代理层落一条记录,供「批改记录 → 学情分析 → 学业报告」闭环
 * 做跨次累计。与 exam 侧的 ai_grading_record(绑定 examQuestions 行,主观题用)是两条不同
 * 场景:本表不依赖题库,question/items 全部内联 JSONB。
 */
import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  real,
  jsonb,
  timestamp,
  index,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

/** 逐题明细(与 AI 批改返回的 items 同形,宽松存档) */
export interface AiMarkingRecordItem {
  question?: string
  studentAnswer?: string
  correctAnswer?: string
  verdict?: string
  score?: number
  comment?: string
  errorType?: string
}

export const aiMarkingRecord = pgTable(
  'ai_marking_record',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** photo(拍照批改) | text(文字批改) */
    kind: varchar('kind', { length: 16 }).default('photo').notNull(),
    subject: varchar('subject', { length: 64 }),
    gradeLevel: varchar('grade_level', { length: 32 }),
    /** 列表展示用标题(学科/题目摘要/默认「AI 批改」) */
    title: varchar('title', { length: 200 }),
    question: text('question'),
    studentAnswer: text('student_answer'),
    referenceAnswer: text('reference_answer'),
    /** 作业图片 URL 列表(只存 http(s) 地址,data URI 不入库) */
    images: jsonb('images').$type<string[]>().default([]).notNull(),
    maxScore: integer('max_score').default(100).notNull(),
    score: real('score').default(0).notNull(),
    comment: text('comment').default('').notNull(),
    strengths: jsonb('strengths').$type<string[]>().default([]).notNull(),
    weaknesses: jsonb('weaknesses').$type<string[]>().default([]).notNull(),
    suggestions: jsonb('suggestions').$type<string[]>().default([]).notNull(),
    items: jsonb('items').$type<AiMarkingRecordItem[]>().default([]).notNull(),
    model: varchar('model', { length: 120 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userCreatedIdx: index('ai_marking_record_user_created_idx').on(t.userId, t.createdAt),
  }),
)

export type AiMarkingRecord = typeof aiMarkingRecord.$inferSelect
export type NewAiMarkingRecord = typeof aiMarkingRecord.$inferInsert
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
