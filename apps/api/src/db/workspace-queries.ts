// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, desc, sql, isNull, isNotNull, and, inArray } from 'drizzle-orm'
import { db } from './index.js'
import {
  projects,
  projectMembers,
  files,
  fileVersions,
  type Project,
  type File,
  type FileVersion,
} from '@ihui/database'

// =============================================================================
// 项目
// =============================================================================

interface CreateProjectInput {
  name: string
  description?: string
  userId: string
}

interface UpdateProjectInput {
  name?: string
  description?: string
  status?: number
}

/**
 * 列出用户参与的所有项目（owner + member）。按最近更新倒序。
 */
export async function listProjectsByUser(userId: string): Promise<Project[]> {
  return db
    .select()
    .from(projects)
    .where(eq(projects.userId, userId))
    .orderBy(desc(projects.updatedAt))
}

/**
 * 按用户列出项目，并附带每个项目的文件数量。
 */
export async function listProjectsByUserWithFileCount(userId: string) {
  const rows = await db
    .select({
      id: projects.id,
      userId: projects.userId,
      name: projects.name,
      description: projects.description,
      status: projects.status,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
      fileCount:
        sql<number>`(SELECT COUNT(*) FROM files WHERE files.project_id = projects.id AND files.deleted_at IS NULL)`.as(
          'file_count',
        ),
    })
    .from(projects)
    .where(eq(projects.userId, userId))
    .orderBy(desc(projects.updatedAt))
  return rows
}

/**
 * 创建项目，同时写入 owner 成员记录。
 */
export async function createProject(data: CreateProjectInput): Promise<Project> {
  const rows = await db
    .insert(projects)
    .values({
      userId: data.userId,
      name: data.name,
      description: data.description,
      status: 1,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建项目失败')

  await db.insert(projectMembers).values({
    projectId: row.id,
    userId: data.userId,
    role: 'owner',
  })

  return row
}

/**
 * 按 id 查询项目。
 */
export async function findProjectById(id: string): Promise<Project | undefined> {
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1)
  return rows[0]
}

/**
 * 更新项目字段。
 */
export async function updateProject(id: string, data: UpdateProjectInput): Promise<Project> {
  const rows = await db
    .update(projects)
    .set({
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.status !== undefined && { status: data.status }),
      updatedAt: new Date(),
    })
    .where(eq(projects.id, id))
    .returning()
  const row = rows[0]
  if (!row) throw new Error('更新项目失败')
  return row
}

/**
 * 删除项目（级联删除文件/成员由数据库外键保证）。
 */
/** 删除项目(级联由库外键负责)。返回库确认已删除的 id 集合(未命中为空数组)。 */
export async function deleteProject(id: string): Promise<string[]> {
  const rows = await db.delete(projects).where(eq(projects.id, id)).returning({ id: projects.id })
  return rows.map((r) => r.id)
}

// =============================================================================
// 文件
// =============================================================================

interface CreateFileInput {
  projectId: string
  name: string
  path: string
  size: number
  mimeType: string
  uploadedBy: string
}

/**
 * 列出项目下的文件（不含回收站），按上传时间倒序。
 */
export async function listFilesByProject(projectId: string): Promise<File[]> {
  return db
    .select()
    .from(files)
    .where(and(eq(files.projectId, projectId), isNull(files.deletedAt)))
    .orderBy(desc(files.createdAt))
}

/** 列出项目下全部文件(含回收站),供孤儿 blob 清理等场景使用。 */
export async function listFilesByProjectIncludeTrashed(projectId: string): Promise<File[]> {
  return db
    .select()
    .from(files)
    .where(eq(files.projectId, projectId))
    .orderBy(desc(files.createdAt))
}

/** 列出项目下全部文件(含回收站),供孤儿 blob 清理等场景使用。 */
export async function listAllFilesByProject(projectId: string): Promise<File[]> {
  return listFilesByProjectIncludeTrashed(projectId)
}

/**
 * 按 id 查询文件（默认排除已删除文件）。
 */
export async function findFileById(id: string): Promise<File | undefined> {
  const rows = await db
    .select()
    .from(files)
    .where(and(eq(files.id, id), isNull(files.deletedAt)))
    .limit(1)
  return rows[0]
}

/**
 * 按 id 查询文件（含已删除文件，用于回收站恢复/永久删除等操作）。
 */
export async function findFileByIdIncludeTrashed(id: string): Promise<File | undefined> {
  const rows = await db.select().from(files).where(eq(files.id, id)).limit(1)
  return rows[0]
}

/**
 * 创建文件记录。
 */
export async function createFile(data: CreateFileInput): Promise<File> {
  const rows = await db
    .insert(files)
    .values({
      projectId: data.projectId,
      name: data.name,
      path: data.path,
      size: data.size,
      mimeType: data.mimeType,
      uploadedBy: data.uploadedBy,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建文件记录失败')
  return row
}

/**
 * 删除文件记录（硬删除，数据库层面）。
 */
export async function deleteFile(id: string): Promise<void> {
  await db.delete(files).where(eq(files.id, id))
}

/**
 * 新版本落盘后更新文件行指针(2026-11-28 立,版本链写路径)。
 * 只改存储三件套(path/size/mimeType),name/projectId/uploadedBy 保持原文件语义 ——
 * 新版本不是新文件,文档中心仍是一条记录、版本历史挂同一 fileId。
 */
export async function updateFileStorage(
  id: string,
  data: { path: string; size: number; mimeType: string },
): Promise<File> {
  const rows = await db
    .update(files)
    .set({ path: data.path, size: data.size, mimeType: data.mimeType })
    .where(eq(files.id, id))
    .returning()
  const row = rows[0]
  if (!row) throw new Error('更新文件存储失败')
  return row
}

/**
 * 重命名文件（P16，2026-12-27 立）：只改展示名，不动磁盘 blob 路径与版本链。
 * 返回更新后的行；文件被并发永久删除时返回 undefined，由路由按 404 处理。
 */
export async function updateFileName(id: string, name: string): Promise<File | undefined> {
  const rows = await db
    .update(files)
    .set({ name })
    .where(eq(files.id, id))
    .returning()
  return rows[0]
}

/**
 * 统计项目下文件数量（不含回收站）。
 */
export async function countFilesByProject(projectId: string): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(files)
    .where(and(eq(files.projectId, projectId), isNull(files.deletedAt)))
  return Number(rows[0]?.count ?? 0)
}

// =============================================================================
// 回收站（软删除）
// =============================================================================

/**
 * 列出当前用户项目下已软删除的文件（回收站），按删除时间倒序。
 */
export async function findTrashedFiles(userId: string): Promise<File[]> {
  const rows = await db
    .select({ file: files })
    .from(files)
    .innerJoin(projects, eq(files.projectId, projects.id))
    .where(and(eq(projects.userId, userId), isNotNull(files.deletedAt)))
    .orderBy(desc(files.deletedAt))
  return rows.map((r) => r.file)
}

/**
 * 软删除单个文件（移入回收站）。
 */
/**
 * 软删除单个文件（标记 deletedAt/deletedBy，不删磁盘文件）。
 * 2026-09-27 修「改了 0 行与改成功同形」：返回值由 void 改为 UPDATE ... RETURNING 命中的
 * id 集合 —— 归属校验与写不发生在同一瞬间，并发删除/已在回收站只能由这次写自己回报，
 * 与 batchSoftDelete / utils/batch-outcome.ts 同一口径。
 * 同批补 `isNull(files.deletedAt)`：**回收站里的行不得被再次"删除"** —— 路由侧
 * findFileById 的存在性预读与本写之间有时间窗（并发双删/一边删一边恢复），缺这一条
 * 时第二次 UPDATE 仍命中，会把原始 deletedAt/deletedBy 覆盖成第二次的时间与人，
 * 并把"已在回收站"报成删除成功（票面原文：softDeleteFile 缺 isNull(deletedAt)）。
 */
export async function softDeleteFile(id: string, userId: string): Promise<string[]> {
  const rows = await db
    .update(files)
    .set({ deletedAt: new Date(), deletedBy: userId })
    .where(and(eq(files.id, id), isNull(files.deletedAt)))
    .returning({ id: files.id })
  return rows.map((r) => r.id)
}

/**
 * 恢复单个文件（移出回收站）。
 * 2026-09-27 修「恢复了 0 行与恢复成功同形」：返回值由 void 改为 UPDATE ... RETURNING 命中的
 * id 集合 —— 路由侧的存在性/归属预查询与这次写不发生在同一瞬间（并发永久删除、并发已恢复
 * 都会让 UPDATE 命中 0 行），只能由这次写自己回报。与同文件 softDeleteFile / batchRestore
 * 及 utils/batch-outcome.ts 同一口径；调用方不得再用「查到了」代替「改到了」。
 */
export async function restoreFile(id: string): Promise<string[]> {
  const rows = await db
    .update(files)
    .set({ deletedAt: null, deletedBy: null })
    .where(eq(files.id, id))
    .returning({ id: files.id })
  return rows.map((r) => r.id)
}

/**
 * 永久删除文件（从数据库删除并返回记录，磁盘文件由调用方清理）。
 */
export async function hardDeleteFile(id: string): Promise<File | undefined> {
  const rows = await db.delete(files).where(eq(files.id, id)).returning()
  return rows[0]
}

/**
 * 批量取回文件的归属信息(文件 id + 所属项目的 owner id),供批量删除/恢复一次校验。
 * F-79:此前路由侧对每个 id 依次 findFileById + findProjectById,100 个文件最多 200 次
 * 串行往返(N+1)。这里用一条 `WHERE id IN (...)` 的 left join 取回全部目标行,查询次数
 * 与文件数无关;`includeTrashed` 区分 batch-delete(排除回收站)与 batch-restore(含回收站)。
 * left join 保留「文件存在但项目缺失」的行(projectUserId 为 null),使路由仍能按原语义
 * 返回 403 而不是误判为 404。
 */
export async function findFileOwnershipBatch(
  fileIds: string[],
  includeTrashed: boolean,
): Promise<Array<{ id: string; projectUserId: string | null }>> {
  if (fileIds.length === 0) return []
  const rows = await db
    .select({ id: files.id, projectUserId: projects.userId })
    .from(files)
    .leftJoin(projects, eq(files.projectId, projects.id))
    .where(
      includeTrashed
        ? inArray(files.id, fileIds)
        : and(inArray(files.id, fileIds), isNull(files.deletedAt)),
    )
  return rows
}

/**
 * 批量软删除文件。
 * 2026-09-26 修「改了 0 行与改成功同形」:返回值由 void 改为库确认命中的 id 集合
 * (UPDATE ... RETURNING),归属校验与写不发生在同一瞬间,并发删除/已删状态只能由
 * 这次写自己回报 —— 路由侧不得再用请求侧条数自算,与 utils/batch-outcome.ts 同一出口配对。
 */
export async function batchSoftDelete(fileIds: string[], userId: string): Promise<string[]> {
  if (fileIds.length === 0) return []
  const rows = await db
    .update(files)
    .set({ deletedAt: new Date(), deletedBy: userId })
    .where(inArray(files.id, fileIds))
    .returning({ id: files.id })
  return rows.map((r) => r.id)
}

/**
 * 批量恢复文件。
 * 2026-09-26 同 batchSoftDelete:回报 UPDATE ... RETURNING 命中的 id 集合,而非 void。
 */
export async function batchRestore(fileIds: string[]): Promise<string[]> {
  if (fileIds.length === 0) return []
  const rows = await db
    .update(files)
    .set({ deletedAt: null, deletedBy: null })
    .where(inArray(files.id, fileIds))
    .returning({ id: files.id })
  return rows.map((r) => r.id)
}

// =============================================================================
// 文件版本
// =============================================================================

/** 查询文件版本历史 */
export async function findFileVersions(fileId: string): Promise<FileVersion[]> {
  return db
    .select()
    .from(fileVersions)
    .where(eq(fileVersions.fileId, fileId))
    .orderBy(desc(fileVersions.version))
}

/** 创建文件版本记录 */
export async function createFileVersion(data: {
  fileId: string
  version: number
  size: number
  path: string
  uploadedBy?: string
  changeLog?: string
}): Promise<FileVersion> {
  const rows = await db.insert(fileVersions).values(data).returning()
  const row = rows[0]
  if (!row) throw new Error('创建文件版本失败')
  return row
}

/** 获取文件最新版本号 */
export async function getLatestVersion(fileId: string): Promise<number> {
  const rows = await db
    .select({ version: fileVersions.version })
    .from(fileVersions)
    .where(eq(fileVersions.fileId, fileId))
    .orderBy(desc(fileVersions.version))
    .limit(1)
  return rows[0]?.version ?? 0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠