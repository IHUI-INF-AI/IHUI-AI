// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, desc, asc, sql, ilike, or, getTableColumns, type SQL } from 'drizzle-orm'
import { db, dbRead } from './index.js'
import { isUuidString } from '../utils/uuid.js'
import {
  circles,
  circleMembers,
  circlePosts,
  asks,
  askAnswers,
  users,
  userFollows,
  type Circle,
  type CirclePost,
  type Ask,
  type AskAnswer,
} from '@ihui/database'

// =============================================================================
// Circles
// =============================================================================

interface ListCirclesOpts {
  page: number
  pageSize: number
  search?: string
  /** 当前登录主体;缺省(匿名)时 isJoined 恒 false。 */
  viewerId?: string
}

/** 圈子行 + 当前主体是否在册(status=1);前端共用 group 口径依赖这枚字段。 */
type CircleWithJoin = Circle & { isJoined: boolean }

/**
 * 圈子读面统一列:基础列 + `isJoined` 相关子查询。
 * 不 left join circle_members,避免同圈多成员行把列表放大;唯一键 (circle_id,user_id)
 * 已在 schema 约束,EXISTS 只判在册关系。
 */
export function circleSelectColumns(viewerId: string | undefined) {
  return {
    ...getTableColumns(circles),
    isJoined: viewerId
      ? sql<boolean>`EXISTS (
          SELECT 1 FROM ${circleMembers}
          -- 外层 circles.id 必须带表名:子查询里的 circle_members 也有 id,
          -- 不限定会被解析成 circle_members.circle_id = circle_members.id(恒 false)。
          WHERE ${circleMembers.circleId} = ${sql.raw('"circles"."id"')}
            AND ${circleMembers.userId} = ${viewerId}
            AND ${circleMembers.status} = 1
        )`
      : sql<boolean>`false`,
  }
}

/**
 * 圈子列表(仅已发布)，支持按 name/description 模糊搜索，按 postCount→createdAt 排序。
 */
export async function findCircles(
  opts: ListCirclesOpts,
): Promise<{ list: CircleWithJoin[]; total: number }> {
  const conds = [eq(circles.isPublished, true)]
  if (opts.search) {
    const kw = `%${opts.search}%`
    conds.push(or(ilike(circles.name, kw), ilike(circles.description, kw))!)
  }
  const where = and(...conds)

  const [list, totalRows] = await Promise.all([
    dbRead
      .select(circleSelectColumns(opts.viewerId))
      .from(circles)
      .where(where)
      .orderBy(desc(circles.postCount), desc(circles.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    dbRead
      .select({ count: sql<number>`COUNT(*)` })
      .from(circles)
      .where(where),
  ])

  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/**
 * 圈子读取口径。
 * - `publishedOnly: true`:只返回 isPublished=true 的圈子,对外读面(详情/帖子列表)必须用此档,
 *   未发布圈子对非管理员按"不存在"处理(404,不暴露存在性)。
 * - 默认 false:保留按 id/slug 读取隐藏圈子的既有口径 —— 管理端删除/上下架
 *   (routes/community/asks.ts)要在 isPublished=false 时仍能读到该圈子。
 */
interface FindCircleOpts {
  publishedOnly?: boolean
  /** 当前登录主体;缺省(匿名)时 isJoined 恒 false。 */
  viewerId?: string
}

export async function findCircleById(
  id: string,
  opts: FindCircleOpts = {},
): Promise<CircleWithJoin | undefined> {
  const where = opts.publishedOnly
    ? and(eq(circles.id, id), eq(circles.isPublished, true))
    : eq(circles.id, id)
  const rows = await dbRead
    .select(circleSelectColumns(opts.viewerId))
    .from(circles)
    .where(where)
    .limit(1)
  return rows[0]
}

export async function findCircleBySlug(
  slug: string,
  opts: FindCircleOpts = {},
): Promise<CircleWithJoin | undefined> {
  const where = opts.publishedOnly
    ? and(eq(circles.slug, slug), eq(circles.isPublished, true))
    : eq(circles.slug, slug)
  const rows = await dbRead
    .select(circleSelectColumns(opts.viewerId))
    .from(circles)
    .where(where)
    .limit(1)
  return rows[0]
}

/**
 * 圈子 slug 形态判据(票面口径 `^[a-z0-9-]{1,64}$`;`circles.slug` 列宽 120 仅留余量)。
 * 只允许小写字母/数字/连字符 —— `%`、空格、中文、大写、超长一律视为非法,不进 SQL。
 */
const CIRCLE_SLUG_RE = /^[a-z0-9-]{1,64}$/

/** 路径参数解析结果:`id` 段按主键查,`slug` 段按 slug 查。 */
type CircleIdentifier = { kind: 'id'; value: string } | { kind: 'slug'; value: string }

/**
 * F-336:圈子路径参数的**唯一**判定口径。
 *
 * 规则:纯数字或 UUID 形态 → 按 id;合法 slug(`CIRCLE_SLUG_RE`)→ 按 slug;
 * 其余(含 `%`、空格、超长、大写等)→ `null`,调用方据此回 400,且不产生任何查询。
 *
 * 注:`circles.id` 是 uuid 列,纯数字串不可能是合法 uuid 字面量,查询层会对
 * "id 但不是 uuid" 直接判不存在,避免 Postgres 22P02 把 404 变成 500。
 */
export function parseCircleIdentifier(raw: string): CircleIdentifier | null {
  if (/^\d+$/.test(raw)) return { kind: 'id', value: raw }
  if (isUuidString(raw)) return { kind: 'id', value: raw }
  if (CIRCLE_SLUG_RE.test(raw)) return { kind: 'slug', value: raw }
  return null
}

/**
 * 根据 id 或 slug 查询圈子。判定口径见 `parseCircleIdentifier`。
 */
export async function findCircleByIdOrSlug(
  idOrSlug: string,
  opts: FindCircleOpts = {},
): Promise<Circle | undefined> {
  const ident = parseCircleIdentifier(idOrSlug)
  if (!ident) return undefined
  if (ident.kind === 'id') {
    // 纯数字 id 不是 uuid 字面量:喂给 `uuid` 列会抛 22P02 ⇒ 直接判不存在(404,不查询)。
    if (!isUuidString(ident.value)) return undefined
    return findCircleById(ident.value, opts)
  }
  return findCircleBySlug(ident.value, opts)
}

/**
 * 管理员删除圈子（硬删除）。
 * 返回库确认已删除的行 id 集合(未命中为空数组,调用方据此判 deleted 真假)。
 */
export async function deleteCircle(id: string): Promise<string[]> {
  const rows = await db.delete(circles).where(eq(circles.id, id)).returning({ id: circles.id })
  return rows.map((r) => r.id)
}

/** 管理员更新圈子显示状态。 */
export async function updateCircleShowStatus(
  id: string,
  isPublished: boolean,
): Promise<Circle | undefined> {
  const rows = await db
    .update(circles)
    .set({ isPublished, updatedAt: new Date() })
    .where(eq(circles.id, id))
    .returning()
  return rows[0]
}

// =============================================================================
// Circle Posts
// =============================================================================

interface ListCirclePostsOpts {
  page: number
  pageSize: number
  /** F-335:读面可见性口径。缺省(管理端/存量调用)保持旧的不加可见性条件。 */
  viewer?: PostViewer
}

type PostVisibility = 'public' | 'private' | 'followers'

interface PostViewer {
  /** 匿名读面(GET /circles/:id/posts 允许匿名)可能没有登录主体。 */
  userId?: string
  /** 系统管理员绕过可见性(管理端/审核列表口径)。 */
  isAdmin: boolean
}

/**
 * 帖子可见性谓词(F-335):
 * - public:所有人可见;
 * - followers:仅关注者与作者可见(以 user_follows 存在关系判定);
 * - private:仅作者;
 * - 管理员返回 undefined(调用处不加条件,即全见);
 * - 匿名主体只放 public。
 */
export function postVisibilityCondition(viewer: PostViewer): SQL | undefined {
  if (viewer.isAdmin) return undefined
  if (!viewer.userId) return eq(circlePosts.visibility, 'public')
  return or(
    eq(circlePosts.visibility, 'public'),
    eq(circlePosts.userId, viewer.userId),
    and(
      eq(circlePosts.visibility, 'followers'),
      // 关注关系用存在性子查询判定:仅 follower=当前主体 且 following=作者 时可见。
      sql`EXISTS (SELECT 1 FROM ${userFollows} WHERE ${userFollows.followerId} = ${viewer.userId} AND ${userFollows.followingId} = ${circlePosts.userId})`,
    ),
  )
}

/**
 * 圈子帖子列表(仅 status=1 正常)，置顶在前，创建时间倒序。
 * 传入 viewer 时叠加可见性过滤(F-335);不传则维持管理端/存量口径。
 */
export async function findCirclePosts(
  circleId: string,
  opts: ListCirclePostsOpts,
): Promise<{ list: (CirclePost & { authorName: string | null })[]; total: number }> {
  const conds = [eq(circlePosts.circleId, circleId), eq(circlePosts.status, 1)]
  const vis = opts.viewer ? postVisibilityCondition(opts.viewer) : undefined
  if (vis) conds.push(vis)
  const where = and(...conds)
  const cols = {
    id: circlePosts.id,
    circleId: circlePosts.circleId,
    userId: circlePosts.userId,
    title: circlePosts.title,
    content: circlePosts.content,
    images: circlePosts.images,
    viewCount: circlePosts.viewCount,
    likeCount: circlePosts.likeCount,
    replyCount: circlePosts.replyCount,
    isPinned: circlePosts.isPinned,
    status: circlePosts.status,
    visibility: circlePosts.visibility,
    createdAt: circlePosts.createdAt,
    updatedAt: circlePosts.updatedAt,
    authorName: users.nickname,
  }
  const [list, totalRows] = await Promise.all([
    dbRead
      .select(cols)
      .from(circlePosts)
      .leftJoin(users, eq(users.id, circlePosts.userId))
      .where(where)
      .orderBy(desc(circlePosts.isPinned), desc(circlePosts.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    dbRead
      .select({ count: sql<number>`COUNT(*)` })
      .from(circlePosts)
      .where(where),
  ])
  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/**
 * 判断用户是否为圈子在册成员(status=1)。
 * 发帖闸用:圈子表没有 isPublic/joinType 一类"公开可加入/开放发帖"字段,
 * 故统一以 circle_members 在册关系为口径 —— 已发布圈子也仅成员可发帖。
 */
export async function isCircleMember(circleId: string, userId: string): Promise<boolean> {
  const rows = await dbRead
    .select({ id: circleMembers.id })
    .from(circleMembers)
    .where(
      and(
        eq(circleMembers.circleId, circleId),
        eq(circleMembers.userId, userId),
        eq(circleMembers.status, 1),
      ),
    )
    .limit(1)
  return rows.length > 0
}

/**
 * 按 id 读帖(用户读面)。
 * 传 viewer 时叠加可见性过滤(F-335):作者/关注者/管理员/公开帖各有口径。
 * F-176:始终带 status=1 —— 已下架/待审核/已软删的帖子按"不存在"处理(404),
 * 与列表读档(仅 status=1)对齐。管理端要读已下架行时用 findPostByIdForAdmin。
 */
type CirclePostWithAuthor = CirclePost & { authorName: string | null }

export async function findPostById(
  id: string,
  viewer?: PostViewer,
): Promise<CirclePostWithAuthor | undefined> {
  const conds = [eq(circlePosts.id, id), eq(circlePosts.status, 1)]
  const vis = viewer ? postVisibilityCondition(viewer) : undefined
  if (vis) conds.push(vis)
  const rows = await dbRead
    .select({ ...getTableColumns(circlePosts), authorName: users.nickname })
    .from(circlePosts)
    .leftJoin(users, eq(users.id, circlePosts.userId))
    .where(and(...conds))
    .limit(1)
  return rows[0]
}

/**
 * 管理端按 id 读帖(F-176):不过滤 status,管理端审核/软删/评论审计仍可看到已下架内容。
 * 只有管理端与内部审计路径可以使用本函数,对外读面必须走 findPostById。
 */
export async function findPostByIdForAdmin(id: string): Promise<CirclePost | undefined> {
  const rows = await dbRead.select().from(circlePosts).where(eq(circlePosts.id, id)).limit(1)
  return rows[0]
}

export interface CreatePostInput {
  title: string
  content: string
  images?: string[] | null
  visibility?: PostVisibility
}

export async function createPost(
  circleId: string,
  userId: string,
  data: CreatePostInput,
): Promise<CirclePost> {
  const rows = await db
    .insert(circlePosts)
    .values({
      circleId,
      userId,
      title: data.title,
      content: data.content,
      images: data.images ?? null,
      visibility: data.visibility ?? 'public',
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建帖子失败')
  // 冗余计数 +1
  await db
    .update(circles)
    .set({ postCount: sql`${circles.postCount} + 1`, updatedAt: new Date() })
    .where(eq(circles.id, circleId))
  return row
}

export interface UpdatePostInput {
  title?: string
  content?: string
  images?: string[] | null
}

/**
 * 编辑帖子(仅本人)。返回更新后的行；若不存在或非本人则返回 undefined。
 */
export async function updatePost(
  id: string,
  userId: string,
  data: UpdatePostInput,
): Promise<CirclePost | undefined> {
  const set: Record<string, unknown> = { updatedAt: new Date() }
  if (data.title !== undefined) set.title = data.title
  if (data.content !== undefined) set.content = data.content
  if (data.images !== undefined) set.images = data.images
  const rows = await db
    .update(circlePosts)
    .set(set)
    .where(and(eq(circlePosts.id, id), eq(circlePosts.userId, userId)))
    .returning()
  return rows[0]
}

/**
 * 删除帖子(硬删除,仅本人)。返回是否删除成功。
 */
export async function deletePost(id: string, userId: string): Promise<boolean> {
  // 先查出帖子，用于回写圈子计数
  const existing = await findPostById(id)
  if (!existing || existing.userId !== userId) return false
  const rows = await db
    .delete(circlePosts)
    .where(and(eq(circlePosts.id, id), eq(circlePosts.userId, userId)))
    .returning({ id: circlePosts.id })
  if (rows.length > 0 && existing.circleId) {
    await db
      .update(circles)
      .set({ postCount: sql`GREATEST(${circles.postCount} - 1, 0)`, updatedAt: new Date() })
      .where(eq(circles.id, existing.circleId))
  }
  return rows.length > 0
}

// =============================================================================
// Asks
// =============================================================================

interface ListAsksOpts {
  page: number
  pageSize: number
  search?: string
  resolved?: boolean
}

/**
 * 问答列表(仅 status=1 正常)，支持按 title/content 模糊搜索与 resolved 筛选。
 */
export async function findAsks(
  opts: ListAsksOpts,
): Promise<{ list: (Ask & { authorName: string | null })[]; total: number }> {
  const conds = [eq(asks.status, 1)]
  if (opts.search) {
    const kw = `%${opts.search}%`
    conds.push(or(ilike(asks.title, kw), ilike(asks.content, kw))!)
  }
  if (opts.resolved !== undefined) {
    conds.push(eq(asks.isResolved, opts.resolved))
  }
  const where = and(...conds)
  const cols = {
    id: asks.id,
    userId: asks.userId,
    title: asks.title,
    content: asks.content,
    tags: asks.tags,
    viewCount: asks.viewCount,
    answerCount: asks.answerCount,
    likeCount: asks.likeCount,
    isResolved: asks.isResolved,
    status: asks.status,
    createdAt: asks.createdAt,
    updatedAt: asks.updatedAt,
    authorName: users.nickname,
  }

  const [list, totalRows] = await Promise.all([
    dbRead
      .select(cols)
      .from(asks)
      .leftJoin(users, eq(users.id, asks.userId))
      .where(where)
      .orderBy(desc(asks.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    dbRead
      .select({ count: sql<number>`COUNT(*)` })
      .from(asks)
      .where(where),
  ])
  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/**
 * 按 id 读问答(用户读面)。
 * F-176:带 status=1 —— 已下架/已软删的问答按"不存在"处理(404),与列表读档对齐。
 * 管理端问答详情(admin-asks.ts)自行直查 db,不依赖本函数,故无需另开不过滤变体。
 */
export async function findAskById(
  id: string,
): Promise<(Ask & { authorName: string | null }) | undefined> {
  const cols = {
    id: asks.id,
    userId: asks.userId,
    title: asks.title,
    content: asks.content,
    tags: asks.tags,
    viewCount: asks.viewCount,
    answerCount: asks.answerCount,
    likeCount: asks.likeCount,
    isResolved: asks.isResolved,
    status: asks.status,
    createdAt: asks.createdAt,
    updatedAt: asks.updatedAt,
    authorName: users.nickname,
  }
  const rows = await dbRead
    .select(cols)
    .from(asks)
    .leftJoin(users, eq(users.id, asks.userId))
    .where(and(eq(asks.id, id), eq(asks.status, 1)))
    .limit(1)
  return rows[0]
}

interface CreateAskInput {
  title: string
  content: string
  tags?: string[] | null
}

export async function createAsk(userId: string, data: CreateAskInput): Promise<Ask> {
  const rows = await db
    .insert(asks)
    .values({
      userId,
      title: data.title,
      content: data.content,
      tags: data.tags ?? null,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建问答失败')
  return row
}

interface UpdateAskInput {
  title?: string
  content?: string
  tags?: string[] | null
}

/**
 * 编辑问题(仅本人)。返回更新后的行；若不存在或非本人则返回 undefined。
 */
export async function updateAsk(
  id: string,
  userId: string,
  data: UpdateAskInput,
): Promise<Ask | undefined> {
  const set: Record<string, unknown> = { updatedAt: new Date() }
  if (data.title !== undefined) set.title = data.title
  if (data.content !== undefined) set.content = data.content
  if (data.tags !== undefined) set.tags = data.tags
  const rows = await db
    .update(asks)
    .set(set)
    .where(and(eq(asks.id, id), eq(asks.userId, userId)))
    .returning()
  return rows[0]
}

/**
 * 删除问题(硬删除,仅本人)。返回是否删除成功。
 */
export async function deleteAsk(id: string, userId: string): Promise<boolean> {
  const rows = await db
    .delete(asks)
    .where(and(eq(asks.id, id), eq(asks.userId, userId)))
    .returning({ id: asks.id })
  return rows.length > 0
}

// =============================================================================
// Ask Answers
// =============================================================================

interface ListAskAnswersOpts {
  page: number
  pageSize: number
}

/**
 * 问答回答列表(仅 status=1 正常)，被采纳答案置顶，其余按点赞数→创建时间排序。
 */
export async function findAskAnswers(
  askId: string,
  opts: ListAskAnswersOpts,
): Promise<{ list: (AskAnswer & { authorName: string | null })[]; total: number }> {
  const where = and(eq(askAnswers.askId, askId), eq(askAnswers.status, 1))
  const cols = {
    id: askAnswers.id,
    askId: askAnswers.askId,
    userId: askAnswers.userId,
    content: askAnswers.content,
    likeCount: askAnswers.likeCount,
    isAccepted: askAnswers.isAccepted,
    status: askAnswers.status,
    createdAt: askAnswers.createdAt,
    authorName: users.nickname,
  }
  const [list, totalRows] = await Promise.all([
    dbRead
      .select(cols)
      .from(askAnswers)
      .leftJoin(users, eq(users.id, askAnswers.userId))
      .where(where)
      .orderBy(desc(askAnswers.isAccepted), desc(askAnswers.likeCount), asc(askAnswers.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    dbRead
      .select({ count: sql<number>`COUNT(*)` })
      .from(askAnswers)
      .where(where),
  ])
  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

async function findAnswerById(id: string): Promise<AskAnswer | undefined> {
  const rows = await dbRead.select().from(askAnswers).where(eq(askAnswers.id, id)).limit(1)
  return rows[0]
}

export async function createAnswer(
  askId: string,
  userId: string,
  content: string,
): Promise<AskAnswer> {
  const rows = await db.insert(askAnswers).values({ askId, userId, content }).returning()
  const row = rows[0]
  if (!row) throw new Error('创建回答失败')
  // 冗余计数 +1
  await db
    .update(asks)
    .set({ answerCount: sql`${asks.answerCount} + 1`, updatedAt: new Date() })
    .where(eq(asks.id, askId))
  return row
}

/**
 * 采纳答案(仅提问者可操作)。
 * - 校验 answer 存在且 answer.askId 对应的 ask.userId === 操作者
 * - 清除同 ask 下其它答案的 isAccepted，再置当前答案为 accepted
 * - 标记 ask.isResolved = true
 * 返回更新后的答案；若权限不足或不存在返回 undefined。
 */
export async function acceptAnswer(
  answerId: string,
  userId: string,
): Promise<AskAnswer | undefined> {
  const answer = await findAnswerById(answerId)
  // F-571:回答列表读路径只展示 status=1,写路径此前复用无 status 条件的详情查询,
  // 已软删(status=-1)回答仍可被采纳 → 问题被标记已解决却无可采纳答案,
  // 且会清空其它正常回答的 isAccepted。先按 status 闸掉所有写操作。
  if (!answer || answer.status !== 1) return undefined
  const ask = await findAskById(answer.askId)
  if (!ask || ask.userId !== userId) return undefined

  // 清除同 ask 下其它答案的 accepted
  await db
    .update(askAnswers)
    .set({ isAccepted: false })
    .where(and(eq(askAnswers.askId, ask.id), eq(askAnswers.isAccepted, true)))

  // 置当前答案为 accepted(F-571:更新条件同样带 status,防副本读到旧值后的并发软删)
  const rows = await db
    .update(askAnswers)
    .set({ isAccepted: true })
    .where(and(eq(askAnswers.id, answerId), eq(askAnswers.status, 1)))
    .returning()
  if (!rows[0]) return undefined

  // 标记问题已解决
  await db.update(asks).set({ isResolved: true, updatedAt: new Date() }).where(eq(asks.id, ask.id))

  return rows[0]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠