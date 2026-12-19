// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, desc, and, isNull, max, type SQL } from 'drizzle-orm'
import { db } from '../db/index.js'
import { appVersions } from '@ihui/database'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error, emptyToUndefined } from '../utils/response.js'

// =============================================================================
// Zod schemas
// =============================================================================

// `cli` 档于 2026-09-27 补入(G-243):该端在此之前没有 CLI 档 ⇒ 服务端下发的最低版本
// 对 CLI 结构上不可达（枚举就是可达面）。列名是 varchar(16),无需迁移即可写入。
const platformSchema = z.enum(['ios', 'android', 'web', 'harmony', 'cli'])

/**
 * store = 分发渠道(google_play / huawei / xiaomi / yingyongbao / honor / website …)。
 * 刻意**不做枚举校验**:渠道名单由商店侧决定且在变,硬枚举一落地就过期 ⇒ 新增渠道还得改代码。
 * 只钉两条:列宽 32、空串折成 undefined(等价于"不带 store")。
 */
const storeSchema = z.transform(emptyToUndefined).pipe(z.string().min(1).max(32).optional())

const listQuerySchema = z.object({
  platform: z.string().optional().transform(emptyToUndefined).pipe(platformSchema.optional()),
  store: storeSchema,
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const latestQuerySchema = z.object({
  platform: z.string().optional().transform(emptyToUndefined).pipe(platformSchema.optional()),
  store: storeSchema,
})

const checkUpdateSchema = z.object({
  platform: platformSchema,
  store: storeSchema,
  // 上报的是「客户端当前安装的版本」:历史装机包里可能有 1.28.6.2026120101 这种
  // 日期后缀脏号(2026-12-05 实见),这里**刻意不校验形态** —— 抬校验会把老客户端
  // 的检查更新请求打成 400,等于让旧包永远收不到更新。写侧(create/update)才拦。
  version: z.string().min(1).max(32),
  // 2026-12-09 真机降级事故:版本字符串会因构建漂移说谎(装机 1.30.1 却报 1.29.2),
  // versionCode 单调递增不会。客户端上报后服务端优先按 build 比较,挡掉"降级包当新版"。
  buildNumber: z.coerce.number().int().min(0).optional(),
})

function headerFirst(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw.split(',')[0]!.trim() : ''
}

/**
 * Android 下载统一走本服务的跳板 `/api/app-version/download/latest`(2026-12-17 立):
 * 1. 新客户端优先走 Gitee 32 路分片;分片失败回退单文件时,跳板对 `Range: bytes=0-0`
 *    立刻回 416,客户端立刻降级原生单流,而不是在 Gitee 单文件上白等 30s 探针;
 * 2. 存量 1.34.1 客户端(只会单 URL + 16 路 Range)同样被 416 立刻送进原生单流,
 *    再由 302 拿到 DB 登记的国内单文件直链(Gitee 单附件),不再把 16 路 Range 打进
 *    Cloudflare 隧道退化成 0.1MB/s + 524。
 * 只对 Android 改写;iOS/CLI 等保持原下发值不变。
 */
export function resolvePublicApiBase(headers: Record<string, unknown>): string {
  const explicit = String(process.env['IHUI_PUBLIC_API_URL'] ?? '')
    .trim()
    .replace(/\/+$/, '')
  if (explicit) return explicit
  const host = headerFirst(headers['x-forwarded-host']) || headerFirst(headers['host']) || 'api.aizhs.top'
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)
  const proto = headerFirst(headers['x-forwarded-proto']) || (isLocal ? 'http' : 'https')
  return `${proto}://${host}`.replace(/\/+$/, '')
}

export function toClientDownloadUrl(
  row: { platform?: string | null; store?: string | null; downloadUrl?: string | null } | null | undefined,
  headers: Record<string, unknown>,
): string | null {
  const raw = typeof row?.downloadUrl === 'string' ? row.downloadUrl.trim() : ''
  if (!raw) return null
  if (row?.platform !== 'android') return raw
  if (!/^https?:\/\//i.test(raw)) return raw
  if (raw.includes('/api/app-version/download/latest')) return raw
  const params = new URLSearchParams({ platform: 'android' })
  if (row.store) params.set('store', row.store)
  return `${resolvePublicApiBase(headers)}/api/app-version/download/latest?${params.toString()}`
}

/**
 * 对外版本号形态:两个点、三段、末位个位数(2026-12-05 机主定档)。
 * 反例:1.28.6.2026120101(四段带日期尾巴,手机更新卡显示一长串)、
 * 1.28.10(末位两位,按定档须进位成 1.29.0)。两者都曾真实出现。
 * 写侧硬拦:能呈现给用户的版本号只有这一种形态,任何发布腿都绕不过去。
 */
const VERSION_SHAPE_RE = /^\d+\.\d+\.\d$/
const VERSION_SHAPE_MSG =
  '版本号必须是两个点的三段形态且末位为个位数,如 1.28.6(禁止 1.28.6.2026120101 这类日期后缀)'

const createVersionSchema = z.object({
  version: z.string().min(1).max(32).regex(VERSION_SHAPE_RE, VERSION_SHAPE_MSG),
  platform: platformSchema,
  store: storeSchema,
  buildNumber: z.number().int().min(0),
  downloadUrl: z.string().max(512).optional(),
  forceUpdate: z.boolean().optional(),
  releaseNotes: z.string().max(5000).optional(),
  status: z.enum(['latest', 'history', 'disabled']).optional(),
})

const updateVersionSchema = z.object({
  version: z.string().min(1).max(32).regex(VERSION_SHAPE_RE, VERSION_SHAPE_MSG).optional(),
  store: storeSchema,
  buildNumber: z.number().int().min(0).optional(),
  downloadUrl: z.string().max(512).optional(),
  forceUpdate: z.boolean().optional(),
  releaseNotes: z.string().max(5000).optional(),
  status: z.enum(['latest', 'history', 'disabled']).optional(),
})

const idParamSchema = z.object({ id: z.uuid({ error: '无效的 ID' }) })

/**
 * 写侧降级的作用域:一条 latest 只挤掉"同 platform 同渠道"的那条。
 * store 缺省 ⇒ `store is null`,即加列前的那一格 ⇒ 现有发布腿(不带 store)行为逐字不变。
 * 读侧(/latest、/check-update)不带 store 时**不加任何 store 谓词**,同样与加列前同形。
 */
export function storeScopeCondition(store: string | undefined) {
  return store === undefined ? isNull(appVersions.store) : eq(appVersions.store, store)
}

// =============================================================================
// CLI 最低版本闸门（服务端下发，2026-09-27 G-243）
// =============================================================================
//
// 为什么在路由文件里而不是抽一个 service：这一档的真值来源只有「env / 配置文件 / 无」三态，
// 判据是一个不碰文件系统的纯函数（decideCliMinimumVersion），抽 service 只是把一次读取搬两个文件。
//
// 取值优先级（显式且可测）：**环境变量 > 配置文件 > 无配置（= 不拦）**。
// 三条设计约束（用户 2026-09-27 拍板「默认可远程改」时带来的判据，不是偏好）：
//   1. 配错一律降级成「不拦」并写明原因 —— 挡住全部用户比旧 CLI 跑新契约更坏；
//   2. 未配置与配错都返回同一个形状（minimumVersion:null ⇔ source:'none'），消费方不得按形状分支；
//   3. 结论为什么是这样必须随响应回来 —— 「放行」也要留痕，静默变短等于伪造完整性。
//
// 配置文件档的覆盖面如实登记：`deploy/docker/Dockerfile.api` 的最终镜像只 COPY
// `apps/api/dist` + `package.json` + `packages` + `node_modules`，**不含仓库根 `config/`**，
// 所以容器内该档恒不可达（⇒ 降级成「不拦」，不炸）。nssm/裸进程那台机器跑的是完整 checkout，
// 该档可达。要改这个边界请先动 Dockerfile 的 COPY 清单，不要在这里改用绝对路径。

/** 只接受 X.Y.Z 三段数字 —— 与 CLI 侧 `updater.ts#compareVersions` 的解析口径同形。 */
const MIN_VERSION_RE = /^\d+\.\d+\.\d+$/

/** 环境变量名与配置文件默认候选路径（IHUI_CLI_MIN_VERSION_FILE 可覆盖，见 candidateConfigPaths）。 */
export const CLI_MIN_VERSION_ENV = 'IHUI_CLI_MIN_VERSION'
export const CLI_MIN_VERSION_FILE_ENV = 'IHUI_CLI_MIN_VERSION_FILE'
export const CLI_MIN_VERSION_RELATIVE_PATH = join('config', 'cli-min-version.json')

export type CliMinVersionSource = 'env' | 'file' | 'none'

export interface CliMinVersionDecision {
  /** null = 服务端没有要求 ⇒ CLI 一律放行。 */
  minimumVersion: string | null
  source: CliMinVersionSource
  /** 真值出处 + 为什么是这个结论（人在终端能直接读）。 */
  reason: string
}

export interface CliMinVersionInputs {
  envValue: string | undefined
  /** 配置文件正文；null = 文件不存在（不是错误）。 */
  fileText: string | null
  /** 读文件本身失败（权限/IO）的说明；成功或不存在时为 null。 */
  fileError: string | null
  /** 仅用于把默认路径写进 reason，便于人核对。 */
  configPath: string
}

const JSON_PARSE_FAILED = Symbol('json-parse-failed')

function safeParseJson(text: string): unknown | typeof JSON_PARSE_FAILED {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return JSON_PARSE_FAILED
  }
}

/**
 * 纯判据：三态决策。不碰文件系统，所以优先级与降级路径都能被单测逐条钉住。
 */
export function decideCliMinVersion(input: CliMinVersionInputs): CliMinVersionDecision {
  const envRaw = typeof input.envValue === 'string' ? input.envValue.trim() : ''
  if (envRaw !== '') {
    if (MIN_VERSION_RE.test(envRaw)) {
      return {
        minimumVersion: envRaw,
        source: 'env',
        reason: `环境变量 ${CLI_MIN_VERSION_ENV}=${envRaw}（优先级高于配置文件 ${input.configPath}）`,
      }
    }
    return {
      minimumVersion: null,
      source: 'none',
      reason:
        `环境变量 ${CLI_MIN_VERSION_ENV}="${envRaw}" 不是 X.Y.Z 形态 ⇒ 按未配置处理（不拦）。` +
        `配错挡住全部用户比旧 CLI 跑新契约更坏，故此处降级而不报错`,
    }
  }

  if (input.fileError !== null) {
    return {
      minimumVersion: null,
      source: 'none',
      reason: `配置文件 ${input.configPath} 读取失败（${input.fileError}）⇒ 不拦`,
    }
  }

  if (input.fileText !== null) {
    const parsed: unknown = safeParseJson(input.fileText)
    if (parsed === JSON_PARSE_FAILED) {
      return {
        minimumVersion: null,
        source: 'none',
        reason: `配置文件 ${input.configPath} 不是合法 JSON ⇒ 不拦`,
      }
    }
    const field =
      parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>).minimumVersion
        : undefined
    if (typeof field !== 'string' || field.trim() === '') {
      return {
        minimumVersion: null,
        source: 'none',
        reason: `配置文件 ${input.configPath} 缺少字符串字段 minimumVersion ⇒ 不拦`,
      }
    }
    const value = field.trim()
    if (!MIN_VERSION_RE.test(value)) {
      return {
        minimumVersion: null,
        source: 'none',
        reason: `配置文件 ${input.configPath} 的 minimumVersion="${value}" 不是 X.Y.Z 形态 ⇒ 不拦`,
      }
    }
    return {
      minimumVersion: value,
      source: 'file',
      reason: `配置文件 ${input.configPath}（未设 ${CLI_MIN_VERSION_ENV}，故按第二优先级取文件）`,
    }
  }

  return {
    minimumVersion: null,
    source: 'none',
    reason: `未配置：环境变量 ${CLI_MIN_VERSION_ENV} 未设且 ${input.configPath} 不存在 ⇒ 不拦（默认档）`,
  }
}

/**
 * 配置文件候选路径：显式 env 覆盖 > cwd 相对 > cwd 上两级相对（仓库根）。
 * 两候选的写法照抄 `feature-center.ts` 的 DOCS_DIR（同一 cwd 假设在 dev/nssm/容器下不同）。
 */
export function candidateConfigPaths(cwd: string = process.cwd()): string[] {
  const override = process.env[CLI_MIN_VERSION_FILE_ENV]?.trim()
  if (override) return [override]
  return [
    join(cwd, CLI_MIN_VERSION_RELATIVE_PATH),
    join(cwd, '..', '..', CLI_MIN_VERSION_RELATIVE_PATH),
  ]
}

// =============================================================================
// 全平台最低版本闸门（2026-10-27 立）
// =============================================================================
//
// 为什么要有这一格：web 端 lib/app-version-gate.ts 早就会读 check-update 响应的
// `minimumVersion` 做"低于最低版本 ⇒ 强更会话"的判定，但**这个端点从来不返回该字段** ——
// 客户端那条分支结构上不可达，等于写了不生效。这里把下发送补齐，判定仍然单一真相源
// （客户端只做版本比较，不自己定策略）。
//
// 取值面刻意只有一个：环境变量 `IHUI_MIN_VERSION`（全平台通用，形如 1.2.0）。
// 不引入文件/DB 的第二真相源 —— 需要按平台分别抬版本时，再在这里扩成表，
// 而不是让每个调用方各自读配置（§0.6 单一真相源）。
// 未配置与配错都返回 null（= 不拦），与服务端既有降级哲学一致：挡住全部用户比旧版本跑新契约更坏。

export const APP_MIN_VERSION_ENV = 'IHUI_MIN_VERSION'

/** 纯判据：只认 X.Y.Z 三段数字，其余（含空串）一律 null ⇒ 不拦。 */
export function resolveAppMinVersion(envValue: string | undefined): string | null {
  const raw = typeof envValue === 'string' ? envValue.trim() : ''
  if (raw === '') return null
  return MIN_VERSION_RE.test(raw) ? raw : null
}

/** 带 env 读取的薄包装（路由直接调用）。 */
function currentAppMinVersion(): string | null {
  return resolveAppMinVersion(process.env[APP_MIN_VERSION_ENV])
}

/**
 * 带 IO 的取真值：读文件（不存在不算错）后交给纯判据。
 * 任何异常都被折进 reason，绝不抛出 —— 抛出会让这个公开接口 500，
 * 而 CLI 侧对 500 的行为是「放行」，等于把配置事故伪装成「服务端没要求」。
 */
export function resolveCliMinVersion(cwd?: string): CliMinVersionDecision {
  const paths = candidateConfigPaths(cwd)
  const configPath = paths[0] ?? ''
  let fileText: string | null = null
  let fileError: string | null = null
  for (const p of paths) {
    if (!existsSync(p)) continue
    try {
      fileText = readFileSync(p, 'utf-8')
    } catch (e) {
      fileError = errorMessage(e)
    }
    break
  }
  return decideCliMinVersion({
    envValue: process.env[CLI_MIN_VERSION_ENV],
    fileText,
    fileError,
    configPath,
  })
}

// =============================================================================
// 路由
// =============================================================================

const appVersionRoutes: FastifyPluginAsync = async (server) => {
  // GET /latest — 获取最新版本（公开，按 platform / store 筛选）
  // 不带 store 时**不加 store 谓词**：语义与加列前逐字一致（回归锁见
  // apps/api/tests/app-version-store-dimension.test.ts）。
  server.get('/latest', async (request, reply) => {
    const parsed = latestQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const conditions = [eq(appVersions.status, 'latest')]
    if (parsed.data.platform) {
      conditions.push(eq(appVersions.platform, parsed.data.platform))
    }
    if (parsed.data.store) {
      conditions.push(eq(appVersions.store, parsed.data.store))
    }
    const [latest] = await db
      .select()
      .from(appVersions)
      .where(and(...conditions))
      .orderBy(desc(appVersions.buildNumber))
      .limit(1)
    return reply.send(success({ latest }))
  })

  // GET /min-cli-version — CLI 最低版本闸门（公开，无鉴权、无 DB）
  // 未配置时 minimumVersion=null ⇒ 消费方（CLI）一律放行；结论出处随 reason 回传。
  server.get('/min-cli-version', async (_request, reply) => {
    return reply.send(success({ platform: 'cli', ...resolveCliMinVersion() }))
  })

  // GET / — 版本列表（admin，分页 + platform / store 筛选）
  server.get('/', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { platform, store, page, pageSize } = parsed.data
    const offset = (page - 1) * pageSize
    const conditions: SQL[] = []
    if (platform) conditions.push(eq(appVersions.platform, platform))
    if (store) conditions.push(eq(appVersions.store, store))

    const list = await db
      .select()
      .from(appVersions)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(appVersions.createdAt))
      .limit(pageSize)
      .offset(offset)

    return reply.send(success({ list, page, pageSize }))
  })

  // POST / — 发布新版本（admin）
  server.post('/', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = createVersionSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    // 2026-12-09 防降级闸:只有「本次 buildNumber 严格大于同平台历史最大 buildNumber」
    // 才允许成为 latest。事故:一次本地构建 1.29.4/26160134 被登记为 latest,而真机实际
    // 装的是 1.30.1/26160139 ⇒ 客户端被推"降级包"。buildNumber 单调递增是唯一可信的序。
    if (parsed.data.status === 'latest' || !parsed.data.status) {
      const [maxRow] = await db
        .select({ maxBuild: max(appVersions.buildNumber) })
        .from(appVersions)
        .where(eq(appVersions.platform, parsed.data.platform))
      const floor = maxRow?.maxBuild ?? null
      if (floor !== null && parsed.data.buildNumber <= floor) {
        return reply
          .status(409)
          .send(
            error(
              409,
              `拒绝发布:buildNumber ${parsed.data.buildNumber} 不大于同平台已有最大值 ${floor}(会触发降级安装)`,
            ),
          )
      }
    }
    // 若新版本标记为 latest，则将「同平台同渠道」旧 latest 降级为 history
    // （store 缺省 ⇒ store is null 那一格 = 加列前的唯一 latest 语义）
    // F-482:降级与插入必须同一事务 —— 降级成功而插入失败会留下"无 latest"的空窗
    const [version] = await db.transaction(async (tx) => {
      if (parsed.data.status === 'latest' || !parsed.data.status) {
        await tx
          .update(appVersions)
          .set({ status: 'history' })
          .where(
            and(
              eq(appVersions.platform, parsed.data.platform),
              eq(appVersions.status, 'latest'),
              storeScopeCondition(parsed.data.store),
            ),
          )
      }
      return tx
        .insert(appVersions)
        .values({
          ...parsed.data,
          status: parsed.data.status ?? 'latest',
        })
        .returning()
    })
    return reply.status(201).send(success({ version }))
  })

  // PUT /:id — 修改版本（admin）
  server.put('/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const parsedP = idParamSchema.safeParse(request.params)
    if (!parsedP.success) {
      return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
    }
    const parsedB = updateVersionSchema.safeParse(request.body)
    if (!parsedB.success) {
      return reply.status(400).send(error(400, parsedB.error.issues[0]?.message ?? '参数错误'))
    }
    const updates = parsedB.data
    if (Object.keys(updates).length === 0) {
      return reply.status(400).send(error(400, '无更新字段'))
    }
    // 若更新为 latest，则将「同平台同渠道」旧 latest 降级为 history。
    // 渠道格取本次改写后的那一格(updates.store 缺省时沿使用该行的原渠道 ⇒ 与加列前同形)。
    if (updates.status === 'latest') {
      const [existing] = await db
        .select()
        .from(appVersions)
        .where(eq(appVersions.id, parsedP.data.id))
        .limit(1)
      if (existing) {
        await db
          .update(appVersions)
          .set({ status: 'history' })
          .where(
            and(
              eq(appVersions.platform, existing.platform),
              eq(appVersions.status, 'latest'),
              storeScopeCondition(updates.store ?? existing.store ?? undefined),
            ),
          )
      }
    }
    const [version] = await db
      .update(appVersions)
      // F-486:PUT 此前不写 updatedAt,行时间戳停在创建时刻
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(appVersions.id, parsedP.data.id))
      .returning()
    if (!version) {
      return reply.status(404).send(error(404, '版本不存在'))
    }
    return reply.send(success({ version }))
  })

  // DELETE /:id — 删除版本（admin）
  server.delete('/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const parsedP = idParamSchema.safeParse(request.params)
    if (!parsedP.success) {
      return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
    }
    const removed = await db
      .delete(appVersions)
      .where(eq(appVersions.id, parsedP.data.id))
      .returning({ id: appVersions.id })
    if (removed.length === 0) {
      return reply.status(404).send(error(404, '版本不存在'))
    }
    return reply.send(success({ deleted: removed.length > 0 }))
  })

  // GET /download/latest — Android 国内下载跳板(公开)
  // Range 探针(恰好 bytes=0-0)直接 416,让客户端立刻降级原生单流;正常下载 302 到 DB 登记直链。
  server.get('/download/latest', async (request, reply) => {
    const parsed = latestQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const platform = parsed.data.platform ?? 'android'
    const range = headerFirst(request.headers['range']).toLowerCase()
    if (/^bytes=0-0$/.test(range)) {
      return reply
        .status(416)
        .header('Cache-Control', 'no-store')
        .header('Accept-Ranges', 'none')
        .send('')
    }
    const conditions = [eq(appVersions.platform, platform), eq(appVersions.status, 'latest')]
    if (parsed.data.store) conditions.push(eq(appVersions.store, parsed.data.store))
    const [latest] = await db
      .select()
      .from(appVersions)
      .where(and(...conditions))
      .orderBy(desc(appVersions.buildNumber))
      .limit(1)
    const target = typeof latest?.downloadUrl === 'string' ? latest.downloadUrl.trim() : ''
    if (!target || !/^https?:\/\//i.test(target) || target.includes('/api/app-version/download/latest')) {
      return reply.status(404).header('Cache-Control', 'no-store').send(error(404, '暂无可用安装包'))
    }
    return reply
      .status(302)
      .header('Location', target)
      .header('Cache-Control', 'no-store')
      .send('')
  })

  // GET /check-update — 检查更新（公开，对比当前版本与最新版本）
  server.get('/check-update', async (request, reply) => {
    const parsed = checkUpdateSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { platform, store, version, buildNumber: clientBuildNumber } = parsed.data
    // 查找当前版本记录以获取 buildNumber（不按 store 筛：装机版本号与渠道无关）
    const [current] = await db
      .select()
      .from(appVersions)
      .where(and(eq(appVersions.platform, platform), eq(appVersions.version, version)))
      .limit(1)
    // 查找该平台最新版本（status=latest；带 store 才加谓词，不带 ⇒ 与加列前逐字同形）
    const latestConditions = [eq(appVersions.platform, platform), eq(appVersions.status, 'latest')]
    if (store) latestConditions.push(eq(appVersions.store, store))
    const [latest] = await db
      .select()
      .from(appVersions)
      .where(and(...latestConditions))
      .orderBy(desc(appVersions.buildNumber))
      .limit(1)

    if (!latest) {
      return reply.send(
        success({
          hasUpdate: false,
          latestVersion: version,
          latestBuildNumber: null,
          forceUpdate: false,
          downloadUrl: null,
          // 即使没有新版本，"最低版本"策略仍要下发：这是"没发新版也能一刀切抬门槛"的唯一途径
          minimumVersion: currentAppMinVersion(),
        }),
      )
    }

    // 2026-11-11 真机事故:旧写法 `current?.buildNumber ?? 0` 把「客户端版本未登记」
    // 等同「当前包是 0 号」⇒ 任何 latest 行都判成有更新。手工构建包的 JS 版本 0.0.12
    // 未登记,于是把线上旧版 0.0.20 当新版本,冷启动自动下载并拉起安装器;
    // 而那行的 downloadUrl 是过期的 OSS 签名直链,系统安装器拿到非 APK 内容,
    // 报 (33) packageinfo is null,APP 状态机又停在 installing ⇒ 首页卡片关不掉。
    // 未登记属于「无法比较」(AGENTS §0.3 未判定),失效方向必须保守:不报更新,
    // 而不是把未知当有。客户端 lib/apk-update.ts 的 decideHasUpdate 还要求
    // serverHasUpdate !== false,所以这一格同时是端内更新卡的总开关。
    // 真正发版时当前版本一定已登记(发布腿会调 register-app-version-latest),不会漏发。
    //
    // 2026-12-09 补:客户端上报的 buildNumber 优先于版本行 —— 版本字符串可能因构建漂移
    // 说谎(装机 1.30.1/26160139 却上报 1.29.2),此时只能信机器上的 versionCode。
    const clientBuild = clientBuildNumber ?? current?.buildNumber ?? null
    const hasUpdate = clientBuild === null ? false : latest.buildNumber > clientBuild
    return reply.send(
      success({
        hasUpdate,
        latestVersion: latest.version,
        latestBuildNumber: latest.buildNumber,
        forceUpdate: hasUpdate ? latest.forceUpdate : false,
        downloadUrl: toClientDownloadUrl(latest, request.headers),
        releaseNotes: latest.releaseNotes ?? null,
        minimumVersion: currentAppMinVersion(),
      }),
    )
  })

  // POST /:id/disable — 禁用版本（admin，将 status 设为 disabled）
  server.post('/:id/disable', { preHandler: requireAdmin }, async (request, reply) => {
    const parsedP = idParamSchema.safeParse(request.params)
    if (!parsedP.success) {
      return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
    }
    const changed = { status: 'disabled' }
    const [version] = await db
      .update(appVersions)
      .set({ ...changed, updatedAt: new Date() })
      .where(eq(appVersions.id, parsedP.data.id))
      .returning()
    if (!version) {
      return reply.status(404).send(error(404, '版本不存在'))
    }
    return reply.send(success({ version }))
  })
}

export default appVersionRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
