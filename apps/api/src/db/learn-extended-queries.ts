// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, desc, asc, sql, ilike, type SQL } from 'drizzle-orm'
import { db } from './index.js'
import {
  learnHomework,
  learnMaps,
  learnInvoiceApplications,
  learnInvoiceTitles,
  lessons,
  lessonSignUps,
  users,
  learnLearnMapTopic,
  learnTopicLesson,
  learnTopic,
  lessonTask,
  lessonRate,
  lessonAccess,
  learnHomeworkRecord,
  learnCommunityPost,
  type LearnHomework,
  type LearnMap,
  type LearnInvoiceApplication,
  type LearnInvoiceTitle,
  type LearnTopic,
  type LessonTask,
  type LessonRate,
  type LessonAccess,
  type LearnHomeworkRecord,
  type LearnCommunityPost,
} from '@ihui/database'
import { encryptInvoiceTitleFields, decryptInvoiceTitleFields } from '../utils/pii-field.js'

// =============================================================================
// Homework (课程作业)
// =============================================================================

/**
 * 查询某课程下的作业列表,按 sort 升序、createdAt 升序。
 */
export async function findHomeworkList(lessonId: string): Promise<LearnHomework[]> {
  return db
    .select()
    .from(learnHomework)
    .where(eq(learnHomework.lessonId, lessonId))
    .orderBy(asc(learnHomework.sort), asc(learnHomework.createdAt))
}

export async function findHomeworkById(id: string): Promise<LearnHomework | undefined> {
  const rows = await db.select().from(learnHomework).where(eq(learnHomework.id, id)).limit(1)
  return rows[0]
}

interface CreateHomeworkInput {
  lessonId: string
  chapterId?: string | null
  title: string
  description?: string | null
  content?: unknown
  dueDate?: Date | null
  sort?: number
  status?: string
}

export async function createHomework(data: CreateHomeworkInput): Promise<LearnHomework> {
  const rows = await db
    .insert(learnHomework)
    .values({
      lessonId: data.lessonId,
      chapterId: data.chapterId,
      title: data.title,
      description: data.description,
      content: data.content,
      dueDate: data.dueDate,
      sort: data.sort,
      status: data.status,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建作业失败')
  return row
}

interface UpdateHomeworkInput {
  lessonId?: string
  chapterId?: string | null
  title?: string
  description?: string | null
  content?: unknown
  dueDate?: Date | null
  sort?: number
  status?: string
}

export async function updateHomework(
  id: string,
  data: UpdateHomeworkInput,
): Promise<LearnHomework | undefined> {
  const rows = await db
    .update(learnHomework)
    .set({
      ...(data.lessonId !== undefined ? { lessonId: data.lessonId } : {}),
      ...(data.chapterId !== undefined ? { chapterId: data.chapterId } : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.content !== undefined ? { content: data.content } : {}),
      ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
      ...(data.sort !== undefined ? { sort: data.sort } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      updatedAt: new Date(),
    })
    .where(eq(learnHomework.id, id))
    .returning()
  return rows[0]
}

export async function deleteHomework(id: string): Promise<void> {
  await db.delete(learnHomework).where(eq(learnHomework.id, id))
}

// =============================================================================
// Learn Maps (学习地图)
// =============================================================================

/**
 * 查询学习地图列表,按 sort 升序、createdAt 倒序。
 */
export async function findMapList(): Promise<LearnMap[]> {
  return db.select().from(learnMaps).orderBy(asc(learnMaps.sort), desc(learnMaps.createdAt))
}

export async function findMapById(id: string): Promise<LearnMap | undefined> {
  const rows = await db.select().from(learnMaps).where(eq(learnMaps.id, id)).limit(1)
  return rows[0]
}

interface CreateMapInput {
  title: string
  description?: string | null
  cover?: string | null
  content?: unknown
  sort?: number
  isPublished?: boolean
}

export async function createMap(data: CreateMapInput): Promise<LearnMap> {
  const rows = await db
    .insert(learnMaps)
    .values({
      title: data.title,
      description: data.description,
      cover: data.cover,
      content: data.content,
      sort: data.sort,
      isPublished: data.isPublished,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建学习地图失败')
  return row
}

interface UpdateMapInput {
  title?: string
  description?: string | null
  cover?: string | null
  content?: unknown
  sort?: number
  isPublished?: boolean
}

export async function updateMap(id: string, data: UpdateMapInput): Promise<LearnMap | undefined> {
  const rows = await db
    .update(learnMaps)
    .set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.cover !== undefined ? { cover: data.cover } : {}),
      ...(data.content !== undefined ? { content: data.content } : {}),
      ...(data.sort !== undefined ? { sort: data.sort } : {}),
      ...(data.isPublished !== undefined ? { isPublished: data.isPublished } : {}),
      updatedAt: new Date(),
    })
    .where(eq(learnMaps.id, id))
    .returning()
  return rows[0]
}

export async function deleteMap(id: string): Promise<void> {
  await db.delete(learnMaps).where(eq(learnMaps.id, id))
}

/**
 * 更新学习地图发布状态。
 */
export async function publishMap(id: string, isPublished: boolean): Promise<LearnMap | undefined> {
  const rows = await db
    .update(learnMaps)
    .set({ isPublished, updatedAt: new Date() })
    .where(eq(learnMaps.id, id))
    .returning()
  return rows[0]
}

// =============================================================================
// Invoice Applications (发票申请)
// =============================================================================

interface FindInvoiceApplicationListOpts {
  page: number
  pageSize: number
  status?: string
  search?: string
}

interface InvoiceApplicationRow extends LearnInvoiceApplication {
  userNickname: string | null
}

/**
 * 分页查询发票申请列表(含用户昵称),支持 status 筛选与订单号/抬头模糊搜索。
 */
export async function findInvoiceApplicationList(
  opts: FindInvoiceApplicationListOpts,
): Promise<{ list: InvoiceApplicationRow[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize, status, search } = opts
  const conds: ReturnType<typeof eq>[] = []
  if (status) conds.push(eq(learnInvoiceApplications.status, status))
  let searchCond: ReturnType<typeof ilike> | undefined
  if (search) {
    searchCond = ilike(learnInvoiceApplications.orderId, `%${search}%`)
  }
  const baseConds = conds.length ? and(...conds) : undefined
  const whereCond = searchCond ? and(baseConds, searchCond) : baseConds

  const rows = await db
    .select({
      application: learnInvoiceApplications,
      userNickname: users.nickname,
    })
    .from(learnInvoiceApplications)
    .leftJoin(users, eq(learnInvoiceApplications.userId, users.id))
    .where(whereCond)
    .orderBy(desc(learnInvoiceApplications.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const list: InvoiceApplicationRow[] = rows.map((r) => ({
    ...r.application,
    userNickname: r.userNickname,
  }))

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(learnInvoiceApplications)
    .where(whereCond)
  const total = countRows[0]?.count ?? 0

  return { list, total, page, pageSize }
}

export async function findInvoiceApplicationById(
  id: string,
): Promise<LearnInvoiceApplication | undefined> {
  const rows = await db
    .select()
    .from(learnInvoiceApplications)
    .where(eq(learnInvoiceApplications.id, id))
    .limit(1)
  return rows[0]
}

/**
 * 更新发票申请状态。
 */
export async function updateInvoiceApplicationStatus(
  id: string,
  status: string,
): Promise<LearnInvoiceApplication | undefined> {
  const rows = await db
    .update(learnInvoiceApplications)
    .set({ status, updatedAt: new Date() })
    // status-guard-exempt: 通用状态 setter——目标值由调用方传入,终态合法性由服务层/路由层裁决,非固定出向终态写点
    .where(eq(learnInvoiceApplications.id, id))
    .returning()
  return rows[0]
}

// =============================================================================
// Invoice Titles (发票抬头)
// =============================================================================

/**
 * 查询某用户的发票抬头列表,默认抬头优先,按 createdAt 倒序。
 */
export async function findInvoiceTitleList(userId: string): Promise<LearnInvoiceTitle[]> {
  const rows = await db
    .select()
    .from(learnInvoiceTitles)
    .where(eq(learnInvoiceTitles.userId, userId))
    .orderBy(desc(learnInvoiceTitles.isDefault), desc(learnInvoiceTitles.createdAt))
  return rows.map((r) => decryptInvoiceTitleFields(r))
}

export async function findInvoiceTitleById(id: string): Promise<LearnInvoiceTitle | undefined> {
  const rows = await db
    .select()
    .from(learnInvoiceTitles)
    .where(eq(learnInvoiceTitles.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return undefined
  return decryptInvoiceTitleFields(row)
}

export interface CreateInvoiceTitleInput {
  userId: string
  title: string
  type: string
  taxNo: string
  bank?: string | null
  bankAccount?: string | null
  address?: string | null
  phone?: string | null
  isDefault?: boolean
}

export async function createInvoiceTitle(
  data: CreateInvoiceTitleInput,
): Promise<LearnInvoiceTitle> {
  // 若设为默认,先清除该用户其他默认抬头
  if (data.isDefault) {
    await db
      .update(learnInvoiceTitles)
      .set({ isDefault: false })
      .where(eq(learnInvoiceTitles.userId, data.userId))
  }
  const pii = encryptInvoiceTitleFields({
    taxNo: data.taxNo,
    bank: data.bank,
    bankAccount: data.bankAccount,
    address: data.address,
    phone: data.phone,
  })
  const rows = await db
    .insert(learnInvoiceTitles)
    .values({
      userId: data.userId,
      title: data.title,
      type: data.type,
      ...pii,
      isDefault: data.isDefault,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建发票抬头失败')
  return decryptInvoiceTitleFields(row)
}

export interface UpdateInvoiceTitleInput {
  title?: string
  type?: string
  taxNo?: string
  bank?: string | null
  bankAccount?: string | null
  address?: string | null
  phone?: string | null
  isDefault?: boolean
}

export async function updateInvoiceTitle(
  id: string,
  data: UpdateInvoiceTitleInput,
): Promise<LearnInvoiceTitle | undefined> {
  // 若设为默认,先清除该用户其他默认抬头
  if (data.isDefault) {
    const existing = await findInvoiceTitleById(id)
    if (existing) {
      await db
        .update(learnInvoiceTitles)
        .set({ isDefault: false })
        .where(eq(learnInvoiceTitles.userId, existing.userId))
    }
  }
  const pii = encryptInvoiceTitleFields({
    taxNo: data.taxNo,
    bank: data.bank,
    bankAccount: data.bankAccount,
    address: data.address,
    phone: data.phone,
  })
  const rows = await db
    .update(learnInvoiceTitles)
    .set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(pii.taxNo !== undefined ? { taxNo: pii.taxNo } : {}),
      ...(pii.bank !== undefined ? { bank: pii.bank } : {}),
      ...(pii.bankAccount !== undefined ? { bankAccount: pii.bankAccount } : {}),
      ...(pii.address !== undefined ? { address: pii.address } : {}),
      ...(pii.phone !== undefined ? { phone: pii.phone } : {}),
      ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
      updatedAt: new Date(),
    })
    .where(eq(learnInvoiceTitles.id, id))
    .returning()
  const row = rows[0]
  return row ? decryptInvoiceTitleFields(row) : undefined
}

export async function deleteInvoiceTitle(id: string): Promise<void> {
  await db.delete(learnInvoiceTitles).where(eq(learnInvoiceTitles.id, id))
}

// =============================================================================
// Reports (报表)
// =============================================================================

export interface CompanyStudyReportQuery {
  startDate?: string
  endDate?: string
  search?: string
}

/**
 * 企业学习报表的**唯一**过滤口径 —— 汇总卡片与报名趋势共用这一份条件,
 * 否则「汇总 ≠ 趋势求和」,运营看到的数字对不上(F-149)。
 * - 课程只统计启用态 status=1;
 * - search 按课程标题模糊匹配;
 * - 时间范围按**上海业务日**过滤(F-150,2026-11-13):'YYYY-MM-DD' 此前直接 ::timestamptz
 *   按会话时区(UTC)解释 ⇒ 东八区 00:00–08:00 的报名归前一天,且 `<= endDate`(当日 00:00)
 *   把最后一天几乎整天排除;现改为「上海日 00:00 闭区间,次日 00:00 开区间」,与
 *   learn-record-queries 的 AT TIME ZONE 'Asia/Shanghai' 口径同形。
 */
function companyStudyConditions(query: CompanyStudyReportQuery): SQL[] {
  const { startDate, endDate, search } = query
  const conds: SQL[] = [eq(lessons.status, 1)]
  if (search) conds.push(ilike(lessons.title, `%${search}%`))
  if (startDate && endDate) {
    conds.push(
      sql`${lessonSignUps.createdAt} >= (${startDate}::timestamp AT TIME ZONE 'Asia/Shanghai')`,
    )
    conds.push(
      sql`${lessonSignUps.createdAt} < (((${endDate}::date) + 1)::timestamp AT TIME ZONE 'Asia/Shanghai')`,
    )
  }
  return conds
}

/**
 * 企业学习报表:聚合统计课程总数、报名总数、完成总数、平均进度、活跃学员数。
 * 支持按时间段与课程标题搜索筛选,过滤口径与趋势图完全一致。
 */
export async function findCompanyStudyReport(
  query: CompanyStudyReportQuery,
): Promise<Record<string, unknown>> {
  const { startDate, endDate } = query
  const whereCond = and(...companyStudyConditions(query))

  const rows = await db
    .select({
      totalLessons: sql<number>`count(DISTINCT ${lessons.id})::int`,
      totalSignups: sql<number>`count(${lessonSignUps.id})::int`,
      completedCount: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 2)::int`,
      activeCount: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 1)::int`,
      refundedCount: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 3)::int`,
      avgProgress: sql<number>`COALESCE(avg(${lessonSignUps.progress})::int, 0)`,
      activeMembers: sql<number>`count(DISTINCT ${lessonSignUps.userId})::int`,
    })
    .from(lessons)
    .leftJoin(lessonSignUps, eq(lessons.id, lessonSignUps.lessonId))
    .where(whereCond)

  const summary = rows[0] ?? {
    totalLessons: 0,
    totalSignups: 0,
    completedCount: 0,
    activeCount: 0,
    refundedCount: 0,
    avgProgress: 0,
    activeMembers: 0,
  }

  // 时间段筛选的报名趋势(按天聚合)
  let trend: { date: string; signups: number; completed: number }[] = []
  if (startDate && endDate) {
    const trendRows = await db
      .select({
        date: sql<string>`to_char(${lessonSignUps.createdAt} AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD')`,
        signups: sql<number>`count(*)::int`,
        completed: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 2)::int`,
      })
      .from(lessonSignUps)
      .innerJoin(lessons, eq(lessons.id, lessonSignUps.lessonId))
      .where(whereCond)
      .groupBy(sql`to_char(${lessonSignUps.createdAt} AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${lessonSignUps.createdAt} AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD')`)
    trend = trendRows as { date: string; signups: number; completed: number }[]
  }

  return { summary, trend }
}

// =============================================================================
// Learn Topics CRUD (学习话题管理 — learn_topic 表)
// =============================================================================

interface TopicListPagedOpts {
  page: number
  pageSize: number
  search?: string
  status?: string
}

export async function findAllTopics(
  opts: TopicListPagedOpts,
): Promise<{ list: LearnTopic[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize, search, status } = opts
  const conds: ReturnType<typeof eq>[] = []
  if (status) conds.push(eq(learnTopic.status, status))
  let searchCond: ReturnType<typeof ilike> | undefined
  if (search) searchCond = ilike(learnTopic.title, `%${search}%`)
  const baseConds = conds.length ? and(...conds) : undefined
  const whereCond = searchCond ? and(baseConds, searchCond) : baseConds

  const list = await db
    .select()
    .from(learnTopic)
    .where(whereCond)
    .orderBy(asc(learnTopic.sort), desc(learnTopic.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(learnTopic)
    .where(whereCond)
  const total = countRows[0]?.count ?? 0
  return { list, total, page, pageSize }
}

export async function findTopicRowById(id: string): Promise<LearnTopic | undefined> {
  const rows = await db.select().from(learnTopic).where(eq(learnTopic.id, id)).limit(1)
  return rows[0]
}

interface CreateLearnTopicInput {
  title: string
  image: string
  description?: string
  price?: string | null
  originalPrice?: string | null
  status?: string
  slug?: string | null
  sort?: number
  isShowIndex?: boolean
}

export async function createTopicRow(data: CreateLearnTopicInput): Promise<LearnTopic> {
  const rows = await db
    .insert(learnTopic)
    .values({
      title: data.title,
      image: data.image,
      description: data.description,
      price: data.price,
      originalPrice: data.originalPrice,
      status: data.status,
      slug: data.slug,
      sort: data.sort,
      isShowIndex: data.isShowIndex,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建话题失败')
  return row
}

interface UpdateLearnTopicInput {
  title?: string
  image?: string
  description?: string
  price?: string | null
  originalPrice?: string | null
  status?: string
  slug?: string | null
  sort?: number
  isShowIndex?: boolean
}

export async function updateTopicRow(
  id: string,
  data: UpdateLearnTopicInput,
): Promise<LearnTopic | undefined> {
  const rows = await db
    .update(learnTopic)
    .set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.image !== undefined ? { image: data.image } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.price !== undefined ? { price: data.price } : {}),
      ...(data.originalPrice !== undefined ? { originalPrice: data.originalPrice } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.slug !== undefined ? { slug: data.slug } : {}),
      ...(data.sort !== undefined ? { sort: data.sort } : {}),
      ...(data.isShowIndex !== undefined ? { isShowIndex: data.isShowIndex } : {}),
      updatedAt: new Date(),
    })
    .where(eq(learnTopic.id, id))
    .returning()
  return rows[0]
}

export async function deleteTopicRow(id: string): Promise<void> {
  await db.delete(learnTopic).where(eq(learnTopic.id, id))
}

export async function findTopicLessons(topicId: string): Promise<
  {
    id: string
    title: string
    coverImage: string | null
    intro: string | null
    lecturerName: string | null
    isFree: boolean
    lessonCount: number
    signupCount: number
    price: string
    originalPrice: string | null
  }[]
> {
  const rows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      coverImage: lessons.coverImage,
      intro: lessons.intro,
      lecturerName: lessons.lecturerName,
      isFree: lessons.isFree,
      lessonCount: lessons.lessonCount,
      signupCount: lessons.signupCount,
      price: lessons.price,
      originalPrice: lessons.originalPrice,
    })
    .from(learnTopicLesson)
    .innerJoin(lessons, eq(learnTopicLesson.lessonId, lessons.id))
    .where(eq(learnTopicLesson.topicId, topicId))
  return rows
}

// =============================================================================
// 课程关联数据(试卷/证书) - 存储在 learn_homework 的 jsonb content 中
// =============================================================================

/** 哨兵标题,用于标记存储课程关联数据的作业记录。 */
const LESSON_ASSOC_TITLE = '__lesson_associations__'

// =============================================================================
// Community Posts (课程讨论帖)
// =============================================================================

export interface CommunityPostRow {
  id: string
  userId: string
  userName: string | null
  lessonId: string | null
  lessonTitle: string | null
  title: string
  content: string | null
  isPinned: boolean
  status: string
  replyCount: number
  viewCount: number
  createdAt: string
}

export async function findAllCommunityPosts(params: {
  page: number
  pageSize: number
  search?: string
  status?: string
  /**
   * F-171(2026-11-13):按课程过滤落 SQL WHERE(此前调用方先取全站一页再内存
   * filter,目标课程问答被挤出显示为空、total 也只有当前页条数)。
   */
  lessonId?: string
}): Promise<{ list: CommunityPostRow[]; total: number }> {
  const { page, pageSize, search, status, lessonId } = params
  const conditions: SQL[] = []
  if (search) conditions.push(ilike(learnCommunityPost.title, `%${search}%`))
  if (status) conditions.push(eq(learnCommunityPost.status, status))
  if (lessonId) conditions.push(eq(learnCommunityPost.lessonId, lessonId))
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const rows = await db
    .select({
      id: learnCommunityPost.id,
      userId: learnCommunityPost.userId,
      userName: users.nickname,
      lessonId: learnCommunityPost.lessonId,
      lessonTitle: lessons.title,
      title: learnCommunityPost.title,
      content: learnCommunityPost.content,
      isPinned: learnCommunityPost.isPinned,
      status: learnCommunityPost.status,
      replyCount: learnCommunityPost.replyCount,
      viewCount: learnCommunityPost.viewCount,
      createdAt: learnCommunityPost.createdAt,
    })
    .from(learnCommunityPost)
    .leftJoin(users, eq(users.id, learnCommunityPost.userId))
    .leftJoin(lessons, eq(lessons.id, learnCommunityPost.lessonId))
    .where(where)
    .orderBy(desc(learnCommunityPost.isPinned), desc(learnCommunityPost.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const totalRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(learnCommunityPost)
    .where(where)
  const total = totalRows[0]?.count ?? 0

  return {
    list: rows.map((r) => ({
      ...r,
      userName: r.userName ?? null,
      lessonId: r.lessonId ?? null,
      lessonTitle: r.lessonTitle ?? null,
      content: r.content ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
    total,
  }
}

export async function findCommunityPostById(id: string): Promise<LearnCommunityPost | undefined> {
  const rows = await db
    .select()
    .from(learnCommunityPost)
    .where(eq(learnCommunityPost.id, id))
    .limit(1)
  return rows[0]
}

export async function createCommunityPost(input: {
  userId: string
  title: string
  content?: string | null
  lessonId?: string | null
  status?: string
  isPinned?: boolean
}): Promise<LearnCommunityPost> {
  const rows = await db
    .insert(learnCommunityPost)
    .values({
      userId: input.userId,
      title: input.title,
      content: input.content ?? null,
      lessonId: input.lessonId ?? null,
      status: input.status ?? 'published',
      isPinned: input.isPinned ?? false,
    })
    .returning()
  return rows[0]!
}

export async function updateCommunityPost(
  id: string,
  input: Partial<{
    title: string
    content: string | null
    lessonId: string | null
    status: string
    isPinned: boolean
  }>,
): Promise<LearnCommunityPost | undefined> {
  const rows = await db
    .update(learnCommunityPost)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(learnCommunityPost.id, id))
    .returning()
  return rows[0]
}

export async function deleteCommunityPost(id: string): Promise<void> {
  await db.delete(learnCommunityPost).where(eq(learnCommunityPost.id, id))
}

/**
 * 读取课程关联的试卷 ID。lessons 表无 examPaperId 字段,从哨兵作业记录的 content 中读取。
 */
export async function getLessonExamPaperId(lessonId: string): Promise<string | null> {
  const rows = await db
    .select({ content: learnHomework.content })
    .from(learnHomework)
    .where(and(eq(learnHomework.lessonId, lessonId), eq(learnHomework.title, LESSON_ASSOC_TITLE)))
    .limit(1)
  const content = rows[0]?.content as Record<string, unknown> | null
  const examPaperId = content?.examPaperId
  return typeof examPaperId === 'string' ? examPaperId : null
}

/**
 * 存储课程关联的试卷 ID 到哨兵作业记录的 content 中。
 */
export async function setLessonExamPaperId(
  lessonId: string,
  examPaperId: string | null,
): Promise<{ id: string }[]> {
  return upsertLessonAssociation(lessonId, { examPaperId })
}

/**
 * 存储课程关联的证书模板 ID 到哨兵作业记录的 content 中。
 */
export async function setLessonCertificateId(
  lessonId: string,
  certificateTemplateId: string | null,
): Promise<{ id: string }[]> {
  return upsertLessonAssociation(lessonId, { certificateTemplateId })
}

/**
 * 内部:upsert 哨兵作业记录,合并 content。
 */
async function upsertLessonAssociation(
  lessonId: string,
  patch: Record<string, unknown>,
): Promise<{ id: string }[]> {
  const existing = await db
    .select()
    .from(learnHomework)
    .where(and(eq(learnHomework.lessonId, lessonId), eq(learnHomework.title, LESSON_ASSOC_TITLE)))
    .limit(1)
  const oldContent = (existing[0]?.content as Record<string, unknown> | null) ?? {}
  const newContent = { ...oldContent, ...patch }
  if (existing[0]) {
    return db
      .update(learnHomework)
      .set({ content: newContent, updatedAt: new Date() })
      .where(eq(learnHomework.id, existing[0].id))
      .returning({ id: learnHomework.id })
  }
  return db
    .insert(learnHomework)
    .values({
      lessonId,
      title: LESSON_ASSOC_TITLE,
      description: '课程关联数据(试卷/证书)',
      content: newContent,
      status: 'draft',
    })
    .returning({ id: learnHomework.id })
}

// =============================================================================
// Learn Map Extensions (学习地图扩展)
// =============================================================================

export async function findPublishedMaps(limit?: number): Promise<LearnMap[]> {
  const q = db
    .select()
    .from(learnMaps)
    .where(eq(learnMaps.isPublished, true))
    .orderBy(asc(learnMaps.sort), desc(learnMaps.createdAt))
  if (limit) return q.limit(limit)
  return q
}

interface MapListPagedOpts {
  page: number
  pageSize: number
  search?: string
  isPublished?: boolean
}

export async function findMapListPaged(
  opts: MapListPagedOpts,
): Promise<{ list: LearnMap[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize, search, isPublished } = opts
  const conds: ReturnType<typeof eq>[] = []
  if (isPublished !== undefined) conds.push(eq(learnMaps.isPublished, isPublished))
  let searchCond: ReturnType<typeof ilike> | undefined
  if (search) searchCond = ilike(learnMaps.title, `%${search}%`)
  const baseConds = conds.length ? and(...conds) : undefined
  const whereCond = searchCond ? and(baseConds, searchCond) : baseConds

  const list = await db
    .select()
    .from(learnMaps)
    .where(whereCond)
    .orderBy(asc(learnMaps.sort), desc(learnMaps.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(learnMaps)
    .where(whereCond)
  const total = countRows[0]?.count ?? 0
  return { list, total, page, pageSize }
}

export async function insertMap(data: {
  title: string
  description?: string | null
  cover?: string | null
  content?: unknown
  sort?: number
  isPublished?: boolean
}): Promise<LearnMap> {
  const rows = await db
    .insert(learnMaps)
    .values({
      title: data.title,
      description: data.description,
      cover: data.cover,
      content: data.content,
      sort: data.sort,
      isPublished: data.isPublished,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建学习地图失败')
  return row
}

export async function findMapTopics(learnMapId: string): Promise<string[]> {
  const rows = await db
    .select({ topicId: learnLearnMapTopic.topicId })
    .from(learnLearnMapTopic)
    .where(eq(learnLearnMapTopic.learnMapId, learnMapId))
  return rows.map((r) => r.topicId)
}

export async function setMapTopics(learnMapId: string, topicIds: string[]): Promise<void> {
  await db.delete(learnLearnMapTopic).where(eq(learnLearnMapTopic.learnMapId, learnMapId))
  if (topicIds.length > 0) {
    await db.insert(learnLearnMapTopic).values(topicIds.map((topicId) => ({ learnMapId, topicId })))
  }
}

// =============================================================================
// Lesson Task (课程任务)
// =============================================================================

export async function findTasksByLesson(lessonId: string): Promise<LessonTask[]> {
  return db
    .select()
    .from(lessonTask)
    .where(eq(lessonTask.lessonId, lessonId))
    .orderBy(asc(lessonTask.createdAt))
}

export async function findTaskById(id: string): Promise<LessonTask | undefined> {
  const rows = await db.select().from(lessonTask).where(eq(lessonTask.id, id)).limit(1)
  return rows[0]
}

export interface CreateTaskInput {
  lessonId: string
  lessonChapterId?: string | null
  lessonChapterSectionId?: string | null
  title: string
  contentType?: string | null
  conditions?: string | null
  status?: string
}

export async function createTask(data: CreateTaskInput): Promise<LessonTask> {
  const rows = await db
    .insert(lessonTask)
    .values({
      lessonId: data.lessonId,
      lessonChapterId: data.lessonChapterId,
      lessonChapterSectionId: data.lessonChapterSectionId,
      title: data.title,
      contentType: data.contentType,
      conditions: data.conditions,
      status: data.status,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建任务失败')
  return row
}

interface UpdateTaskInput {
  lessonChapterId?: string | null
  lessonChapterSectionId?: string | null
  title?: string
  contentType?: string | null
  conditions?: string | null
  status?: string
}

export async function updateTask(
  id: string,
  data: UpdateTaskInput,
): Promise<LessonTask | undefined> {
  const rows = await db
    .update(lessonTask)
    .set({
      ...(data.lessonChapterId !== undefined ? { lessonChapterId: data.lessonChapterId } : {}),
      ...(data.lessonChapterSectionId !== undefined
        ? { lessonChapterSectionId: data.lessonChapterSectionId }
        : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.contentType !== undefined ? { contentType: data.contentType } : {}),
      ...(data.conditions !== undefined ? { conditions: data.conditions } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      updatedAt: new Date(),
    })
    .where(eq(lessonTask.id, id))
    .returning()
  return rows[0]
}

export async function deleteTask(id: string): Promise<void> {
  await db.delete(lessonTask).where(eq(lessonTask.id, id))
}

export async function setTaskStatus(id: string, status: string): Promise<LessonTask | undefined> {
  const rows = await db
    .update(lessonTask)
    .set({ status, updatedAt: new Date() })
    // status-guard-exempt: 通用状态 setter——目标值由调用方传入,终态合法性由服务层/路由层裁决,非固定出向终态写点
    .where(eq(lessonTask.id, id))
    .returning()
  return rows[0]
}

// =============================================================================
// Lesson Rate (课程评价)
// =============================================================================

interface RateListOpts {
  lessonId: string
  page: number
  pageSize: number
}

export async function findRateList(
  opts: RateListOpts,
): Promise<{ list: LessonRate[]; total: number; page: number; pageSize: number }> {
  const { lessonId, page, pageSize } = opts
  const list = await db
    .select()
    .from(lessonRate)
    .where(and(eq(lessonRate.lessonId, lessonId), eq(lessonRate.status, 'published')))
    .orderBy(desc(lessonRate.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(lessonRate)
    .where(and(eq(lessonRate.lessonId, lessonId), eq(lessonRate.status, 'published')))
  const total = countRows[0]?.count ?? 0
  return { list, total, page, pageSize }
}

/**
 * 单条评价的评分 —— 三个分项(contentUtility / teacher / service)里**有值那几项**的均值。
 * 三项都可空;一项都没有 ⇒ null(这条没有可算的评分,不是 0 分)。
 */
function rateRowScore(row: {
  contentUtilityScore: number | null
  teacherScore: number | null
  serviceScore: number | null
}): number | null {
  const scores = [row.contentUtilityScore, row.teacherScore, row.serviceScore].filter(
    (score): score is number => typeof score === 'number',
  )
  if (!scores.length) return null
  return scores.reduce((sum, score) => sum + score, 0) / scores.length
}

/**
 * 课程评分 = 已发布评价的**逐条评分均值**(无评价 ⇒ 0)。
 * 端内详情页要显示"评分:x.x";上一版端内只能塞常量 0(看着有、其实恒空),
 * 这一根把它换成真实聚合值。
 */
export async function findLessonAverageRating(lessonId: string): Promise<number> {
  const rows = await db
    .select({
      contentUtilityScore: lessonRate.contentUtilityScore,
      teacherScore: lessonRate.teacherScore,
      serviceScore: lessonRate.serviceScore,
    })
    .from(lessonRate)
    .where(and(eq(lessonRate.lessonId, lessonId), eq(lessonRate.status, 'published')))
  const scores = rows.map(rateRowScore).filter((score): score is number => score !== null)
  if (!scores.length) return 0
  return Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10
}

export async function findRateById(id: string): Promise<LessonRate | undefined> {
  const rows = await db.select().from(lessonRate).where(eq(lessonRate.id, id)).limit(1)
  return rows[0]
}

export async function findRateByUserLesson(
  userId: string,
  lessonId: string,
  signId?: string,
): Promise<LessonRate | undefined> {
  const conds = [eq(lessonRate.userId, userId), eq(lessonRate.lessonId, lessonId)]
  if (signId) conds.push(eq(lessonRate.signId, signId))
  const rows = await db
    .select()
    .from(lessonRate)
    .where(and(...conds))
    .limit(1)
  return rows[0]
}

interface CreateRateInput {
  lessonId: string
  userId: string
  signId?: string | null
  content?: string | null
  contentUtilityScore?: number | null
  teacherScore?: number | null
  serviceScore?: number | null
  isAnonymous?: boolean
}

export async function createRate(data: CreateRateInput): Promise<LessonRate> {
  const rows = await db
    .insert(lessonRate)
    .values({
      lessonId: data.lessonId,
      userId: data.userId,
      signId: data.signId,
      content: data.content,
      contentUtilityScore: data.contentUtilityScore,
      teacherScore: data.teacherScore,
      serviceScore: data.serviceScore,
      isAnonymous: data.isAnonymous,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建评价失败')
  return row
}

interface CreateRateResult {
  rate: LessonRate
  created: boolean
}

/**
 * 创建课程评价(幂等):同一用户对同一课程最多落一条。
 *
 * `lesson_rate` 表只有 lesson_id / user_id 两个普通索引,没有
 * (lesson_id, user_id) 或 (sign_id) 唯一约束(schema 与 0052 迁移均已确认),
 * 所以 onConflictDoNothing 无从生效。这里改用单条
 * `INSERT ... SELECT ... WHERE NOT EXISTS`,把「查重 + 插入」收进同一条语句,
 * 消除应用层 check-then-insert 的窗口;未落新行时返回存量记录(created=false)。
 * 并发极端情况下该语句在 READ COMMITTED 仍可能双写,彻底杜绝需要唯一索引 ——
 * 本次修复按约束不新增 migration。
 */
export async function createRateIfAbsent(data: CreateRateInput): Promise<CreateRateResult> {
  const inserted = await db.execute(sql`
    INSERT INTO lesson_rate (
      lesson_id, user_id, sign_id, content,
      content_utility_score, teacher_score, service_score, is_anonymous
    )
    SELECT
      ${data.lessonId}, ${data.userId}, ${data.signId ?? null}, ${data.content ?? null},
      ${data.contentUtilityScore ?? null}, ${data.teacherScore ?? null},
      ${data.serviceScore ?? null}, ${data.isAnonymous ?? false}
    WHERE NOT EXISTS (
      SELECT 1 FROM lesson_rate
      WHERE lesson_id = ${data.lessonId} AND user_id = ${data.userId}
    )
    RETURNING id
  `)
  const insertedRow = (inserted as unknown as { id: string }[])[0]
  if (insertedRow) {
    const rate = await findRateById(insertedRow.id)
    if (rate) return { rate, created: true }
  }
  const existing = await findRateByUserLesson(data.userId, data.lessonId)
  if (!existing) throw new Error('创建评价失败')
  return { rate: existing, created: false }
}

export async function deleteRate(id: string): Promise<void> {
  await db.delete(lessonRate).where(eq(lessonRate.id, id))
}

// =============================================================================
// Lesson Access (课程访问权限)
// =============================================================================

export async function findAccessByLesson(lessonId: string): Promise<LessonAccess[]> {
  return db.select().from(lessonAccess).where(eq(lessonAccess.lessonId, lessonId))
}

export async function updateLessonAccess(
  lessonId: string,
  accessType: string,
  accessValues: string[],
): Promise<number> {
  await db.delete(lessonAccess).where(eq(lessonAccess.lessonId, lessonId))
  if (accessValues.length > 0 || accessType !== 'all') {
    const rows = await db
      .insert(lessonAccess)
      .values({
        lessonId,
        accessType,
        accessValues: JSON.stringify(accessValues),
      })
      .returning()
    return rows.length
  }
  const rows = await db
    .insert(lessonAccess)
    .values({ lessonId, accessType: 'all', accessValues: '[]' })
    .returning()
  return rows.length
}

// =============================================================================
// Homework Record (作业提交记录)
// =============================================================================

export async function createHomeworkRecord(data: {
  memberId: string
  lessonId: string
  url: string
  signUpId: string
}): Promise<LearnHomeworkRecord> {
  const rows = await db
    .insert(learnHomeworkRecord)
    .values({
      memberId: data.memberId,
      lessonId: data.lessonId,
      url: data.url,
      signUpId: data.signUpId,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建作业记录失败')
  return row
}

export async function findMyHomeworkRecords(
  memberId: string,
  status?: string,
): Promise<LearnHomeworkRecord[]> {
  const conds = [eq(learnHomeworkRecord.memberId, memberId)]
  if (status) conds.push(eq(learnHomeworkRecord.status, status))
  return db
    .select()
    .from(learnHomeworkRecord)
    .where(and(...conds))
    .orderBy(desc(learnHomeworkRecord.createdAt))
}

export async function auditHomeworkRecord(
  id: string,
  status: 'approved' | 'rejected',
): Promise<LearnHomeworkRecord | undefined> {
  const rows = await db
    .update(learnHomeworkRecord)
    .set({ status, updatedAt: new Date() })
    // status-guard-exempt: 审核决定写点(approved|rejected 闭集入向),状态机合法性由服务层裁决
    .where(eq(learnHomeworkRecord.id, id))
    .returning()
  return rows[0]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠