import { pgTable, serial, varchar, text, integer, boolean, timestamp, real, index } from 'drizzle-orm/pg-core';


// ---------------------------------------------------------------------------
// 考试模块
// ---------------------------------------------------------------------------

/** 考试分类表 */

/** 考试表 */
export const eduExam = pgTable(
  'edu_exam',
  {
    id: serial('id').primaryKey(),
    title: varchar('title', { length: 200 }).notNull(),
    categoryId: integer('category_id'),
    description: text('description'),
    totalScore: real('total_score').default(100).notNull(),
    passScore: real('pass_score').default(60).notNull(),
    duration: integer('duration').default(60).notNull(),
    isPublished: boolean('is_published').default(false).notNull(),
    startTime: timestamp('start_time', { withTimezone: true }),
    endTime: timestamp('end_time', { withTimezone: true }),
    sort: integer('sort').default(0).notNull(),
    status: integer('status').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ catIdx: index('edu_exam_category_idx').on(t.categoryId) }),
)

/** 考试章节表 */

/** 考试小节表 */

/** 题库题目表 */

/** 试卷表 */

/** 试卷规则表 */

/** 试卷题目关联表 */

/** 考试记录表 */

// ---------------------------------------------------------------------------
// 资源模块
// ---------------------------------------------------------------------------

/** 资源分类表 */

/** 资源表 */

/** 资源产品表 */

// ---------------------------------------------------------------------------
// 圈子模块
// ---------------------------------------------------------------------------

/** 圈子分类表 */

/** 圈子表 */

/** 圈子动态表 */

// ---------------------------------------------------------------------------
// 评论 / 收藏 / 点赞模块
// ---------------------------------------------------------------------------

/** 评论表 */

/** 收藏表 */

/** 点赞表 */

// ---------------------------------------------------------------------------
// 问答模块
// ---------------------------------------------------------------------------

/** 问答分类表 */

/** 问答-问题表 */

/** 问答-回答表 */

// ---------------------------------------------------------------------------
// 直播模块 (edu 域内)
// ---------------------------------------------------------------------------

/** 直播分类表（edu 域） */
export const eduLiveCategory = pgTable('edu_live_category', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  pid: integer('pid').default(0).notNull(),
  sort: integer('sort').default(0).notNull(),
  status: integer('status').default(1).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** 直播频道表（edu 域） */
export const eduLiveChannel = pgTable(
  'edu_live_channel',
  {
    id: serial('id').primaryKey(),
    title: varchar('title', { length: 200 }).notNull(),
    coverImage: varchar('cover_image', { length: 500 }),
    intro: text('intro'),
    categoryId: integer('category_id'),
    lecturerId: integer('lecturer_id'),
    lecturerName: varchar('lecturer_name', { length: 100 }),
    pushUrl: varchar('push_url', { length: 500 }),
    playUrl: varchar('play_url', { length: 500 }),
    startTime: timestamp('start_time', { withTimezone: true }),
    endTime: timestamp('end_time', { withTimezone: true }),
    isLive: boolean('is_live').default(false).notNull(),
    isPublished: boolean('is_published').default(false).notNull(),
    viewCount: integer('view_count').default(0).notNull(),
    sort: integer('sort').default(0).notNull(),
    status: integer('status').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    catIdx: index('edu_live_channel_category_idx').on(t.categoryId),
    liveIdx: index('edu_live_channel_live_idx').on(t.isLive),
  }),
)

// ---------------------------------------------------------------------------
// 首页配置模块
// ---------------------------------------------------------------------------

/** 首页配置表 */

/** 首页分类导航表 */

// ---------------------------------------------------------------------------
// 通知模块
// ---------------------------------------------------------------------------

/** 通知表 */
export const eduNotification = pgTable(
  'edu_notification',
  {
    id: serial('id').primaryKey(),
    memberId: integer('member_id').notNull(),
    senderId: integer('sender_id'),
    title: varchar('title', { length: 200 }),
    content: text('content'),
    notifType: varchar('notif_type', { length: 50 }).default('system').notNull(),
    channel: varchar('channel', { length: 50 }).default('letter').notNull(),
    isRead: boolean('is_read').default(false).notNull(),
    refId: integer('ref_id'),
    refType: varchar('ref_type', { length: 50 }),
    readTime: timestamp('read_time', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ memberIdx: index('edu_notification_member_idx').on(t.memberId) }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠