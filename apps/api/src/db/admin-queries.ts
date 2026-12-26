// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, sql, and, or, ilike, isNull, gt, desc, notInArray } from 'drizzle-orm'
import { db } from './index.js'
import {
  users,
  projects,
  refreshTokens,
  newsArticles,
  userCourseEnrollments,
  userLearnRecords,
} from '@ihui/database'
// DB-35:phone/email 列存密文;搜索走 lookup 精确匹配,展示投影读出后解密
import { contactLookupForSearch, decryptPublicContact } from '../utils/user-contact.js'
import { notInternalUserSql } from '../services/external-business-scope.js'

// 公开字段：精确选字段，排除 password_hash
const userPublicFields = {
  id: users.id,
  phone: users.phone,
  email: users.email,
  username: users.username,
  nickname: users.nickname,
  avatar: users.avatar,
  roleId: users.roleId,
  status: users.status,
  deptId: users.deptId,
  isVip: users.isVip,
  level: users.level,
  isSystemAdmin: users.isSystemAdmin,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
}

export type AdminUser = {
  id: string
  phone: string | null
  email: string | null
  username: string | null
  nickname: string | null
  avatar: string | null
  roleId: number | null
  status: number | null
  deptId: number | null
  isVip: number | null
  level: number | null
  isSystemAdmin: boolean | null
  createdAt: Date | null
  updatedAt: Date | null
}

// 列表专用投影:在公开字段基础上附带报名数与学习时长聚合(学员管理页统计卡和表格列)
const userListFields = {
  ...userPublicFields,
  signupCount: sql<number>`(
    SELECT COUNT(*)::int FROM ${userCourseEnrollments}
    WHERE ${userCourseEnrollments.userId} = ${users.id}
      AND ${userCourseEnrollments.status} = 1
  )`,
  // study_duration 以秒存储，列表与详情统一换算为小时（保留两位小数）
  learnHours: sql<number>`(
    SELECT ROUND(COALESCE(SUM(${userLearnRecords.studyDuration}), 0)::numeric / 3600, 2)::float8 FROM ${userLearnRecords}
    WHERE ${userLearnRecords.userId} = ${users.id}
  )`,
}

export type AdminUserListItem = AdminUser & { signupCount: number; learnHours: number }

/**
 * 统计用户总数。
 */
export async function countUsers(): Promise<number> {
  // F-695: 与 findUsers 默认口径一致(排除已注销用户 status=3),否则后台首页
  // 「总用户数」恒大于用户管理列表 total,增长率/导出基数偏差。
  const rows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(users)
    .where(and(notInArray(users.status, [3]), notInternalUserSql(users.id)))
  return Number(rows[0]?.count ?? 0)
}

/**
 * 统计项目总数。
 */
export async function countProjects(): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(projects)
    .where(notInternalUserSql(projects.userId))
  return Number(rows[0]?.count ?? 0)
}

/**
 * 统计有效会话数：未吊销且未过期的 refresh token。
 */
export async function countActiveSessions(): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(refreshTokens)
    .where(
      and(
        isNull(refreshTokens.revokedAt),
        gt(refreshTokens.expiresAt, new Date()),
        notInternalUserSql(refreshTokens.userId),
      ),
    )
  return Number(rows[0]?.count ?? 0)
}

/**
 * 分页查询用户，支持 search（phone/email/nickname 模糊匹配）/role/status 筛选。
 * 默认排除已注销用户（status=3），传 includeDeleted=true 可查全量。
 */
export async function findUsers(
  page: number,
  pageSize: number,
  search?: string,
  role?: number,
  status?: number,
  includeDeleted = false,
  deptId?: number,
  level?: number,
): Promise<{ list: AdminUserListItem[]; total: number }> {
  const conds = []
  if (search) {
    // DB-35:phone/email 存密文,ilike 中缀模糊不可用;降级为 lookup 精确匹配。
    // 无法归一成联系方式时,phone/email 分支不添加(nickname 模糊仍生效),绝不退回明文 ilike。
    const nicknameLike = ilike(users.nickname, `%${search}%`)
    const phoneLookup = contactLookupForSearch('phone', search)
    const emailLookup = contactLookupForSearch('email', search)
    conds.push(
      or(
        ...(phoneLookup ? [eq(users.phoneLookup, phoneLookup)] : []),
        ...(emailLookup ? [eq(users.emailLookup, emailLookup)] : []),
        nicknameLike,
      ),
    )
  }
  if (role !== undefined) conds.push(eq(users.roleId, role))
  if (deptId !== undefined) conds.push(eq(users.deptId, deptId))
  if (level !== undefined) conds.push(eq(users.level, level))
  if (status !== undefined) {
    conds.push(eq(users.status, status))
  } else if (!includeDeleted) {
    conds.push(notInArray(users.status, [3]))
  }
  const where = conds.length > 0 ? and(...conds) : undefined

  const [list, totalRows] = await Promise.all([
    db
      .select(userListFields)
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(users)
      .where(where),
  ])

  return {
    list: list.map((r) => decryptPublicContact(r)),
    total: Number(totalRows[0]?.count ?? 0),
  }
}

/**
 * 按 ID 查询用户（不含 password_hash）。
 * 命名加 Admin 后缀以区分 queries.ts 的 findUserById（含 password_hash）。
 * DB-35:phone/email 密文读出后解密。
 */
export async function findUserByIdAdmin(id: string): Promise<AdminUser | undefined> {
  const rows = await db.select(userPublicFields).from(users).where(eq(users.id, id)).limit(1)
  const row = rows[0]
  return row ? decryptPublicContact(row) : undefined
}

/**
 * 更新用户角色。
 * DB-35:phone/email 密文 returning 读出后解密。
 */
export async function updateUserRole(id: string, role: number): Promise<AdminUser | undefined> {
  const rows = await db
    .update(users)
    .set({ roleId: role, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning(userPublicFields)
  const row = rows[0]
  return row ? decryptPublicContact(row) : undefined
}

/**
 * 更新用户状态。
 * DB-35:phone/email 密文 returning 读出后解密。
 */
export async function updateUserStatus(id: string, status: number): Promise<AdminUser | undefined> {
  const rows = await db
    .update(users)
    .set({ status, updatedAt: new Date() })
    // status-guard-exempt: 通用状态 setter——目标值由调用方传入,终态合法性由服务层/路由层裁决,非固定出向终态写点
    .where(eq(users.id, id))
    .returning(userPublicFields)
  const row = rows[0]
  return row ? decryptPublicContact(row) : undefined
}

/**
 * 更新用户部门。
 */
export async function updateUserDept(
  id: string,
  deptId: number | null,
): Promise<AdminUser | undefined> {
  const rows = await db
    .update(users)
    .set({ deptId, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning(userPublicFields)
  const row = rows[0]
  return row ? decryptPublicContact(row) : undefined
}

/**
 * 分页查询所有项目（含 owner 信息），按最近更新倒序。
 */
export async function findProjectsWithOwner(
  page: number,
  pageSize: number,
): Promise<{ list: AdminProjectRow[]; total: number }> {
  const [list, totalRows] = await Promise.all([
    db
      .select({
        id: projects.id,
        userId: projects.userId,
        name: projects.name,
        description: projects.description,
        status: projects.status,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
        ownerNickname: users.nickname,
        ownerAvatar: users.avatar,
        ownerPhone: users.phone,
        ownerEmail: users.email,
      })
      .from(projects)
      .leftJoin(users, eq(projects.userId, users.id))
      .orderBy(desc(projects.updatedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ count: sql<number>`COUNT(*)` }).from(projects),
  ])

  return {
    list: list.map((r) => decryptPublicContact(r, 'ownerPhone', 'ownerEmail')),
    total: Number(totalRows[0]?.count ?? 0),
  }
}

type AdminProjectRow = {
  id: string
  userId: string
  name: string
  description: string | null
  status: number
  createdAt: Date
  updatedAt: Date
  ownerNickname: string | null
  ownerAvatar: string | null
  ownerPhone: string | null
  ownerEmail: string | null
}

/** 按 id 查询项目(管理员视角,含 owner 信息)。 */
export async function findProjectByIdWithOwner(id: string): Promise<AdminProjectRow | undefined> {
  const rows = await db
    .select({
      id: projects.id,
      userId: projects.userId,
      name: projects.name,
      description: projects.description,
      status: projects.status,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
      ownerNickname: users.nickname,
      ownerAvatar: users.avatar,
      ownerPhone: users.phone,
      ownerEmail: users.email,
    })
    .from(projects)
    .leftJoin(users, eq(projects.userId, users.id))
    .where(eq(projects.id, id))
    .limit(1)
  const row = rows[0]
  return row ? decryptPublicContact(row, 'ownerPhone', 'ownerEmail') : undefined
}

/** 管理员创建项目(需指定 userId)。 */
export async function createProjectAdmin(input: {
  userId: string
  name: string
  description?: string | null
  status?: number
}): Promise<AdminProjectRow> {
  const rows = await db
    .insert(projects)
    .values({
      userId: input.userId,
      name: input.name,
      description: input.description,
      status: input.status,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建项目失败')
  // 复用查询以附带 owner 信息
  const withOwner = await findProjectByIdWithOwner(row.id)
  return (
    withOwner ?? {
      ...row,
      ownerNickname: null,
      ownerAvatar: null,
      ownerPhone: null,
      ownerEmail: null,
    }
  )
}

/** 管理员更新项目(可改 name/description/status)。 */
export async function updateProjectAdmin(
  id: string,
  patch: { name?: string; description?: string | null; status?: number },
): Promise<AdminProjectRow | undefined> {
  const set: Record<string, unknown> = {}
  if (patch.name !== undefined) set.name = patch.name
  if (patch.description !== undefined) set.description = patch.description
  if (patch.status !== undefined) set.status = patch.status
  if (Object.keys(set).length === 0) {
    return findProjectByIdWithOwner(id)
  }
  set.updatedAt = new Date()
  await db.update(projects).set(set).where(eq(projects.id, id))
  return findProjectByIdWithOwner(id)
}

/** 管理员删除项目(级联删除项目下文件,由外键保证)。返回是否删除成功。 */
export async function deleteProjectAdmin(id: string): Promise<boolean> {
  const rows = await db.delete(projects).where(eq(projects.id, id)).returning({ id: projects.id })
  return rows.length > 0
}

/**
 * 分页查询资讯文章列表。
 * 供 /api/admin/article GET 使用。对应 news_articles 表。
 * status 过滤:0=草稿 1=已发布(与 news_articles.status 字段一致)。
 */
export async function findArticles({
  page,
  pageSize,
  status,
}: {
  page: number
  pageSize: number
  status?: number
}): Promise<{ list: Array<typeof newsArticles.$inferSelect>; total: number }> {
  const conds = []
  if (status !== undefined) conds.push(eq(newsArticles.status, status))
  const where = conds.length ? and(...conds) : undefined
  const [list, totalRows] = await Promise.all([
    db
      .select()
      .from(newsArticles)
      .where(where)
      .orderBy(desc(newsArticles.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(newsArticles)
      .where(where),
  ])
  return { list, total: totalRows[0]?.count ?? 0 }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
