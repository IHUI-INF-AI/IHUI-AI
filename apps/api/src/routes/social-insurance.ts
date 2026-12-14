// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 社保医保台账路由(2026-12-12 立)。
 *
 * 解决三个具体问题:
 *   1. 用户以灵活就业/居民身份自己交社保医保时,系统里没有地方记 →
 *      PUT /profile + POST /payments 落账;
 *   2. 每月 15 日前后要知道"这个月交没交、哪个月断了" →
 *      GET /summary 给出本月状态、本年累计、缺缴月份;
 *   3. 单位职工参保时,页面要看到长春当年费率是否就绪 →
 *      GET /summary 带 unitRate(复用 validateInsuranceConfig / collectInsuranceAdvisories)。
 *
 * 权限沿用 hr:payroll:manage(参保金额与工资同档敏感)。
 */

import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { execFileSync, spawn } from 'node:child_process'

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { and, desc, eq, gte, lte } from 'drizzle-orm'
import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

import { hrInsuranceRateConfig } from '@ihui/database'
import { db } from '../db/index.js'
import { requirePermission } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'
import { collectInsuranceAdvisories, validateInsuranceConfig } from '../services/hr-payroll.js'
import { loadUnitPackage } from '../services/social-insurance-unit-package.js'
import {
  RECEIPT_TYPES,
  buildReceiptProgress,
  summarizeReceipts,
} from '../services/social-insurance-receipts.js'

/**
 * 表定义与 packages/database/src/schema/social-insurance.ts 保持同构。
 * 本轮主工作树被并发合并占用,先在本路由内自带一份,避免跨包导出被回滚;
 * 待主线安静后再收敛为 @ihui/database 统一导出(字段/索引名完全一致)。
 */
const socialInsuranceProfile = pgTable(
  'social_insurance_profile',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    insuredName: varchar('insured_name', { length: 100 }).notNull(),
    insuredType: varchar('insured_type', { length: 20 }).notNull(),
    regionName: varchar('region_name', { length: 100 }).notNull(),
    pensionStatus: varchar('pension_status', { length: 20 }).default('active').notNull(),
    medicalStatus: varchar('medical_status', { length: 20 }).default('active').notNull(),
    pensionBase: numeric('pension_base', { precision: 12, scale: 2 }),
    medicalBase: numeric('medical_base', { precision: 12, scale: 2 }),
    monthlyPension: numeric('monthly_pension', { precision: 12, scale: 2 }),
    monthlyMedical: numeric('monthly_medical', { precision: 12, scale: 2 }),
    payDay: integer('pay_day').default(15).notNull(),
    startMonth: varchar('start_month', { length: 7 }),
    note: varchar('note', { length: 500 }),
    enabled: boolean('enabled').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userUq: uniqueIndex('uq_social_ins_profile_user').on(t.userId),
  }),
)

const socialInsurancePayment = pgTable(
  'social_insurance_payment',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    profileId: uuid('profile_id').notNull(),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    pensionAmount: numeric('pension_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    medicalAmount: numeric('medical_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull(),
    status: varchar('status', { length: 20 }).default('paid').notNull(),
    paidAt: date('paid_at'),
    voucherNo: varchar('voucher_no', { length: 100 }),
    source: varchar('source', { length: 20 }).default('manual').notNull(),
    note: varchar('note', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    profileMonthUq: uniqueIndex('uq_social_ins_pay_profile_month').on(t.profileId, t.periodMonth),
    periodIdx: index('ix_social_ins_pay_period').on(t.periodMonth),
    statusIdx: index('ix_social_ins_pay_status').on(t.status),
  }),
)

// 与 packages/database/src/schema/social-insurance-unit-receipt.ts 同构。
// 当前 apps/api 的 @ihui/database 连接指向生产部署目录,新表先从本路由本地定义,
// 避免“代码已写、类型解析不到”导致整包 typecheck 失败;迁移仍走仓库正式迁移。
const socialInsuranceUnitReceipt = pgTable(
  'social_insurance_unit_receipt',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodMonth: varchar('period_month', { length: 7 }).notNull(),
    receiptType: varchar('receipt_type', { length: 20 }).notNull(),
    platformRef: varchar('platform_ref', { length: 100 }),
    amount: numeric('amount', { precision: 12, scale: 2 }).default('0').notNull(),
    paidAt: date('paid_at'),
    voucherNo: varchar('voucher_no', { length: 100 }),
    note: varchar('note', { length: 500 }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index('ix_social_ins_unit_receipt_period').on(t.periodMonth),
    typeIdx: index('ix_social_ins_unit_receipt_type').on(t.receiptType),
  }),
)

const MANAGE = 'hr:payroll:manage'
const TAX_BUREAU_URL = 'https://etax.chinatax.gov.cn/'
const PERSONAL_PAYMENT_GUIDE =
  '个人灵活就业、城乡居民缴费：在微信或支付宝搜索“吉林税务社保缴费”，按提示选择险种和属期；单位职工由单位统一申报。'
// 本机默认安装路径,可用环境变量覆盖,避免换机器后写死失效
const CLIENT_EXE = process.env.SHEBAO_CLIENT_EXE || 'D:\\电脑软件\\EPPortal_SB1.0\\EPEvenue_SB.exe'
// 该客户端自带的反黑引擎驱动与本机内核不兼容,启动会触发系统级重启;
// 默认禁止拉起,确认兼容的机器上再显式置 1。
const CLIENT_LAUNCH_ENABLED = process.env.SHEBAO_CLIENT_LAUNCH === '1'
const moneySchema = z.string().regex(/^\d+(\.\d{1,2})?$/, '金额必须是非负数,最多两位小数')
const monthSchema = z.string().regex(/^\d{4}-\d{2}$/, '月份必须是 YYYY-MM')
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期必须是 YYYY-MM-DD')

function userIdOf(request: { user?: unknown; jwtPayload?: unknown }): string | null {
  const u = request.user as { id?: string } | undefined
  const p = request.jwtPayload as { userId?: string } | undefined
  return u?.id ?? p?.userId ?? null
}

function sendErr(err: unknown, reply: { status: (c: number) => { send: (b: unknown) => void } }) {
  if (err instanceof Error) {
    reply.status(500).send(error(500, err.message, 'SOCIAL_INSURANCE_FAILED'))
    return
  }
  throw err
}

function money(v: string | null | undefined): string {
  return Number(v ?? 0).toFixed(2)
}

const profileSchema = z.object({
  insuredName: z.string().trim().min(1).max(100),
  insuredType: z.enum(['unit', 'flexible', 'resident']),
  regionName: z.string().trim().min(1).max(100),
  pensionStatus: z.enum(['active', 'suspended', 'none']).optional(),
  medicalStatus: z.enum(['active', 'suspended', 'none']).optional(),
  pensionBase: moneySchema.nullable().optional(),
  medicalBase: moneySchema.nullable().optional(),
  monthlyPension: moneySchema.nullable().optional(),
  monthlyMedical: moneySchema.nullable().optional(),
  payDay: z.number().int().min(1).max(31).optional(),
  startMonth: monthSchema.nullable().optional(),
  note: z.string().max(500).nullable().optional(),
  enabled: z.boolean().optional(),
})

const paymentSchema = z.object({
  periodMonth: monthSchema,
  pensionAmount: moneySchema.optional(),
  medicalAmount: moneySchema.optional(),
  status: z.enum(['paid', 'pending', 'failed']).optional(),
  paidAt: dateSchema.nullable().optional(),
  voucherNo: z.string().max(100).nullable().optional(),
  source: z.enum(['manual', 'portal', 'import']).optional(),
  note: z.string().max(500).nullable().optional(),
})

function monthsBetween(start: string, end: string): string[] {
  const out: string[] = []
  const [sy, sm] = start.split('-').map(Number)
  const [ey, em] = end.split('-').map(Number)
  if (!sy || !sm || !ey || !em) return out
  let y = sy
  let m = sm
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) {
      m = 1
      y += 1
    }
  }
  return out
}

export const socialInsuranceRoutes: FastifyPluginAsync = async (server) => {
  // 0. 申报入口:电子税务局为主,本机客户端为兜底
  server.get(
    '/entry',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '社保申报入口与客户端安装状态' }),
    },
    async (_request, reply) => {
      reply.send(
        success({
          taxBureauUrl: TAX_BUREAU_URL,
          personalPaymentGuide: PERSONAL_PAYMENT_GUIDE,
          client: {
            installed: existsSync(CLIENT_EXE),
            path: CLIENT_EXE,
            launchEnabled: CLIENT_LAUNCH_ENABLED,
            blockedReason: CLIENT_LAUNCH_ENABLED
              ? null
              : '本机反黑引擎与系统内核不兼容，启动可能导致系统重启，已阻止；不要强行改开关，请改用电子税务局办理。',
          },
          notes: [
            '电子税务局是主路径,申报、缴费、证明开具都在里面',
            '社保费管理客户端只做年度缴费工资申报和特殊业务兜底',
            '个人灵活就业/居民不使用单位客户端,请走个人缴费渠道',
            '客户端首次使用必须选“吉林省”,选错不可修改',
          ],
        }),
      )
    },
  )

  // 0.1 单位办理包:逐人参保基数、五险一金应缴、阻断项一次算清
  server.get(
    '/unit/package',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '单位社保逐人办理包' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({
          period: z
            .string()
            .regex(/^\d{4}-(0[1-9]|1[0-2])$/, '账期格式必须是 YYYY-MM')
            .optional(),
          region: z.string().trim().max(100).optional(),
        })
        .safeParse(request.query ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '账期格式必须是 YYYY-MM', 'INVALID_PERIOD'))
        return
      }
      const now = new Date(Date.now() + 8 * 60 * 60 * 1000)
      const period =
        parsed.data.period ??
        `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
      try {
        reply.send(success(await loadUnitPackage(period, parsed.data.region)))
      } catch (err) {
        sendErr(err, reply)
      }
    },
  )

  // 0.2 单位回执台账:官方申报/缴费/完税证明/三方协议的回执沉淀
  const receiptTypeSchema = z.enum(RECEIPT_TYPES)
  const receiptBodySchema = z.object({
    periodMonth: monthSchema,
    receiptType: receiptTypeSchema,
    platformRef: z.string().trim().max(100).optional().nullable(),
    amount: z.coerce.number().min(0).max(999999999.99).default(0),
    paidAt: dateSchema.optional().nullable(),
    voucherNo: z.string().trim().max(100).optional().nullable(),
    note: z.string().trim().max(500).optional().nullable(),
  })

  server.get(
    '/unit/receipts',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '单位社保回执台账' }),
    },
    async (request, reply) => {
      const parsed = z.object({ period: monthSchema.optional() }).safeParse(request.query ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '账期格式必须是 YYYY-MM', 'INVALID_PERIOD'))
        return
      }
      const now = new Date(Date.now() + 8 * 60 * 60 * 1000)
      const period =
        parsed.data.period ??
        `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
      try {
        const rows = await db
          .select()
          .from(socialInsuranceUnitReceipt)
          .where(eq(socialInsuranceUnitReceipt.periodMonth, period))
          .orderBy(desc(socialInsuranceUnitReceipt.createdAt), desc(socialInsuranceUnitReceipt.id))
          .limit(200)
        const summary = summarizeReceipts(rows)
        reply.send(
          success({
            period,
            receipts: rows.map((row) => ({
              id: row.id,
              periodMonth: row.periodMonth,
              receiptType: row.receiptType,
              platformRef: row.platformRef,
              amount: money(row.amount),
              paidAt: row.paidAt,
              voucherNo: row.voucherNo,
              note: row.note,
              createdAt: row.createdAt,
            })),
            summary,
            progress: buildReceiptProgress(summary),
          }),
        )
      } catch (err) {
        sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/receipts',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记单位社保回执' }),
    },
    async (request, reply) => {
      const parsed = receiptBodySchema.safeParse(request.body ?? {})
      if (!parsed.success) {
        reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '回执参数不完整', 'INVALID_RECEIPT'))
        return
      }
      const body = parsed.data
      const platformRef = body.platformRef?.trim() || null
      const voucherNo = body.voucherNo?.trim() || null
      const note = body.note?.trim() || null
      try {
        if (platformRef) {
          const duplicate = await db
            .select({ id: socialInsuranceUnitReceipt.id })
            .from(socialInsuranceUnitReceipt)
            .where(
              and(
                eq(socialInsuranceUnitReceipt.periodMonth, body.periodMonth),
                eq(socialInsuranceUnitReceipt.receiptType, body.receiptType),
                eq(socialInsuranceUnitReceipt.platformRef, platformRef),
              ),
            )
            .limit(1)
          if (duplicate.length > 0) {
            reply
              .status(409)
              .send(error(409, '同一账期、同一类型下该官方流水号已登记', 'DUPLICATE_RECEIPT'))
            return
          }
        }
        const [row] = await db
          .insert(socialInsuranceUnitReceipt)
          .values({
            periodMonth: body.periodMonth,
            receiptType: body.receiptType,
            platformRef,
            amount: body.amount.toFixed(2),
            paidAt: body.paidAt ?? null,
            voucherNo,
            note,
            createdBy: userIdOf(request),
          })
          .returning()
        reply.status(201).send(success(row))
      } catch (err) {
        if (
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: string }).code === '23505'
        ) {
          reply
            .status(409)
            .send(error(409, '同一账期、同一类型下该官方流水号已登记', 'DUPLICATE_RECEIPT'))
          return
        }
        sendErr(err, reply)
      }
    },
  )

  server.delete(
    '/unit/receipts/:id',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '删除单位社保回执' }),
    },
    async (request, reply) => {
      const parsed = z.object({ id: z.string().uuid() }).safeParse(request.params)
      if (!parsed.success) {
        reply.status(400).send(error(400, '回执编号不正确', 'INVALID_RECEIPT_ID'))
        return
      }
      try {
        const deleted = await db
          .delete(socialInsuranceUnitReceipt)
          .where(eq(socialInsuranceUnitReceipt.id, parsed.data.id))
          .returning({ id: socialInsuranceUnitReceipt.id })
        if (deleted.length === 0) {
          reply.status(404).send(error(404, '回执不存在或已删除', 'RECEIPT_NOT_FOUND'))
          return
        }
        reply.send(success({ deleted: deleted[0]?.id ?? parsed.data.id }))
      } catch (err) {
        sendErr(err, reply)
      }
    },
  )

  server.post(
    '/launch-client',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '启动本机社保费管理客户端' }),
    },
    async (_request, reply) => {
      if (!existsSync(CLIENT_EXE)) {
        reply.status(404).send(error(404, '本机未安装社保费管理客户端', 'CLIENT_NOT_INSTALLED'))
        return
      }
      if (!CLIENT_LAUNCH_ENABLED) {
        reply
          .status(409)
          .send(
            error(
              409,
              '本机反黑引擎与系统内核不兼容，启动会导致系统重启，已阻止。请改用电子税务局办理',
              'CLIENT_BLOCKED_INCOMPATIBLE',
            ),
          )
        return
      }
      try {
        // API 以 LocalSystem 服务身份运行时直接 spawn 会落在会话 0,用户桌面看不到窗口。
        // 走交互式计划任务,让客户端出现在当前登录用户的桌面上。
        const schtasks = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'schtasks.exe')
        const taskName = 'IHUI-ShebaoClient'
        try {
          execFileSync(schtasks, ['/query', '/tn', taskName], {
            stdio: 'ignore',
            windowsHide: true,
          })
        } catch {
          execFileSync(
            schtasks,
            [
              '/create',
              '/tn',
              taskName,
              '/tr',
              `"${CLIENT_EXE}"`,
              '/sc',
              'once',
              '/st',
              '23:59',
              '/ru',
              'INTERACTIVE',
              '/it',
              '/f',
            ],
            { stdio: 'ignore', windowsHide: true },
          )
        }
        execFileSync(schtasks, ['/run', '/tn', taskName], {
          stdio: 'ignore',
          windowsHide: true,
        })
        reply.send(success({ launched: true, path: CLIENT_EXE, via: 'interactive-task' }))
      } catch {
        // 计划任务不可用时退回直接启动(适用于 API 与用户同会话的本机开发场景)
        try {
          const child = spawn(CLIENT_EXE, [], {
            cwd: dirname(CLIENT_EXE),
            detached: true,
            stdio: 'ignore',
            windowsHide: false,
          })
          child.unref()
          reply.send(success({ launched: true, path: CLIENT_EXE, via: 'direct' }))
        } catch (err) {
          sendErr(err, reply)
        }
      }
    },
  )

  // A. 参保档案
  server.get(
    '/profile',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '当前登录人的参保档案' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const [row] = await db
        .select()
        .from(socialInsuranceProfile)
        .where(eq(socialInsuranceProfile.userId, userId))
        .limit(1)
      reply.send(success({ profile: row ?? null }))
    },
  )

  server.put(
    '/profile',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '保存参保档案(一人一条)' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const parsed = profileSchema.safeParse(request.body)
      if (!parsed.success) {
        reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '参数错误', 'VALIDATION_FAILED'))
        return
      }
      const d = parsed.data
      try {
        const [row] = await db
          .insert(socialInsuranceProfile)
          .values({
            userId,
            insuredName: d.insuredName,
            insuredType: d.insuredType,
            regionName: d.regionName,
            pensionStatus: d.pensionStatus ?? 'active',
            medicalStatus: d.medicalStatus ?? 'active',
            pensionBase: d.pensionBase ?? null,
            medicalBase: d.medicalBase ?? null,
            monthlyPension: d.monthlyPension ?? null,
            monthlyMedical: d.monthlyMedical ?? null,
            payDay: d.payDay ?? 15,
            startMonth: d.startMonth ?? null,
            note: d.note ?? null,
            enabled: d.enabled ?? true,
          })
          .onConflictDoUpdate({
            target: socialInsuranceProfile.userId,
            set: {
              insuredName: d.insuredName,
              insuredType: d.insuredType,
              regionName: d.regionName,
              pensionStatus: d.pensionStatus ?? 'active',
              medicalStatus: d.medicalStatus ?? 'active',
              pensionBase: d.pensionBase ?? null,
              medicalBase: d.medicalBase ?? null,
              monthlyPension: d.monthlyPension ?? null,
              monthlyMedical: d.monthlyMedical ?? null,
              payDay: d.payDay ?? 15,
              startMonth: d.startMonth ?? null,
              note: d.note ?? null,
              enabled: d.enabled ?? true,
              updatedAt: new Date(),
            },
          })
          .returning()
        reply.send(success({ profile: row }))
      } catch (err) {
        sendErr(err, reply)
      }
    },
  )

  // B. 月度缴费记录
  server.get(
    '/payments',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '当前登录人的缴费记录' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const q = request.query as { year?: string }
      const year = q.year && /^\d{4}$/.test(q.year) ? q.year : null
      const rows = await db
        .select({
          id: socialInsurancePayment.id,
          periodMonth: socialInsurancePayment.periodMonth,
          pensionAmount: socialInsurancePayment.pensionAmount,
          medicalAmount: socialInsurancePayment.medicalAmount,
          totalAmount: socialInsurancePayment.totalAmount,
          status: socialInsurancePayment.status,
          paidAt: socialInsurancePayment.paidAt,
          voucherNo: socialInsurancePayment.voucherNo,
          source: socialInsurancePayment.source,
          note: socialInsurancePayment.note,
          updatedAt: socialInsurancePayment.updatedAt,
        })
        .from(socialInsurancePayment)
        .innerJoin(
          socialInsuranceProfile,
          eq(socialInsurancePayment.profileId, socialInsuranceProfile.id),
        )
        .where(
          year
            ? and(
                eq(socialInsuranceProfile.userId, userId),
                gte(socialInsurancePayment.periodMonth, `${year}-01`),
                lte(socialInsurancePayment.periodMonth, `${year}-12`),
              )
            : eq(socialInsuranceProfile.userId, userId),
        )
        .orderBy(desc(socialInsurancePayment.periodMonth))
        .limit(120)
      reply.send(success({ rows, count: rows.length }))
    },
  )

  server.post(
    '/payments',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '记录/更正一个月缴费(同月幂等)' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const parsed = paymentSchema.safeParse(request.body)
      if (!parsed.success) {
        reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '参数错误', 'VALIDATION_FAILED'))
        return
      }
      const [profile] = await db
        .select()
        .from(socialInsuranceProfile)
        .where(eq(socialInsuranceProfile.userId, userId))
        .limit(1)
      if (!profile) {
        reply.status(400).send(error(400, '请先保存参保信息', 'PROFILE_REQUIRED'))
        return
      }
      const d = parsed.data
      const pension = money(d.pensionAmount ?? profile.monthlyPension)
      const medical = money(d.medicalAmount ?? profile.monthlyMedical)
      const total = (Number(pension) + Number(medical)).toFixed(2)
      try {
        const [row] = await db
          .insert(socialInsurancePayment)
          .values({
            profileId: profile.id,
            periodMonth: d.periodMonth,
            pensionAmount: pension,
            medicalAmount: medical,
            totalAmount: total,
            status: d.status ?? 'paid',
            paidAt: d.paidAt ?? new Date().toISOString().slice(0, 10),
            voucherNo: d.voucherNo ?? null,
            source: d.source ?? 'manual',
            note: d.note ?? null,
          })
          .onConflictDoUpdate({
            target: [socialInsurancePayment.profileId, socialInsurancePayment.periodMonth],
            set: {
              pensionAmount: pension,
              medicalAmount: medical,
              totalAmount: total,
              status: d.status ?? 'paid',
              paidAt: d.paidAt ?? new Date().toISOString().slice(0, 10),
              voucherNo: d.voucherNo ?? null,
              source: d.source ?? 'manual',
              note: d.note ?? null,
              updatedAt: new Date(),
            },
          })
          .returning()
        reply.send(success({ payment: row }))
      } catch (err) {
        sendErr(err, reply)
      }
    },
  )

  server.delete(
    '/payments/:id',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '删除一条缴费记录(仅本人)' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const { id } = request.params as { id?: string }
      if (!id) {
        reply.status(400).send(error(400, '缺少 id', 'VALIDATION_FAILED'))
        return
      }
      const [profile] = await db
        .select({ id: socialInsuranceProfile.id })
        .from(socialInsuranceProfile)
        .where(eq(socialInsuranceProfile.userId, userId))
        .limit(1)
      if (!profile) {
        reply.status(404).send(error(404, '参保档案不存在', 'PROFILE_NOT_FOUND'))
        return
      }
      await db
        .delete(socialInsurancePayment)
        .where(
          and(eq(socialInsurancePayment.id, id), eq(socialInsurancePayment.profileId, profile.id)),
        )
      reply.send(success({ deleted: true }))
    },
  )

  // C. 汇总:本月状态 / 本年累计 / 缺缴月份 / 单位费率就绪度
  server.get(
    '/summary',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '社保医保汇总与提醒' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const now = new Date()
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
      const [profile] = await db
        .select()
        .from(socialInsuranceProfile)
        .where(eq(socialInsuranceProfile.userId, userId))
        .limit(1)

      const payments = profile
        ? await db
            .select()
            .from(socialInsurancePayment)
            .where(eq(socialInsurancePayment.profileId, profile.id))
            .orderBy(desc(socialInsurancePayment.periodMonth))
            .limit(120)
        : []

      const current = payments.find((p) => p.periodMonth === currentMonth) ?? null
      const year = currentMonth.slice(0, 4)
      const yearPaid = payments
        .filter((p) => p.periodMonth.startsWith(year) && p.status === 'paid')
        .reduce((sum, p) => sum + Number(p.totalAmount), 0)
      const start = profile?.startMonth ?? `${year}-01`
      const expectedMonths = monthsBetween(start, currentMonth)
      const paidMonths = new Set(
        payments.filter((p) => p.status === 'paid').map((p) => p.periodMonth),
      )
      const missingMonths = expectedMonths.filter((m) => !paidMonths.has(m))

      let unitRate: {
        regionName: string
        effectiveYear: number
        ready: boolean
        issues: string[]
        advisories: string[]
        rates: Record<string, string | null>
      } | null = null
      if (profile?.insuredType === 'unit') {
        const [rate] = await db
          .select()
          .from(hrInsuranceRateConfig)
          .where(
            and(
              eq(hrInsuranceRateConfig.regionName, profile.regionName),
              eq(hrInsuranceRateConfig.effectiveYear, Number(year)),
              eq(hrInsuranceRateConfig.enabled, true),
            ),
          )
          .orderBy(desc(hrInsuranceRateConfig.updatedAt))
          .limit(1)
        if (rate) {
          const issues = validateInsuranceConfig(rate)
          unitRate = {
            regionName: rate.regionName,
            effectiveYear: rate.effectiveYear,
            ready: issues.length === 0,
            issues,
            advisories: collectInsuranceAdvisories(rate),
            rates: {
              pensionEmployer: rate.pensionEmployer,
              pensionPersonal: rate.pensionPersonal,
              medicalEmployer: rate.medicalEmployer,
              medicalPersonal: rate.medicalPersonal,
              unemploymentEmployer: rate.unemploymentEmployer,
              unemploymentPersonal: rate.unemploymentPersonal,
              injuryEmployer: rate.injuryEmployer,
              housingFundRate: rate.housingFundRate,
              insuranceBaseMin: rate.insuranceBaseMin,
              insuranceBaseMax: rate.insuranceBaseMax,
            },
          }
        }
      }

      reply.send(
        success({
          profile: profile ?? null,
          currentMonth,
          currentPayment: current,
          currentMonthStatus: current ? current.status : profile ? 'pending' : 'no_profile',
          year,
          yearPaid: yearPaid.toFixed(2),
          expectedMonths,
          missingMonths,
          payments,
          unitRate,
        }),
      )
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
