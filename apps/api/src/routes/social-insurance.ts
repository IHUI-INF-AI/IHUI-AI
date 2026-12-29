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

import { userIdOf } from '../utils/request-user.js'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { execFileSync, spawn } from 'node:child_process'

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { and, desc, eq, gte, lte } from 'drizzle-orm'
import {
  boolean,
  integer,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

import { hrInsuranceRateConfig, userAuthInfo, users } from '@ihui/database'
import { decryptCredential, decryptField } from '../utils/crypto.js'
import { db } from '../db/index.js'
import { MEDIA_FILE_UPLOAD_BODY_LIMIT } from '../config/body-limits.js'
import { requirePermission } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { invalidInputSyntaxMessage } from '../utils/error-cause-chain.js'
import { buildSchema } from '../utils/swagger.js'
import { collectInsuranceAdvisories, validateInsuranceConfig } from '../services/hr-payroll.js'
import { loadUnitPackage } from '../services/social-insurance-unit-package.js'
import {
  RECEIPT_TYPES,
  buildReceiptProgress,
  summarizeReceipts,
} from '../services/social-insurance-receipts.js'
import {
  socialInsurancePayment,
  socialInsuranceUnitReceipt,
} from '../services/social-insurance-tables.js'
import {
  listOfficialArrearsForProfile,
  syncOfficialPaymentLedger,
} from '../services/social-insurance-portal-sync.js'
import {
  officialSessionKeepaliveSnapshot,
  runOfficialSessionKeepaliveOnce,
} from '../services/official-channel/official-session-keepalive.js'
import {
  cancelMedicalQrLogin,
  loginMedicalByAccount,
  pollMedicalQrLogin,
  startMedicalQrLogin,
} from '../services/official-channel/medical-qr-login.js'
import { openOfficialLoginPage } from '../services/official-channel/official-login-open.js'
import { precheckHrssUnemploymentBenefit } from '../services/official-channel/hrss-unemployment-precheck.js'
import { fetchHrssUnemploymentRecords } from '../services/official-channel/hrss-unemployment-records.js'
import { fetchHrssPersonalCaseHistory } from '../services/official-channel/hrss-personal-case-history.js'
import { fetchHrssUnemploymentCatalog } from '../services/official-channel/hrss-unemployment-catalog.js'
import { runHrssUnemploymentAutomationStatus, unemploymentMonitorSnapshot } from '../services/official-channel/hrss-unemployment-automation.js'
import {
  addOfficialJobMaterial,
  EVIDENCE_NOT_FOUND_CODE,
  OFFICIAL_JOB_TYPES,
  ensureOfficialJob,
  isOfficialJobType,
  listOfficialJobs,
  loadOfficialScript,
  officialStopMeta,
  preflightOfficialJob,
  probeOfficialSession,
  readOfficialProfileHints,
  refreshOfficialJobResult,
  readOfficialEvidence,
  runOfficialJob,
  runOfficialStopBatch,
  saveOfficialScript,
} from '../services/social-insurance-official-job.js'
import {
  createEmployee,
  createWageDeclaration,
  deleteWageItem,
  exportEmployees,
  getWageDeclaration,
  importEmployees,
  listDeclarations,
  listEmployees,
  listWageDeclarations,
  markDeclarationSubmitted,
  refreshDeclaration,
  stopEmployee,
  submitWageDeclaration,
  updateEmployee,
  updateWageItem,
  voidDeclaration,
} from '../services/social-insurance-workbench.js'
import {
  completePaymentOrder,
  createAgreement,
  createPaymentOrder,
  failPaymentOrder,
  listAgreements,
  listBankVouchers,
  listCertificates,
  listPaymentOrders,
  recordBankVoucher,
  registerCertificate,
  removeEmployees,
  setAgreementStatus,
  voidBankVoucher,
  workbenchOverview,
} from '../services/social-insurance-workbench-settle.js'
import {
  HRSS_PERSONAL_PORTAL_ENTRY,
  HRSS_PORTAL_ENTRY,
  MEDICAL_PERSONAL_PORTAL_ENTRY,
  MEDICAL_PORTAL_ENTRY,
  TAX_PORTAL_ENTRY,
} from '../services/official-channel/social-insurance-scripts.js'
import {
  listOfficialDataApiCatalog,
  invokeOfficialDataApi,
  findOfficialDataApiDef,
  OfficialDataApiError,
} from '../services/official-channel/official-data-apis.js'
import {
  invokeOfficialApiRaw,
  officialApiBridgeStatus,
} from '../services/official-channel/official-api-bridge.js'
import { readOfficialApiCatalog } from '../services/official-channel/official-api-catalog.js'
import { OFFICIAL_CHANNELS } from '../services/official-channel/official-domains.js'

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
    insuredIdCard: varchar('insured_id_card', { length: 32 }).default('').notNull(),
    insuredPhone: varchar('insured_phone', { length: 20 }).default('').notNull(),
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

// 缴费记录表定义已收敛到 services/social-insurance-tables.ts(与正式 schema 同构)。
// 回执表定义见 services/social-insurance-tables.ts(与 packages/database schema 同构)。
// 迁移仍走仓库正式 SQL:20261214120000_social_insurance_unit_receipt.sql。

const MANAGE = 'hr:payroll:manage'
// 缴费入口与代办脚本同源:门户地址只在这里和脚本各引用一次常量,不再手抄第二份(§6)
const TAX_BUREAU_URL = TAX_PORTAL_ENTRY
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

function sendErr(
  err: unknown,
  reply: { status: (c: number) => { send: (b: unknown) => unknown } },
): unknown {
  if (err instanceof OfficialDataApiError) {
    return reply.status(err.statusCode).send(error(err.statusCode, err.message, err.code))
  }
  const badInput = invalidInputSyntaxMessage(err)
  if (badInput) {
    return reply.status(400).send(error(400, badInput, 'VALIDATION_FAILED'))
  }
  if (err instanceof Error) {
    return reply.status(500).send(error(500, err.message, 'SOCIAL_INSURANCE_FAILED'))
  }
  throw err
}

function money(v: string | null | undefined): string {
  return Number(v ?? 0).toFixed(2)
}

const profileSchema = z.object({
  insuredName: z.string().trim().min(1).max(100),
  insuredType: z.enum(['unit', 'flexible', 'resident']),
  insuredIdCard: z.string().trim().max(32).optional().nullable(),
  insuredPhone: z.string().trim().max(20).optional().nullable(),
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
          hrssPortalUrl: HRSS_PORTAL_ENTRY,
          hrssPersonalPortalUrl: HRSS_PERSONAL_PORTAL_ENTRY,
          medicalPortalUrl: MEDICAL_PORTAL_ENTRY,
          medicalPersonalPortalUrl: MEDICAL_PERSONAL_PORTAL_ENTRY,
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
            '单位职工停保：养老、失业、工伤在吉林省社会保险公共服务平台办理，医疗、生育在吉林省医疗保障信息平台网上服务大厅办理',
            '灵活就业/城乡居民个人停保：人社在吉林省社会保险公共服务平台个人登录（吉事办扫码）办理“个体人员停保登记”；医保在吉林省医疗保障信息平台网上服务大厅个人登录（国家医保服务平台 APP 扫码）办理“灵活就业人员暂停缴费”或“城乡居民停保登记”',
            '社保费管理客户端只做年度缴费工资申报和特殊业务兜底',
            '个人灵活就业/居民不使用单位客户端,请走个人网厅或个人缴费渠道',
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
        return sendErr(err, reply)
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
        return sendErr(err, reply)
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
        return sendErr(err, reply)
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
        return sendErr(err, reply)
      }
    },
  )

  // 0.3 官方渠道代办:在本机已登录的官方页面(税务/人社/医保)上真办事、取真凭据
  server.get(
    '/unit/official/session',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '检查官方渠道页面是否已登录（税务/人社/医保）' }),
    },
    async (_request, reply) => {
      try {
        const session = await probeOfficialSession()
        const catalog = listOfficialDataApiCatalog()
        const registeredApis = Object.fromEntries(
          OFFICIAL_CHANNELS.map((channel) => [
            channel,
            catalog.filter((item) => item.channel === channel).length,
          ]),
        )
        return reply.send(
          success({
            ...session,
            registeredApis,
            keepalive: officialSessionKeepaliveSnapshot(),
          }),
        )
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/session/keepalive',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '立即执行一次医保/人社官方网厅登录会话保活续期',
      }),
    },
    async (_request, reply) => {
      try {
        const result = await runOfficialSessionKeepaliveOnce()
        return reply.send(success(result))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/login/:channel/open',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '在智汇AI内置浏览器打开官方网厅登录页（不新开独立窗口）',
      }),
    },
    async (request, reply) => {
      try {
        const channel = String((request.params as { channel?: string }).channel ?? '')
        if (!OFFICIAL_CHANNELS.includes(channel as (typeof OFFICIAL_CHANNELS)[number])) {
          reply.status(400).send(error(400, `不支持的官方渠道：${channel}`, 'INVALID_CHANNEL'))
          return
        }
        const result = await openOfficialLoginPage(channel as (typeof OFFICIAL_CHANNELS)[number])
        return reply.send(success(result))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/login/medical/qr',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '获取吉林省医保官方网厅扫码登录二维码（供 CLI 与平台自动完成入池）',
      }),
    },
    async (_request, reply) => {
      try {
        const result = await startMedicalQrLogin()
        return reply.send(success(result))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/official/login/medical/qr/:loginId',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '轮询医保官方扫码登录结果，授权成功后自动写入号池并同步内置浏览器',
      }),
    },
    async (request, reply) => {
      try {
        const loginId = String((request.params as { loginId?: string }).loginId ?? '')
        if (!loginId) {
          reply.status(400).send(error(400, '缺少登录会话编号', 'INVALID_PARAMS'))
          return
        }
        const result = await pollMedicalQrLogin(loginId)
        return reply.send(success(result))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.delete(
    '/unit/official/login/medical/qr/:loginId',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '取消医保官方扫码登录会话',
      }),
    },
    async (request, reply) => {
      try {
        const loginId = String((request.params as { loginId?: string }).loginId ?? '')
        return reply.send(success({ cancelled: loginId ? cancelMedicalQrLogin(loginId) : false }))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/login/medical/account',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '医保国家账号密码登录（扫码不可用时使用），成功后自动写入号池并同步内置浏览器',
      }),
    },
    async (request, reply) => {
      const body = (request.body ?? {}) as { acct?: unknown; pwdHash?: unknown }
      const acct = typeof body.acct === 'string' ? body.acct.trim() : ''
      const pwdHash = typeof body.pwdHash === 'string' ? body.pwdHash.trim().toLowerCase() : ''
      if (!acct || !/^[a-f0-9]{64}$/.test(pwdHash)) {
        reply.status(400).send(error(400, '请提供国家医保账号和密码摘要', 'INVALID_PARAMS'))
        return
      }
      try {
        const result = await loginMedicalByAccount(acct, pwdHash)
        if (result.status !== 'authorized') {
          reply.status(400).send(error(400, result.message || '医保账号登录失败', 'LOGIN_FAILED'))
          return
        }
        return reply.send(success(result))
      } catch (err) {
        const message = (err as Error).message || '医保账号登录失败，请核对账号和密码'
        return reply.status(400).send(error(400, message, 'LOGIN_FAILED'))
      }
    },
  )

  server.get(
    '/unit/official/data-apis',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '官方网厅已接入的数据接口清单与参数说明',
      }),
    },
    async (_request, reply) => {
      try {
        const items = listOfficialDataApiCatalog()
        const bridgeReady = await officialApiBridgeStatus().catch(() => ({
          tax: false,
          hrss: false,
          medical: false,
        }))
        const discovered = await readOfficialApiCatalog().catch(() => [])
        return reply.send(success({ items, bridgeReady, discovered }))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/data-apis/:key/invoke',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '按接口键调用官方网厅数据接口(自动补齐身份参数)',
      }),
    },
    async (request, reply) => {
      const key = String((request.params as { key?: string }).key ?? '')
      const parsed = z
        .object({
          params: z.record(z.string(), z.unknown()).optional(),
          timeoutMs: z.number().int().min(1000).max(60000).optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '请求参数格式不正确', 'INVALID_PARAMS'))
        return
      }
      if (!findOfficialDataApiDef(key)) {
        reply.status(404).send(error(404, `未找到官方数据接口：${key}`, 'OFFICIAL_API_NOT_FOUND'))
        return
      }
      try {
        const result = await invokeOfficialDataApi({
          key,
          params: parsed.data.params,
          timeoutMs: parsed.data.timeoutMs,
        })
        if (!result.ok) {
          return reply
            .status(502)
            .send(
              error(
                502,
                result.message || '官方数据接口调用失败，请确认已登录对应官方网厅',
                'OFFICIAL_API_FAILED',
              ),
            )
        }
        return reply.send(
          success({
            ok: true,
            key: result.key,
            channel: result.channel,
            path: result.path,
            method: result.method,
            transport: result.transport,
            code: result.code,
            message: result.message,
            data: result.data,
            durationMs: result.durationMs,
          }),
        )
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/apis/invoke',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({
        tags: ['社保医保'],
        summary: '按官方网厅路径直接调用真实数据接口',
      }),
    },
    async (request, reply) => {
      const parsed = z
        .object({
          channel: z.enum(['tax', 'hrss', 'medical']),
          path: z.string().trim().min(1).max(500),
          method: z.enum(['GET', 'POST']).optional(),
          payload: z.record(z.string(), z.unknown()).optional(),
          query: z.record(z.string(), z.string()).optional(),
          timeoutMs: z.number().int().min(1000).max(60000).optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '接口路径或参数格式不正确', 'INVALID_PARAMS'))
        return
      }
      try {
        const result = await invokeOfficialApiRaw({
          channel: parsed.data.channel,
          path: parsed.data.path,
          method: parsed.data.method,
          payload: parsed.data.payload,
          query: parsed.data.query,
          timeoutMs: parsed.data.timeoutMs,
        })
        if (!result.ok) {
          return reply
            .status(502)
            .send(
              error(
                502,
                result.message || '官方接口调用失败，请确认已登录对应官方网厅',
                'OFFICIAL_API_FAILED',
              ),
            )
        }
        return reply.send(
          success({
            ok: true,
            channel: result.channel,
            path: result.path,
            method: result.method,
            transport: result.transport,
            code: result.code,
            message: result.message,
            data: result.data,
            durationMs: result.durationMs,
          }),
        )
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/official/jobs',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '单位社保代办任务列表' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({
          period: monthSchema.optional(),
          scope: z.enum(['unit', 'personal']).optional(),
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
        let profileId: string | null = null
        if (parsed.data.scope === 'personal') {
          const userId = userIdOf(request)
          if (!userId) {
            reply.send(success({ period, jobs: [] }))
            return
          }
          const [profile] = await db
            .select({ id: socialInsuranceProfile.id })
            .from(socialInsuranceProfile)
            .where(eq(socialInsuranceProfile.userId, userId))
            .limit(1)
          if (!profile) {
            reply.send(success({ period, jobs: [] }))
            return
          }
          profileId = profile.id
        }
        reply.send(
          success({
            period,
            jobs: await listOfficialJobs(period, {
              scope: parsed.data.scope,
              profileId,
            }),
          }),
        )
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  const officialJobBodySchema = z.object({
    periodMonth: monthSchema,
    jobType: z.enum(OFFICIAL_JOB_TYPES),
    employeeId: z.string().uuid().optional(),
    profileId: z.string().uuid().optional(),
    stopReason: z.string().trim().max(200).optional(),
    stopNote: z.string().trim().max(200).optional(),
    stopDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, '停保日期格式必须是 YYYY-MM-DD')
      .optional(),
    confirmed: z.boolean().optional(),
  })

  server.get(
    '/unit/official/stop-options',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '读取各类停保官方原因选项与材料要求' }),
    },
    async (_request, reply) => {
      reply.send(success({ items: officialStopMeta() }))
    },
  )

  server.get(
    '/unit/official/unemployment/precheck',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '失业保险金申领官方资格预检（只读）' }),
    },
    async (_request, reply) => {
      const result = await precheckHrssUnemploymentBenefit()
      reply.send(success(result))
    },
  )

  server.get(
    '/unit/official/unemployment/records',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '本人官方失业待遇与发放记录查询（只读）' }),
    },
    async (_request, reply) => {
      const result = await fetchHrssUnemploymentRecords()
      reply.send(success(result))
    },
  )

  server.get(
    '/unit/official/unemployment/progress',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '本人人社个人办件进度查询（只读）' }),
    },
    async (_request, reply) => {
      const result = await fetchHrssPersonalCaseHistory('失业')
      reply.send(success(result))
    },
  )

  server.get(
    '/unit/official/unemployment/catalog',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '官方失业待遇事项可用状态同步（只读）' }),
    },
    async (_request, reply) => {
      const result = await fetchHrssUnemploymentCatalog()
      reply.send(success(result))
    },
  )

  server.get(
    '/unit/official/unemployment/automation/status',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '失业待遇一键巡检总控状态（只读）' }),
    },
    async (_request, reply) => {
      const result = await runHrssUnemploymentAutomationStatus()
      reply.send(success(result))
    },
  )

  server.get(
    '/unit/official/unemployment/monitor',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '失业待遇后台巡检快照与变更事件（只读）' }),
    },
    async (_request, reply) => {
      reply.send(success(unemploymentMonitorSnapshot()))
    },
  )

  server.post(
    '/unit/official/jobs',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '建立单位社保代办任务' }),
    },
    async (request, reply) => {
      const parsed = officialJobBodySchema.safeParse(request.body ?? {})
      if (!parsed.success) {
        reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '代办任务参数不完整', 'INVALID_JOB'))
        return
      }
      try {
        const job = await ensureOfficialJob(
          parsed.data.periodMonth,
          parsed.data.jobType,
          userIdOf(request),
          {
            employeeId: parsed.data.employeeId ?? null,
            profileId: parsed.data.profileId ?? null,
            stopReason: parsed.data.stopReason ?? null,
            stopNote: parsed.data.stopNote ?? null,
            stopDate: parsed.data.stopDate ?? null,
            confirmed: parsed.data.confirmed === true,
          },
        )
        reply.status(201).send(success({ job }))
      } catch (err) {
        const code = (err as { code?: string } | null)?.code
        if (code === 'PROFILE_FORBIDDEN') {
          reply.status(403).send(error(403, (err as Error).message, code))
          return
        }
        if (code === 'JOB_ALREADY_SUCCEEDED' || code === 'JOB_RUNNING') {
          reply.status(409).send(error(409, (err as Error).message, code))
          return
        }
        if (
          code &&
          (code.startsWith('EMPLOYEE_') ||
            code.startsWith('PROFILE_') ||
            code.startsWith('STOP_'))
        ) {
          reply.status(400).send(error(400, (err as Error).message, code))
          return
        }
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/jobs/:id/run',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '执行单位社保代办任务' }),
    },
    async (request, reply) => {
      const parsed = z.object({ id: z.string().uuid() }).safeParse(request.params)
      if (!parsed.success) {
        reply.status(400).send(error(400, '代办任务编号不正确', 'INVALID_JOB_ID'))
        return
      }
      const runBody = z.object({ confirmed: z.boolean().optional() }).safeParse(request.body ?? {})
      try {
        const result = await runOfficialJob(parsed.data.id, userIdOf(request), {
          confirmed: runBody.success && runBody.data.confirmed === true,
        })
        if (result.status === 'succeeded') {
          reply.send(success(result))
          return
        }
        // 业务受阻(未校准/未登录/执行失败)按 409 返回,页面据此给出可操作提示
        reply.status(409).send(error(409, result.message ?? '代办未完成', result.status.toUpperCase()))
      } catch (err) {
        const code = (err as { code?: string } | null)?.code
        if (code === 'PROFILE_FORBIDDEN') {
          reply.status(403).send(error(403, (err as Error).message, code))
          return
        }
        if (
          code &&
          (code === 'JOB_ALREADY_SUCCEEDED' ||
            code === 'JOB_RUNNING' ||
            code === 'PROFILE_ALREADY_STOPPED' ||
            code === 'PROFILE_NOT_ENROLLED' ||
            code === 'PROFILE_INSURED_TYPE_MISMATCH' ||
            code.startsWith('STOP_'))
        ) {
          reply.status(409).send(error(409, (err as Error).message, code))
          return
        }
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/jobs/:id/preflight',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '在官方页面预检代办步骤并停在提交前' }),
    },
    async (request, reply) => {
      const parsed = z.object({ id: z.string().uuid() }).safeParse(request.params)
      if (!parsed.success) {
        reply.status(400).send(error(400, '代办任务编号不正确', 'INVALID_JOB_ID'))
        return
      }
      try {
        reply.send(success(await preflightOfficialJob(parsed.data.id, userIdOf(request))))
      } catch (err) {
        const code = (err as { code?: string } | null)?.code
        if (code === 'PROFILE_FORBIDDEN') {
          reply.status(403).send(error(403, (err as Error).message, code))
          return
        }
        if (
          code &&
          (code === 'SESSION_MISSING' ||
            code === 'PREFLIGHT_FAILED' ||
            code === 'JOB_RUNNING' ||
            code === 'JOB_ALREADY_SUCCEEDED' ||
            code.startsWith('STOP_') ||
            code.startsWith('INVALID_'))
        ) {
          reply.status(409).send(error(409, (err as Error).message, code))
          return
        }
        return sendErr(err, reply)
      }
    },
  )

  // 提交后回查官方办理结果:审核通过/审核中/退回原因并回写个人台账、补抓结果页留痕
  server.post(
    '/unit/official/jobs/:id/refresh',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '回查官方办件审核结果' }),
    },
    async (request, reply) => {
      const parsed = z.object({ id: z.string().uuid() }).safeParse(request.params)
      if (!parsed.success) {
        reply.status(400).send(error(400, '代办任务编号不正确', 'INVALID_JOB_ID'))
        return
      }
      try {
        reply.send(success(await refreshOfficialJobResult(parsed.data.id, userIdOf(request))))
      } catch (err) {
        const code = (err as { code?: string } | null)?.code
        if (code === 'PROFILE_FORBIDDEN') {
          reply.status(403).send(error(403, (err as Error).message, code))
          return
        }
        if (
          code &&
          (code === 'OFFICIAL_NOT_LOGGED_IN' ||
            code === 'JOB_RUNNING' ||
            code === 'JOB_NOT_SUBMITTED' ||
            code === 'SESSION_MISSING')
        ) {
          reply.status(409).send(error(409, (err as Error).message, code))
          return
        }
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/stops/run-all',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '一键办理全部应停险种' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({
          periodMonth: monthSchema,
          profileId: z.string().uuid().optional(),
          employeeId: z.string().uuid().optional(),
          stopDate: z
            .string()
            .trim()
            .regex(/^\d{4}-\d{2}-\d{2}$/, '停保日期格式必须是 YYYY-MM-DD')
            .optional(),
          items: z
            .array(
              z.object({
                jobType: z.string().trim().min(1).max(30),
                stopReason: z.string().trim().max(200).optional().nullable(),
                stopNote: z.string().trim().max(200).optional().nullable(),
              }),
            )
            .max(6)
            .optional(),
          confirmed: z.boolean().optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '一键停保参数不完整', 'INVALID_BATCH'))
        return
      }
      try {
        const result = await runOfficialStopBatch(
          parsed.data.periodMonth,
          userIdOf(request),
          parsed.data,
        )
        reply.send(success(result))
      } catch (err) {
        const code = (err as { code?: string } | null)?.code
        if (code === 'PROFILE_FORBIDDEN') {
          reply.status(403).send(error(403, (err as Error).message, code))
          return
        }
        if (
          code &&
          (code.startsWith('JOB_') ||
            code.startsWith('PROFILE_') ||
            code.startsWith('STOP_') ||
            code.startsWith('EMPLOYEE_'))
        ) {
          reply.status(409).send(error(409, (err as Error).message, code))
          return
        }
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/official/jobs/:id/material',
    {
      bodyLimit: MEDIA_FILE_UPLOAD_BODY_LIMIT,
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '上传停保官方要求使用的参保材料' }),
    },
    async (request, reply) => {
      const parsed = z.object({ id: z.string().uuid() }).safeParse(request.params)
      if (!parsed.success) {
        reply.status(400).send(error(400, '代办任务编号不正确', 'INVALID_JOB_ID'))
        return
      }
      try {
        const upload = await request.file()
        if (!upload) {
          reply.status(400).send(error(400, '请选择要上传的参保材料', 'MATERIAL_EMPTY'))
          return
        }
        const buffer = await upload.toBuffer()
        const saved = await addOfficialJobMaterial(parsed.data.id, userIdOf(request), {
          filename: upload.filename,
          mimeType: upload.mimetype,
          buffer,
        })
        reply.status(201).send(success({ material: saved }))
      } catch (err) {
        const code = (err as { code?: string } | null)?.code
        if (code === 'PROFILE_FORBIDDEN') {
          reply.status(403).send(error(403, (err as Error).message, code))
          return
        }
        if (
          code &&
          (code.startsWith('MATERIAL_') || code === 'JOB_RUNNING' || code === 'JOB_ALREADY_SUCCEEDED')
        ) {
          reply.status(409).send(error(409, (err as Error).message, code))
          return
        }
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/official/scripts/:jobType',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '读取代办步骤脚本' }),
    },
    async (request, reply) => {
      const raw = (request.params as { jobType?: string }).jobType
      if (!isOfficialJobType(raw)) {
        reply.status(400).send(error(400, '代办类型不正确', 'INVALID_JOB_TYPE'))
        return
      }
      try {
        reply.send(success({ jobType: raw, script: await loadOfficialScript(raw) }))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.put(
    '/unit/official/scripts/:jobType',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '校准并保存代办步骤脚本' }),
    },
    async (request, reply) => {
      const raw = (request.params as { jobType?: string }).jobType
      if (!isOfficialJobType(raw)) {
        reply.status(400).send(error(400, '代办类型不正确', 'INVALID_JOB_TYPE'))
        return
      }
      const parsed = z
        .object({
          steps: z.array(z.record(z.string(), z.unknown())).min(1).max(80),
          note: z.string().trim().max(500).optional().nullable(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '步骤脚本不完整', 'INVALID_STEPS'))
        return
      }
      try {
        reply.send(
          success(
            await saveOfficialScript({
              jobType: raw,
              steps: parsed.data.steps,
              operatorId: userIdOf(request),
              note: parsed.data.note ?? null,
            }),
          ),
        )
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('步骤脚本')) {
          reply.status(400).send(error(400, err.message, 'INVALID_STEPS'))
          return
        }
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/official/jobs/:id/evidence',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '下载官方完税/缴费证明原件' }),
    },
    async (request, reply) => {
      const parsed = z.object({ id: z.string().uuid() }).safeParse(request.params)
      if (!parsed.success) {
        reply.status(400).send(error(400, '代办任务编号不正确', 'INVALID_JOB_ID'))
        return
      }
      try {
        const file = await readOfficialEvidence(parsed.data.id)
        reply
          .header('Content-Type', file.mime)
          .header(
            'Content-Disposition',
            `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
          )
          .header('X-Evidence-Sha256', file.sha256)
          .send(file.bytes)
      } catch (err) {
        // 按服务层抛出的稳定错误码判档（门 204：不在路由层拿 message 文本自判归因）
        if (err instanceof Error && (err as Error & { code?: string }).code === EVIDENCE_NOT_FOUND_CODE) {
          reply.status(404).send(error(404, err.message, 'EVIDENCE_NOT_FOUND'))
          return
        }
        return sendErr(err, reply)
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
          return sendErr(err, reply)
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

  // A0. 自动获取参保档案：从当前登录人已审核通过的实名认证信息带出姓名/身份证号/手机号。
  // 用户不再手抄身份证；已有档案只刷新实名三要素，保留其参保类型、缴费基数等业务字段。
  const autoFillProfileSchema = z
    .object({
      insuredType: z.enum(['unit', 'flexible', 'resident']).optional(),
      regionName: z.string().trim().min(1).max(100).optional(),
    })
    .optional()

  server.post(
    '/profile/auto-fill',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '从实名认证信息自动获取参保档案' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const parsed = autoFillProfileSchema.safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误', 'VALIDATION_FAILED'))
        return
      }
      const [auth] = await db
        .select()
        .from(userAuthInfo)
        .where(eq(userAuthInfo.userUuid, userId))
        .limit(1)
      if (!auth || auth.authStatus !== 'approved') {
        reply
          .status(400)
          .send(error(400, '账户尚未完成实名认证，无法自动获取参保人信息', 'REALNAME_NOT_VERIFIED'))
        return
      }
      let idCard = ''
      try {
        idCard = auth.idCard ? decryptField(auth.idCard).trim() : ''
      } catch {
        reply.status(500).send(error(500, '实名认证身份证号解密失败，请重新完成实名认证', 'REALNAME_DECRYPT_FAILED'))
        return
      }
      const insuredName = (auth.realName ?? '').trim()
      if (!insuredName || !idCard) {
        reply.status(400).send(error(400, '实名认证信息缺少姓名或身份证号', 'REALNAME_INCOMPLETE'))
        return
      }
      if (!/^(\d{15}|\d{17}[\dXx])$/.test(idCard)) {
        reply.status(400).send(error(400, '实名认证身份证号格式异常，请重新完成实名认证', 'REALNAME_IDCARD_INVALID'))
        return
      }
      const [user] = await db
        .select({ phone: users.phone })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1)
      const plainPhone = (raw: string | null | undefined) => {
        if (!raw) return ''
        let value = raw.trim()
        try {
          value = decryptCredential(value).trim()
        } catch {
          if (value.startsWith('enc:v1:')) return ''
        }
        return /^1\d{10}$/.test(value) ? value : /^[0-9+\-\s]{7,20}$/.test(value) ? value : ''
      }
      const insuredPhone = plainPhone(auth.phone) || plainPhone(user?.phone)
      const [existing] = await db
        .select()
        .from(socialInsuranceProfile)
        .where(eq(socialInsuranceProfile.userId, userId))
        .limit(1)
      try {
        const changed: Partial<typeof socialInsuranceProfile.$inferInsert> = {}
        if (existing?.insuredName !== insuredName) changed.insuredName = insuredName
        if (existing?.insuredIdCard !== idCard) changed.insuredIdCard = idCard
        if (existing?.insuredPhone !== insuredPhone) changed.insuredPhone = insuredPhone
        const [row] = existing
          ? Object.keys(changed).length > 0
            ? await db
                .update(socialInsuranceProfile)
                .set({ ...changed, updatedAt: new Date() })
                .where(eq(socialInsuranceProfile.id, existing.id))
                .returning()
            : [existing]
          : await db
              .insert(socialInsuranceProfile)
              .values({
                userId,
                insuredName,
                insuredIdCard: idCard,
                insuredPhone,
                insuredType: parsed.data?.insuredType ?? 'flexible',
                regionName: parsed.data?.regionName ?? '长春市',
                pensionStatus: 'active',
                medicalStatus: 'active',
                payDay: 15,
                enabled: true,
              })
              .returning()
        reply.send(success({ profile: row, source: '实名认证信息', filled: ['insuredName', 'insuredIdCard', 'insuredPhone'] }))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  // A1. 自动从已登录的官方个人网厅同步参保信息(只读已打开的页面文本,不填表、不提交)。
  server.post(
    '/profile/sync-official',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '从官方个人网厅同步参保信息' }),
    },
    async (_request, reply) => {
      const userId = userIdOf(_request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      try {
        const [existing] = await db
          .select()
          .from(socialInsuranceProfile)
          .where(eq(socialInsuranceProfile.userId, userId))
          .limit(1)
        if (!existing) {
          reply
            .status(400)
            .send(error(400, '还没有参保档案，请先自动获取实名认证信息', 'PROFILE_MISSING'))
          return
        }
        const sync = await readOfficialProfileHints()
        if (!sync.loggedIn) {
          reply.status(400).send(error(400, sync.message, 'OFFICIAL_NOT_LOGGED_IN'))
          return
        }
        const hints = sync.hints
        const changed: Partial<typeof socialInsuranceProfile.$inferInsert> = {}
        const applied: string[] = []
        if (hints.insuredName && !existing.insuredName.trim()) {
          changed.insuredName = hints.insuredName
          applied.push('姓名')
        }
        if (hints.insuredIdCard && !existing.insuredIdCard.trim()) {
          changed.insuredIdCard = hints.insuredIdCard
          applied.push('身份证号')
        }
        if (hints.insuredPhone && !existing.insuredPhone.trim()) {
          changed.insuredPhone = hints.insuredPhone
          applied.push('手机号')
        }
        if (hints.insuredType && hints.insuredType !== existing.insuredType) {
          changed.insuredType = hints.insuredType
          applied.push('参保类型')
        }
        if (hints.regionName && hints.regionName !== existing.regionName) {
          changed.regionName = hints.regionName
          applied.push('参保地')
        }
        if (hints.pensionStatus && hints.pensionStatus !== existing.pensionStatus) {
          changed.pensionStatus = hints.pensionStatus
          applied.push('养老参保状态')
        }
        if (hints.medicalStatus && hints.medicalStatus !== existing.medicalStatus) {
          changed.medicalStatus = hints.medicalStatus
          applied.push('医疗参保状态')
        }
        if (hints.pensionBase && hints.pensionBase !== existing.pensionBase) {
          changed.pensionBase = hints.pensionBase
          applied.push('养老基数')
        }
        if (hints.medicalBase && hints.medicalBase !== existing.medicalBase) {
          changed.medicalBase = hints.medicalBase
          applied.push('医疗基数')
        }
        if (hints.startMonth && hints.startMonth !== existing.startMonth) {
          changed.startMonth = hints.startMonth
          applied.push('起缴月份')
        }
        const source = sync.sources.join('、')
        if (applied.length === 0) {
          reply.send(
            success({
              profile: existing,
              applied,
              detectedFields: hints.detectedFields,
              source,
              message: sync.message,
            }),
          )
          return
        }
        const [row] = await db
          .update(socialInsuranceProfile)
          .set({ ...changed, updatedAt: new Date() })
          .where(eq(socialInsuranceProfile.id, existing.id))
          .returning()
        reply.send(
          success({
            profile: row,
            applied,
            detectedFields: hints.detectedFields,
            source,
            message: `已从${source || '官方个人网厅'}自动同步：${applied.join('、')}`,
          }),
        )
      } catch (err) {
        return sendErr(err, reply)
      }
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
            insuredIdCard: d.insuredIdCard ?? '',
            insuredPhone: d.insuredPhone ?? '',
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
              insuredIdCard: d.insuredIdCard ?? '',
              insuredPhone: d.insuredPhone ?? '',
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
        return sendErr(err, reply)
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
        return sendErr(err, reply)
      }
    },
  )

  // B1. 自动从已登录的官方个人网厅读取缴费记录与欠费信息并回写月度台账(只读页面,不申报不代缴)
  server.post(
    '/payments/sync-official',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '从官方个人网厅自动同步缴费与欠费记录' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const [profile] = await db
        .select()
        .from(socialInsuranceProfile)
        .where(eq(socialInsuranceProfile.userId, userId))
        .limit(1)
      if (!profile) {
        reply.status(400).send(error(400, '还没有参保档案，请先自动获取实名认证信息', 'PROFILE_MISSING'))
        return
      }
      try {
        const result = await syncOfficialPaymentLedger(userId, profile.id)
        if (!result.loggedIn) {
          reply.status(400).send(error(400, result.message, 'OFFICIAL_NOT_LOGGED_IN'))
          return
        }
        reply.send(success(result))
      } catch (err) {
        const code = (err as { code?: string } | null)?.code
        if (code === 'PROFILE_NOT_FOUND') {
          reply.status(404).send(error(404, (err as Error).message, code))
          return
        }
        return sendErr(err, reply)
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
      const arrears = profile ? await listOfficialArrearsForProfile(profile.id) : []
      const hasMedicalArrears = arrears.some(
        (item) => item.insurance === 'medical' || item.insurance === 'both',
      )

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
          arrears,
          hasArrears: arrears.length > 0,
          hasMedicalArrears,
          payments,
          unitRate,
        }),
      )
    },
  )

  /* ── 单位社保业务台(2026-12-14) ─────────────────────────────
   * 对标官方「社保费管理客户端」的七大模块:职工参保信息、缴费工资申报、
   * 社保费申报、费款缴纳、证明打印、三方协议、查询统计。
   * 真实提交仍走官方渠道代办;这里负责业务数据、计算与台账。
   */

  const workbenchPeriodSchema = z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, '账期格式必须是 YYYY-MM')

  const employeeBodySchema = z.object({
    unitNo: z.string().trim().max(40).optional(),
    employeeNo: z.string().trim().max(40).optional(),
    name: z.string().trim().min(1, '请填写姓名').max(60),
    idCard: z.string().trim().max(32).optional(),
    phone: z.string().trim().max(20).optional(),
    groupName: z.string().trim().max(40).optional(),
    socialOrg: z.string().trim().max(80).optional(),
    insuranceTypes: z.array(z.string().trim().max(20)).max(10).optional(),
    status: z.enum(['active', 'stopped']).optional(),
    joinedMonth: z.string().trim().max(7).optional().nullable(),
    leftMonth: z.string().trim().max(7).optional().nullable(),
    wageBase: z.coerce.number().min(0).max(99999999.99).optional(),
    wageEffectiveMonth: z.string().trim().max(7).optional().nullable(),
    note: z.string().trim().max(500).optional().nullable(),
  })

  server.get(
    '/unit/workbench/overview',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '业务台概览' }),
    },
    async (request, reply) => {
      const parsed = z.object({ period: workbenchPeriodSchema.optional() }).safeParse(request.query ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '账期格式必须是 YYYY-MM', 'INVALID_PERIOD'))
        return
      }
      const now = new Date(Date.now() + 8 * 60 * 60 * 1000)
      const period = parsed.data.period ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
      try {
        reply.send(success(await workbenchOverview(period)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/employees',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '职工参保档案列表' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({
          q: z.string().trim().max(60).optional(),
          status: z.enum(['active', 'stopped']).optional(),
          group: z.string().trim().max(40).optional(),
        })
        .safeParse(request.query ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '查询条件不合法', 'INVALID_QUERY'))
        return
      }
      try {
        reply.send(success(await listEmployees(parsed.data)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/employees/export',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '导出职工参保档案' }),
    },
    async (_request, reply) => {
      try {
        const text = await exportEmployees()
        reply
          .header('Content-Type', 'text/tab-separated-values; charset=utf-8')
          .header(
            'Content-Disposition',
            `attachment; filename*=UTF-8''${encodeURIComponent('职工参保档案.tsv')}`,
          )
          .send(text)
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/employees',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '新增职工参保档案' }),
    },
    async (request, reply) => {
      const parsed = employeeBodySchema.safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        const row = await createEmployee(parsed.data, userIdOf(request))
        reply.send(success(row))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/employees/import',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '批量导入职工参保档案' }),
    },
    async (request, reply) => {
      const parsed = z.object({ rows: z.array(employeeBodySchema).min(1).max(1000) }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '导入数据格式不合法', 'INVALID_BODY'))
        return
      }
      try {
        const result = await importEmployees(parsed.data.rows, userIdOf(request))
        reply.send(success(result))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.put(
    '/unit/workbench/employees/:id',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '修改职工参保档案' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = employeeBodySchema.partial().safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await updateEmployee(id, parsed.data, userIdOf(request))))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/employees/:id/stop',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '停止缴费' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z
        .object({ leftMonth: z.string().trim().max(7).optional().nullable() })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await stopEmployee(id, parsed.data.leftMonth ?? null)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.delete(
    '/unit/workbench/employees',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '批量删除职工档案' }),
    },
    async (request, reply) => {
      const parsed = z.object({ ids: z.array(z.string().uuid()).min(1).max(500) }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await removeEmployees(parsed.data.ids)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/wage-declarations',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '缴费工资申报单列表' }),
    },
    async (request, reply) => {
      const parsed = z.object({ period: workbenchPeriodSchema.optional() }).safeParse(request.query ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '账期格式必须是 YYYY-MM', 'INVALID_PERIOD'))
        return
      }
      try {
        reply.send(success(await listWageDeclarations(parsed.data.period)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/wage-declarations',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '生成缴费工资申报单' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({
          periodMonth: workbenchPeriodSchema,
          kind: z.enum(['annual', 'adjust', 'monthly']).default('annual'),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await createWageDeclaration({ ...parsed.data, operatorId: userIdOf(request) })))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/wage-declarations/:id',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '缴费工资申报单详情' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      try {
        reply.send(success(await getWageDeclaration(id)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.put(
    '/unit/workbench/wage-items/:id',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '修改工资申报明细' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z.object({ wageBase: z.coerce.number().min(0).max(99999999.99) }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '缴费工资不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await updateWageItem(id, String(parsed.data.wageBase))))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.delete(
    '/unit/workbench/wage-items/:id',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '移除工资申报明细' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      try {
        reply.send(success(await deleteWageItem(id)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/wage-declarations/:id/submit',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记工资申报官方受理编号' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z.object({ officialRef: z.string().trim().min(1).max(120) }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '请填写官方受理编号', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await submitWageDeclaration(id, parsed.data.officialRef)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/declarations',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '社保费申报单列表' }),
    },
    async (request, reply) => {
      const parsed = z.object({ period: workbenchPeriodSchema.optional() }).safeParse(request.query ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '账期格式必须是 YYYY-MM', 'INVALID_PERIOD'))
        return
      }
      try {
        reply.send(success(await listDeclarations(parsed.data.period)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/declarations/refresh',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '按属期重算应缴' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({ periodMonth: workbenchPeriodSchema, kind: z.enum(['daily', 'special']).default('daily') })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await refreshDeclaration({ ...parsed.data, operatorId: userIdOf(request) })))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/declarations/:id/submit',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记申报官方受理编号' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z.object({ officialRef: z.string().trim().min(1).max(120) }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '请填写官方受理编号', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await markDeclarationSubmitted(id, parsed.data.officialRef)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/declarations/:id/void',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '作废申报单' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z.object({ reason: z.string().trim().max(300).optional() }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await voidDeclaration(id, parsed.data.reason ?? '')))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/payments',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '缴款单列表' }),
    },
    async (request, reply) => {
      const parsed = z.object({ period: workbenchPeriodSchema.optional() }).safeParse(request.query ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '账期格式必须是 YYYY-MM', 'INVALID_PERIOD'))
        return
      }
      try {
        reply.send(success(await listPaymentOrders(parsed.data.period)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/payments',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '发起缴款' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({ declarationId: z.string().uuid(), method: z.enum(['agreement', 'bank']).default('agreement') })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await createPaymentOrder({ ...parsed.data, operatorId: userIdOf(request) })))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/payments/:id/complete',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记缴款结果' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z
        .object({
          serialNo: z.string().trim().min(1).max(120),
          amount: z.coerce.number().min(0).max(99999999.99).optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '请填写缴款流水号', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(
          success(
            await completePaymentOrder(id, {
              serialNo: parsed.data.serialNo,
              amount: parsed.data.amount == null ? undefined : String(parsed.data.amount),
            }),
          ),
        )
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/payments/:id/fail',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记缴款失败' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z.object({ message: z.string().trim().max(300).optional() }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await failPaymentOrder(id, parsed.data.message ?? '')))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/payments/:id/bank-voucher',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记银行端凭证打印' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      try {
        reply.send(success(await recordBankVoucher(id)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/bank-vouchers',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '银行端凭证打印记录' }),
    },
    async (_request, reply) => {
      try {
        reply.send(success(await listBankVouchers()))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/bank-vouchers/:id/void',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '作废未缴费的银行端凭证' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z.object({ reason: z.string().trim().max(300).optional() }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await voidBankVoucher(id, parsed.data.reason ?? '')))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/certificates',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '证明与缴费记录归档' }),
    },
    async (request, reply) => {
      const parsed = z.object({ period: workbenchPeriodSchema.optional() }).safeParse(request.query ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '账期格式必须是 YYYY-MM', 'INVALID_PERIOD'))
        return
      }
      try {
        reply.send(success(await listCertificates(parsed.data.period)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/certificates',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记证明归档' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({
          periodMonth: z.string().trim().max(7).optional().nullable(),
          kind: z.enum(['tax_proof', 'unit_records', 'employee_records', 'insurance_proof']).default('tax_proof'),
          source: z.enum(['official', 'ledger']).default('official'),
          employeeId: z.string().uuid().optional().nullable(),
          employeeName: z.string().trim().max(60).optional().nullable(),
          filePath: z.string().trim().max(1000).optional().nullable(),
          sha256: z.string().trim().max(64).optional().nullable(),
          sourceUrl: z.string().trim().max(1000).optional().nullable(),
          note: z.string().trim().max(500).optional().nullable(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await registerCertificate({ ...parsed.data, operatorId: userIdOf(request) })))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.get(
    '/unit/workbench/agreements',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '三方协议列表' }),
    },
    async (_request, reply) => {
      try {
        reply.send(success(await listAgreements()))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.post(
    '/unit/workbench/agreements',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记三方协议' }),
    },
    async (request, reply) => {
      const parsed = z
        .object({
          unitNo: z.string().trim().max(40).optional(),
          bankName: z.string().trim().min(1, '请填写开户银行').max(80),
          accountName: z.string().trim().max(80).optional(),
          accountNo: z.string().trim().max(64).optional(),
          taxOrg: z.string().trim().max(80).optional(),
          signedAt: z.string().trim().max(10).optional().nullable(),
          note: z.string().trim().max(500).optional().nullable(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await createAgreement(parsed.data, userIdOf(request))))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )

  server.put(
    '/unit/workbench/agreements/:id/status',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '更新三方协议状态' }),
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const parsed = z.object({ status: z.enum(['pending', 'active', 'invalid']) }).safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
        return
      }
      try {
        reply.send(success(await setAgreementStatus(id, parsed.data.status)))
      } catch (err) {
        return sendErr(err, reply)
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
