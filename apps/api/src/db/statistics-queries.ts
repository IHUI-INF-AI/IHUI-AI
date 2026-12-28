// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, desc, sql, gte, lte } from 'drizzle-orm'
import { db } from './index.js'
import {
  lessons,
  lessonSignUps,
  examPapers,
  examRecords,
  circlePosts,
  announcements,
  helpArticles,
  users,
  statisticsSnapshots,
  eduMessages,
  liveChannels,
  zhihuiValueAccounts,
  resources,
  visitLogs,
  eduMembers,
  type StatisticsSnapshot,
  type VisitLog,
} from '@ihui/database'
// 个人口径统计要按用户聚合学习记录(与上面的平台级统计同文件,不另开一个查询模块造第二把尺子)
import { lessonRecords } from '@ihui/database'
import { notInternalUserSql } from '../services/external-business-scope.js'

// =============================================================================
// 聚合统计查询
// =============================================================================

/**
 * 统计口径(F-603:全文件唯一一把尺子,新增指标一律引用,不得各写一套)。
 *  - 业务用户 = `users.isSystemAdmin = false`：排除系统内置/机器人账号
 *    (users 表无独立 isBot/isSystem 列,`is_system` 只存在于 rbac.roles,故以该既有字段为准)。
 *  - 已发布课程 = `lessons.isPublished = true` 且 `lessons.status = 1`(上架)：
 *    课程数/浏览量等课程指标同口径,未发布/下架课程不计入。
 */
const businessUserWhere = notInternalUserSql(users.id)
const publishedLessonWhere = and(eq(lessons.isPublished, true), eq(lessons.status, 1))

interface LearnStatistics {
  lessonTotal: number
  lessonPublished: number
  signupTotal: number
  viewSum: number
}

/**
 * 学习统计：课程数/已发布课程/报名数/总浏览量。
 * 浏览量(`viewSum`)与已发布课程(`lessonPublished`)同口径:`publishedLessonWhere`,
 * 未发布/下架课程的浏览不计入总浏览(F-603)。
 */
export async function getLearnStatistics(): Promise<LearnStatistics> {
  const [totalRows, pubRows, signupRows, viewRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(lessons),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(lessons)
      .where(publishedLessonWhere),
    db.select({ count: sql<number>`count(*)::int` }).from(lessonSignUps),
    db
      .select({ sum: sql<number>`coalesce(sum(${lessons.viewCount}), 0)::int` })
      .from(lessons)
      .where(publishedLessonWhere),
  ])
  return {
    lessonTotal: totalRows[0]?.count ?? 0,
    lessonPublished: pubRows[0]?.count ?? 0,
    signupTotal: signupRows[0]?.count ?? 0,
    viewSum: viewRows[0]?.sum ?? 0,
  }
}

interface ExamStatistics {
  examTotal: number
  examPublished: number
  recordTotal: number
  passTotal: number
  passRate: number
}

/**
 * 考试统计：试卷数/已发布试卷/答题记录数/通过数/通过率。
 */
export async function getExamStatistics(): Promise<ExamStatistics> {
  const [totalRows, pubRows, recordRows, passRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(examPapers),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(examPapers)
      .where(and(eq(examPapers.isPublished, true), eq(examPapers.status, 1))),
    db.select({ count: sql<number>`count(*)::int` }).from(examRecords),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(examRecords)
      .where(eq(examRecords.isPassed, true)),
  ])
  const recordTotal = recordRows[0]?.count ?? 0
  const passTotal = passRows[0]?.count ?? 0
  return {
    examTotal: totalRows[0]?.count ?? 0,
    examPublished: pubRows[0]?.count ?? 0,
    recordTotal,
    passTotal,
    passRate: recordTotal > 0 ? Math.round((passTotal / recordTotal) * 10000) / 10000 : 0,
  }
}

interface ContentStatistics {
  memberTotal: number
  postTotal: number
  announcementTotal: number
  articleTotal: number
}

/**
 * 内容统计：用户数/圈子帖子数/公告数/帮助文章数。
 * 用户数与用户中心同口径:`businessUserWhere`,系统内置/机器人账号不计入(F-603)。
 */
export async function getContentStatistics(): Promise<ContentStatistics> {
  const [memberRows, postRows, announcementRows, articleRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(businessUserWhere),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(circlePosts)
      .where(eq(circlePosts.status, 1)),
    db.select({ count: sql<number>`count(*)::int` }).from(announcements),
    db.select({ count: sql<number>`count(*)::int` }).from(helpArticles),
  ])
  return {
    memberTotal: memberRows[0]?.count ?? 0,
    postTotal: postRows[0]?.count ?? 0,
    announcementTotal: announcementRows[0]?.count ?? 0,
    articleTotal: articleRows[0]?.count ?? 0,
  }
}

interface OverviewStatistics {
  memberTotal: number
  lessonTotal: number
  examTotal: number
  signupTotal: number
  examRecordTotal: number
  postTotal: number
  announcementTotal: number
  articleTotal: number
}

/**
 * 总览统计：聚合各业务模块核心指标。
 *
 * DB-25:/statistics/overview 每次请求都会打 8 条 count(*),而任意登录用户都能触发。
 * 总览是聚合看板,60s 内的陈旧数据不影响决策,这里做进程内 TTL 缓存:
 * 同一实例 60s 内只回落一次,重复请求直接读缓存。多实例各自缓存,最坏滞后仍为 60s。
 * 用户数与内容统计/用户中心同口径(`businessUserWhere`),系统内置账号不计入(F-603)。
 */
const OVERVIEW_CACHE_TTL_MS = 60_000
let overviewCache: { at: number; data: OverviewStatistics } | null = null

/** 仅测试用:清空缓存,避免用例间串状态。 */
export function __resetStatisticsOverviewCacheForTest(): void {
  overviewCache = null
}

export async function getOverviewStatistics(): Promise<OverviewStatistics> {
  const now = Date.now()
  if (overviewCache && now - overviewCache.at < OVERVIEW_CACHE_TTL_MS) {
    return overviewCache.data
  }
  const [
    memberRows,
    lessonRows,
    examRows,
    signupRows,
    examRecordRows,
    postRows,
    announcementRows,
    articleRows,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(businessUserWhere),
    db.select({ count: sql<number>`count(*)::int` }).from(lessons),
    db.select({ count: sql<number>`count(*)::int` }).from(examPapers),
    db.select({ count: sql<number>`count(*)::int` }).from(lessonSignUps),
    db.select({ count: sql<number>`count(*)::int` }).from(examRecords),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(circlePosts)
      .where(eq(circlePosts.status, 1)),
    db.select({ count: sql<number>`count(*)::int` }).from(announcements),
    db.select({ count: sql<number>`count(*)::int` }).from(helpArticles),
  ])
  const data: OverviewStatistics = {
    memberTotal: memberRows[0]?.count ?? 0,
    lessonTotal: lessonRows[0]?.count ?? 0,
    examTotal: examRows[0]?.count ?? 0,
    signupTotal: signupRows[0]?.count ?? 0,
    examRecordTotal: examRecordRows[0]?.count ?? 0,
    postTotal: postRows[0]?.count ?? 0,
    announcementTotal: announcementRows[0]?.count ?? 0,
    articleTotal: articleRows[0]?.count ?? 0,
  }
  overviewCache = { at: Date.now(), data }
  return data
}

// =============================================================================
// 快照管理
// =============================================================================

interface FindSnapshotsOpts {
  type?: string
  page: number
  pageSize: number
}

/**
 * 快照列表(分页)，按 createdAt 降序。
 */
export async function findStatisticsSnapshots(
  opts: FindSnapshotsOpts,
): Promise<{ list: StatisticsSnapshot[]; total: number; page: number; pageSize: number }> {
  const where = opts.type ? eq(statisticsSnapshots.type, opts.type) : undefined
  const [list, countRows] = await Promise.all([
    db
      .select()
      .from(statisticsSnapshots)
      .where(where)
      .orderBy(desc(statisticsSnapshots.createdAt), desc(statisticsSnapshots.id))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(statisticsSnapshots)
      .where(where),
  ])
  return { list, total: countRows[0]?.count ?? 0, page: opts.page, pageSize: opts.pageSize }
}

export async function findStatisticsSnapshotById(
  id: string,
): Promise<StatisticsSnapshot | undefined> {
  const rows = await db
    .select()
    .from(statisticsSnapshots)
    .where(eq(statisticsSnapshots.id, id))
    .limit(1)
  return rows[0]
}

interface CreateSnapshotInput {
  type: string
  data: Record<string, unknown>
  createdBy?: string
}

/**
 * 创建统计快照。
 */
export async function createStatisticsSnapshot(
  data: CreateSnapshotInput,
): Promise<StatisticsSnapshot> {
  const rows = await db
    .insert(statisticsSnapshots)
    .values({
      type: data.type,
      data: data.data,
      createdBy: data.createdBy,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建统计快照失败')
  return row
}

/** 删除统计快照。返回库确认已删除的 id 集合(未命中为空数组,调用方据此判 deleted 真假)。 */
export async function deleteStatisticsSnapshot(id: string): Promise<string[]> {
  const rows = await db
    .delete(statisticsSnapshots)
    .where(eq(statisticsSnapshots.id, id))
    .returning({ id: statisticsSnapshots.id })
  return rows.map((r) => r.id)
}

// =============================================================================
// 扩展统计（消息 / 直播 / 积分 / 资源 / 用户中心 / 访问明细）
// =============================================================================

interface MessageStatistics {
  total: number
  unread: number
}

/** 消息统计：消息总数 + 未读数。 */
export async function getMessageStatistics(): Promise<MessageStatistics> {
  const [totalRows, unreadRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(eduMessages),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(eduMessages)
      .where(eq(eduMessages.isRead, false)),
  ])
  return {
    total: totalRows[0]?.count ?? 0,
    unread: unreadRows[0]?.count ?? 0,
  }
}

interface LiveStatistics {
  total: number
  living: number
  published: number
}

/** 直播统计：频道总数 + 正在直播数 + 已发布数。 */
export async function getLiveStatistics(): Promise<LiveStatistics> {
  const [totalRows, liveRows, pubRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(liveChannels),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(liveChannels)
      .where(eq(liveChannels.isLive, true)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(liveChannels)
      .where(eq(liveChannels.isPublished, true)),
  ])
  return {
    total: totalRows[0]?.count ?? 0,
    living: liveRows[0]?.count ?? 0,
    published: pubRows[0]?.count ?? 0,
  }
}

interface PointStatistics {
  userCount: number
  totalPoints: number
  totalEarned: number
  totalSpent: number
}

/** 积分统计：有积分记录的用户数 + 积分总和 + 累计获得 + 累计消费。 */
export async function getPointStatistics(): Promise<PointStatistics> {
  const rows = await db
    .select({
      userCount: sql<number>`count(*)::int`,
      totalPoints: sql<number>`coalesce(sum(${zhihuiValueAccounts.balanceCents}), 0)::int`,
      totalEarned: sql<number>`coalesce(sum(${zhihuiValueAccounts.totalEarnedCents}), 0)::int`,
      totalSpent: sql<number>`coalesce(sum(${zhihuiValueAccounts.totalSpentCents}), 0)::int`,
    })
    .from(zhihuiValueAccounts)
    .where(notInternalUserSql(zhihuiValueAccounts.userId))
  return {
    userCount: rows[0]?.userCount ?? 0,
    totalPoints: rows[0]?.totalPoints ?? 0,
    totalEarned: rows[0]?.totalEarned ?? 0,
    totalSpent: rows[0]?.totalSpent ?? 0,
  }
}

interface ResourceStatistics {
  total: number
  published: number
  viewSum: number
  downloadSum: number
}

/** 资源统计：资源总数 + 已发布数 + 总浏览量 + 总下载量。 */
export async function getResourceStatistics(): Promise<ResourceStatistics> {
  const rows = await db
    .select({
      total: sql<number>`count(*)::int`,
      published: sql<number>`count(*) filter (where ${resources.isPublished} = true)::int`,
      viewSum: sql<number>`coalesce(sum(${resources.viewCount}), 0)::int`,
      downloadSum: sql<number>`coalesce(sum(${resources.downloadCount}), 0)::int`,
    })
    .from(resources)
  return {
    total: rows[0]?.total ?? 0,
    published: rows[0]?.published ?? 0,
    viewSum: rows[0]?.viewSum ?? 0,
    downloadSum: rows[0]?.downloadSum ?? 0,
  }
}

interface UserCenterStatistics {
  userTotal: number
  memberTotal: number
  vipTotal: number
  normalTotal: number
  disabledTotal: number
}

/**
 * 用户中心统计(**个人口径**,2026-09-27 立)。
 *
 * 与下面的 `getUserCenterStatistics()`(平台级、admin 口径)**不是一个东西**:那边数的是
 * "全站有多少用户/VIP/教育会员",这里数的是"我这个用户学了多少"。api-client 的
 * `getUserStatistics()` 自写下起打 `/api/statistics/user-center` 而该路径 404,
 * 唯一同名的真实路由在 `adminStatisticsRoutes`(前缀 `/api/admin`)⇒ 普通用户即使改对
 * 路径也只会拿到 403,缺的正是这一个用户口径出口。
 *  - courseCount = 该用户有学习记录的**去重课时数**(lessonRecords 没有 courseId 列,
 *    刻意不谎称"课程数";要对到课程粒度得先定 lesson→course 的归属口径,另计一票)
 *  - studyHours  = watchDuration 秒数聚合成小时,保留 1 位小数(与 edu-frontend-routes
 *    的学习时长算法同式,不另立第二套舍入)
 */
export async function getUserCenterStats(
  userId: string,
): Promise<{ courseCount: number; studyHours: number }> {
  const [lessonRows, durationRows] = await Promise.all([
    db
      .select({ n: sql<number>`COUNT(DISTINCT ${lessonRecords.lessonId})::int` })
      .from(lessonRecords)
      .where(eq(lessonRecords.userId, userId)),
    db
      .select({ total: sql<number>`COALESCE(sum(${lessonRecords.watchDuration})::int, 0)` })
      .from(lessonRecords)
      .where(eq(lessonRecords.userId, userId)),
  ])
  return {
    courseCount: lessonRows[0]?.n ?? 0,
    studyHours: Math.round(((durationRows[0]?.total ?? 0) / 3600) * 10) / 10,
  }
}

/** 用户中心统计：平台用户数 + 教育会员数 + VIP 数 + 普通用户数 + 禁用用户数。 */
export async function getUserCenterStatistics(): Promise<UserCenterStatistics> {
  // 与内容统计/总览共用同一用户口径:排除 system admin(internal 账号,不计入业务用户统计)
  const excludeAdmin = businessUserWhere
  const [userRows, memberRows, vipRows, normalRows, disabledRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(excludeAdmin),
    db.select({ count: sql<number>`count(*)::int` }).from(eduMembers),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.isVip, 1), excludeAdmin)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.isVip, 0), excludeAdmin)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.status, 0), excludeAdmin)),
  ])
  return {
    userTotal: userRows[0]?.count ?? 0,
    memberTotal: memberRows[0]?.count ?? 0,
    vipTotal: vipRows[0]?.count ?? 0,
    normalTotal: normalRows[0]?.count ?? 0,
    disabledTotal: disabledRows[0]?.count ?? 0,
  }
}

interface FindVisitLogsOpts {
  page: number
  pageSize: number
  startTime?: string
  endTime?: string
}

/** 访问明细列表（分页），按创建时间降序。 */
export async function findVisitLogList(
  opts: FindVisitLogsOpts,
): Promise<{ list: VisitLog[]; total: number; page: number; pageSize: number }> {
  const conds = []
  if (opts.startTime) conds.push(gte(visitLogs.visitDate, opts.startTime.slice(0, 10)))
  if (opts.endTime) conds.push(lte(visitLogs.visitDate, opts.endTime.slice(0, 10)))
  const where = conds.length > 0 ? and(...conds) : undefined
  const [list, totalRows] = await Promise.all([
    db
      .select()
      .from(visitLogs)
      .where(where)
      .orderBy(desc(visitLogs.createdAt), desc(visitLogs.id))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(visitLogs)
      .where(where),
  ])
  return { list, total: totalRows[0]?.count ?? 0, page: opts.page, pageSize: opts.pageSize }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
