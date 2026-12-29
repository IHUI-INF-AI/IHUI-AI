// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { randomUUID } from 'node:crypto'
import { eq, and, or, desc, ilike, inArray, sql, isNull } from 'drizzle-orm'
import { db } from './index.js'
import {
  files,
  fileShares,
  projectMembers,
  tagRelations,
  type File,
  type FileShare,
} from '@ihui/database'
import { findProjectById } from './workspace-queries.js'

// =============================================================================
// 权限
// =============================================================================

/**
 * 判断用户是否可访问文件：
 * - 上传者本人；或
 * - 项目所有者；或
 * - 项目成员（owner 在创建时已写入 project_members）。
 */
export async function canAccessFile(userId: string, file: File): Promise<boolean> {
  if (file.uploadedBy === userId) return true
  const project = await findProjectById(file.projectId)
  if (!project) return false
  if (project.userId === userId) return true
  const member = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, file.projectId), eq(projectMembers.userId, userId)))
    .limit(1)
  if (member.length > 0) return true
  // 2026-12-29 协作成员角色：被文件所有者加入为成员的登录用户可访问该文件
  const sharedMember = await db
    .select({ id: fileShares.id })
    .from(fileShares)
    .where(and(eq(fileShares.fileId, file.id), eq(fileShares.sharedWith, userId)))
    .limit(1)
  return sharedMember.length > 0
}

/**
 * 判断用户是否有权修改文件内容（上传者 / 项目所有者 / 项目成员，或协作成员中角色为可编辑）。
 * 协作成员 viewer 只读，不可写版本/回滚/删除。
 */
export async function canEditFile(userId: string, file: File): Promise<boolean> {
  if (file.uploadedBy === userId) return true
  const project = await findProjectById(file.projectId)
  if (!project) return false
  if (project.userId === userId) return true
  const member = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, file.projectId), eq(projectMembers.userId, userId)))
    .limit(1)
  if (member.length > 0) return true
  const editor = await db
    .select({ id: fileShares.id })
    .from(fileShares)
    .where(
      and(
        eq(fileShares.fileId, file.id),
        eq(fileShares.sharedWith, userId),
        inArray(fileShares.permissions, ['edit', 'manage']),
      ),
    )
    .limit(1)
  return editor.length > 0
}

// =============================================================================
// 搜索
// =============================================================================

interface SearchFilesOpts {
  userId: string
  q?: string
  projectId?: string
  mimeType?: string
  tag?: string
  /** F-19: 单次返回上限，缺省 50，硬顶 100，避免一次拉全库 */
  limit?: number
}

const SEARCH_FILES_DEFAULT_LIMIT = 50
const SEARCH_FILES_MAX_LIMIT = 100

/**
 * 搜索当前用户可访问的文件。
 * 可访问范围：uploadedBy = userId 或用户所在项目（含 owner）。
 */
export async function searchFiles(opts: SearchFilesOpts): Promise<File[]> {
  const userProjectIds = db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, opts.userId))

  // F-18: 回收站(deletedAt 非空)的文件不得出现在列表/搜索/最近结果里
  const conds = [
    isNull(files.deletedAt),
    or(eq(files.uploadedBy, opts.userId), inArray(files.projectId, userProjectIds)),
  ]
  if (opts.q) conds.push(ilike(files.name, `%${opts.q}%`))
  if (opts.projectId) conds.push(eq(files.projectId, opts.projectId))
  if (opts.mimeType) conds.push(eq(files.mimeType, opts.mimeType))
  if (opts.tag) {
    const taggedFileIds = db
      .select({ id: sql`${tagRelations.resourceId}::uuid` })
      .from(tagRelations)
      .where(and(eq(tagRelations.tagId, opts.tag), eq(tagRelations.resourceType, 'file')))
    conds.push(inArray(files.id, taggedFileIds))
  }

  const limit = Math.min(opts.limit ?? SEARCH_FILES_DEFAULT_LIMIT, SEARCH_FILES_MAX_LIMIT)
  return db
    .select()
    .from(files)
    .where(and(...conds))
    .orderBy(desc(files.createdAt))
    .limit(limit)
}

// =============================================================================
// 分享
// =============================================================================

interface CreateShareInput {
  fileId: string
  sharedBy: string
  sharedWith?: string
  permissions?: 'view' | 'edit'
  expiresAt?: Date
  /** 访问密码哈希（salt:sha256hex）；不传表示无需密码。 */
  passwordHash?: string
}

/**
 * 创建分享记录，自动生成 token。
 */
export async function createShare(input: CreateShareInput): Promise<FileShare> {
  const rows = await db
    .insert(fileShares)
    .values({
      fileId: input.fileId,
      sharedBy: input.sharedBy,
      sharedWith: input.sharedWith,
      shareToken: randomUUID(),
      permissions: input.permissions ?? 'view',
      expiresAt: input.expiresAt,
      passwordHash: input.passwordHash,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建分享失败')
  return row
}

/**
 * 通过 token 查询分享信息；已过期返回 undefined。
 */
export async function findShareByToken(token: string): Promise<FileShare | undefined> {
  const rows = await db.select().from(fileShares).where(eq(fileShares.shareToken, token)).limit(1)
  const row = rows[0]
  if (!row) return undefined
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) return undefined
  return row
}

/**
 * 删除分享（仅创建者本人）。返回是否删除成功。
 */
export async function deleteShare(shareId: string, userId: string): Promise<boolean> {
  const rows = await db
    .delete(fileShares)
    .where(and(eq(fileShares.id, shareId), eq(fileShares.sharedBy, userId)))
    .returning()
  return rows.length > 0
}

/**
 * 列出某文件由当前用户创建的分享（按创建时间倒序）。
 */
export async function listSharesByFile(fileId: string, userId: string): Promise<FileShare[]> {
  return db
    .select()
    .from(fileShares)
    .where(and(eq(fileShares.fileId, fileId), eq(fileShares.sharedBy, userId)))
    .orderBy(desc(fileShares.createdAt))
}

// =============================================================================
// 最近文件
// =============================================================================

/**
 * 获取当前用户可访问的最近文件（按 createdAt 倒序）。
 */
export async function findRecentFiles(userId: string, limit: number): Promise<File[]> {
  const userProjectIds = db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, userId))

  return db
    .select()
    .from(files)
    .where(
      and(
        isNull(files.deletedAt),
        or(eq(files.uploadedBy, userId), inArray(files.projectId, userProjectIds)),
      ),
    )
    .orderBy(desc(files.createdAt))
    .limit(limit)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
