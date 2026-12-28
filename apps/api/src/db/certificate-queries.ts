// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, desc, asc, sql, ilike, or } from 'drizzle-orm'
import { db } from './index.js'
import {
  certificateTemplates,
  certificates,
  users,
  type CertificateTemplate,
  type Certificate,
} from '@ihui/database'
import { generateCertificateNumber } from '../utils/crypto-random.js'
import { asContainsTerm } from '../utils/like-escape.js'
// ihui_exam_certificate_issued_total:db 层不持有 fastify 实例,走模块级桥接函数打点
import { recordExamCertificateIssued } from '../plugins/business-metrics.js'

// =============================================================================
// Templates
// =============================================================================

export async function findTemplates(opts: {
  page: number
  pageSize: number
  search?: string
  status?: number
}): Promise<{ list: CertificateTemplate[]; total: number; page: number; pageSize: number }> {
  const conds = []
  if (opts.search) conds.push(ilike(certificateTemplates.name, asContainsTerm(opts.search)))
  if (opts.status !== undefined) conds.push(eq(certificateTemplates.status, opts.status))
  const where = conds.length ? and(...conds) : undefined
  const [list, totalRows] = await Promise.all([
    db
      .select()
      .from(certificateTemplates)
      .where(where)
      .orderBy(asc(certificateTemplates.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(certificateTemplates)
      .where(where),
  ])
  return { list, total: totalRows[0]?.count ?? 0, page: opts.page, pageSize: opts.pageSize }
}

export async function findTemplateById(id: string): Promise<CertificateTemplate | undefined> {
  const rows = await db
    .select()
    .from(certificateTemplates)
    .where(eq(certificateTemplates.id, id))
    .limit(1)
  return rows[0]
}

interface CreateTemplateInput {
  name: string
  description?: string | null
  backgroundImage?: string | null
  templateConfig?: unknown
  awardingOrganization?: string | null
  awarderName?: string | null
  awardConditions?: string | null
  validityPolicy?: string | null
  status?: number
}

export async function createTemplate(data: CreateTemplateInput): Promise<CertificateTemplate> {
  const rows = await db
    .insert(certificateTemplates)
    .values({
      name: data.name,
      description: data.description,
      backgroundImage: data.backgroundImage,
      templateConfig: data.templateConfig,
      awardingOrganization: data.awardingOrganization,
      awarderName: data.awarderName,
      awardConditions: data.awardConditions,
      validityPolicy: data.validityPolicy,
      status: data.status,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建证书模板失败')
  return row
}

interface UpdateTemplateInput {
  name?: string
  description?: string | null
  backgroundImage?: string | null
  templateConfig?: unknown
  awardingOrganization?: string | null
  awarderName?: string | null
  awardConditions?: string | null
  validityPolicy?: string | null
  status?: number
}

export async function updateTemplate(
  id: string,
  data: UpdateTemplateInput,
): Promise<CertificateTemplate | undefined> {
  const set: Record<string, unknown> = {}
  if (data.name !== undefined) set.name = data.name
  if (data.description !== undefined) set.description = data.description
  if (data.backgroundImage !== undefined) set.backgroundImage = data.backgroundImage
  if (data.templateConfig !== undefined) set.templateConfig = data.templateConfig
  if (data.awardingOrganization !== undefined) set.awardingOrganization = data.awardingOrganization
  if (data.awarderName !== undefined) set.awarderName = data.awarderName
  if (data.awardConditions !== undefined) set.awardConditions = data.awardConditions
  if (data.validityPolicy !== undefined) set.validityPolicy = data.validityPolicy
  if (data.status !== undefined) set.status = data.status
  set.updatedAt = new Date()
  const rows = await db
    .update(certificateTemplates)
    .set(set)
    .where(eq(certificateTemplates.id, id))
    .returning()
  return rows[0]
}

export async function deleteTemplate(id: string): Promise<void> {
  await db.delete(certificateTemplates).where(eq(certificateTemplates.id, id))
}

// =============================================================================
// Certificates (发放记录)
// =============================================================================

interface CertificateWithUser extends Certificate {
  nickname: string | null
  templateName: string | null
}

export async function findCertificates(opts: {
  page: number
  pageSize: number
  userId?: string
  templateId?: string
  search?: string
  status?: number
  source?: string
}): Promise<{ list: CertificateWithUser[]; total: number; page: number; pageSize: number }> {
  const conds = []
  if (opts.userId) conds.push(eq(certificates.userId, opts.userId))
  if (opts.templateId) conds.push(eq(certificates.templateId, opts.templateId))
  if (opts.status !== undefined) conds.push(eq(certificates.status, opts.status))
  if (opts.source) conds.push(eq(certificates.source, opts.source))
  if (opts.search) {
    conds.push(
      or(
        ilike(certificates.certificateNo, asContainsTerm(opts.search)),
        ilike(certificates.title, asContainsTerm(opts.search)),
        ilike(certificates.recipientName, asContainsTerm(opts.search)),
        ilike(users.nickname, asContainsTerm(opts.search)),
      )!,
    )
  }
  const where = conds.length ? and(...conds) : undefined
  const [rows, totalRows] = await Promise.all([
    db
      .select({
        cert: certificates,
        nickname: users.nickname,
        templateName: certificateTemplates.name,
      })
      .from(certificates)
      .leftJoin(users, eq(certificates.userId, users.id))
      .leftJoin(certificateTemplates, eq(certificates.templateId, certificateTemplates.id))
      .where(where)
      .orderBy(desc(certificates.issuedAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(certificates)
      .leftJoin(users, eq(certificates.userId, users.id))
      .where(where),
  ])
  const list: CertificateWithUser[] = rows.map((r) => ({
    ...r.cert,
    nickname: r.nickname,
    templateName: r.templateName,
  }))
  return { list, total: totalRows[0]?.count ?? 0, page: opts.page, pageSize: opts.pageSize }
}

/** 按课程直查学员证书：避免课程证书查询只扫描前 100 张证书导致漏查。 */
export async function findCertificateForCourse(
  userId: string,
  courseId: string,
): Promise<CertificateWithUser | undefined> {
  const rows = await db
    .select({
      cert: certificates,
      nickname: users.nickname,
      templateName: certificateTemplates.name,
    })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(certificateTemplates, eq(certificates.templateId, certificateTemplates.id))
    .where(
      and(
        eq(certificates.userId, userId),
        or(
          eq(certificates.sourceId, courseId),
          and(eq(certificates.source, 'learn'), ilike(certificates.title, asContainsTerm(courseId))),
        ),
      ),
    )
    .orderBy(desc(certificates.issuedAt))
    .limit(1)
  const row = rows[0]
  if (!row) return undefined
  return { ...row.cert, nickname: row.nickname, templateName: row.templateName }
}

export async function findCertificateById(id: string): Promise<CertificateWithUser | undefined> {
  const rows = await db
    .select({
      cert: certificates,
      nickname: users.nickname,
      templateName: certificateTemplates.name,
    })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(certificateTemplates, eq(certificates.templateId, certificateTemplates.id))
    .where(eq(certificates.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return undefined
  return { ...row.cert, nickname: row.nickname, templateName: row.templateName }
}

export async function findCertificateByNo(
  certificateNo: string,
): Promise<CertificateWithUser | undefined> {
  const rows = await db
    .select({
      cert: certificates,
      nickname: users.nickname,
      templateName: certificateTemplates.name,
    })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(certificateTemplates, eq(certificates.templateId, certificateTemplates.id))
    .where(eq(certificates.certificateNo, certificateNo))
    .limit(1)
  const row = rows[0]
  if (!row) return undefined
  return { ...row.cert, nickname: row.nickname, templateName: row.templateName }
}

interface CreateCertificateInput {
  templateId?: string | null
  userId: string
  certificateNo: string
  title: string
  recipientName?: string | null
  source?: string
  sourceId?: string | null
  issuedAt?: Date
}

export async function createCertificate(data: CreateCertificateInput): Promise<Certificate> {
  const rows = await db
    .insert(certificates)
    .values({
      templateId: data.templateId,
      userId: data.userId,
      certificateNo: data.certificateNo,
      title: data.title,
      recipientName: data.recipientName,
      source: data.source,
      sourceId: data.sourceId,
      issuedAt: data.issuedAt ?? new Date(),
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建证书失败')
  // ihui_exam_certificate_issued_total:证书创建唯一底层写点,模块级桥接打点
  recordExamCertificateIssued()
  return row
}

export async function updateCertificateStatus(
  id: string,
  status: number,
): Promise<Certificate | undefined> {
  const rows = await db
    .update(certificates)
    .set({ status })
    // status-guard-exempt: 通用状态 setter——目标值由调用方传入,终态合法性由服务层/路由层裁决,非固定出向终态写点
    .where(eq(certificates.id, id))
    .returning()
  return rows[0]
}

export async function deleteCertificate(id: string): Promise<void> {
  await db.delete(certificates).where(eq(certificates.id, id))
}

/** 生成唯一证书编号: CERT-YYYYMMDD-随机8位(密码学安全)。 */
export function generateCertificateNo(): string {
  // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成证书编号,
  // 防止攻击者猜测其他用户证书编号
  return generateCertificateNumber()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
