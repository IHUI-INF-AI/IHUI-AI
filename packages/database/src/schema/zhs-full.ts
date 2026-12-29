// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { pgTable, serial, varchar, text, integer, timestamp, real, numeric, bigint, boolean, index } from 'drizzle-orm/pg-core';

// ---------------------------------------------------------------------------
// 活动与 Agent 模块
// ---------------------------------------------------------------------------

/** 促销活动表 */
export const zhsActivity = pgTable(
  'zhs_activity',
  {
    id: serial('id').primaryKey(),
    activityName: varchar('activity_name', { length: 255 }),
    activityRule: text('activity_rule'),
    activityRecharge: text('activity_recharge'),
    multiple: integer('multiple'),
    computing: bigint('computing', { mode: 'number' }),
    beginTime: timestamp('begin_time', { withTimezone: true }),
    endTime: timestamp('end_time', { withTimezone: true }),
    status: integer('status'),
    beginAmount: integer('begin_amount'),
    creator: varchar('creator', { length: 255 }),
    updator: varchar('updator', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_activity_status_idx').on(t.status) }),
)

/** Agent 定价/配置表 (D 盘 agent_models.py:397-423 ZhsAgentCategory) */
export const zhsAgentCategory = pgTable('zhs_agent_category', {
  id: serial('id').primaryKey(),
  agentId: varchar('agent_id', { length: 64 }),
  // D 盘补齐字段
  agentName: varchar('agent_name', { length: 128 }),
  createUuid: varchar('create_uuid', { length: 36 }),
  createName: varchar('create_name', { length: 128 }),
  agentMainCategory: varchar('agent_main_category', { length: 2 }),
  agentCategory: varchar('agent_category', { length: 2 }),
  discountMonth: varchar('discount_month', { length: 5 }),
  prologue: text('prologue'),
  group: integer('group').default(2).notNull(),
  type: varchar('type', { length: 10 }).default('1').notNull(),
  typeChild: varchar('type_child', { length: 10 }).default('1').notNull(),
  limitFree: varchar('limit_free', { length: 10 }),
  account: integer('account').default(0).notNull(),
  createTime: timestamp('create_time', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** Agent 开发者关系表 (D 盘 agent_models.py:426-446 AgentDeveloper) */
export const zhsAgentDeveloper = pgTable(
  'zhs_agent_developer',
  {
    id: serial('id').primaryKey(),
    agentId: varchar('agent_id', { length: 64 }).notNull(),
    userId: varchar('user_id', { length: 64 }).notNull(),
    // D 盘补齐字段
    uuid: varchar('uuid', { length: 36 }),
    userName: varchar('user_name', { length: 128 }),
    creatorId: varchar('creator_id', { length: 128 }),
    creatorName: varchar('creator_name', { length: 128 }),
    bugTime: timestamp('bug_time', { withTimezone: true }),
    orderNo: varchar('order_no', { length: 64 }),
    status: integer('status').default(1).notNull(),
    // F-449:real(float4) 会把 131072.01 量化成 131072.015625,改 numeric 保两位十进制。
    price: numeric('price', { precision: 12, scale: 2 }),
    type: varchar('type', { length: 20 }),
    count: integer('count'),
    expirationDate: timestamp('expiration_date', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index('zhs_agent_developer_user_idx').on(t.userId),
    statusIdx: index('zhs_agent_developer_status_idx').on(t.status),
  }),
)

/** Agent 需求任务表 */
export const zhsAgentNeedTask = pgTable(
  'zhs_agent_need_task',
  {
    id: serial('id').primaryKey(),
    userId: varchar('user_id', { length: 64 }).notNull(),
    agentId: varchar('agent_id', { length: 64 }).default('').notNull(),
    taskName: varchar('task_name', { length: 128 }).notNull(),
    taskDesc: text('task_desc'),
    rewardTokens: integer('reward_tokens').default(0).notNull(),
    status: integer('status').default(0).notNull(),
    acceptUserId: varchar('accept_user_id', { length: 64 }).default('').notNull(),
    deadline: timestamp('deadline', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index('zhs_agent_need_task_user_idx').on(t.userId),
    agentIdx: index('zhs_agent_need_task_agent_idx').on(t.agentId),
    statusIdx: index('zhs_agent_need_task_status_idx').on(t.status),
  }),
)

/** AI 模型信息表（等价自旧架构 zhs_ai_model_info_unify，16 字段对齐） */
export const zhsAiModelInfo = pgTable(
  'zhs_ai_model_info',
  {
    id: serial('id').primaryKey(),
    name: varchar('name', { length: 100 }).notNull(),
    source: varchar('source', { length: 100 }),
    icon: varchar('icon', { length: 500 }),
    description: text('description'),
    status: integer('status').default(1).notNull(),
    sort: integer('sort').default(0).notNull(),
    // 旧架构 zhs_ai_model_info_unify 补齐字段（0106 migration）
    code: varchar('code', { length: 64 }),
    type: integer('type').default(0).notNull(),
    modelCode: varchar('model_code', { length: 100 }),
    manufacturer: varchar('manufacturer', { length: 100 }),
    questType: varchar('quest_type', { length: 50 }),
    variables: text('variables'),
    openDesc: text('open_desc'),
    modelDesc: text('model_desc'),
    grassRoots: boolean('grass_roots').default(false).notNull(),
    isGratis: boolean('is_gratis').default(false).notNull(),
    isNew: boolean('is_new').default(false).notNull(),
    isTop: boolean('is_top').default(false).notNull(),
    isHot: boolean('is_hot').default(false).notNull(),
    coursePlatform: varchar('course_platform', { length: 50 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index('zhs_ai_model_info_status_idx').on(t.status),
    typeIdx: index('zhs_ai_model_info_type_idx').on(t.type),
    isTopIdx: index('zhs_ai_model_info_is_top_idx').on(t.isTop),
    coursePlatformIdx: index('zhs_ai_model_info_course_platform_idx').on(t.coursePlatform),
  }),
)

/** 开发者-Agent 账号关联表 */
export const zhsDeveloperLink = pgTable(
  'zhs_developer_link',
  {
    id: serial('id').primaryKey(),
    userId: varchar('user_id', { length: 64 }).notNull(),
    agentAccountId: varchar('agent_account_id', { length: 64 }),
    agentAccountName: varchar('agent_account_name', { length: 200 }),
    // R80 补齐: D 盘 agent_zhs_py/models/agent_models.py:449 DeveloperLink 字段
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    field1: varchar('field1', { length: 500 }),
    field2: varchar('field2', { length: 500 }),
    assigner: varchar('assigner', { length: 64 }),
    allocateTime: timestamp('allocate_time', { withTimezone: true }),
    isDel: integer('is_del').default(0).notNull(),
    type: integer('type').default(0).notNull(),
    status: integer('status').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index('zhs_developer_link_user_idx').on(t.userId),
    statusIdx: index('zhs_developer_link_status_idx').on(t.status),
  }),
)

/** 分类字典表 */
export const zhsCategoryDictionary = pgTable(
  'zhs_category_dictionary',
  {
    id: serial('id').primaryKey(),
    name: varchar('name', { length: 100 }),
    code: varchar('code', { length: 50 }),
    parentId: integer('parent_id').default(0).notNull(),
    type: varchar('type', { length: 50 }),
    status: integer('status').default(1).notNull(),
    sort: integer('sort').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    parentIdx: index('zhs_category_dictionary_parent_idx').on(t.parentId),
    statusIdx: index('zhs_category_dictionary_status_idx').on(t.status),
  }),
)

/** 资讯信息表 */

/** 产品表 */
export const zhsProduct = pgTable(
  'zhs_product',
  {
    id: serial('id').primaryKey(),
    productUuid: varchar('product_uuid', { length: 64 }),
    name: varchar('name', { length: 200 }),
    price: bigint('price', { mode: 'number' }),
    tokenAmount: bigint('token_amount', { mode: 'number' }),
    type: varchar('type', { length: 50 }),
    status: integer('status').default(1).notNull(),
    sort: integer('sort').default(0).notNull(),
    isRecurring: boolean('is_recurring').default(false).notNull(),
    billingPeriod: varchar('billing_period', { length: 20 }).default('month').notNull(),
    trialDays: integer('trial_days').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_product_status_idx').on(t.status) }),
)

/** 课程表（zhs_course，对应后台课程管理页面） */
export const zhsCourse = pgTable('zhs_course', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 200 }).notNull(),
  subtitle: text('subtitle'),
  content: text('content'),
  remark: text('remark'),
  remarkFile: varchar('remark_file', { length: 500 }),
  binding: varchar('binding', { length: 500 }),
  stage: varchar('stage', { length: 50 }),
  isHidden: integer('is_hidden').default(0).notNull(),
  isDel: integer('is_del').default(0).notNull(),
  sort: integer('sort').default(0).notNull(),
  creator: varchar('creator', { length: 100 }),
  label: varchar('label', { length: 100 }),
  auditStatus: integer('audit_status').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** 课程视频表 */
export const zhsCourseVideo = pgTable(
  'zhs_course_video',
  {
    id: serial('id').primaryKey(),
    courseId: integer('course_id').notNull(),
    binding: varchar('binding', { length: 500 }),
    videoPath: varchar('video_path', { length: 500 }).notNull(),
    title: varchar('title', { length: 200 }),
    subtitle: text('subtitle'),
    content: text('content'),
    remark: text('remark'),
    duration: integer('duration'),
    adjunctUrl: varchar('adjunct_url', { length: 500 }),
    isPay: integer('is_pay').default(0).notNull(),
    // F-449:同上,课程售价按 numeric(12,2) 存,读回字符串再精确换算为分。
    amount: numeric('amount', { precision: 12, scale: 2 }),
    status: integer('status').default(1).notNull(),
    sort: integer('sort').default(0).notNull(),
    creator: varchar('creator', { length: 100 }),
    lecturer: varchar('lecturer', { length: 100 }),
    label: varchar('label', { length: 100 }),
    auditStatus: integer('audit_status').default(0).notNull(),
    stage: varchar('stage', { length: 50 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_course_video_status_idx').on(t.status) }),
)

/** 教育课程表 */

/** 教育平台表 */
export const zhsEducationPlatform = pgTable(
  'zhs_education_platform',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    domain: varchar('domain', { length: 200 }),
    remark: text('remark'),
    binding: varchar('binding', { length: 500 }),
    filePath: varchar('file_path', { length: 500 }),
    type: integer('type'),
    status: integer('status').default(1).notNull(),
    sort: integer('sort').default(0).notNull(),
    isHidden: integer('is_hidden').default(0).notNull(),
    isDel: integer('is_del').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_education_platform_status_idx').on(t.status) }),
)

// ---------------------------------------------------------------------------
// 课程审核 / 支付 / 临时模块
// ---------------------------------------------------------------------------

/** 课程审核记录表 */
export const zhsCourseAudit = pgTable('zhs_course_audit', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id').notNull(),
  auditStatus: integer('audit_status').default(0).notNull(),
  auditor: varchar('auditor', { length: 64 }),
  auditTime: timestamp('audit_time', { withTimezone: true }),
  remark: text('remark'),
  createTime: timestamp('create_time', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** 课程支付记录表 */
export const zhsCoursePay = pgTable(
  'zhs_course_pay',
  {
    id: serial('id').primaryKey(),
    courseId: integer('course_id').notNull(),
    userUuid: varchar('user_uuid', { length: 64 }).notNull(),
    orderNo: varchar('order_no', { length: 64 }),
    amount: bigint('amount', { mode: 'number' }).default(0).notNull(),
    status: integer('status').default(0).notNull(),
    createTime: timestamp('create_time', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_course_pay_status_idx').on(t.status) }),
)

/** 课程支付日志表 */
export const zhsCoursePayLog = pgTable('zhs_course_pay_log', {
  id: serial('id').primaryKey(),
  payId: integer('pay_id').notNull(),
  action: varchar('action', { length: 32 }).notNull(),
  detail: text('detail'),
  createTime: timestamp('create_time', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** 课程平台操作日志表 */
export const zhsCoursePlatformLog = pgTable('zhs_course_platform_log', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id').notNull(),
  platformId: integer('platform_id').notNull(),
  action: varchar('action', { length: 32 }).notNull(),
  createTime: timestamp('create_time', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** 课程临时/暂存表 */
export const zhsCourseTemp = pgTable(
  'zhs_course_temp',
  {
    id: serial('id').primaryKey(),
    courseName: varchar('course_name', { length: 200 }),
    status: integer('status').default(0).notNull(),
    createTime: timestamp('create_time', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_course_temp_status_idx').on(t.status) }),
)

/** 课程视频临时/暂存表 */
export const zhsCourseVideoTemp = pgTable(
  'zhs_course_video_temp',
  {
    id: serial('id').primaryKey(),
    videoName: varchar('video_name', { length: 200 }),
    status: integer('status').default(0).notNull(),
    createTime: timestamp('create_time', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_course_video_temp_status_idx').on(t.status) }),
)

// ---------------------------------------------------------------------------
// 身份 / 机构模块
// ---------------------------------------------------------------------------

/** 平台身份扩展表 */

/** 平台机构扩展表 */

// ---------------------------------------------------------------------------
// 资源模块
// ---------------------------------------------------------------------------

/** 热门课程推荐表 */

/** 汇率表 */
export const zhsExchangeRate = pgTable(
  'zhs_exchange_rate',
  {
    id: serial('id').primaryKey(),
    fromCurrency: varchar('from_currency', { length: 20 }).notNull(),
    toCurrency: varchar('to_currency', { length: 20 }).notNull(),
    rate: real('rate').notNull(),
    status: integer('status').default(1).notNull(),
    createTime: timestamp('create_time', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_exchange_rate_status_idx').on(t.status) }),
)

/** 官方资讯/公告表 */

/** 平台资源表 */

// ---------------------------------------------------------------------------
// 支付模块
// ---------------------------------------------------------------------------

/** 订单表 */
export const zhsOrder = pgTable(
  'zhs_order',
  {
    id: serial('id').primaryKey(),
    userId: varchar('user_id', { length: 64 }),
    outTradeNo: varchar('out_trade_no', { length: 64 }),
    openId: varchar('open_id', { length: 100 }),
    amount: bigint('amount', { mode: 'number' }),
    status: integer('status').default(0).notNull(),
    paymentStatus: integer('payment_status').default(0).notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    productId: varchar('product_id', { length: 64 }),
    orderType: integer('order_type').default(0).notNull(),
    activityId: varchar('activity_id', { length: 64 }),
    productIdentityId: varchar('product_identity_id', { length: 64 }),
    payType: varchar('pay_type', { length: 20 }),
    refundTime: timestamp('refund_time', { withTimezone: true }),
    refundReason: varchar('refund_reason', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index('zhs_order_user_idx').on(t.userId),
    statusIdx: index('zhs_order_status_idx').on(t.status),
  }),
)

/** Token 操作审计日志表 */
export const zhsOperateTokenFlow = pgTable(
  'zhs_operate_token_flow',
  {
    id: serial('id').primaryKey(),
    userId: varchar('user_id', { length: 64 }).notNull(),
    tokenQuantity: bigint('token_quantity', { mode: 'number' }).default(0).notNull(),
    type: integer('type'),
    operateDesc: varchar('operate_desc', { length: 255 }),
    tokenFree: bigint('token_free', { mode: 'number' }).default(0).notNull(),
    userUuid: varchar('user_uuid', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ userIdx: index('zhs_operate_token_flow_user_idx').on(t.userId) }),
)

// ---------------------------------------------------------------------------
// 用户模块
// ---------------------------------------------------------------------------

/** 用户 Agent 免费次数表 */

/** 用户评论操作日志表 */
export const zhsUserCommentLog = pgTable('zhs_user_comment_log', {
  id: serial('id').primaryKey(),
  userUuid: varchar('user_uuid', { length: 64 }).notNull(),
  commentId: integer('comment_id').notNull(),
  action: varchar('action', { length: 32 }).notNull(),
  createTime: timestamp('create_time', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** 用户平台关系表 */
export const zhsUserPlatform = pgTable(
  'zhs_user_platform',
  {
    id: serial('id').primaryKey(),
    userUuid: varchar('user_uuid', { length: 64 }).notNull(),
    platformId: integer('platform_id').notNull(),
    status: integer('status').default(1).notNull(),
    createTime: timestamp('create_time', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ statusIdx: index('zhs_user_platform_status_idx').on(t.status) }),
)

/** 用户视频评论表 */
export const zhsUserVideoComment = pgTable(
  'zhs_user_video_comment',
  {
    id: serial('id').primaryKey(),
    videoId: integer('video_id').notNull(),
    userUuid: varchar('user_uuid', { length: 64 }).notNull(),
    content: text('content'),
    parentId: integer('parent_id').default(0).notNull(),
    status: integer('status').default(1).notNull(),
    createTime: timestamp('create_time', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    parentIdx: index('zhs_user_video_comment_parent_idx').on(t.parentId),
    statusIdx: index('zhs_user_video_comment_status_idx').on(t.status),
  }),
)

/** 用户视频操作日志表 */
export const zhsUserVideoLog = pgTable('zhs_user_video_log', {
  id: serial('id').primaryKey(),
  videoId: integer('video_id').notNull(),
  userUuid: varchar('user_uuid', { length: 64 }).notNull(),
  action: varchar('action', { length: 32 }).notNull(),
  createTime: timestamp('create_time', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// ---------------------------------------------------------------------------
// 类型导出
// ---------------------------------------------------------------------------

export type ZhsActivity = typeof zhsActivity.$inferSelect

export type ZhsProduct = typeof zhsProduct.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
