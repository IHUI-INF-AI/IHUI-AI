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

const MANAGE = 'hr:payroll:manage'
const TAX_BUREAU_URL = 'https://etax.chinatax.gov.cn/'
// 本机默认安装路径,可用环境变量覆盖,避免换机器后写死失效
const CLIENT_EXE =
  process.env.SHEBAO_CLIENT_EXE || 'D:\\电脑软件\\EPPortal_SB1.0\\EPEvenue_SB.exe'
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

const receiptSchema = z.object({
  month: monthSchema,
  receiptNo: z.string().trim().min(1, '请填写申报回执编号').max(100),
  declaredAt: dateSchema.optional(),
  pensionAmount: moneySchema.optional(),
  medicalAmount: moneySchema.optional(),
  totalAmount: moneySchema.optional(),
  status: z.enum(['pending', 'paid']).optional(),
  note: z.string().max(500).nullable().optional(),
})

type DeclarationItem = {
  key: string
  label: string
  base: string
  employerRate: string | null
  personalRate: string | null
  employerAmount: string
  personalAmount: string
}

function todayText(): string {
  return new Date().toISOString().slice(0, 10)
}

function amountOf(base: number, rate: string | null): string {
  if (rate === null) return '0.00'
  const n = Number(rate)
  if (!Number.isFinite(n)) return '0.00'
  return (base * n).toFixed(2)
}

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
      const installed = existsSync(CLIENT_EXE)
      const launchable = installed && CLIENT_LAUNCH_ENABLED
      reply.send(
        success({
          taxBureauUrl: TAX_BUREAU_URL,
          client: {
            installed,
            path: CLIENT_EXE,
            launchable,
            reason: launchable
              ? null
              : installed
                ? '本机反黑引擎与系统内核不兼容，已停用客户端启动，请改用电子税务局'
                : '本机未安装客户端，请改用电子税务局',
          },
          notes: [
            '电子税务局是主路径,申报、缴费、证明开具都在里面',
            '社保费管理客户端只做年度缴费工资申报和特殊业务兜底',
            '客户端首次使用必须选“吉林省”,选错不可修改',
          ],
        }),
      )
    },
  )

  // 0.1 申报助手:按参保档案和当年费率生成待申报数据,不代提交、不伪造回执
  server.get(
    '/declaration-draft',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '生成某月社保待申报数据' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const q = request.query as { month?: string }
      const now = new Date()
      const fallbackMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
      const month = q.month && /^\d{4}-\d{2}$/.test(q.month) ? q.month : fallbackMonth

      const [profile] = await db
        .select()
        .from(socialInsuranceProfile)
        .where(eq(socialInsuranceProfile.userId, userId))
        .limit(1)

      if (!profile) {
        reply.send(
          success({
            month,
            insuredType: null,
            ready: false,
            blockers: ['请先保存参保档案'],
            items: [] as DeclarationItem[],
            totals: { employer: '0.00', personal: '0.00', total: '0.00' },
            payment: null,
          }),
        )
        return
      }

      const [payment] = await db
        .select()
        .from(socialInsurancePayment)
        .where(
          and(
            eq(socialInsurancePayment.profileId, profile.id),
            eq(socialInsurancePayment.periodMonth, month),
          ),
        )
        .limit(1)

      const blockers: string[] = []
      const items: DeclarationItem[] = []

      if (profile.insuredType !== 'unit') {
        const pension = Number(profile.monthlyPension ?? 0)
        const medical = Number(profile.monthlyMedical ?? 0)
        if (!(pension > 0)) blockers.push('请先在参保档案填写每月养老实缴金额')
        if (!(medical > 0)) blockers.push('请先在参保档案填写每月医疗实缴金额')
        items.push(
          {
            key: 'pension',
            label: '职工养老',
            base: '—',
            employerRate: null,
            personalRate: null,
            employerAmount: '0.00',
            personalAmount: pension.toFixed(2),
          },
          {
            key: 'medical',
            label: '职工医疗',
            base: '—',
            employerRate: null,
            personalRate: null,
            employerAmount: '0.00',
            personalAmount: medical.toFixed(2),
          },
        )
      } else {
        const year = month.slice(0, 4)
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

        if (!rate) {
          blockers.push(`${profile.regionName} ${year} 年单位费率尚未配置`)
        } else {
          blockers.push(...validateInsuranceConfig(rate))
          const pensionBase = Number(profile.pensionBase ?? 0)
          const medicalBase = Number(profile.medicalBase ?? 0)
          if (!(pensionBase > 0)) blockers.push('请先在参保档案填写养老缴费基数')
          if (!(medicalBase > 0)) blockers.push('请先在参保档案填写医疗缴费基数')

          const min = rate.insuranceBaseMin === null ? null : Number(rate.insuranceBaseMin)
          const max = rate.insuranceBaseMax === null ? null : Number(rate.insuranceBaseMax)
          for (const [label, base] of [
            ['养老', pensionBase],
            ['医疗', medicalBase],
          ] as const) {
            if (base > 0 && min !== null && max !== null && (base < min || base > max)) {
              blockers.push(`${label}基数 ${base} 不在 ${min}~${max} 区间,请按实际工资核对`)
            }
          }

          const defs: Array<{
            key: string
            label: string
            base: number
            employerRate: string | null
            personalRate: string | null
          }> = [
            {
              key: 'pension',
              label: '职工养老',
              base: pensionBase,
              employerRate: rate.pensionEmployer,
              personalRate: rate.pensionPersonal,
            },
            {
              key: 'medical',
              label: '职工医疗',
              base: medicalBase,
              employerRate: rate.medicalEmployer,
              personalRate: rate.medicalPersonal,
            },
            {
              key: 'unemployment',
              label: '失业保险',
              base: pensionBase,
              employerRate: rate.unemploymentEmployer,
              personalRate: rate.unemploymentPersonal,
            },
            {
              key: 'injury',
              label: '工伤保险',
              base: pensionBase,
              employerRate: rate.injuryEmployer,
              personalRate: null,
            },
          ]

          for (const d of defs) {
            if (!(d.base > 0)) continue
            if (d.employerRate === null && d.personalRate === null) {
              blockers.push(`${d.label}费率未配置`)
              continue
            }
            items.push({
              key: d.key,
              label: d.label,
              base: d.base.toFixed(2),
              employerRate: d.employerRate,
              personalRate: d.personalRate,
              employerAmount: amountOf(d.base, d.employerRate),
              personalAmount: amountOf(d.base, d.personalRate),
            })
          }
        }
      }

      const employer = items.reduce((s, it) => s + Number(it.employerAmount), 0)
      const personal = items.reduce((s, it) => s + Number(it.personalAmount), 0)
      const uniqueBlockers = Array.from(new Set(blockers))
      reply.send(
        success({
          month,
          insuredType: profile.insuredType,
          ready: uniqueBlockers.length === 0 && items.length > 0,
          blockers: uniqueBlockers,
          items,
          totals: {
            employer: employer.toFixed(2),
            personal: personal.toFixed(2),
            total: (employer + personal).toFixed(2),
          },
          payment: payment ?? null,
        }),
      )
    },
  )

  // 0.2 回执登记:把电子税务局的申报回执号/金额写回台账,不代替申报
  server.post(
    '/declaration-receipt',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '登记社保申报回执并落账' }),
    },
    async (request, reply) => {
      const userId = userIdOf(request)
      if (!userId) {
        reply.status(401).send(error(401, '未登录', 'UNAUTHORIZED'))
        return
      }
      const parsed = receiptSchema.safeParse(request.body)
      if (!parsed.success) {
        reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '参数错误', 'VALIDATION_FAILED'))
        return
      }
      const d = parsed.data
      const [profile] = await db
        .select()
        .from(socialInsuranceProfile)
        .where(eq(socialInsuranceProfile.userId, userId))
        .limit(1)
      if (!profile) {
        reply.status(400).send(error(400, '请先保存参保档案', 'PROFILE_REQUIRED'))
        return
      }
      const pension = money(d.pensionAmount ?? profile.monthlyPension)
      const medical = money(d.medicalAmount ?? profile.monthlyMedical)
      const total = money(d.totalAmount ?? (Number(pension) + Number(medical)).toFixed(2))
      const status = d.status ?? 'pending'
      try {
        const [row] = await db
          .insert(socialInsurancePayment)
          .values({
            profileId: profile.id,
            periodMonth: d.month,
            pensionAmount: pension,
            medicalAmount: medical,
            totalAmount: total,
            status,
            paidAt: status === 'paid' ? (d.declaredAt ?? todayText()) : null,
            voucherNo: d.receiptNo,
            source: 'portal',
            note: d.note ?? null,
          })
          .onConflictDoUpdate({
            target: [socialInsurancePayment.profileId, socialInsurancePayment.periodMonth],
            set: {
              pensionAmount: pension,
              medicalAmount: medical,
              totalAmount: total,
              status,
              paidAt: status === 'paid' ? (d.declaredAt ?? todayText()) : null,
              voucherNo: d.receiptNo,
              source: 'portal',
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

  server.post(
    '/launch-client',
    {
      preHandler: requirePermission(MANAGE),
      schema: buildSchema({ tags: ['社保医保'], summary: '启动本机社保费管理客户端' }),
    },
    async (_request, reply) => {
      if (!existsSync(CLIENT_EXE)) {
        reply
          .status(404)
          .send(error(404, '本机未安装社保费管理客户端', 'CLIENT_NOT_INSTALLED'))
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
        const schtasks = join(
          process.env.SystemRoot || 'C:\\Windows',
          'System32',
          'schtasks.exe',
        )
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
