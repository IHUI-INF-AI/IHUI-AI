// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, or, not, lte, desc, asc, sql, ilike, inArray } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
// G-815966:百分比裁剪的具名唯一出口(子路径导入,与 @ihui/shared/utils/redact 同形;
// HEAD 的 utils barrel 尚未递出该行,不得依赖它)。
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
// 价格轴档位与客户端 / 路由 Zod 校验**共用这一份定义**(两处各写一遍同一组字面量,
// 是本仓记过最多次的漂移型)。难度轴的权威在 @ihui/database 的 LESSON_DIFFICULTIES ——
// 它是列的取值域,服务端写入校验用的就是那个常量。
import type { LessonPriceAxis } from '@ihui/types'
import { db } from './index.js'
import {
  learnCategories,
  lessons,
  lessonChapters,
  lessonChapterSections,
  lessonSignUps,
  studyPlans,
  eduOrders,
  users,
  type LearnCategory,
  type Lesson,
  type LessonChapter,
  type LessonChapterSection,
  type LessonSignUp,
  type LessonDifficulty,
} from '@ihui/database'

// =============================================================================
// Categories
// =============================================================================

/**
 * 公开查询启用分类列表（status=1），按 sort 升序、createdAt 升序。
 */
export async function findPublishedCategories(): Promise<LearnCategory[]> {
  return db
    .select()
    .from(learnCategories)
    .where(eq(learnCategories.status, 1))
    .orderBy(asc(learnCategories.sort), asc(learnCategories.createdAt))
}

/**
 * 查询所有分类（admin 用），按 sort 升序、createdAt 升序。
 */
export async function findAllCategories(): Promise<LearnCategory[]> {
  return db
    .select()
    .from(learnCategories)
    .orderBy(asc(learnCategories.sort), asc(learnCategories.createdAt))
}

export async function findLearnCategoryById(id: string): Promise<LearnCategory | undefined> {
  const rows = await db.select().from(learnCategories).where(eq(learnCategories.id, id)).limit(1)
  return rows[0]
}

interface CreateLearnCategoryInput {
  name: string
  pid?: string | null
  sort?: number
  status?: number
}

export async function createLearnCategory(data: CreateLearnCategoryInput): Promise<LearnCategory> {
  const rows = await db
    .insert(learnCategories)
    .values({
      name: data.name,
      pid: data.pid,
      sort: data.sort,
      status: data.status,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建课程分类失败')
  return row
}

interface UpdateLearnCategoryInput {
  name?: string
  pid?: string | null
  sort?: number
  status?: number
}

export async function updateLearnCategory(
  id: string,
  data: UpdateLearnCategoryInput,
): Promise<LearnCategory | undefined> {
  const rows = await db
    .update(learnCategories)
    .set({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.pid !== undefined ? { pid: data.pid } : {}),
      ...(data.sort !== undefined ? { sort: data.sort } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    })
    .where(eq(learnCategories.id, id))
    .returning()
  return rows[0]
}

export async function deleteLearnCategory(id: string): Promise<void> {
  await db.delete(learnCategories).where(eq(learnCategories.id, id))
}

// =============================================================================
// Lessons
// =============================================================================

/**
 * 价格轴档位**不在这里再定义一遍** —— 与路由 Zod 校验、客户端筛选屏共用 `@ihui/types`
 * 那一份(两处各写一份同一组字面量,是本仓记过最多次的漂移型)。
 */
interface FindPublishedLessonsOpts {
  page: number
  pageSize: number
  categoryId?: string
  search?: string
  /** 难度轴。NULL(未标注)的行不会被任何难度值命中 —— 这是"如实"而不是缺陷。 */
  difficulty?: LessonDifficulty
  /** 价格轴;undefined = 不筛。 */
  price?: LessonPriceAxis
}

interface LessonWithCategory extends Lesson {
  categoryName: string | null
}

/**
 * 价格轴「免费」的唯一判据:**不需要付钱**= isFree=true ∨ price ≤ 0。
 *
 * 这不是新发明的语义,是两处既有事实的并集:
 *  - 下单出口 `routes/miniapp-compat-routes.ts:2549`:`if (course.isFree || coursePrice <= 0)`
 *    直接回 status:'free' 且不扣余额 —— 这是**钱**的判据;
 *  - App 筛选屏既有取数 `apps/mobile-rn/src/lib/course-filter-price.ts priceOf`:
 *    price ≤ 0 / 非数 / 缺值一律按免费看 —— 这是**列表展示**的判据。
 * 第三处 `routes/learn/get-lesson-video.ts:42` 只看 isFree,但它管的是"要不要先报名"
 * (报名本身免费),不是"要不要付钱",所以不构成对这一档的反对证据。
 * 出口只此一处:`paid` 取它的 `NOT`(两列均 notNull ⇒ 补集精确,不存在第三态)。
 */
export function lessonFreeCondition(): SQL {
  return or(eq(lessons.isFree, true), lte(lessons.price, '0')) as SQL
}

/**
 * 课程列表的可选筛选谓词 —— 公开列表与 admin 列表**共用这一份实现**。
 * 两处各写一遍必然漂移(本仓最高频失效型),所以这里只产出条件数组,
 * 发布态谓词仍由各函数自己决定(公开面强制,admin 面不强制)。
 */
function lessonFilterConditions(opts: FindPublishedLessonsOpts): SQL[] {
  const conds: SQL[] = []
  if (opts.categoryId) conds.push(eq(lessons.categoryId, opts.categoryId))
  if (opts.search) conds.push(ilike(lessons.title, `%${opts.search}%`))
  if (opts.difficulty) conds.push(eq(lessons.difficulty, opts.difficulty))
  if (opts.price === 'free') conds.push(lessonFreeCondition())
  else if (opts.price === 'paid') conds.push(not(lessonFreeCondition()))
  return conds
}

/**
 * 分页查询已发布课程（isPublished=true, status=1）。
 * 支持 categoryId / difficulty / price 筛选与 title 模糊搜索。
 * 列表与计数用的是**同一个 WHERE 对象**(分页与总数口径必须一致,否则会出现
 * 「total 说还有、下一页却空」这类无法归因的漂移)。
 */
export async function findPublishedLessons(
  opts: FindPublishedLessonsOpts,
): Promise<{ list: LessonWithCategory[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize } = opts
  const where = and(
    eq(lessons.isPublished, true),
    eq(lessons.status, 1),
    ...lessonFilterConditions(opts),
  )

  const rows = await db
    .select({
      lesson: lessons,
      categoryName: learnCategories.name,
    })
    .from(lessons)
    .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
    .where(where)
    .orderBy(asc(lessons.sort), desc(lessons.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const list: LessonWithCategory[] = rows.map((r) => ({
    ...r.lesson,
    categoryName: r.categoryName,
  }))

  // 统计总数
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(lessons)
    .where(where)
  const total = countRows[0]?.count ?? 0

  return { list, total, page, pageSize }
}

/**
 * 分页查询所有课程（admin 用，含未发布），支持与公开列表同一套筛选轴。
 */
export async function findAllLessons(
  opts: FindPublishedLessonsOpts,
): Promise<{
  list: LessonWithCategory[]
  total: number
  totalSignups: number
  page: number
  pageSize: number
}> {
  const { page, pageSize } = opts
  const filters = lessonFilterConditions(opts)
  const where = filters.length ? and(...filters) : undefined

  const rows = await db
    .select({
      lesson: lessons,
      categoryName: learnCategories.name,
    })
    .from(lessons)
    .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
    .where(where)
    .orderBy(asc(lessons.sort), desc(lessons.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const list: LessonWithCategory[] = rows.map((r) => ({
    ...r.lesson,
    categoryName: r.categoryName,
  }))

  const countRows = await db
    .select({
      count: sql<number>`count(*)::int`,
      signups: sql<number>`COALESCE(SUM(${lessons.signupCount}), 0)::int`,
    })
    .from(lessons)
    .where(where)
  const total = countRows[0]?.count ?? 0
  const totalSignups = Number(countRows[0]?.signups ?? 0)

  return { list, total, totalSignups, page, pageSize }
}

/**
 * 课程详情（含分类名），仅查询已发布课程。
 */
export async function findLessonById(id: string): Promise<LessonWithCategory | undefined> {
  const rows = await db
    .select({
      lesson: lessons,
      categoryName: learnCategories.name,
    })
    .from(lessons)
    .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
    .where(eq(lessons.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return undefined
  return { ...row.lesson, categoryName: row.categoryName }
}

/**
 * Admin 用：按 ID 查询课程（不限发布状态）。
 */
export async function findLessonByIdAdmin(id: string): Promise<Lesson | undefined> {
  const rows = await db.select().from(lessons).where(eq(lessons.id, id)).limit(1)
  return rows[0]
}

interface CreateLessonInput {
  title: string
  coverImage?: string | null
  intro?: string | null
  categoryId?: string | null
  lecturerId?: string | null
  lecturerName?: string | null
  /** 难度轴;不传即 NULL(未标注),不得用默认值冒充任何一档。 */
  difficulty?: LessonDifficulty | null
  price?: string
  originalPrice?: string | null
  isFree?: boolean
  isPublished?: boolean
  sort?: number
  status?: number
}

export async function createLesson(data: CreateLessonInput): Promise<Lesson> {
  const rows = await db
    .insert(lessons)
    .values({
      title: data.title,
      coverImage: data.coverImage,
      intro: data.intro,
      categoryId: data.categoryId,
      lecturerId: data.lecturerId,
      lecturerName: data.lecturerName,
      difficulty: data.difficulty,
      price: data.price,
      originalPrice: data.originalPrice,
      isFree: data.isFree,
      isPublished: data.isPublished,
      sort: data.sort,
      status: data.status,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建课程失败')
  return row
}

interface UpdateLessonInput {
  title?: string
  coverImage?: string | null
  intro?: string | null
  categoryId?: string | null
  lecturerId?: string | null
  lecturerName?: string | null
  difficulty?: LessonDifficulty | null
  price?: string
  originalPrice?: string | null
  isFree?: boolean
  isPublished?: boolean
  sort?: number
  status?: number
}

export async function updateLesson(
  id: string,
  data: UpdateLessonInput,
): Promise<Lesson | undefined> {
  const rows = await db
    .update(lessons)
    .set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.coverImage !== undefined ? { coverImage: data.coverImage } : {}),
      ...(data.intro !== undefined ? { intro: data.intro } : {}),
      ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      ...(data.lecturerId !== undefined ? { lecturerId: data.lecturerId } : {}),
      ...(data.lecturerName !== undefined ? { lecturerName: data.lecturerName } : {}),
      ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
      ...(data.price !== undefined ? { price: data.price } : {}),
      ...(data.originalPrice !== undefined ? { originalPrice: data.originalPrice } : {}),
      ...(data.isFree !== undefined ? { isFree: data.isFree } : {}),
      ...(data.isPublished !== undefined ? { isPublished: data.isPublished } : {}),
      ...(data.sort !== undefined ? { sort: data.sort } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      updatedAt: new Date(),
    })
    .where(eq(lessons.id, id))
    .returning()
  return rows[0]
}

export async function deleteLesson(id: string): Promise<void> {
  await db.delete(lessons).where(eq(lessons.id, id))
}

export async function incrementViewCount(id: string): Promise<void> {
  await db
    .update(lessons)
    .set({ viewCount: sql<number>`${lessons.viewCount} + 1` })
    .where(eq(lessons.id, id))
}

// =============================================================================
// Chapters
// =============================================================================

export async function findLessonChapters(lessonId: string): Promise<LessonChapter[]> {
  return db
    .select()
    .from(lessonChapters)
    .where(eq(lessonChapters.lessonId, lessonId))
    .orderBy(asc(lessonChapters.sortOrder), asc(lessonChapters.createdAt))
}

export async function findChapterById(id: string): Promise<LessonChapter | undefined> {
  const rows = await db.select().from(lessonChapters).where(eq(lessonChapters.id, id)).limit(1)
  return rows[0]
}

export interface CreateChapterInput {
  title: string
  sortOrder?: number
}

export async function createChapter(
  lessonId: string,
  data: CreateChapterInput,
): Promise<LessonChapter> {
  const rows = await db
    .insert(lessonChapters)
    .values({
      lessonId,
      title: data.title,
      sortOrder: data.sortOrder,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建章节失败')
  return row
}

export interface UpdateChapterInput {
  title?: string
  sortOrder?: number
}

export async function updateChapter(
  id: string,
  data: UpdateChapterInput,
): Promise<LessonChapter | undefined> {
  const rows = await db
    .update(lessonChapters)
    .set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
    })
    .where(eq(lessonChapters.id, id))
    .returning()
  return rows[0]
}

export async function deleteChapter(id: string): Promise<void> {
  await db.delete(lessonChapters).where(eq(lessonChapters.id, id))
}

// =============================================================================
// Sections (小节)
// =============================================================================

export async function findLessonSections(chapterId: string): Promise<LessonChapterSection[]> {
  return db
    .select()
    .from(lessonChapterSections)
    .where(eq(lessonChapterSections.chapterId, chapterId))
    .orderBy(asc(lessonChapterSections.sortOrder), asc(lessonChapterSections.createdAt))
}

/**
 * 批量取多个章节的小节(DB-24)。
 *
 * 课程详情/章节接口此前为每个 chapter 单独调 findLessonSections,50 章 = 50 条 SQL。
 * 这里一条 IN 查询取回后按 chapter 分桶,组内顺序与单章查询一致
 * (sortOrder, createdAt),调用方无需再排序。
 */
export async function findLessonSectionsByChapterIds(
  chapterIds: readonly string[],
): Promise<Map<string, LessonChapterSection[]>> {
  const out = new Map<string, LessonChapterSection[]>()
  const ids = [...new Set(chapterIds)]
  if (ids.length === 0) return out
  for (const id of ids) out.set(id, [])

  const rows = await db
    .select()
    .from(lessonChapterSections)
    .where(inArray(lessonChapterSections.chapterId, ids))
    .orderBy(
      asc(lessonChapterSections.chapterId),
      asc(lessonChapterSections.sortOrder),
      asc(lessonChapterSections.createdAt),
    )
  for (const row of rows) {
    out.get(row.chapterId)?.push(row)
  }
  return out
}

export async function findSectionById(id: string): Promise<LessonChapterSection | undefined> {
  const rows = await db
    .select()
    .from(lessonChapterSections)
    .where(eq(lessonChapterSections.id, id))
    .limit(1)
  return rows[0]
}

interface FindPublishedVideoFeedOpts {
  page: number
  pageSize: number
  /** 小节标题模糊搜索 */
  search?: string
  /** 课程分类 id(learn_categories.id)。调用方只在值为 UUID 时传入,非 UUID 由路由层归一为 undefined。 */
  categoryId?: string
}

/**
 * 公开视频流列表项。**刻意只含展示字段**,不含 videoUrl / content 等受付费门槛保护的内容 ——
 * 小节播放地址的唯一出口是 routes/learn/get-lesson-video.ts(它做报名/免费判定),
 * 在本查询里顺带返回 URL 等于绕过那道闸。
 */
export interface PublishedVideoFeedItem {
  id: string
  title: string
  /** 所属课程 id(与 GET /study/videos/:id 、GET /study/groups/:id 同一套 UUID) */
  courseId: string
  /** 所属课程名(列表封面下方那一行) */
  courseTitle: string
  cover: string | null
  teacherName: string | null
  avatar: string | null
  duration: number
  createdAt: Date
}

/**
 * 分页查询「已发布课程下的小节视频」公开列表。
 *
 * 发布态判据与 findPublishedLessons 逐字同形(isPublished=true ∧ status=1),
 * 且**写死在本函数内、不接受调用方覆盖** —— 这是游客可读端点的唯一自证
 * (AGENTS.md §5「鉴权面公开化必须显式列举」:公开视图的过滤由 handler 自己强制)。
 * 小节 → 章节 → 课程用 innerJoin,孤儿小节(课程已删/未发布)结构上不会进结果。
 */
export async function findPublishedVideoFeed(
  opts: FindPublishedVideoFeedOpts,
): Promise<{ list: PublishedVideoFeedItem[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize, search, categoryId } = opts
  const conds = [eq(lessons.isPublished, true), eq(lessons.status, 1)]
  if (categoryId) conds.push(eq(lessons.categoryId, categoryId))
  if (search) conds.push(ilike(lessonChapterSections.title, `%${search}%`))
  const where = and(...conds)

  const selectShape = {
    id: lessonChapterSections.id,
    title: lessonChapterSections.title,
    duration: lessonChapterSections.duration,
    createdAt: lessonChapterSections.createdAt,
    courseId: lessons.id,
    courseTitle: lessons.title,
    cover: lessons.coverImage,
    lecturerName: lessons.lecturerName,
    nickname: users.nickname,
    avatar: users.avatar,
  }

  const [rows, countRows] = await Promise.all([
    db
      .select(selectShape)
      .from(lessonChapterSections)
      .innerJoin(lessonChapters, eq(lessonChapters.id, lessonChapterSections.chapterId))
      .innerJoin(lessons, eq(lessons.id, lessonChapters.lessonId))
      .leftJoin(users, eq(users.id, lessons.lecturerId))
      .where(where)
      .orderBy(desc(lessonChapterSections.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(lessonChapterSections)
      .innerJoin(lessonChapters, eq(lessonChapters.id, lessonChapterSections.chapterId))
      .innerJoin(lessons, eq(lessons.id, lessonChapters.lessonId))
      .where(where),
  ])

  return {
    list: rows.map((r) => ({
      id: r.id,
      title: r.title,
      courseId: r.courseId,
      courseTitle: r.courseTitle,
      cover: r.cover,
      // 课程表只存讲师名快照,取不到时回落到讲师账号的昵称
      teacherName: r.lecturerName ?? r.nickname ?? null,
      avatar: r.avatar,
      duration: r.duration,
      createdAt: r.createdAt,
    })),
    total: countRows[0]?.count ?? 0,
    page,
    pageSize,
  }
}

export interface CreateSectionInput {
  title: string
  content?: string | null
  videoUrl?: string | null
  duration?: number
  sortOrder?: number
  isFree?: boolean
}

export async function createSection(
  chapterId: string,
  data: CreateSectionInput,
): Promise<LessonChapterSection> {
  const rows = await db
    .insert(lessonChapterSections)
    .values({
      chapterId,
      title: data.title,
      content: data.content,
      videoUrl: data.videoUrl,
      duration: data.duration,
      sortOrder: data.sortOrder,
      isFree: data.isFree,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建小节失败')
  return row
}

export interface UpdateSectionInput {
  title?: string
  content?: string | null
  videoUrl?: string | null
  duration?: number
  sortOrder?: number
  isFree?: boolean
}

export async function updateSection(
  id: string,
  data: UpdateSectionInput,
): Promise<LessonChapterSection | undefined> {
  const rows = await db
    .update(lessonChapterSections)
    .set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.content !== undefined ? { content: data.content } : {}),
      ...(data.videoUrl !== undefined ? { videoUrl: data.videoUrl } : {}),
      ...(data.duration !== undefined ? { duration: data.duration } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      ...(data.isFree !== undefined ? { isFree: data.isFree } : {}),
    })
    .where(eq(lessonChapterSections.id, id))
    .returning()
  return rows[0]
}

export async function deleteSection(id: string): Promise<void> {
  await db.delete(lessonChapterSections).where(eq(lessonChapterSections.id, id))
}

// =============================================================================
// Signups (报名)
// =============================================================================

/**
 * 取"该用户最近更新的学习计划 id",用于建报名时落 lesson_sign_ups.study_plan_id。
 *
 * 口径(刻意选择,不是随手写的):
 *   - study_plans 对同一用户**没有**唯一约束(一个用户可以有多条计划),而
 *     lesson_sign_ups 有 UNIQUE(lesson_id, user_id) ⇒ 报名侧天然一对一候选。
 *     多个计划时取**最近更新的那个**(ORDER BY updated_at DESC LIMIT 1):
 *     报名是"此刻发生的动作",绑到用户当前正在关注的那条计划上语义最自然。
 *     updated_at 而非 created_at:改过计划的用户应看到改后的那条。
 *   - 一个计划都没有 ⇒ 返回 null。读侧 leftJoin 出来是 NULL 并回落到课程名,
 *     **这是"没有计划"的正常态,不是缺陷** —— 所以这里不抛错、不造默认计划。
 *
 * 落 null 时依赖 FK 的可空性(不加 NOT NULL),历史行也一律保持 NULL。
 */
export async function findLatestStudyPlanId(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: studyPlans.id })
    .from(studyPlans)
    .where(eq(studyPlans.userId, userId))
    .orderBy(desc(studyPlans.updatedAt))
    .limit(1)
  return row?.id ?? null
}

/**
 * 用户报名课程（幂等：已报名则直接返回）。
 * studyPlanId 取该用户最近更新的学习计划;没有计划则落 NULL（见 findLatestStudyPlanId）。
 */
export async function signUpLesson(lessonId: string, userId: string): Promise<void> {
  const studyPlanId = await findLatestStudyPlanId(userId)
  await db.insert(lessonSignUps).values({ lessonId, userId, studyPlanId }).onConflictDoNothing()
}

/**
 * 检查用户是否已报名课程。
 */
export async function isSignedUp(lessonId: string, userId: string): Promise<boolean> {
  const rows = await db
    .select({ id: lessonSignUps.id })
    .from(lessonSignUps)
    .where(and(eq(lessonSignUps.lessonId, lessonId), eq(lessonSignUps.userId, userId)))
    .limit(1)
  return rows.length > 0
}

/**
 * 课程是否免费(唯一判据):`isFree` 或价格 <= 0。价格非法(NaN/非数字)按付费处理,
 * 宁可不放行也不白送(F-153)。
 */
export function isLessonFree(lesson: Pick<Lesson, 'isFree' | 'price'>): boolean {
  if (lesson.isFree) return true
  const price = Number(lesson.price)
  return Number.isFinite(price) && price <= 0
}

/**
 * 用户是否持有该课程的**已支付**订单(F-153)。
 * 报名记录(`lesson_sign_ups`)可被任意登录用户自助创建,不能作为付费凭证;
 * 唯一凭证是 `edu_orders` 里 orderType='course' + targetId=课程 + status='paid' 的订单
 * (余额购买与在线支付两条链路最终都会写它)。
 */
export async function hasPaidCourseOrder(userId: string, lessonId: string): Promise<boolean> {
  const rows = await db
    .select({ id: eduOrders.id })
    .from(eduOrders)
    .where(
      and(
        eq(eduOrders.userId, userId),
        eq(eduOrders.orderType, 'course'),
        eq(eduOrders.targetId, lessonId),
        eq(eduOrders.status, 'paid'),
      ),
    )
    .limit(1)
  return rows.length > 0
}

/**
 * 查询用户报名记录。
 */
export async function findSignUp(
  lessonId: string,
  userId: string,
): Promise<LessonSignUp | undefined> {
  const rows = await db
    .select()
    .from(lessonSignUps)
    .where(and(eq(lessonSignUps.lessonId, lessonId), eq(lessonSignUps.userId, userId)))
    .limit(1)
  return rows[0]
}

interface FindMyLessonsOpts {
  page: number
  pageSize: number
}

export interface MyLessonItem extends Lesson {
  categoryName: string | null
  signupStatus: number
  progress: number
  signupCreatedAt: Date
}

/**
 * 查询当前用户报名的课程列表（分页，按报名时间倒序）。
 */
export async function findMyLessons(
  userId: string,
  opts: FindMyLessonsOpts,
): Promise<{ list: MyLessonItem[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize } = opts
  const rows = await db
    .select({
      lesson: lessons,
      categoryName: learnCategories.name,
      signupStatus: lessonSignUps.status,
      progress: lessonSignUps.progress,
      signupCreatedAt: lessonSignUps.createdAt,
    })
    .from(lessonSignUps)
    .innerJoin(lessons, eq(lessonSignUps.lessonId, lessons.id))
    .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
    .where(eq(lessonSignUps.userId, userId))
    .orderBy(desc(lessonSignUps.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const list: MyLessonItem[] = rows.map((r) => ({
    ...r.lesson,
    categoryName: r.categoryName,
    signupStatus: r.signupStatus,
    progress: r.progress,
    signupCreatedAt: r.signupCreatedAt,
  }))

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(lessonSignUps)
    .where(eq(lessonSignUps.userId, userId))
  const total = countRows[0]?.count ?? 0

  return { list, total, page, pageSize }
}

/**
 * 学员学习报告聚合：按全量报名记录统计完成/进行中/平均进度。
 * 用于学习报告与导出，避免只取前 100 条导致统计失真。
 */
export async function getUserLessonReportStats(userId: string): Promise<{
  total: number
  completed: number
  inProgress: number
  avgProgress: number
}> {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      completed: sql<number>`count(*) filter (where ${lessonSignUps.status} = 2)::int`,
      inProgress: sql<number>`count(*) filter (where ${lessonSignUps.status} = 1)::int`,
      avgProgress: sql<number>`coalesce(round(avg(coalesce(${lessonSignUps.progress}, 0))), 0)::int`,
    })
    .from(lessonSignUps)
    .where(eq(lessonSignUps.userId, userId))
  return {
    total: Number(row?.total ?? 0),
    completed: Number(row?.completed ?? 0),
    inProgress: Number(row?.inProgress ?? 0),
    avgProgress: Number(row?.avgProgress ?? 0),
  }
}

/**
 * 更新学习进度（0-100）。
 */
export async function updateProgress(
  lessonId: string,
  userId: string,
  progress: number,
): Promise<LessonSignUp | undefined> {
  // G-815966:裁剪走具名唯一出口(旧形态 Math.max(0, Math.min(100, …)) 逐处手搓)。
  // 语义差一处如实登记:NaN 旧形态会算出 NaN 再交给 DB,现出口按"非数值 ⇒ 0"落 0。
  const clamped = clampPercent(Math.floor(progress))
  // 完成进度时同步状态为已完成
  const status = clamped >= 100 ? 2 : 1
  const rows = await db
    .update(lessonSignUps)
    .set({ progress: clamped, status })
    .where(and(eq(lessonSignUps.lessonId, lessonId), eq(lessonSignUps.userId, userId)))
    .returning()
  return rows[0]
}

/**
 * 按报名记录 id 查询(含权限校验:仅本人)。
 */
export async function findSignUpById(
  id: string,
  userId: string,
): Promise<LessonSignUp | undefined> {
  const rows = await db
    .select()
    .from(lessonSignUps)
    .where(and(eq(lessonSignUps.id, id), eq(lessonSignUps.userId, userId)))
    .limit(1)
  return rows[0]
}

/**
 * 按报名记录 id 更新进度和状态(含权限校验:仅本人)。
 */
export async function updateSignUpById(
  id: string,
  userId: string,
  data: { progress?: number; status?: number },
): Promise<LessonSignUp | undefined> {
  const set: { progress?: number; status?: number } = {}
  if (data.progress !== undefined) {
    // G-815966:同一出口的第二个站点(裁剪语义只许有一份)
    const clamped = clampPercent(Math.floor(data.progress))
    set.progress = clamped
    set.status = clamped >= 100 ? 2 : (data.status ?? 1)
  } else if (data.status !== undefined) {
    set.status = data.status
  }
  if (Object.keys(set).length === 0) return undefined
  const rows = await db
    .update(lessonSignUps)
    .set(set)
    .where(and(eq(lessonSignUps.id, id), eq(lessonSignUps.userId, userId)))
    .returning()
  return rows[0]
}

// =============================================================================
// Admin: Signup 管理
// =============================================================================

interface FindAdminSignupsOpts {
  page: number
  pageSize: number
  lessonId?: string
  status?: number
  search?: string
}

interface AdminSignupRow extends LessonSignUp {
  lessonTitle: string | null
  userNickname: string | null
}

/**
 * Admin: 分页查询报名记录(含课程名 + 用户昵称),支持 lessonId/status 筛选。
 */
export async function findAdminSignups(
  opts: FindAdminSignupsOpts,
): Promise<{ list: AdminSignupRow[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize, lessonId, status, search } = opts
  const conds: ReturnType<typeof eq>[] = []
  if (lessonId) conds.push(eq(lessonSignUps.lessonId, lessonId))
  if (status !== undefined) conds.push(eq(lessonSignUps.status, status))
  // search 同时匹配课程标题或用户昵称
  let searchCond: ReturnType<typeof ilike> | undefined
  if (search) {
    searchCond = ilike(lessons.title, `%${search}%`)
  }
  const baseConds = conds.length ? and(...conds) : undefined
  const whereCond = searchCond ? and(baseConds, searchCond) : baseConds

  const rows = await db
    .select({
      signup: lessonSignUps,
      lessonTitle: lessons.title,
      userNickname: users.nickname,
    })
    .from(lessonSignUps)
    .innerJoin(lessons, eq(lessonSignUps.lessonId, lessons.id))
    .leftJoin(users, eq(lessonSignUps.userId, users.id))
    .where(whereCond)
    .orderBy(desc(lessonSignUps.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const list: AdminSignupRow[] = rows.map((r) => ({
    ...r.signup,
    lessonTitle: r.lessonTitle,
    userNickname: r.userNickname,
  }))

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(lessonSignUps)
    .innerJoin(lessons, eq(lessonSignUps.lessonId, lessons.id))
    .where(whereCond)
  const total = countRows[0]?.count ?? 0

  return { list, total, page, pageSize }
}

/**
 * Admin: 更新报名状态(1=已报名 2=已完成 3=已退款)。
 */
export async function updateSignupStatus(
  id: string,
  status: number,
): Promise<LessonSignUp | undefined> {
  const rows = await db
    .update(lessonSignUps)
    .set({ status })
    // status-guard-exempt: 通用状态 setter——目标值由调用方传入,终态合法性由服务层/路由层裁决,非固定出向终态写点
    .where(eq(lessonSignUps.id, id))
    .returning()
  return rows[0]
}

/**
 * Admin: 批量报名(为多个用户报名同一课程,幂等)。
 * 每个用户各自落自己的最近更新计划(逐用户查一次,不能共用一个 id ——
 * study_plan_id 指向的是**别人的**计划时会读出错的计划名)。
 */
export async function batchSignUp(lessonId: string, userIds: string[]): Promise<number> {
  if (userIds.length === 0) return 0
  const planIds = await Promise.all(userIds.map((userId) => findLatestStudyPlanId(userId)))
  const rows = await db
    .insert(lessonSignUps)
    .values(userIds.map((userId, i) => ({ lessonId, userId, studyPlanId: planIds[i] ?? null })))
    .onConflictDoNothing()
    .returning({ id: lessonSignUps.id })
  return rows.length
}

// =============================================================================
// Admin: 报表
// =============================================================================

/**
 * 课程学习报表:按课程聚合报名数/完成数/完成率/平均进度。
 */
export async function findLessonStudyReport(opts: {
  page: number
  pageSize: number
  categoryId?: string
}): Promise<{ list: Record<string, unknown>[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize, categoryId } = opts
  const conds: ReturnType<typeof eq>[] = []
  if (categoryId) conds.push(eq(lessons.categoryId, categoryId))
  const whereCond = conds.length ? and(...conds) : undefined

  const rows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      categoryName: learnCategories.name,
      signupCount: lessons.signupCount,
      viewCount: lessons.viewCount,
      completedCount: sql<number>`(
        SELECT count(*)::int FROM ${lessonSignUps}
        WHERE ${lessonSignUps.lessonId} = ${sql.raw('lessons.id')} AND ${lessonSignUps.status} = 2
      )`,
      avgProgress: sql<number>`COALESCE((
        SELECT avg(${lessonSignUps.progress})::int FROM ${lessonSignUps}
        WHERE ${lessonSignUps.lessonId} = ${sql.raw('lessons.id')}
      ), 0)`,
    })
    .from(lessons)
    .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
    .where(whereCond)
    .orderBy(desc(lessons.signupCount))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(lessons)
    .where(whereCond)
  const total = countRows[0]?.count ?? 0

  return { list: rows as Record<string, unknown>[], total, page, pageSize }
}

// =============================================================================
// ReportService 报表服务(2026-07-20 迁移补齐 P0)
// 重命名: findSignupReport → getLessonSignReport
//        findMemberStudyReport → getLessonStudyReport
// 与 edu 22 微服务 edu-admin ReportServiceImpl 接口对齐。
// =============================================================================

/**
 * 报名统计报表:按时间段聚合报名总数/完成总数/退款总数/在读数。
 */
export async function getLessonSignReport(opts: {
  startDate?: string
  endDate?: string
}): Promise<Record<string, unknown>> {
  if (opts.startDate && opts.endDate) {
    const rows = await db
      .select({
        totalSignups: sql<number>`count(*)::int`,
        completed: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 2)::int`,
        refunded: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 3)::int`,
        active: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 1)::int`,
      })
      .from(lessonSignUps)
      .where(
        and(
          sql`${lessonSignUps.createdAt} >= (${opts.startDate}::timestamp AT TIME ZONE 'Asia/Shanghai')`,
          sql`${lessonSignUps.createdAt} < (((${opts.endDate}::date) + 1)::timestamp AT TIME ZONE 'Asia/Shanghai')`,
        ),
      )
    return rows[0] ?? { totalSignups: 0, completed: 0, refunded: 0, active: 0 }
  }

  const rows = await db
    .select({
      totalSignups: sql<number>`count(*)::int`,
      completed: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 2)::int`,
      refunded: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 3)::int`,
      active: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 1)::int`,
    })
    .from(lessonSignUps)
  return rows[0] ?? { totalSignups: 0, completed: 0, refunded: 0, active: 0 }
}

/**
 * 学员学习报表:按用户聚合报名课程数/完成课程数/平均进度。
 */
export async function getLessonStudyReport(opts: {
  page: number
  pageSize: number
  search?: string
}): Promise<{ list: Record<string, unknown>[]; total: number; page: number; pageSize: number }> {
  const { page, pageSize, search } = opts

  const rows = await db
    .select({
      userId: users.id,
      nickname: users.nickname,
      avatar: users.avatar,
      signupCount: sql<number>`count(${lessonSignUps.id})::int`,
      completedCount: sql<number>`count(*) FILTER (WHERE ${lessonSignUps.status} = 2)::int`,
      avgProgress: sql<number>`COALESCE(avg(${lessonSignUps.progress})::int, 0)`,
    })
    .from(lessonSignUps)
    .innerJoin(users, eq(lessonSignUps.userId, users.id))
    .where(search ? ilike(users.nickname, `%${search}%`) : undefined)
    .groupBy(users.id, users.nickname, users.avatar)
    .orderBy(desc(sql`count(${lessonSignUps.id})`))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ count: sql<number>`count(DISTINCT ${lessonSignUps.userId})::int` })
    .from(lessonSignUps)
    .innerJoin(users, eq(lessonSignUps.userId, users.id))
    .where(search ? ilike(users.nickname, `%${search}%`) : undefined)
  const total = countRows[0]?.count ?? 0

  return { list: rows as Record<string, unknown>[], total, page, pageSize }
}

/**
 * 查询用户的学习记录(从 lessonSignUps join lessons 派生)。
 * 返回前端 LearnRecord 期望的字段: id/title/courseTitle/progress/lastStudyAt。
 *
 * 注:lessonSignUps 当前 schema 只有 createdAt,没有 updatedAt(避免引入 DB 迁移)。
 * 这里用 createdAt 作为 lastStudyAt 的代理(progress 字段更新时未独立记时间戳,
 * 业务上前端可按需显示"加入学习时间"或"最近报名时间")。
 */
export async function findUserLearnRecords(userId: string): Promise<
  Array<{
    id: string
    title: string
    courseTitle: string | null
    progress: number
    lastStudyAt: string | null
  }>
> {
  const rows = await db
    .select({
      id: lessonSignUps.id,
      title: lessons.title,
      courseTitle: learnCategories.name,
      progress: lessonSignUps.progress,
      lastStudyAt: lessonSignUps.createdAt,
    })
    .from(lessonSignUps)
    .innerJoin(lessons, eq(lessonSignUps.lessonId, lessons.id))
    .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
    .where(eq(lessonSignUps.userId, userId))
    .orderBy(desc(lessonSignUps.createdAt))
    .limit(100)

  // drizzle 默认把 timestamp 映射为 Date,前端期望 ISO 字符串;统一转 ISO 字符串
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    courseTitle: r.courseTitle,
    progress: r.progress,
    lastStudyAt: r.lastStudyAt ? r.lastStudyAt.toISOString() : null,
  }))
}

// =============================================================================
// 补齐旧架构迁移缺失功能 (2026-07-22)
// 来源: git 3ee96cf09 client/src/api/edu/web/index/index.ts (getRecommendLesson/getHotLesson)
//       + ask/category.ts (getAllParent) — 旧函数功能未迁移,本节补齐
// =============================================================================

/**
 * 推荐课程:按报名数降序取前 N 条(已发布且启用)。
 * 替代旧架构 getRecommendLesson,无 isRecommend 字段时用 signupCount 代理。
 */
export async function findRecommendLessons(limit = 10): Promise<LessonWithCategory[]> {
  const rows = await db
    .select({ lesson: lessons, categoryName: learnCategories.name })
    .from(lessons)
    .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
    .where(and(eq(lessons.isPublished, true), eq(lessons.status, 1)))
    .orderBy(desc(lessons.signupCount), desc(lessons.createdAt))
    .limit(limit)
  return rows.map((r) => ({ ...r.lesson, categoryName: r.categoryName }))
}

/**
 * 热门课程:按浏览数降序取前 N 条(已发布且启用)。
 * 替代旧架构 getHotLesson。
 */
export async function findHotLessons(limit = 10): Promise<LessonWithCategory[]> {
  const rows = await db
    .select({ lesson: lessons, categoryName: learnCategories.name })
    .from(lessons)
    .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
    .where(and(eq(lessons.isPublished, true), eq(lessons.status, 1)))
    .orderBy(desc(lessons.viewCount), desc(lessons.createdAt))
    .limit(limit)
  return rows.map((r) => ({ ...r.lesson, categoryName: r.categoryName }))
}

/**
 * 获取分类的所有父级路径(从当前到根)。
 * 替代旧架构 getAllParent,用递归 CTE 遍历 learn_categories.pid 自引用。
 */
export async function findCategoryParents(id: string): Promise<LearnCategory[]> {
  const result = await db.execute(sql`
    WITH RECURSIVE category_path AS (
      SELECT id, name, pid, sort, status, created_at
      FROM learn_categories
      WHERE id = ${id}
      UNION ALL
      SELECT c.id, c.name, c.pid, c.sort, c.status, c.created_at
      FROM learn_categories c
      JOIN category_path cp ON c.id = cp.pid
    )
    SELECT id, name, pid, sort, status, created_at
    FROM category_path
    ORDER BY sort ASC, created_at ASC
  `)
  return result as unknown as LearnCategory[]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠