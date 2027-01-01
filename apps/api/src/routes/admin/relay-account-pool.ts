// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/relay/accounts 第三方 AI IDE 账号池管理(2026-10-22 立,对齐码道网关)。
 *
 * 端点清单:
 * 1. POST   /admin/relay/accounts/import   — 批量导入(直接吃账号导出 JSON:{accounts:[...]})
 * 2. GET    /admin/relay/accounts          — 号池列表(凭证字段一律不出库面,分页 + 筛选)
 * 3. GET    /admin/relay/accounts/:id      — 单账号详情(脱敏)
 * 4. PUT    /admin/relay/accounts/:id      — 更新调度参数(名称/优先级/权重/代理/临时摘除)
 * 5. POST   /admin/relay/accounts/:id/toggle — 启用/禁用切换
 * 6. POST   /admin/relay/accounts/:id/health — 触发健康检查(走平台适配器真实探测)
 * 7. DELETE /admin/relay/accounts/:id      — 删除账号
 * 8. POST   /admin/relay/account-pool/sweep — 手动触发调度巡检(透传 scheduler 结果)
 * 9. GET    /admin/relay/account-pool/usage/:id?days=7 — 单账号用量(24h 汇总 + 明细)
 * 10. POST  /admin/relay/accounts/:id/claim  — 认领账号(他人已认领 409)
 * 11. POST  /admin/relay/accounts/:id/release — 释放认领
 * 12. GET   /admin/relay/model-catalog       — 模型别名目录列表
 * 13. POST   /admin/relay/model-catalog       — 新建别名映射(冲突 400)
 * 14. DELETE /admin/relay/model-catalog/:id  — 删除别名映射(不存在 404)
 * 15. GET    /admin/relay/proxy-pool         — 出口代理池列表(分页 + status 过滤)
 * 16. POST   /admin/relay/proxy-pool         — 新增代理(proxyUrl 重复 409)
 * 17. PATCH  /admin/relay/proxy-pool/:id     — 更新代理(status/boundAccountId/proxyUrl)
 * 18. DELETE /admin/relay/proxy-pool/:id     — 删除代理(不存在 404)
 * 19. POST   /admin/relay/proxy-pool/:id/check — 人工标记活性(调 markProxyChecked)
 * 20. POST   /admin/relay/accounts/:id/quota — 按需查上游余额/积分(平台无实证端点则 400 未支持)
 * 21. POST   /admin/relay/accounts/:id/checkin-resync — 单条重推签到同步(O64)
 * 22. POST   /admin/relay/account-pool/checkin-status — 批量点查签到状态(O64,≤20)
 * 23. POST   /admin/relay/accounts/:id/checkin-run — 立即签到(O64,转发 ai-service,429 透传)
 * 24. POST   /admin/relay/accounts/:id/models — 按需点查可用模型清单(富契约优先,无实证通路 400)
 * 25. POST   /admin/relay/accounts/:id/complete-phone — 人工补全手机号(掩码归位,前3后2吻合校验;
 *            body.force=true 为机主换绑强制通道,via=owner_override)
 * 26. POST   /admin/relay/account-pool/match-phone — 批量候选全号自动归位(双向唯一命中才改名)
 * 27. POST   /admin/relay/accounts/:id/login-local — 把该号写进本机客户端登录态(支持 trae + 六平台,
 *            文件级备份+原子写;其余平台 409 并点名无法离线重封的原因)
 * 28. GET    /admin/relay/accounts/:id/tasks    — WorkBuddy 任务清单(O68,转发 ai-service;
 *            unjudged 显式透传,不拿空列表冒充"判过")
 * 29. POST   /admin/relay/accounts/:id/task-run — WorkBuddy 任务手动触发(O68,kind=growth/
 *            travel/activity/blackcat,dryRun 预览;429/404 原样透传,转发纪律同 23 立即签到)
 * 30. GET    /admin/relay/pool-policy      — 号池选号策略只读面(O93):八枚 IHUI_RELAY_POOL_*
 *            钮的「env 名 / 当前生效值 / 默认值 / 是否偏离默认」整档视图。只读、mutable:false
 *            (钮住在进程级 env,改完必须重启 api 进程;面板刻意不提供写入 —— 不做假旋钮)
 * 31. GET    /admin/relay/account-pool/reauth-status — 待人工处理账号机读面(2026-11-03 立):
 *            按 provider × reason 给 needsReauth 计数,合并号池 down/到期与签到 claim 证据
 * 32. POST   /admin/relay/desktop-shortcut/install — 一键在 api 宿主机桌面生成
 *            「AI 客户端一键切号」快捷方式(2026-11-15 立;驱动仓内唯一真相源
 *            scripts/install-relay-shortcut.ps1,同机边界与 27 登录本机一致,不同机 409)
 *
 * 加密:token/refreshToken/cookies/账号级 proxyUrl 走 encryptField(AES-256-GCM),
 * 响应面永不回传密文/明文(代理只回脱敏值)。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import {
  eq,
  and,
  or,
  ilike,
  lt,
  gte,
  isNull,
  isNotNull,
  inArray,
  notInArray,
  sql,
  type SQL,
} from 'drizzle-orm'
import { db, dbRead } from '../../db/index.js'
import { aiRelayAccountPool, aiRelayCheckinHistory } from '@ihui/database'
import { PROVIDER_HEALTH_STATUSES } from '@ihui/types'
import { success, error, emptyToUndefined } from '../../utils/response.js'
import { invalidInputSyntaxMessage } from '../../utils/error-cause-chain.js'
import {
  installDesktopShortcut,
  DesktopShortcutError,
} from '../../services/relay-desktop-shortcut.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { paginationSchema, idParamSchema, exposeRelayPoolRoutesToPublicNetwork } from './_shared.js'
import {
  importAccounts,
  decryptAccountCredentials,
  completeAccountPhone,
  matchPhoneCandidates,
  setAccountShared,
  type ImportAccountInput,
} from '../../services/relay-account-pool-service.js'
import {
  IMPORT_MAX_ACCOUNTS,
  isRelayProviderCode,
  recognizeImportShape,
  RELAY_PROVIDERS,
} from '../../services/relay-account-format.js'
import { seedStoreAccounts, createStoreAccount } from '../../services/relay-store-accounts.js'
import { STORE_PROVIDER_CODES, storePlatformOf } from '@ihui/shared/constants/store-platforms'
import {
  getRelayAdapter,
  hasVerifiedQuotaEndpoint,
  isRefreshableProviderCode,
} from '../../services/relay-upstream-adapters.js'
import {
  poolAccountCredentialCoreFingerprint,
  recordPoolAccountTombstone,
} from '../../services/relay-account-pool-tombstones.js'
import {
  healthStatusOf,
  UNSCHEDULABLE_SOURCE_KEY,
} from '../../services/relay-account-pool-scheduler.js'
import { deriveCheckinStatus, todayInUtc8 } from '../../services/relay-checkin-streak.js'
// 号池体检判据单源在 @ihui/shared(web 管理页与 CLI 同源,绝不各自抄一份枚举/阈值,§0.6)
import { relayAccountIdleDays, resolveRelayAccountVerdict } from '@ihui/shared'
import {
  buildPoolSyncAccount,
  checkinPlatformFor,
  clearCheckinSyncPending,
  extractCosy,
  fetchPoolStatus,
  markCheckinSyncPending,
  postPoolRun,
  pemFromSecrets,
  pushPoolState,
  pushPoolSync,
  type PoolAccountState,
  zcodePlanJwtFromSecrets,
} from '../../services/relay-account-pool-checkin-sync.js'
import {
  markAccountAuthRejected,
  refreshOne,
  sweepAccountPool,
} from '../../services/relay-account-pool-scheduler.js'
import {
  fetchPoolAccounts,
  parseCheckinLastRecord,
} from '../../services/relay-account-pool-reconcile.js'
import {
  buildReauthReport,
  classifyPoolRow,
  type PoolReauthRow,
} from '../../services/relay-account-pool-reauth.js'
import {
  collectRelayTaskStates,
  RELAY_POOL_TASKS,
  runRelayTaskById,
} from '../../services/relay-task-center.js'
import { Queue } from 'bullmq'
import { config } from '../../config/index.js'
import { getAccountUsage, getAccountUsageSummaries } from '../../services/relay-account-usage.js'
import {
  listProxies,
  createProxy,
  updateProxy,
  deleteProxy,
  getProxyById,
  markProxyChecked,
  encryptAccountProxyUrl,
  resolveAccountProxyUrl,
  maskAccountProxyUrl,
  type UpdateProxyPatch,
} from '../../services/relay-proxy-pool.js'
import {
  listModelCatalog,
  createModelCatalog,
  deleteModelCatalog,
} from '../../services/relay-model-catalog.js'
import { loginAccountLocal, LocalLoginError } from '../../services/relay-local-login.js'
import { aiServiceFetch } from '../../utils/ai-service-fetch.js'
// 号池选号策略单一真相源:本端点只取其只读视图出口(不在路由层复算 env 解析,§0.6)
import { ownerListCondition, relayPoolPolicyView } from '../../services/relay-pool-policy.js'

/**
 * 导入载荷的**结构**闸门(2026-10-27 立)。
 *
 * 立因:这里的 Zod 曾硬性要求每个账号有顶层 `token: z.string().min(1)`,而各平台原生
 * 提取器产出的形状彼此不同 —— codex 的 `tokens.access_token`、opencode 的 `auth.key`、
 * minimax 的 `accessToken`、zcode 的 `oauth:bigmodel:access_token`、loomy/doubao 的
 * `value`、codearts 的 `securitytoken + accessKey + secretKey` ⇒ 12 平台里 10 个平台的
 * 原生载荷在路由层就被挡掉(Web 拖拽导入全线不可用,只有 trae/workbuddy 的 `{token}`
 * 能过);而 CLI 直调 importAccounts 不过 Zod ⇒ CLI 能导、Web 不能导,两套口径割裂。
 *
 * 现在路由只守**结构与体积**:每条一个对象、键数上限、字符串长度上限、键名防注入、
 * 单批 500 上限。「凭据形状是否被本仓认得」下沉到 service 层
 * (relay-account-format.recognizeImportShape,CLI 预检共用同一份判据)。
 */
const IMPORT_ACCOUNT_MAX_KEYS = 64
const IMPORT_ACCOUNT_MAX_STRING = 8192
const IMPORT_ACCOUNT_MAX_BYTES = 64 * 1024
/** 键名白名单:字母数字与 _ . : @ - [ ](zcode 的 oauth:bigmodel:access_token 等原生键位) */
const IMPORT_KEY_NAME_RE = /^[A-Za-z0-9_:.@\-[\]]{1,128}$/
/** 原型链键一律拒收(防注入) */
const IMPORT_FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

const importBodySchema = z.object({
  // 平台名判据交给 isRelayProviderCode(可读错误);Zod 只管"是个短字符串"。
  providerCode: z.string().max(32),
  accounts: z.array(z.record(z.string(), z.unknown())).min(1).max(IMPORT_MAX_ACCOUNTS),
  /**
   * 覆盖既有行时,本批未提供 refreshToken ⇒ 保留库内既有密文(不写 NULL)。
   * 专供"网页一键重登":重登只换得到 access,不带它会把能自续的号抹成待重登死号。
   * 缺省 false = 存量导入语义(缺字段即清空)。
   */
  preserveMissingRefresh: z.boolean().optional(),
})

interface ImportStructureIssue {
  /** 出问题的条目下标(0 起) */
  index: number
  message: string
}

/**
 * 找出超长字符串所在的键名(只报键名,绝不回显值;深度与节点数封顶防爆)。
 */
function findOversizeStringKeys(value: unknown, depth = 0, out: string[] = []): string[] {
  if (depth > 6 || out.length >= 5) return out
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 64)) findOversizeStringKeys(item, depth + 1, out)
    return out
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, item] of Object.entries(value as Record<string, unknown>).slice(0, 64)) {
      if (typeof item === 'string') {
        if (item.length > IMPORT_ACCOUNT_MAX_STRING) out.push(key)
        continue
      }
      findOversizeStringKeys(item, depth + 1, out)
    }
  }
  return out
}

/**
 * 导入载荷的结构校验:只管"这是不是一个账号条目",不管"凭据形状认不认得"。
 * 形状判据在 service 层(recognizeImportShape)—— 路由抄一份就分叉一次。
 */
function checkImportStructure(accounts: Record<string, unknown>[]): ImportStructureIssue[] {
  const issues: ImportStructureIssue[] = []
  accounts.forEach((acc, index) => {
    const keys = Object.keys(acc)
    if (keys.length === 0) {
      issues.push({ index, message: '账号条目是空对象(没有任何字段)' })
      return
    }
    if (keys.length > IMPORT_ACCOUNT_MAX_KEYS) {
      issues.push({
        index,
        message: `账号条目字段数超上限(${keys.length} > ${IMPORT_ACCOUNT_MAX_KEYS})`,
      })
    }
    for (const key of keys) {
      if (IMPORT_FORBIDDEN_KEYS.has(key) || !IMPORT_KEY_NAME_RE.test(key)) {
        issues.push({ index, message: `账号条目字段名非法:${key.slice(0, 40)}` })
      }
    }
    for (const key of keys) {
      const value = acc[key]
      if (typeof value === 'string') {
        if (value.length > IMPORT_ACCOUNT_MAX_STRING) {
          issues.push({
            index,
            message: `账号条目字段 ${key} 字符串超长(>${IMPORT_ACCOUNT_MAX_STRING})`,
          })
        }
        continue
      }
      const nested = findOversizeStringKeys(value, 1)
      if (nested.length > 0) {
        issues.push({
          index,
          message: `账号条目字段 ${key} 内有超长字符串(${nested.join(',')})`,
        })
      }
    }
    let size = 0
    try {
      size = JSON.stringify(acc)?.length ?? 0
    } catch {
      size = IMPORT_ACCOUNT_MAX_BYTES + 1
    }
    if (size > IMPORT_ACCOUNT_MAX_BYTES) {
      issues.push({ index, message: `账号条目体积超上限(>${IMPORT_ACCOUNT_MAX_BYTES} 字节)` })
    }
  })
  return issues
}

/** 结构问题汇总成一句人话(只报键名与条目序号,不含任何凭据字符) */
function formatImportStructureIssues(issues: ImportStructureIssue[]): string {
  const head = issues.slice(0, 5).map((i) => `#${i.index + 1} ${i.message}`)
  const more = issues.length > head.length ? ` 等 ${issues.length} 项` : ''
  return `导入参数不合规:${head.join(';')}${more}`
}

/** Zod 层错误汇总成一句人话(带字段路径,别只回一句泛化失败) */
function formatImportSchemaIssues(issues: { path: PropertyKey[]; message: string }[]): string {
  const head = issues.slice(0, 5).map((i) => {
    const p = i.path.length > 0 ? i.path.join('.') : '(顶层)'
    return `${p}: ${i.message}`
  })
  const more = issues.length > head.length ? ` 等 ${issues.length} 项` : ''
  return `导入参数不合规:${head.join(';')}${more}`
}

const listQuerySchema = paginationSchema.extend({
  provider: z.transform(emptyToUndefined).pipe(z.enum(RELAY_PROVIDERS).optional()),
  /**
   * 号池分类:relay = AI 中转账号(默认,与改造前行为一致);store = 应用上架平台;
   * all = 不过滤。商店账号与 AI 账号同表不同类,列表面互不污染。
   */
  category: z.enum(['relay', 'store', 'all']).optional().default('relay'),
  enabled: z.transform(emptyToUndefined).pipe(z.enum(['true', 'false']).optional()),
  health: z.transform(emptyToUndefined).pipe(z.enum(PROVIDER_HEALTH_STATUSES).optional()),
  /** 账号代理管理页筛选用:true = 已配置账号级 proxyUrl,false = 直连(未配置) */
  hasProxy: z.transform(emptyToUndefined).pipe(z.enum(['true', 'false']).optional()),
  /**
   * ops = 运营池(默认,保持存量视图);all = 含用户个人池;me = 当前登录管理员个人池
   * (2026-10-31 机主令:号池收归 admin 后管理页要有"我的个人池"视图);
   * 其余按 ownerUserId 精确筛
   */
  owner: z.transform(emptyToUndefined).pipe(z.string().max(64).optional()),
})

const updateBodySchema = z.object({
  name: z.string().min(1).max(128).optional(),
  priority: z.number().int().optional(),
  weight: z.number().int().min(1).optional(),
  tempUnschedulable: z.boolean().optional(),
  // 账号级代理:仅允许 http(s)/socks5;空串按清除处理,避免无效值进库
  proxyUrl: z
    .string()
    .trim()
    .max(512)
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v))
    .refine(
      (v) => v === null || v === undefined || isSupportedProxyUrl(v),
      '代理地址必须是 http(s)/socks5 协议',
    ),
})

// --- 手机号补全(2026-10-28 立:号池统一名 = 官方绑定手机号全号) ---
// 全号形态判据单源在 relay-account-format.CN_PHONE_RE,这里 Zod 只做同一条正则的
// 入参闸门(掩码形态一律拒收,归位匹配是 match-phone 的职责)。
const CN_PHONE_ZOD_RE = /^1[3-9]\d{9}$/
const completePhoneBodySchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(CN_PHONE_ZOD_RE, '手机号必须是 11 位大陆全号(1[3-9] 开头),掩码形态请走 match-phone'),
  /**
   * 机主强制覆盖(2026-10-28 补):掩码是旧绑定号、新全号前3后2对不上的换绑场景,
   * 带 force=true 放开掩码吻合闸门(via 落 owner_override 留痕)。already_full 不受影响。
   */
  force: z.boolean().optional(),
})
const matchPhoneBodySchema = z.object({
  phones: z.array(z.string().trim().min(1)).min(1).max(200),
})

// --- 出口代理池(2026-10-22 补写入入口;管理员可见 proxyUrl 原样,含内嵌账密) ---
const PROXY_URL_PROTOCOLS = new Set(['http:', 'https:', 'socks5:'])

function isSupportedProxyUrl(v: string): boolean {
  try {
    return PROXY_URL_PROTOCOLS.has(new URL(v).protocol)
  } catch {
    return false
  }
}

const proxyUrlSchema = z
  .string()
  .min(1)
  .max(512)
  .refine(isSupportedProxyUrl, '代理地址必须是 http(s)/socks5 协议')

const proxyPoolListQuerySchema = paginationSchema.extend({
  status: z.transform(emptyToUndefined).pipe(z.enum(['active', 'dead', 'exhausted']).optional()),
})

const createProxyBodySchema = z.object({
  proxyUrl: proxyUrlSchema,
  providerCode: z.string().min(1).max(64).optional(),
  boundAccountId: z.uuid().optional(),
})

const updateProxyBodySchema = z
  .object({
    status: z.enum(['active', 'dead', 'exhausted']).optional(),
    boundAccountId: z.uuid().nullable().optional(),
    proxyUrl: proxyUrlSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: '至少提供一个待更新字段' })

const checkProxyBodySchema = z.object({ alive: z.boolean() })

/** token 距到期小于该窗口视为"即将过期"(list.expiresSoon) */
const EXPIRES_SOON_MS = 15 * 60 * 1000
/** 连续刷新失败达到该次数且被摘除 → 展示刷新熔断原因(与 scheduler 摘除阈值对齐) */
const REFRESH_FAILURE_LIMIT = 3
/** 连续转发失败达到该次数 → 展示转发熔断冷却原因(展示层推导阈值) */
const FORWARD_FAILURE_BREAK = 5
/** 可用账号数低于该值提示补池(poolHealth.needRefill) */
const POOL_REFILL_MIN_AVAILABLE = 2

/** 从投影行推导熔断/摘除原因(纯展示字段,不参与调度判定) */
function deriveCircuitBreakReason(row: {
  tempUnschedulable: boolean | null
  refreshFailureCount: number | null
  consecutiveFailures: number | null
  healthStatus: string | null
  lastErrorMessage: string | null
}): string | null {
  if (row.tempUnschedulable === true && (row.refreshFailureCount ?? 0) >= REFRESH_FAILURE_LIMIT) {
    return `连续 ${row.refreshFailureCount} 次 token 刷新失败,已自动摘除`
  }
  if ((row.consecutiveFailures ?? 0) >= FORWARD_FAILURE_BREAK) {
    return `连续 ${row.consecutiveFailures} 次转发失败,熔断冷却中`
  }
  if (row.healthStatus === 'down') {
    return row.lastErrorMessage ?? '健康检查失败,已标记 down'
  }
  return null
}

/** 列表/详情统一脱敏投影(绝不 SELECT *Enc 字段) */
const safeProjection = {
  id: aiRelayAccountPool.id,
  ownerUserId: aiRelayAccountPool.ownerUserId,
  providerCode: aiRelayAccountPool.providerCode,
  uid: aiRelayAccountPool.uid,
  name: aiRelayAccountPool.name,
  deviceId: aiRelayAccountPool.deviceId,
  machineId: aiRelayAccountPool.machineId,
  tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
  refreshExpiresAt: aiRelayAccountPool.refreshExpiresAt,
  // 只回"有无 refreshToken"的布尔,永不 SELECT *Enc 值本身(脱敏投影不破;供 verdict 判
  // expired-renewable / expired-dead 之分)。
  hasRefreshToken:
    sql<boolean>`case when ${aiRelayAccountPool.refreshTokenEnc} is not null and ${aiRelayAccountPool.refreshTokenEnc} <> '' then true else false end`.as(
      'has_refresh_token',
    ),
  priority: aiRelayAccountPool.priority,
  weight: aiRelayAccountPool.weight,
  isEnabled: aiRelayAccountPool.isEnabled,
  tempUnschedulable: aiRelayAccountPool.tempUnschedulable,
  // 2026-11-07 立:共享到运营池全局开放标记(前端切换开关 + 个人池视图展示共享态)
  sharedToOps: aiRelayAccountPool.sharedToOps,
  healthStatus: aiRelayAccountPool.healthStatus,
  healthCheckedAt: aiRelayAccountPool.healthCheckedAt,
  lastErrorMessage: aiRelayAccountPool.lastErrorMessage,
  lastUsedAt: aiRelayAccountPool.lastUsedAt,
  lastRefreshAt: aiRelayAccountPool.lastRefreshAt,
  refreshFailureCount: aiRelayAccountPool.refreshFailureCount,
  consecutiveFailures: aiRelayAccountPool.consecutiveFailures,
  hasProxy:
    sql<boolean>`case when ${aiRelayAccountPool.proxyUrl} is null then false else true end`.as(
      'has_proxy',
    ),
  // 账号级 proxyUrl 落库为密文(encryptField);脱敏只能在服务端解密后做,
  // 故此处取原值(密文)供 presentAccountRow 转换,响应前一律剥除。
  proxyUrlEnc: aiRelayAccountPool.proxyUrl,
  totalCalls: aiRelayAccountPool.totalCalls,
  claimStatus: aiRelayAccountPool.claimStatus,
  claimedBy: aiRelayAccountPool.claimedBy,
  claimedAt: aiRelayAccountPool.claimedAt,
  claimNote: aiRelayAccountPool.claimNote,
  extraMetadata: aiRelayAccountPool.extraMetadata,
  // O64:号池↔签到同步态(仅取 checkinSync 子键,前端零解析;extraMetadata 全量回传是既有行为)
  checkinSync: sql<{
    pending?: boolean
    pendingKind?: string | null
    pendingAt?: string | null
    lastError?: string | null
    attempts?: number
    lastSyncedAt?: string | null
  } | null>`(${aiRelayAccountPool.extraMetadata} -> 'checkinSync')`.as('checkin_sync'),
  createdAt: aiRelayAccountPool.createdAt,
  updatedAt: aiRelayAccountPool.updatedAt,
}

/**
 * 账号行响应投影:剥掉 proxyUrl 密文原值,换成脱敏展示值。
 * 列表/详情统一走这里 —— 密文与明文账密都不进响应。
 */
function presentAccountRow<T extends { proxyUrlEnc: string | null }>(row: T) {
  const { proxyUrlEnc, ...rest } = row
  return { ...rest, proxyUrlMasked: maskAccountProxyUrl(proxyUrlEnc) }
}

// =============================================================================
// O68 WorkBuddy 任务自动化(2026-10-29 立):转发纪律与 23 立即签到同款 ——
// 号池行 → 签到平台映射(映射即拦截)→ pool-status 解析 ai-service 账号 id →
// 转发 /api/checkin/accounts/{id}/tasks|task-run;429/404 原样透传,其余非 2xx 归 502;
// 网络错误永不冒绿。unjudged 是显式三态之一:解析不出清单形状 = 未判定,不冒充空列表(§0.3)。
// =============================================================================

/** 任务自动化覆盖的签到平台(引擎侧只有 WorkBuddy;其余平台映射即拦截) */
const TASK_AUTOMATION_PLATFORM = 'workbuddy'

/** 任务触发 kind 白名单(与 ai-service TaskRunIn.kind 的 Literal 七值逐字一致) */
const TASK_RUN_KINDS = [
  'growth',
  'travel',
  'activity',
  'blackcat',
  'redeem',
  'lottery',
  'all',
] as const

const taskRunBodySchema = z.object({
  kind: z.enum(TASK_RUN_KINDS),
  /** 预览模式:引擎只报告将会执行的动作,不落实际副作用 */
  dryRun: z.boolean().optional(),
})

/** 单条任务(响应面 camelCase 归一;null = 引擎没给,不是 0) */
interface NormalizedTaskItem {
  taskCode: string
  title: string
  progress: number | null
  target: number | null
  status: string | null
  acceptStatus: string | null
  rewardCredit: number | null
  rewardEnergy: number | null
  validTo: string | null
}

function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
function strOrNull(v: unknown): string | null {
  return typeof v === 'string' ? v : null
}
function strArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

/** 上游 tasks 条目归一;非对象/无 task_code 的条目剔除(形状坏不冒充数据) */
function normalizeTaskItem(raw: unknown): NormalizedTaskItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const taskCode = strOrNull(r.task_code) ?? strOrNull(r.taskCode)
  if (!taskCode) return null
  return {
    taskCode,
    title: strOrNull(r.title) ?? taskCode,
    progress: numOrNull(r.progress),
    target: numOrNull(r.target),
    status: strOrNull(r.status),
    acceptStatus: strOrNull(r.accept_status),
    rewardCredit: numOrNull(r.reward_credit),
    rewardEnergy: numOrNull(r.reward_energy),
    validTo: strOrNull(r.valid_to),
  }
}

/** 号池账号 → ai-service 签到账号 id 的解析结果(错误带 HTTP 状态,由调用方直发) */
type TaskTargetResult =
  { ok: true; checkinAccountId: number } | { ok: false; status: number; message: string }

/**
 * 解析任务自动化目标账号:号池行存在 ∧ 平台有任务引擎 ∧ 已同步到签到侧。
 * 三态各自点名:404 不存在 / 400 平台无引擎 / 502 签到侧不可达 / 409 未同步。
 */
async function resolveWorkbuddyTaskTarget(poolAccountId: string): Promise<TaskTargetResult> {
  const [row] = await dbRead
    .select({
      providerCode: aiRelayAccountPool.providerCode,
      uid: aiRelayAccountPool.uid,
    })
    .from(aiRelayAccountPool)
    .where(eq(aiRelayAccountPool.id, poolAccountId))
    .limit(1)
  if (!row) return { ok: false, status: 404, message: '账号不存在' }
  const platform = checkinPlatformFor(row.providerCode)
  if (platform !== TASK_AUTOMATION_PLATFORM) {
    return {
      ok: false,
      status: 400,
      message: `平台 ${row.providerCode} 无 WorkBuddy 任务自动化引擎,无法操作任务`,
    }
  }
  const st = await fetchPoolStatus(platform, {
    poolAccountId,
    uid: row.uid ?? '',
  })
  if (!st.ok) {
    return { ok: false, status: 502, message: st.error ?? '签到侧状态点查失败,无法解析任务账号' }
  }
  if (!st.found || st.accountId === null) {
    return { ok: false, status: 409, message: '账号尚未同步到签到侧(或已被删除),无法操作任务' }
  }
  return { ok: true, checkinAccountId: st.accountId }
}

/** 上游非 2xx → 透传状态映射(429/404 原样,其余 502);detail/reason 择优带出 */
function upstreamTaskErrorStatus(httpStatus: number): number {
  return httpStatus === 404 || httpStatus === 429 ? httpStatus : 502
}
function upstreamTaskErrorDetail(body: Record<string, unknown> | null): string {
  const detail = strOrNull(body?.detail) ?? strOrNull(body?.reason) ?? ''
  return detail ? `: ${detail.slice(0, 200)}` : ''
}

/**
 * `/tasks` 清单短缓存(2026-11-17 立,对齐对照站「五上游并行 + 20s 缓存」的缓存那一半)。
 *
 * 用途:面板/前端一次刷新会连点几次「任务清单」,20s 内同一账号重复打上游纯属浪费;
 * 缓存只装**成功且带清单**的响应,失败与 unjudged 一律不进缓存(否则会把"没问到"粘成结论)。
 * 键 = 上游 checkin 账号 id(跨号池账号共享同一 checkin 账号时天然合并)。
 */
const TASKS_CACHE_TTL_MS = 20_000
const TASKS_CACHE_MAX = 200
const tasksCache = new Map<number, { at: number; payload: Record<string, unknown> }>()

/** 测试缝:清单短缓存是模块级状态,跨用例必须可清(只给测试,不进生产路径) */
export const __test__ = {
  clearTasksCache(): void {
    tasksCache.clear()
  },
}


/**
 * F-161 个人池属主边界:按 id 的写操作必须同时命中「主键 + 属主」。
 * 全局行(ownerUserId 为空,运营池)沿用既有口径仍可由任一管理员管理;
 * 个人行仅属主本人可写 —— 他人行在查询条件处即落空,统一按 404 拒绝,
 * 既不泄露账号存在性,也不产生任何写入。
 */
function ownedAccountWhere(accountId: string, actorUserId: string) {
  return and(
    eq(aiRelayAccountPool.id, accountId),
    or(eq(aiRelayAccountPool.ownerUserId, actorUserId), isNull(aiRelayAccountPool.ownerUserId)),
  )
}

const relayAccountPoolRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  // 号池必须公网可用(机主 2026-11-10 永久指令;立据与顺序自证见 _shared 出口注释)。
  // 只放行本插件(号池管理面)的作用域,其余 /api/admin/* 仍默认内网。
  exposeRelayPoolRoutesToPublicNetwork(server)

  // ===== 1. POST /admin/relay/accounts/import — 批量导入 =====
  server.post('/admin/relay/accounts/import', async (request, reply) => {
    const parsed = importBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, formatImportSchemaIssues(parsed.error.issues)))
    }
    const { providerCode, accounts, preserveMissingRefresh } = parsed.data
    if (!isRelayProviderCode(providerCode)) {
      return reply.status(400).send(error(400, `不支持的平台:${providerCode}`))
    }
    const structureIssues = checkImportStructure(accounts)
    if (structureIssues.length > 0) {
      return reply.status(400).send(error(400, formatImportStructureIssues(structureIssues)))
    }
    // 形状闸门(单源判据 relay-account-format.recognizeImportShape,与 CLI 预检同源):
    // 整批都认不出 ⇒ 整批拒绝并逐条点名缺哪个键;部分认不出 ⇒ 交给 service 逐条拒
    // (好条目照常入库,坏条目带原因进结果表)。绝不静默丢弃,绝不塞无效账号。
    const rejected = accounts
      .map((acc, index) => ({ index, verdict: recognizeImportShape(providerCode, acc) }))
      .filter((x) => !x.verdict.recognized)
    if (rejected.length === accounts.length) {
      const detail = rejected
        .map((x) => `#${x.index + 1} ${x.verdict.reason ?? '凭据形状无法识别'}`)
        .join(';')
      return reply
        .status(400)
        .send(
          error(
            400,
            `导入被拒:本批 ${accounts.length} 条账号都不是 ${providerCode} 的凭据形状。逐条原因:${detail}`,
          ),
        )
    }
    // 首次导入强制落个人池(李总 2026-10-31 永久指令 + 2026-11-07 共享模型):
    // 不再静默落运营池;导入即归当前登录管理员的个人池(owner=本人),之后可由本人经
    // "共享到运营池"按钮对他人开放(全局开放标记模型,不改 owner)。
    if (!request.userId) return reply.status(401).send(error(401, '未登录'))
    try {
      const result = await importAccounts(
        providerCode,
        accounts as ImportAccountInput[],
        request.userId,
        { preserveMissingRefresh },
      )
      return reply.send(
        success({
          ...result,
          ownership: {
            pool: 'personal' as const,
            label: '个人池(owner=本人,首次导入强制落个人池;可经"共享到运营池"按钮对他人开放)',
            // 共享到运营池 = 在保留个人归属的同时对所有用户/匿名开放(全局开放标记模型)。
            // 不再提供"直接落运营池"的静默出路 —— 运营池仅由用户主动共享动作填充。
            shareToOps: {
              share: 'POST /admin/relay/accounts/:id/share',
              unshare: 'POST /admin/relay/accounts/:id/unshare',
              why: '共享到运营池 = 保留个人归属的同时全局开放;转发选路纳入 shared_to_ops=true 的号',
            },
            detectSameUidAcrossOwners: {
              cmd: 'node scripts/check-pool-isolation.mjs',
              cwd: '.',
              script: 'scripts/check-pool-isolation.mjs',
              why: 'sameUidMultiRow 维按 (provider,uid) 现量跨归属行数,判据不在本层复算',
            },
          },
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '批量导入失败'))
    }
  })

  // ===== 1a. POST /admin/relay/store-accounts/seed — 补齐应用上架平台内置账号 =====
  // 幂等:只补缺失行,不覆盖人工改名;商店行不参与 AI 转发/刷新/签到/指标。
  server.post('/admin/relay/store-accounts/seed', async (request, reply) => {
    try {
      const result = await seedStoreAccounts()
      return reply.send(success(result))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '写入应用上架平台账号失败'))
    }
  })

  // ===== 1a2. POST /admin/relay/store-accounts — 新增应用上架平台账号(同平台可多账号) =====
  const storeAccountBodySchema = z.object({
    providerCode: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1).max(128),
    uid: z.string().trim().min(1).max(128),
  })
  server.post('/admin/relay/store-accounts', async (request, reply) => {
    const body = storeAccountBodySchema.safeParse(request.body)
    if (!body.success) return reply.status(400).send(error(400, '平台、账号名、uid 都不能为空'))
    if (!storePlatformOf(body.data.providerCode)) {
      return reply.status(400).send(error(400, `不支持的应用上架平台:${body.data.providerCode}`))
    }
    try {
      const result = await createStoreAccount(body.data)
      if (!result.created) {
        return reply.status(409).send(error(409, '该平台下这个 uid/开发者 ID 已存在'))
      }
      return reply.send(success(result))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '新增应用上架平台账号失败'))
    }
  })

  // ===== 1b. POST /admin/relay/accounts/:id/share — 共享到运营池(全局开放标记) =====
  server.post('/admin/relay/accounts/:id/share', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const actorUserId = request.userId
    if (!actorUserId) return reply.status(401).send(error(401, '未登录'))
    try {
      const r = await setAccountShared(p.data.id, true, actorUserId)
      if (r.code === 'not_found')
        return reply.status(404).send(error(404, r.message ?? '账号不存在'))
      return reply.send(
        success({
          id: r.id,
          sharedToOps: r.sharedToOps,
          changed: r.changed,
          checkinSync: r.checkinSync,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '共享到运营池失败'))
    }
  })

  // ===== 1c. POST /admin/relay/accounts/:id/unshare — 取消共享(回退为仅个人池) =====
  server.post('/admin/relay/accounts/:id/unshare', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const actorUserId = request.userId
    if (!actorUserId) return reply.status(401).send(error(401, '未登录'))
    try {
      const r = await setAccountShared(p.data.id, false, actorUserId)
      if (r.code === 'not_found')
        return reply.status(404).send(error(404, r.message ?? '账号不存在'))
      return reply.send(
        success({
          id: r.id,
          sharedToOps: r.sharedToOps,
          changed: r.changed,
          checkinSync: r.checkinSync,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '取消共享失败'))
    }
  })

  // ===== 2. GET /admin/relay/accounts — 列表 =====
  server.get('/admin/relay/accounts', async (request, reply) => {
    const q = listQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    const { page, pageSize, search, provider, category, enabled, health, hasProxy, owner } = q.data

    // me = 当前登录管理员的个人池(fail-closed:取不到登录态显式 401,绝不回落全局池冒充"我的")
    if (owner === 'me' && !request.userId) return reply.status(401).send(error(401, '未登录'))
    const conds: SQL[] = []
    // 双池并存:运营号池页默认只显示运营池(存量视图零变化);owner=all/me 或指定用户 id 才扩面
    const ownerCond = ownerListCondition(owner, request.userId)
    if (ownerCond) conds.push(ownerCond)
    if (provider) conds.push(eq(aiRelayAccountPool.providerCode, provider))
    // 分类隔离:默认只回 AI 中转账号;商店账号只在 category=store 面出现
    if (category === 'store') {
      conds.push(inArray(aiRelayAccountPool.providerCode, [...STORE_PROVIDER_CODES]))
    } else if (category === 'relay') {
      conds.push(notInArray(aiRelayAccountPool.providerCode, [...STORE_PROVIDER_CODES]))
    }
    if (enabled === 'true') conds.push(eq(aiRelayAccountPool.isEnabled, true))
    if (enabled === 'false') conds.push(eq(aiRelayAccountPool.isEnabled, false))
    if (health) conds.push(eq(aiRelayAccountPool.healthStatus, health))
    // proxyUrl 落库为密文,但"有无"判据与明文无关(非空即已配置),可直接在库侧筛
    if (hasProxy === 'true') conds.push(isNotNull(aiRelayAccountPool.proxyUrl))
    if (hasProxy === 'false') conds.push(isNull(aiRelayAccountPool.proxyUrl))
    const where = conds.length > 0 ? and(...conds) : undefined

    const searchCond = search
      ? or(
          ilike(aiRelayAccountPool.name, `%${search}%`),
          ilike(aiRelayAccountPool.uid, `%${search}%`),
          ilike(aiRelayAccountPool.providerCode, `%${search}%`),
        )
      : undefined
    const finalWhere = searchCond && where ? and(where, searchCond) : (where ?? searchCond)

    try {
      const now = new Date()
      // 查询顺序固定:list → total → expired → available(用量聚合在其后,便于测试桩按序供数)
      const [list, totalRows, expiredRows, availableRows] = await Promise.all([
        dbRead
          .select(safeProjection)
          .from(aiRelayAccountPool)
          .where(finalWhere)
          .orderBy(
            aiRelayAccountPool.providerCode,
            aiRelayAccountPool.priority,
            aiRelayAccountPool.createdAt,
          )
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        dbRead
          .select({ c: sql<number>`count(*)::int` })
          .from(aiRelayAccountPool)
          .where(finalWhere),
        dbRead
          .select({ c: sql<number>`count(*)::int` })
          .from(aiRelayAccountPool)
          .where(
            and(
              // 商店账号不参与 AI 中转统计:即使被误改调度标记,也不能进补池告警
              notInArray(aiRelayAccountPool.providerCode, [...STORE_PROVIDER_CODES]),
              // 公开服务池 = 运营池 ∪ 已共享到运营池的号(全局开放标记模型,2026-11-07 立)
              or(isNull(aiRelayAccountPool.ownerUserId), eq(aiRelayAccountPool.sharedToOps, true)),
              isNotNull(aiRelayAccountPool.tokenExpiresAt),
              lt(aiRelayAccountPool.tokenExpiresAt, now),
            ),
          ),
        dbRead
          .select({ c: sql<number>`count(*)::int` })
          .from(aiRelayAccountPool)
          .where(
            and(
              // 商店账号不参与 AI 中转统计:即使被误改调度标记,也不能进可用账号计数
              notInArray(aiRelayAccountPool.providerCode, [...STORE_PROVIDER_CODES]),
              // 公开服务池 = 运营池 ∪ 已共享到运营池的号(全局开放标记模型,2026-11-07 立)
              or(isNull(aiRelayAccountPool.ownerUserId), eq(aiRelayAccountPool.sharedToOps, true)),
              eq(aiRelayAccountPool.isEnabled, true),
              eq(aiRelayAccountPool.tempUnschedulable, false),
              or(
                isNull(aiRelayAccountPool.tokenExpiresAt),
                gte(aiRelayAccountPool.tokenExpiresAt, now),
              ),
            ),
          ),
      ])
      const summaries = await getAccountUsageSummaries(list.map((r) => r.id))
      const enriched = list.map((row) => {
        const verdict = resolveRelayAccountVerdict(
          {
            tokenExpiryMs: row.tokenExpiresAt ? row.tokenExpiresAt.getTime() : null,
            hasCredential: true,
            hasRefreshCredential: row.hasRefreshToken === true,
          },
          now.getTime(),
        )
        return {
          ...presentAccountRow(row),
          verdict: verdict.verdict,
          tokenRemainingDays: verdict.tokenRemainingDays,
          idleDays: relayAccountIdleDays(
            { lastUsedAt: row.lastUsedAt, lastRefreshAt: row.lastRefreshAt },
            now.getTime(),
          ),
          expiresSoon:
            row.tokenExpiresAt !== null &&
            row.tokenExpiresAt.getTime() > now.getTime() &&
            row.tokenExpiresAt.getTime() - now.getTime() <= EXPIRES_SOON_MS,
          circuitBreakReason: deriveCircuitBreakReason(row),
          usageSummary: summaries.get(row.id) ?? { calls24h: 0, tokens24h: 0, failRate24h: 0 },
        }
      })
      const availableCount = availableRows[0]?.c ?? 0
      return reply.send(
        success({
          list: enriched,
          total: totalRows[0]?.c ?? 0,
          page,
          pageSize,
          poolHealth: {
            expiredCount: expiredRows[0]?.c ?? 0,
            availableCount,
            needRefill: availableCount < POOL_REFILL_MIN_AVAILABLE,
          },
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询账号池列表失败'))
    }
  })

  // ===== 3. GET /admin/relay/accounts/:id — 详情 =====
  server.get('/admin/relay/accounts/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    try {
      const [row] = await dbRead
        .select(safeProjection)
        .from(aiRelayAccountPool)
        .where(eq(aiRelayAccountPool.id, p.data.id))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, '账号不存在'))
      return reply.send(success(presentAccountRow(row)))
    } catch (e) {
      const badInput = invalidInputSyntaxMessage(e)
      if (badInput) return reply.status(400).send(error(400, badInput))
      request.log.error(e)
      return reply.status(500).send(error(500, '查询账号详情失败'))
    }
  })

  // ===== 4. PUT /admin/relay/accounts/:id — 更新调度参数 =====
  server.put('/admin/relay/accounts/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const b = updateBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const actorUserId = request.userId
    if (!actorUserId) return reply.status(401).send(error(401, '未登录'))
    const patch: Record<string, unknown> = {}
    for (const k of ['name', 'priority', 'weight', 'tempUnschedulable'] as const) {
      if (b.data[k] !== undefined) patch[k] = b.data[k]
    }
    if (b.data.proxyUrl !== undefined) patch.proxyUrl = b.data.proxyUrl
    try {
      const [existing] = await dbRead
        .select({
          name: aiRelayAccountPool.name,
          priority: aiRelayAccountPool.priority,
          weight: aiRelayAccountPool.weight,
          tempUnschedulable: aiRelayAccountPool.tempUnschedulable,
          proxyUrl: aiRelayAccountPool.proxyUrl,
        })
        .from(aiRelayAccountPool)
        .where(ownedAccountWhere(p.data.id, actorUserId))
        .limit(1)
      if (!existing) return reply.status(404).send(error(404, '账号不存在'))
      // proxyUrl 库内是密文:先解密再与明文入参比较,变更时才重新加密回写。
      // 直接比密文会让每次保存都判为"有变更",且对比结果永不为真。
      const existingProxyUrl = resolveAccountProxyUrl(existing.proxyUrl)
      const changed: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(patch)) {
        if (k === 'proxyUrl') {
          if (v !== existingProxyUrl) {
            changed.proxyUrl = encryptAccountProxyUrl(v as string | null)
          }
        } else if ((existing as Record<string, unknown>)[k] !== v) {
          changed[k] = v
        }
      }
      // 人工摘除/解除必须落来源标记(2026-12-23):否则历史 fallback 会把「无来源且失败数<阈值」
      // 一律当人工摘除,永久保活自动解摘永远不敢碰;反之解除时清掉 manual 才允许自动续期接管。
      if (changed.tempUnschedulable === true) {
        changed.extraMetadata = sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object(${UNSCHEDULABLE_SOURCE_KEY}, 'manual')`
      } else if (changed.tempUnschedulable === false) {
        changed.extraMetadata = sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) - ${UNSCHEDULABLE_SOURCE_KEY}::text`
      }
      if (Object.keys(changed).length === 0) return reply.send(success({ id: p.data.id }))
      const updated = await db
        .update(aiRelayAccountPool)
        .set({ ...changed, updatedAt: new Date() })
        .where(ownedAccountWhere(p.data.id, actorUserId))
        .returning({ id: aiRelayAccountPool.id })
      if (updated.length === 0) return reply.status(404).send(error(404, '账号不存在'))
      return reply.send(success({ id: updated[0] ? updated[0].id : p.data.id }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '更新账号失败'))
    }
  })

  // ===== 5. POST /admin/relay/accounts/:id/toggle — 启用/禁用 =====
  server.post('/admin/relay/accounts/:id/toggle', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const actorUserId = request.userId
    if (!actorUserId) return reply.status(401).send(error(401, '未登录'))
    try {
      const [row] = await dbRead
        .select({
          providerCode: aiRelayAccountPool.providerCode,
          ownerUserId: aiRelayAccountPool.ownerUserId,
          uid: aiRelayAccountPool.uid,
          isEnabled: aiRelayAccountPool.isEnabled,
        })
        .from(aiRelayAccountPool)
        .where(ownedAccountWhere(p.data.id, actorUserId))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, '账号不存在'))
      const next = !row.isEnabled
      const nextState: PoolAccountState = next ? 'enabled' : 'disabled'
      const changed = { isEnabled: next }
      await db
        .update(aiRelayAccountPool)
        .set({ ...changed, updatedAt: new Date() })
        .where(ownedAccountWhere(p.data.id, actorUserId))
      // O64:状态联动推送(号池启用态 = 签到侧调度权威)。推送失败落 pending 待重推,
      // 绝不阻塞 toggle 响应;pending 落库本身再失败只记日志,由对账收敛器兜底。
      const checkinPlatform = checkinPlatformFor(row.providerCode)
      if (checkinPlatform) {
        const push = await pushPoolState(
          checkinPlatform,
          { poolAccountId: p.data.id, ownerUserId: row.ownerUserId, uid: row.uid },
          nextState,
        )
        if (!push.ok) {
          try {
            await markCheckinSyncPending([p.data.id], 'state', nextState, push.error ?? '未知错误')
          } catch (e) {
            request.log.error(e, '[relay-account-pool] 签到状态待推标记失败,待对账收敛器兜底')
          }
        }
      }
      return reply.send(success({ id: p.data.id, isEnabled: next }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '切换启用状态失败'))
    }
  })

  // ===== 6. POST /admin/relay/accounts/:id/health — 触发健康检查 =====
  server.post('/admin/relay/accounts/:id/health', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    try {
      const [row] = await dbRead
        .select()
        .from(aiRelayAccountPool)
        .where(eq(aiRelayAccountPool.id, p.data.id))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, '账号不存在'))
      const adapter = getRelayAdapter(row.providerCode)
      if (!adapter) {
        return reply
          .status(400)
          .send(error(400, `平台 ${row.providerCode} 适配器未注册,无法健康检查`))
      }
      const ctx = { row, credentials: decryptAccountCredentials(row) }
      const outcome = await adapter.checkHealth(ctx, {
        proxyUrl: resolveAccountProxyUrl(row.proxyUrl),
      })
      const now = new Date()
      // 三态消费与调度器同源(healthStatusOf):未判定保留 unknown 不写 down,
      // 否则 5xx/网络抖动一次就把活号摘除(§0.3 取不到 ≠ 失效)。
      const status = healthStatusOf(outcome)
      await db
        .update(aiRelayAccountPool)
        .set({
          healthStatus: status,
          healthCheckedAt: now,
          lastErrorMessage:
            status === 'healthy' ? null : (outcome.error ?? '健康检查失败').slice(0, 500),
          consecutiveFailures: status === 'healthy' ? 0 : row.consecutiveFailures,
          updatedAt: now,
        })
        .where(eq(aiRelayAccountPool.id, row.id))
      return reply.send(
        success({
          id: row.id,
          ok: outcome.ok,
          status,
          indeterminate: outcome.indeterminate === true,
          error: outcome.error ?? null,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '健康检查失败'))
    }
  })

  // ===== 7. DELETE /admin/relay/accounts/:id =====
  server.delete('/admin/relay/accounts/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const actorUserId = request.userId
    if (!actorUserId) return reply.status(401).send(error(401, '未登录'))
    try {
      const deleted = await db.transaction(async (tx) => {
        const rows = await tx
          .select({
            id: aiRelayAccountPool.id,
            providerCode: aiRelayAccountPool.providerCode,
            uid: aiRelayAccountPool.uid,
            tokenEnc: aiRelayAccountPool.tokenEnc,
            refreshTokenEnc: aiRelayAccountPool.refreshTokenEnc,
            cookiesEnc: aiRelayAccountPool.cookiesEnc,
            secretsEnc: aiRelayAccountPool.secretsEnc,
            tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
          })
          .from(aiRelayAccountPool)
          .where(ownedAccountWhere(p.data.id, actorUserId))
          .limit(1)
        if (rows.length === 0) return []
        const target = rows[0]!
        const credFingerprint = poolAccountCredentialCoreFingerprint(target)
        // 人工删除同样留删除墓碑(同事务):否则本地旧镜像下一轮同步看不到生产行,
        // 会按 missing-in-prod 把刚删掉的号原样推回生产(2027-01-01 豆包重复行实测)。
        if (credFingerprint) {
          await recordPoolAccountTombstone(tx, {
            providerCode: target.providerCode,
            uid: target.uid,
            credFingerprint,
            deletedAt: new Date(),
          })
        }
        return tx
          .delete(aiRelayAccountPool)
          .where(ownedAccountWhere(p.data.id, actorUserId))
          .returning({
            id: aiRelayAccountPool.id,
            providerCode: aiRelayAccountPool.providerCode,
            ownerUserId: aiRelayAccountPool.ownerUserId,
            uid: aiRelayAccountPool.uid,
          })
      })
      if (deleted.length === 0) return reply.status(404).send(error(404, '账号不存在'))
      const removed = deleted[0]
      // O64:删除联动(签到侧停用保历史,不物理删)。号池行已不存在 ⇒ 推送失败无处落
      // pending,只记日志,由对账收敛器(O64 提交 5)扫差集兜底。
      if (removed) {
        const checkinPlatform = checkinPlatformFor(removed.providerCode)
        if (checkinPlatform) {
          const push = await pushPoolState(
            checkinPlatform,
            {
              poolAccountId: removed.id,
              ownerUserId: removed.ownerUserId,
              uid: removed.uid,
            },
            'pool_deleted',
          )
          if (!push.ok) {
            request.log.warn(
              { accountId: removed.id, err: push.error },
              '[relay-account-pool] pool_deleted 状态推送失败,待对账收敛器兜底',
            )
          }
        }
      }
      return reply.send(success({ id: removed ? removed.id : p.data.id }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '删除账号失败'))
    }
  })

  // ===== 8. POST /admin/relay/account-pool/sweep — 手动触发调度巡检 =====
  // body.ids 点名 = 只跑这些行(四档候选加 id 条件,全局对账/清理腿跳过);缺省整池单轮。
  const sweepBodySchema = z.object({
    ids: z.array(z.string().uuid()).max(500).optional(),
  })
  server.post('/admin/relay/account-pool/sweep', async (request, reply) => {
    const b = sweepBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const result = await sweepAccountPool(undefined, { ids: b.data.ids })
      return reply.send(success(result))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '账号池巡检执行失败'))
    }
  })

  // ===== 8b. GET /admin/relay/account-pool/tasks — 号池任务中心(观测聚合,2026-10-27) =====
  // 四载体任务折一张表:上次执行/下次执行/成败/能否触发;读不到的状态源如实 indeterminate。
  server.get('/admin/relay/account-pool/tasks', async (request, reply) => {
    try {
      const tasks = await collectRelayTaskStates({
        connection: server.redisForQueue,
        makeQueue: server.redisForQueue
          ? (queue) => {
              const q = new Queue(queue, { connection: server.redisForQueue! })
              return {
                getJobSchedulers: () => q.getJobSchedulers(),
                getJobs: async (types, start, end) => {
                  const jobs = await q.getJobs(types as never, start, end)
                  return jobs.map((j) => ({
                    name: j.name,
                    timestamp: j.timestamp,
                    failedReason: j.failedReason,
                  }))
                },
              }
            }
          : undefined,
        aiServiceUrl: config.AI_SERVICE_URL,
      })
      return reply.send(success({ tasks }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '任务状态聚合失败'))
    }
  })

  // ===== 8c. POST /admin/relay/account-pool/tasks/:id/run — 手动触发(bullmq 族) =====
  // 无触发口的任务回 400 + 真实出路(§0.8);触发结果永不冒绿。
  server.post('/admin/relay/account-pool/tasks/:id/run', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const def = RELAY_POOL_TASKS.find((t) => t.id === p.data.id)
    if (!def) return reply.status(404).send(error(404, `任务不存在: ${p.data.id}`))
    const outcome = await runRelayTaskById(p.data.id)
    if (!outcome) {
      return reply
        .status(400)
        .send(error(400, `任务「${def.name}」无手动触发口。${def.note ?? '该载体不由本进程调度'}`))
    }
    if (!outcome.ok) return reply.status(500).send(error(500, outcome.detail))
    return reply.send(success({ id: p.data.id, detail: outcome.detail }))
  })

  // ===== 9. GET /admin/relay/account-pool/usage/:id?days=7 — 单账号用量 =====
  // limit 默认 500、服务层 clamp 上限 1000;offset >= 0。返回 detail + detailTotal。
  const usageQuerySchema = z.object({
    days: z.coerce.number().int().min(1).max(90).default(7),
    limit: z.coerce.number().int().min(1).default(500),
    offset: z.coerce.number().int().min(0).default(0),
  })
  server.get('/admin/relay/account-pool/usage/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const q = usageQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    try {
      const result = await getAccountUsage(p.data.id, q.data.days, {
        limit: q.data.limit,
        offset: q.data.offset,
      })
      return reply.send(success(result))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询账号用量失败'))
    }
  })

  // ===== 21. POST /admin/relay/accounts/:id/checkin-resync — 单条重推签到同步 =====
  // 号池 = 凭证权威:解密现值重建载荷补推;成功清 pending,失败重落(attempts 累积)。
  server.post('/admin/relay/accounts/:id/checkin-resync', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const [row] = await dbRead
      .select()
      .from(aiRelayAccountPool)
      .where(eq(aiRelayAccountPool.id, p.data.id))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '账号不存在'))
    const platform = checkinPlatformFor(row.providerCode)
    if (!platform) {
      return reply.status(400).send(error(400, `平台 ${row.providerCode} 无签到引擎,无法同步`))
    }
    try {
      const credentials = decryptAccountCredentials(row)
      const acc = buildPoolSyncAccount({
        id: row.id,
        ownerUserId: row.ownerUserId,
        uid: row.uid ?? '',
        name: (row.name ?? '').slice(0, 128),
        token: credentials.token,
        refreshToken: credentials.refreshToken,
        credVersion: row.credVersion,
        enabled: row.isEnabled,
        proxyUrl: resolveAccountProxyUrl(row.proxyUrl),
        deviceId: row.deviceId,
        machineId: row.machineId,
        cosy: extractCosy(row.extraMetadata),
        extraMetadata: row.extraMetadata,
        providerCode: row.providerCode,
        deviceKeyPem: pemFromSecrets(credentials.secrets, 'deviceKeyPem'),
        devicePubPem: pemFromSecrets(credentials.secrets, 'devicePubPem'),
        planToken: zcodePlanJwtFromSecrets(credentials.secrets),
        secrets: credentials.secrets,
        tokenExpiresAt: row.tokenExpiresAt,
      })
      const push = await pushPoolSync(platform, [acc])
      if (push.ok && push.failed === 0) {
        await clearCheckinSyncPending([row.id])
        return reply.send(success({ pushed: push.pushed, skipped: push.skipped, pending: false }))
      }
      await markCheckinSyncPending([row.id], 'cred', null, push.error ?? '重推失败')
      return reply.status(502).send(error(502, push.error ?? '签到同步推送失败,已留待重试'))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '重推签到同步失败'))
    }
  })

  // ===== 22. POST /admin/relay/account-pool/checkin-status — 批量点查签到状态 =====
  // 号池页「签到」列数据源(设计 §11):按页内 id 批量点查 ai-service 端点 4,
  // 单批 ≤ 20(一页),不做全表拉取;平台无签到引擎/账号未同步 → found:false 明示。
  const checkinStatusBodySchema = z.object({
    ids: z.array(z.string().min(1)).min(1).max(20),
  })
  const reauthStatusQuerySchema = z.object({
    provider: z.string().min(1).max(64).optional(),
    owner: z.string().min(1).max(64).optional(),
  })
  server.post('/admin/relay/account-pool/checkin-status', async (request, reply) => {
    const b = checkinStatusBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const rows = await dbRead
      .select({
        id: aiRelayAccountPool.id,
        providerCode: aiRelayAccountPool.providerCode,
        ownerUserId: aiRelayAccountPool.ownerUserId,
        uid: aiRelayAccountPool.uid,
        name: aiRelayAccountPool.name,
        isEnabled: aiRelayAccountPool.isEnabled,
        healthStatus: aiRelayAccountPool.healthStatus,
        tempUnschedulable: aiRelayAccountPool.tempUnschedulable,
        tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
        lastErrorMessage: aiRelayAccountPool.lastErrorMessage,
        hasRefreshToken:
          sql<boolean>`case when ${aiRelayAccountPool.refreshTokenEnc} is not null and ${aiRelayAccountPool.refreshTokenEnc} <> '' then true else false end`.as(
            'has_refresh_token',
          ),
      })
      .from(aiRelayAccountPool)
      .where(inArray(aiRelayAccountPool.id, b.data.ids))
    const byId = new Map(rows.map((r) => [r.id, r]))
    // 与 reauth-status 共用同一分类器;skip/幂等已签不会被标,down 固定归 account_down。
    const reauthOf = (
      row: (typeof rows)[number],
      record: ReturnType<typeof parseCheckinLastRecord>,
    ) => {
      const r = classifyPoolRow(
        {
          id: row.id,
          providerCode: row.providerCode,
          uid: row.uid,
          name: row.name,
          isEnabled: row.isEnabled,
          healthStatus: row.healthStatus,
          tempUnschedulable: row.tempUnschedulable,
          tokenExpiresAt: row.tokenExpiresAt,
          hasRefreshToken: row.hasRefreshToken,
          lastErrorMessage: row.lastErrorMessage,
          refreshSupported: isRefreshableProviderCode(row.providerCode),
        },
        record ?? null,
      )
      return {
        needsReauth: r.needsReauth,
        reauthReason: r.reason,
        reauthReasons: r.reasons,
        reauthDetail: r.detail,
        reauthNextAction: r.nextAction,
      }
    }
    const items: Record<string, unknown> = {}
    for (const id of b.data.ids) {
      const row = byId.get(id)
      if (!row) {
        items[id] = { found: false, error: '号池账号不存在' }
        continue
      }
      const platform = checkinPlatformFor(row.providerCode)
      if (!platform) {
        // 无签到引擎不等于无需人工:down/到期无续期仍要标出来(凭据有效的 unsupported 不标)
        items[id] = { found: false, noEngine: true, ...reauthOf(row, null) }
        continue
      }
      const status = await fetchPoolStatus(platform, {
        poolAccountId: row.id,
        ownerUserId: row.ownerUserId,
        uid: row.uid ?? '',
      })
      items[id] = {
        ...status,
        ...reauthOf(row, status.found ? parseCheckinLastRecord(status.lastRecord) : null),
      }
    }
    return reply.send(success({ items }))
  })

  // ===== 31. GET /admin/relay/account-pool/reauth-status — 待人工处理账号机读面 =====
  // 与 22 的分工:22 是页内 ≤20 的实钻点查,本端点是一次全量 + 一次签到侧拉取,
  // 给运维/巡检读 provider × reason 计数。签到侧不可达时只降级 claim 证据,
  // `checkinSource.ok=false` 显式报错 —— 绝不把「没拉到」写成「没有 claim 失败」。
  server.get('/admin/relay/account-pool/reauth-status', async (request, reply) => {
    const q = reauthStatusQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    const { provider, owner } = q.data
    if (owner === 'me' && !request.userId) return reply.status(401).send(error(401, '未登录'))
    const conds: SQL[] = []
    const ownerCond = ownerListCondition(owner, request.userId)
    if (ownerCond) conds.push(ownerCond)
    // 应用上架平台账号没有 AI 中转凭据,不进待人工处理/重登统计面(与列表 category=relay 同口径)
    conds.push(notInArray(aiRelayAccountPool.providerCode, [...STORE_PROVIDER_CODES]))
    if (provider) conds.push(eq(aiRelayAccountPool.providerCode, provider))
    const where = conds.length > 0 ? and(...conds) : undefined
    try {
      const [rows, checkin] = await Promise.all([
        dbRead.select(safeProjection).from(aiRelayAccountPool).where(where),
        fetchPoolAccounts(),
      ])
      const poolRows: PoolReauthRow[] = rows.map((row) => ({
        id: row.id,
        providerCode: row.providerCode,
        uid: row.uid,
        name: row.name,
        isEnabled: row.isEnabled,
        healthStatus: row.healthStatus,
        tempUnschedulable: row.tempUnschedulable,
        tokenExpiresAt: row.tokenExpiresAt,
        hasRefreshToken: row.hasRefreshToken,
        lastErrorMessage: row.lastErrorMessage,
        refreshSupported: isRefreshableProviderCode(row.providerCode),
      }))
      const report = buildReauthReport(poolRows, checkin)
      return reply.send(
        success({
          generatedAt: new Date().toISOString(),
          total: rows.length,
          needsReauth: report.counts.total,
          counts: report.counts,
          checkinSource: report.checkinSource,
          items: report.items,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '读取待人工处理账号失败'))
    }
  })

  /** 签到 record 的说明文本(截断 500),认不出返回 null。 */
  function checkinRecordMessage(record: unknown): string | null {
    if (!record || typeof record !== 'object') return null
    const v = (record as Record<string, unknown>).message
    if (typeof v !== 'string' || !v) return null
    return v.slice(0, 500)
  }

  // ===== 23. POST /admin/relay/accounts/:id/checkin-run — 立即签到 =====
  // 转发 ai-service pool-run(系统 owner 面,尊重冷却/限流):429 原样透传,
  // 让 admin 看到「冷却中,剩余 Xs」而不是笼统失败。
  server.post('/admin/relay/accounts/:id/checkin-run', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const [row] = await dbRead
      .select({
        providerCode: aiRelayAccountPool.providerCode,
        ownerUserId: aiRelayAccountPool.ownerUserId,
        uid: aiRelayAccountPool.uid,
      })
      .from(aiRelayAccountPool)
      .where(eq(aiRelayAccountPool.id, p.data.id))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '账号不存在'))
    const platform = checkinPlatformFor(row.providerCode)
    if (!platform) {
      return reply.status(400).send(error(400, `平台 ${row.providerCode} 无签到引擎,无法签到`))
    }
    const r = await postPoolRun(platform, {
      poolAccountId: p.data.id,
      ownerUserId: row.ownerUserId,
      uid: row.uid ?? '',
    })
    if (r.ok) {
      // 签到历史按天落一条(2026-11-17):streak 判据的唯一序列来源。
      // 写失败一律吞掉、不影响主流程 —— 签到本身已经成功,不该让 admin 看到 500;
      // 幂等靠 (account_id, day) 唯一索引,10:05 主跑与 11:00/12:30 补跑不会记三条。
      await db
        .insert(aiRelayCheckinHistory)
        .values({
          accountId: p.data.id,
          providerCode: row.providerCode,
          day: todayInUtc8(),
          status: deriveCheckinStatus(r.record),
          message: checkinRecordMessage(r.record),
        })
        .onConflictDoNothing({
          target: [aiRelayCheckinHistory.accountId, aiRelayCheckinHistory.day],
        })
        .catch(() => undefined)
      return reply.send(success({ record: r.record }))
    }
    // 404(未同步)/429(冷却/限流)原样透传;502(网络)由 ai-service 不可达导致
    const status = r.httpStatus === 404 || r.httpStatus === 429 ? r.httpStatus : 502
    return reply.status(status).send(error(status, r.error ?? '触发签到失败'))
  })

  // ===== 28. GET /admin/relay/accounts/:id/tasks — WorkBuddy 任务清单(O68) =====
  // 转发 ai-service /api/checkin/accounts/{id}/tasks(立即签到同款纪律):
  // unjudged 显式透传;响应形状读不出清单 ⇒ ok:false + unjudged:true(不冒充空列表)。
  server.get('/admin/relay/accounts/:id/tasks', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const target = await resolveWorkbuddyTaskTarget(p.data.id)
    if (!target.ok) {
      return reply.status(target.status).send(error(target.status, target.message))
    }
    // 20s 短缓存(只命中成功且带清单的响应;失败与 unjudged 一律不入缓存)
    const cachedTasks = tasksCache.get(target.checkinAccountId)
    if (cachedTasks && Date.now() - cachedTasks.at < TASKS_CACHE_TTL_MS) {
      reply.header('X-Tasks-Cache', 'hit')
      return reply.send(success(cachedTasks.payload))
    }
    reply.header('X-Tasks-Cache', 'miss')
    try {
      const resp = await aiServiceFetch(
        request,
        `/api/checkin/accounts/${target.checkinAccountId}/tasks`,
        { signal: AbortSignal.timeout(30_000) },
      )
      const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null
      if (!resp.ok) {
        const status = upstreamTaskErrorStatus(resp.status)
        return reply
          .status(status)
          .send(
            error(status, `任务清单获取失败 HTTP ${resp.status}${upstreamTaskErrorDetail(body)}`),
          )
      }
      const rawTasks = Array.isArray(body?.tasks) ? (body!.tasks as unknown[]) : null
      const listed = rawTasks !== null
      const tasks = listed
        ? rawTasks.map(normalizeTaskItem).filter((x): x is NormalizedTaskItem => x !== null)
        : []
      const engineOk = body !== null && body.ok === true
      const unjudged = body?.unjudged === true || !listed || !engineOk
      const payload = {
        ok: engineOk && listed,
        tasks,
        reason: strOrNull(body?.reason),
        // 引擎自报未判定 ∨ 形状读不出清单 ⇒ 未判定;两者都不是才算"判过"
        unjudged,
      }
      // 只缓存"判过且带清单"的结果:未判定不进缓存,避免把"没问到"粘成 20s 的结论
      if (!unjudged) {
        if (tasksCache.size >= TASKS_CACHE_MAX) tasksCache.clear()
        tasksCache.set(target.checkinAccountId, { at: Date.now(), payload })
      }
      return reply.send(success(payload))
    } catch (e) {
      request.log.error(e)
      return reply.status(502).send(error(502, '任务清单服务暂不可用'))
    }
  })

  // ===== 29. POST /admin/relay/accounts/:id/task-run — WorkBuddy 任务手动触发(O68) =====
  // body {kind, dryRun?} → 上游 {kind, dry_run};429/404 原样透传;
  // credit/energy delta 形状读不出 = null + unjudged,绝不用 0 冒充"没拿到"。
  server.post('/admin/relay/accounts/:id/task-run', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const b = taskRunBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const target = await resolveWorkbuddyTaskTarget(p.data.id)
    if (!target.ok) {
      return reply.status(target.status).send(error(target.status, target.message))
    }
    try {
      const resp = await aiServiceFetch(
        request,
        `/api/checkin/accounts/${target.checkinAccountId}/task-run`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ kind: b.data.kind, dry_run: b.data.dryRun ?? false }),
          signal: AbortSignal.timeout(60_000),
        },
      )
      const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null
      if (!resp.ok) {
        const status = upstreamTaskErrorStatus(resp.status)
        return reply
          .status(status)
          .send(error(status, `任务触发失败 HTTP ${resp.status}${upstreamTaskErrorDetail(body)}`))
      }
      // 2xx 但对象面读不出(ok 非布尔 / delta 族整体缺失)⇒ unjudged 如实标注
      const engineOk = body !== null && typeof body.ok === 'boolean' ? (body.ok as boolean) : false
      const shaped = body !== null && typeof body.ok === 'boolean'
      return reply.send(
        success({
          ok: engineOk,
          kind: b.data.kind,
          accepted: strArray(body?.accepted),
          claimed: strArray(body?.claimed),
          creditDelta: numOrNull(body?.credit_delta),
          energyDelta: numOrNull(body?.energy_delta),
          reason: strOrNull(body?.reason),
          unjudged: body?.unjudged === true || !shaped,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(502).send(error(502, '任务触发服务暂不可用'))
    }
  })

  // ===== 10. POST /admin/relay/accounts/:id/claim — 认领账号 =====
  const claimBodySchema = z.object({ note: z.string().max(500).optional() })
  server.post('/admin/relay/accounts/:id/claim', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const b = claimBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const userId = request.jwtPayload?.userId
    // 绝不允许写入 claimedBy=null:否则该号「已认领但无人能认领」永久卡死
    if (!userId) return reply.status(400).send(error(400, '无法识别操作者,不能认领账号'))
    try {
      const now = new Date()
      // 原子认领:条件写 + RETURNING,杜绝「先读后判断再写」被并发穿透
      const updated = await db
        .update(aiRelayAccountPool)
        .set({
          claimStatus: 'claimed',
          claimedBy: userId,
          claimedAt: now,
          claimNote: b.data.note ?? null,
          updatedAt: now,
        })
        .where(
          and(
            eq(aiRelayAccountPool.id, p.data.id),
            or(isNull(aiRelayAccountPool.claimedBy), eq(aiRelayAccountPool.claimedBy, userId)),
          ),
        )
        .returning({
          id: aiRelayAccountPool.id,
          claimStatus: aiRelayAccountPool.claimStatus,
          claimedBy: aiRelayAccountPool.claimedBy,
          claimedAt: aiRelayAccountPool.claimedAt,
          claimNote: aiRelayAccountPool.claimNote,
        })
      if (updated.length === 0) {
        // 0 行:再查存在性区分 404(不存在)与 409(已被他人认领)
        const [row] = await dbRead
          .select({ claimedBy: aiRelayAccountPool.claimedBy })
          .from(aiRelayAccountPool)
          .where(eq(aiRelayAccountPool.id, p.data.id))
          .limit(1)
        if (!row) return reply.status(404).send(error(404, '账号不存在'))
        return reply
          .status(409)
          .send(error(409, `该账号已被认领(认领人: ${row.claimedBy ?? '未知'})`))
      }
      return reply.send(success(updated[0]))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '认领账号失败'))
    }
  })

  // ===== 11. POST /admin/relay/accounts/:id/release — 释放认领 =====
  // 默认只能本人释放(非本人 409);force=true 供运维强制释放并留 warn 记录。
  const releaseBodySchema = z.object({ force: z.boolean().optional() })
  server.post('/admin/relay/accounts/:id/release', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const b = releaseBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const userId = request.jwtPayload?.userId
    if (!userId) return reply.status(400).send(error(400, '无法识别操作者,不能释放认领'))
    const force = b.data.force === true
    try {
      const now = new Date()
      const updated = await db
        .update(aiRelayAccountPool)
        .set({
          claimStatus: 'unclaimed',
          claimedBy: null,
          claimedAt: null,
          claimNote: null,
          updatedAt: now,
        })
        .where(
          force
            ? eq(aiRelayAccountPool.id, p.data.id)
            : and(
                eq(aiRelayAccountPool.id, p.data.id),
                or(isNull(aiRelayAccountPool.claimedBy), eq(aiRelayAccountPool.claimedBy, userId)),
              ),
        )
        .returning({
          id: aiRelayAccountPool.id,
          claimStatus: aiRelayAccountPool.claimStatus,
          claimedBy: aiRelayAccountPool.claimedBy,
          claimedAt: aiRelayAccountPool.claimedAt,
          claimNote: aiRelayAccountPool.claimNote,
        })
      if (updated.length === 0) {
        const [row] = await dbRead
          .select({ claimedBy: aiRelayAccountPool.claimedBy })
          .from(aiRelayAccountPool)
          .where(eq(aiRelayAccountPool.id, p.data.id))
          .limit(1)
        if (!row) return reply.status(404).send(error(404, '账号不存在'))
        return reply
          .status(409)
          .send(error(409, `该账号由 ${row.claimedBy ?? '他人'} 认领,只能本人释放`))
      }
      if (force) {
        request.log.warn(
          { accountId: p.data.id, operator: userId },
          '[relay-account-pool] 管理员强制释放认领(force=true)',
        )
      }
      return reply.send(success(updated[0]))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '释放认领失败'))
    }
  })

  // ===== 12. GET /admin/relay/model-catalog — 模型目录/别名列表 =====
  const catalogListQuerySchema = z.object({
    provider: z.transform(emptyToUndefined).pipe(z.string().max(64).optional()),
  })
  server.get('/admin/relay/model-catalog', async (request, reply) => {
    const q = catalogListQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    try {
      const list = await listModelCatalog(q.data.provider)
      return reply.send(success({ list, total: list.length }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询模型目录失败'))
    }
  })

  // ===== 13. POST /admin/relay/model-catalog — 新建别名映射 =====
  const createCatalogBodySchema = z.object({
    providerCode: z.string().min(1).max(64),
    upstreamModel: z.string().min(1).max(128),
    alias: z.string().min(1).max(128),
    displayName: z.string().max(256).nullable().optional(),
    enabled: z.boolean().optional(),
  })
  server.post('/admin/relay/model-catalog', async (request, reply) => {
    const b = createCatalogBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const row = await createModelCatalog(b.data)
      return reply.status(201).send(success(row))
    } catch (e) {
      if ((e as { code?: string })?.code === '23505') {
        return reply.status(400).send(error(400, '该 provider 下别名已存在'))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '创建模型目录条目失败'))
    }
  })

  // ===== 14. DELETE /admin/relay/model-catalog/:id =====
  server.delete('/admin/relay/model-catalog/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    try {
      const deleted = await deleteModelCatalog(p.data.id)
      if (!deleted) return reply.status(404).send(error(404, '模型目录条目不存在'))
      return reply.send(success({ id: p.data.id, deleted: true }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '删除模型目录条目失败'))
    }
  })

  // ===== 15. GET /admin/relay/proxy-pool — 代理池列表 =====
  server.get('/admin/relay/proxy-pool', async (request, reply) => {
    const q = proxyPoolListQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    const result = await listProxies(q.data)
    if (!result.ok) return reply.status(500).send(error(500, '查询代理池失败'))
    return reply.send(
      success({
        list: result.list,
        total: result.total,
        page: q.data.page,
        pageSize: q.data.pageSize,
      }),
    )
  })

  // ===== 16. POST /admin/relay/proxy-pool — 新增代理 =====
  server.post('/admin/relay/proxy-pool', async (request, reply) => {
    const b = createProxyBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const result = await createProxy(b.data)
    if (!result.ok) {
      if (result.reason === 'duplicate') {
        return reply.status(409).send(error(409, '该代理地址已存在'))
      }
      return reply.status(500).send(error(500, '新增代理失败'))
    }
    return reply.status(201).send(success(result.row))
  })

  // ===== 17. PATCH /admin/relay/proxy-pool/:id — 更新代理 =====
  server.patch('/admin/relay/proxy-pool/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const b = updateProxyBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const patch: UpdateProxyPatch = {}
    if (b.data.status !== undefined) patch.status = b.data.status
    if (b.data.boundAccountId !== undefined) patch.boundAccountId = b.data.boundAccountId
    if (b.data.proxyUrl !== undefined) patch.proxyUrl = b.data.proxyUrl
    const result = await updateProxy(p.data.id, patch)
    if (!result.ok) {
      if (result.reason === 'not_found') return reply.status(404).send(error(404, '代理不存在'))
      if (result.reason === 'duplicate')
        return reply.status(409).send(error(409, '该代理地址已存在'))
      return reply.status(500).send(error(500, '更新代理失败'))
    }
    return reply.send(success(result.row))
  })

  // ===== 18. DELETE /admin/relay/proxy-pool/:id — 删除代理 =====
  server.delete('/admin/relay/proxy-pool/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const result = await deleteProxy(p.data.id)
    if (!result.ok) return reply.status(500).send(error(500, '删除代理失败'))
    if (!result.deleted) return reply.status(404).send(error(404, '代理不存在'))
    return reply.send(success({ id: p.data.id, deleted: true }))
  })

  // ===== 19. POST /admin/relay/proxy-pool/:id/check — 人工标记活性 =====
  server.post('/admin/relay/proxy-pool/:id/check', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const b = checkProxyBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const found = await getProxyById(p.data.id)
    if (!found.ok) {
      if (found.reason === 'not_found') return reply.status(404).send(error(404, '代理不存在'))
      return reply.status(500).send(error(500, '查询代理失败'))
    }
    await markProxyChecked(found.row.proxyUrl, b.data.alive)
    return reply.send(success({ id: found.row.id, alive: b.data.alive }))
  })

  // ===== 20. POST /admin/relay/accounts/:id/quota — 按需查余额(不进调度轮询) =====
  server.post('/admin/relay/accounts/:id/quota', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    try {
      const [row] = await dbRead
        .select()
        .from(aiRelayAccountPool)
        .where(eq(aiRelayAccountPool.id, p.data.id))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, '账号不存在'))
      const adapter = getRelayAdapter(row.providerCode)
      if (!adapter) {
        return reply
          .status(400)
          .send(error(400, `平台 ${row.providerCode} 适配器未注册,无法查余额`))
      }
      // 平台无已实证余额端点 ⇒ 如实"未支持",不得拿 0 冒充(0 在面板读成积分耗尽)。
      // 判据走集中纯函数(§0.6 单一真相源):方法存在 且 未声明 quotaSupported:false。
      // 五个无公开端点的平台虽实装了 getQuota,那只是探测空壳;旧判法 `!adapter.getQuota`
      // 对它们恒命中不了 ⇒ 白发探测请求、探测 401 还误触发刷新重试。此处一次收口。
      if (!hasVerifiedQuotaEndpoint(adapter)) {
        return reply
          .status(400)
          .send(error(400, `平台 ${row.providerCode} 无已实证的余额端点(未支持)`))
      }
      // 首查直接用库里的票;只有上游**当场**判为鉴权失效才刷新重试一次。
      // authFailed 由适配器按它自己量到的 HTTP 状态码给出,不是文案匹配(§check-error-code-not-text-matching);
      // 不以库里 tokenExpiresAt 为准 —— 现读实证:上游已回 401 code 1001,而该列仍记着未来到期时刻,
      // 按时间戳触发自愈会让这一格整条不生效。形态与转发链路 chat 的 401 自愈一致,仍只重试一次。
      let live = row
      let outcome = await adapter.getQuota(
        { row: live, credentials: decryptAccountCredentials(live) },
        { proxyUrl: resolveAccountProxyUrl(live.proxyUrl) },
      )
      let attemptedRefresh = false
      if (!outcome.ok && outcome.authFailed && adapter.refreshToken) {
        attemptedRefresh = true
        await refreshOne(live)
        const [fresh] = await dbRead
          .select()
          .from(aiRelayAccountPool)
          .where(eq(aiRelayAccountPool.id, p.data.id))
          .limit(1)
        live = fresh ?? live
        outcome = await adapter.getQuota(
          { row: live, credentials: decryptAccountCredentials(live) },
          { proxyUrl: resolveAccountProxyUrl(live.proxyUrl) },
        )
      }
      // 上游**当场明确拒收**凭据(刷新后仍 401,或压根没有自救通道)⇒ 必须收敛到期列并判死,
      // 与巡检共用 markAccountAuthRejected 这一个实现。否则管理面拿到了硬证据却不落库:
      // 过期票继续冒充可用,该号继续被刷新与选中(2026-10-30 大屏"已过期"常红的成因之一)。
      if (!outcome.ok && outcome.authFailed) {
        await markAccountAuthRejected(live.id, outcome.error ?? null)
      }
      return reply.send(
        success({
          id: live.id,
          providerCode: live.providerCode,
          ok: outcome.ok,
          error: outcome.error ?? null,
          quota: outcome.quota ?? null,
          attemptedRefresh,
          queriedAt: new Date().toISOString(),
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '余额查询失败'))
    }
  })

  // ===== 24. POST /admin/relay/accounts/:id/models — 按需点查可用模型清单 =====
  // 形状统一:优先富契约 listModelsDetailed(qoder 走本机 CLI --list-models,scope=本机登录态),
  // 否则回落既有 listModels(string[],trae/workbuddy/codearts/grokbot/lingma 等)逐名包装。
  // 两者都无(如 minimax,模型清单端点未实证)⇒ 如实 400 未支持,绝不编造清单。
  server.post('/admin/relay/accounts/:id/models', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    try {
      const [row] = await dbRead
        .select()
        .from(aiRelayAccountPool)
        .where(eq(aiRelayAccountPool.id, p.data.id))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, '账号不存在'))
      const adapter = getRelayAdapter(row.providerCode)
      if (!adapter) {
        return reply
          .status(400)
          .send(error(400, `平台 ${row.providerCode} 适配器未注册,无法查模型清单`))
      }
      if (typeof adapter.listModelsDetailed === 'function') {
        // qoder 通路:CLI 用本机登录态,不消费库凭据;结果 scope 原样透传(管理页须展示语义)
        const outcome = await adapter.listModelsDetailed(
          { row, credentials: decryptAccountCredentials(row) },
          { proxyUrl: resolveAccountProxyUrl(row.proxyUrl) },
        )
        return reply.send(
          success({
            id: row.id,
            providerCode: row.providerCode,
            ok: outcome.ok,
            error: outcome.error ?? null,
            scope: outcome.scope ?? null,
            models: outcome.models ?? [],
            queriedAt: new Date().toISOString(),
          }),
        )
      }
      if (typeof adapter.listModels === 'function') {
        const names = await adapter.listModels(
          { row, credentials: decryptAccountCredentials(row) },
          { proxyUrl: resolveAccountProxyUrl(row.proxyUrl) },
        )
        return reply.send(
          success({
            id: row.id,
            providerCode: row.providerCode,
            ok: true,
            error: null,
            scope: 'upstream-account',
            models: (Array.isArray(names) ? names : []).map((n) => ({ name: String(n) })),
            queriedAt: new Date().toISOString(),
          }),
        )
      }
      return reply
        .status(400)
        .send(error(400, `平台 ${row.providerCode} 无已实证的模型清单通路(未支持)`))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '模型清单查询失败'))
    }
  })

  // ===== 25. POST /admin/relay/accounts/:id/complete-phone — 人工补全手机号 =====
  // 号池统一名 = 官方绑定手机号全号(2026-10-28 规约)。掩码名账号(如 Trae 的
  // 180******69)由机主提供全号后在此归位:前3后2不吻合默认 400 拒收(带 force=true
  // 走机主换绑强制通道,via=owner_override),现名已是全号且不一致 409(force 也不放开)。
  // 改名联动 cred_version 前进 + 签到副本传播(判据单源 service)。
  server.post('/admin/relay/accounts/:id/complete-phone', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    const b = completePhoneBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const force = b.data.force === true
      const r = await completeAccountPhone(
        p.data.id,
        b.data.phone,
        force ? 'owner_override' : 'manual',
        { force },
      )
      if (r.code === 'not_found')
        return reply.status(404).send(error(404, r.message ?? '账号不存在'))
      if (r.code === 'invalid_phone' || r.code === 'mask_mismatch') {
        return reply.status(400).send(error(400, r.message ?? '手机号不合规'))
      }
      if (r.code === 'already_full') {
        return reply.status(409).send(error(409, r.message ?? '现名已是全号'))
      }
      return reply.send(
        success({
          id: r.id,
          oldName: r.oldName,
          name: r.name,
          changed: r.changed,
          message: r.message,
          checkinSync: r.checkinSync,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '手机号补全失败'))
    }
  })

  // ===== 26. POST /admin/relay/account-pool/match-phone — 批量候选号自动归位 =====
  // 机主一次性给一组全号:前3后2 双向唯一命中才自动改名,歧义/无命中如实挂报告
  // 待人工(绝不猜号归位)。响应零凭据,只含 id/名/候选号。
  server.post('/admin/relay/account-pool/match-phone', async (request, reply) => {
    const b = matchPhoneBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const report = await matchPhoneCandidates(b.data.phones)
      return reply.send(success(report))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '批量候选匹配失败'))
    }
  })

  // ===== 27. POST /admin/relay/accounts/:id/login-local — 把该号写进本机客户端登录态 =====
  // 支持 trae(重封 storage.json byteCrypto 信封)与 codex/opencode/minimax/zcode/
  // codearts/qoder(scripts/local-login.mjs 重封各自存储);客户端登录态是整份会话(导入时
  // 存成会话模板),用池内最新凭证打补丁后写回。写前必留同目录备份,失败可人工回滚。
  // 其余平台返回 409 并点名「无法离线重封」的具体原因(见 LOCAL_LOGIN_UNSUPPORTED_REASONS)。
  server.post('/admin/relay/accounts/:id/login-local', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, 'id 非法'))
    try {
      const [row] = await dbRead
        .select()
        .from(aiRelayAccountPool)
        .where(eq(aiRelayAccountPool.id, p.data.id))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, '账号不存在'))
      const result = await loginAccountLocal(row)
      return reply.send(success(result))
    } catch (e) {
      if (e instanceof LocalLoginError) {
        return reply.status(e.status).send(error(e.status, e.message))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '写入本机登录态失败'))
    }
  })

  // ===== 30. GET /admin/relay/pool-policy — 号池选号策略只读面(O93) =====
  // 立因:八枚 IHUI_RELAY_POOL_* 钮此前只活在代码里(改前实测 .env.example 零命中),
  // 换机/排障无从发现,运维在面板上也看不到"当前生效档位到底是哪一档"。
  // 判据零复算:整档视图来自 relayPoolPolicyView()(现读 process.env,与 forwarder
  // 每请求现读走同一批 env 解析原语);路由不自己解析任何钮值(§0.6)。
  // 鉴权形态与本文件其余 29 条逐字相同 = 插件级 preHandler=requireAdmin,其内部按
  // `includeInternalChannel:false` 只认人用 JWT(内部服务令牌打不开 admin 面),不新造通道。
  // mutable:false 是设计而非缺陷:钮住在进程级 env,运行时改不动;写端点只会造出
  // "面板能点但改不动"的假旋钮(§0.9:判据必须真生效)。改档出路 = .env → 重启 api 进程。
  server.get('/admin/relay/pool-policy', async (request, reply) => {
    try {
      const view = relayPoolPolicyView()
      return reply.send(
        success({
          ...view,
          mutable: false,
          hint: '八枚钮的生效值来自 api 进程启动后读到的 IHUI_RELAY_POOL_*(见 apps/api/.env.example 与仓根 .env.example 的同名分节)。改档请写进 .env 后重启 apps/api 进程生效 —— env 是进程级读取,非热加载;本端点刻意只提供读面,不提供写入。',
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '选号策略读取失败'))
    }
  })

  // ===== 32. POST /admin/relay/desktop-shortcut/install — 一键安装桌面切号快捷方式(2026-11-15 立) =====
  // 浏览器沙箱落不了 .lnk,唯一诚实通路 = 驱动 api 宿主机(pwsh)执行仓内唯一真相源安装器
  // scripts/install-relay-shortcut.ps1。同机边界与 27 登录本机逐字一致:api 宿主不是
  // win32 / 缺安装器 / 缺 pwsh 一律 409 点名出路,§0.3 不记绿也不冒充"已安装"。
  server.post('/admin/relay/desktop-shortcut/install', async (request, reply) => {
    try {
      const result = await installDesktopShortcut()
      return reply.send(success(result))
    } catch (e) {
      if (e instanceof DesktopShortcutError) {
        return reply.status(e.status).send(error(e.status, e.message))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '桌面切号快捷方式安装失败'))
    }
  })
}

export default relayAccountPoolRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
