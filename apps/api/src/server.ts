// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { IncomingMessage } from 'node:http'
import Fastify, {
  type FastifyInstance,
  type FastifyError,
  type FastifyReply,
  type FastifyRequest,
} from 'fastify'
import cors from '@fastify/cors'
import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import rateLimit, { type FastifyRateLimitStoreCtor } from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import underPressure from '@fastify/under-pressure'
import websocket from '@fastify/websocket'
import { pino } from 'pino'
import { mkdirSync } from 'node:fs'

import { registerRoutes } from './routes/index.js'
import { startRelayLibraryAutoUpdate } from './jobs/relay-library-skill-autoupdate.js'
import { agentRegistryRoutes } from './routes/agent-registry.js'
import { agentRegistryInternalRoutes } from './routes/agent-registry-internal.js'
import { workspaceAgentsInternalRoutes } from './routes/workspace-agents-internal.js'
// 2026-12-07 补挂载:总管工具侧已就绪 —— ai-service internal_ticket 白名单已登记 scope
// 'subagent-roles' 与 'fleet-overview',且 master_tools/subagent_roles.py:171 已在调
// /api/internal/subagent-roles/ops;API 侧此前漏注册 ⇒ 工具恒 404。
import { subagentRolesInternalRoutes } from './routes/subagent-roles-internal.js'
import { fleetInternalRoutes } from './routes/fleet-internal.js'
import { livenessRoutes } from './routes/liveness.js'
import { relayDiagnosticsRoutes } from './routes/admin/relay-diagnostics.js'
import { systemUpdateCheckRoutes } from './routes/admin/update-check.js'
import { relayModelAvailabilityRoutes } from './routes/admin/relay-model-availability.js'
import { relayDsmlParseRoutes } from './routes/admin/relay-dsml-parse.js'
import { relayCheckinStreakRoutes } from './routes/admin/relay-checkin-streak.js'
import { relayDeviceIdentityRoutes } from './routes/admin/relay-device-identity.js'
import { relayClientConfigRoutes } from './routes/admin/relay-client-config.js'
import { relayWelfareClaimRoutes } from './routes/admin/relay-welfare-claim.js'
import { relayAccessKitRoutes } from './routes/admin/relay-access-kit.js'
import { relayCosyCapabilityRoutes } from './routes/admin/relay-cosy-capability.js'
import { relaySigningAdminRoutes } from './routes/admin/relay-signing-admin.js'
import {
  LOG_REDACT_CENSOR,
  LOG_REDACT_PATHS,
  redactCredentialText,
  redactErrorForLog,
} from './utils/redact-credential-text.js'
import {
  adminImmutabilityMessage,
  causeChainText,
  invalidInputSyntaxMessage,
} from './utils/error-cause-chain.js'
import { llmVerifyKeyRoutes } from './routes/llm-verify-key.js'
import { downloadsRoutes } from './routes/downloads.js'
import { netAccelSubscriptionRoutes } from './routes/net-accel-subscription.js'
import { staticFontRoutes } from './routes/static-fonts.js'
import { crashReportsRoutes } from './routes/crash-reports.js'
import {
  evaluateOriginAllowance,
  DESKTOP_ORIGINS,
  MOBILE_CAP_ORIGINS,
  deriveCorsAllowanceInputs,
} from './plugins/cors-origin.js'

import { setFastify } from './utils/logger.js'
import { publicUploadsDir } from './utils/upload-paths.js'
import { wildcardContentTypeParser, applyUploadsStaticHardening } from './utils/static-hardening.js'
import { isAppError } from './errors/index.js'
import { config, isDevelopmentRuntime } from './config/index.js'
// L06:请求接收上界由运行时策略提供,并随热更新同步(见下方 requestTimeout 处)
import { getRuntimePolicy, subscribeRuntimePolicy } from './config/runtime-policy.js'
import { GLOBAL_JSON_BODY_LIMIT } from './config/body-limits.js'
import authPlugin from './plugins/auth.js'
// O4 数据作用域闸:统一调用主体(principal)必须在 rls-context 之前注册 ——
// 它挂的 onRequest 钩子用 AsyncLocalStorage.run(store, () => next()) 包住后续整条
// 生命周期(Fastify onRequest 钩子按注册顺序执行),之后 preHandler/handler 内的
// dbScoped() 查询才看得见"这次调用是谁 + 命中哪个能力"。
import principalPlugin from './plugins/principal.js'
import rlsContextPlugin from './plugins/rls-context.js'
import authDefaultDenyPlugin from './plugins/auth-default-deny.js'
import auditPlugin from './plugins/audit.js'
import uploadScannerPlugin from './plugins/upload-scanner.js'
// BUG-4:网络分段的"公开路由"判定复用单一真相源(plugins/public-paths.ts),与鉴权闸/租户绕过同一把尺。
import { isNetworkPublicPath as isPublicPath } from './plugins/public-paths.js'
import apiLoggerPlugin from './plugins/api-logger.js'
import csrfPlugin from './plugins/csrf.js'
import responseSanitizerPlugin from './plugins/response-sanitizer.js'
import logSanitizerPlugin from './plugins/log-sanitizer.js'
import { metricsPlugin } from './plugins/metrics.js'
import { requestLogSerializer, tracePlugin } from './plugins/trace.js'
import { redis, createRedisClient, FAST_FAIL_REDIS_OPTIONS } from './plugins/redis.js'
import { sseRegistry } from './plugins/sse-registry.js'
import { queue } from './plugins/queue.js'
import { scheduler } from './plugins/scheduler.js'
import { preloadRawRetentionOptOuts } from './services/raw-retention-optout.js'
import { isPrivateIp } from './services/ip-reputation.js'
import { isAdminRequest } from './plugins/require-permission.js'
import { isRateLimitExempt } from './plugins/internal-service-channel.js'
import { preloadCodeIndexEgressOptOuts } from './services/code-index-egress-consent.js'
import { distributedRateLimit } from './plugins/distributed-rate-limit.js'
import { paymentIdempotency } from './plugins/payment-idempotency.js'
// O10 开放面通用幂等重放保护(Idempotency-Key + Redis SETNX)。与上面支付域那套是两套
// 独立机制:支付域 fail-closed 防重复扣款,开放面 fail-open 保可用 —— 判据见插件头注释。
import { openIdempotency } from './plugins/open-idempotency.js'
import { cacheResilience } from './plugins/cache-resilience.js'
import { wsNotifications } from './plugins/ws-notifications.js'
import { wsAi } from './plugins/ws-ai.js'
import { wsChat } from './plugins/ws-chat.js'
import { wsCustomerService } from './plugins/ws-customer-service.js'
import wsPayment from './plugins/ws-payment.js'
import { wsBroadcast } from './plugins/ws-broadcast.js'
import { wsRelayOps } from './plugins/ws-relay-ops.js'
import { wsRelayChat } from './plugins/ws-relay-chat.js'
import { wsResponses } from './plugins/ws-responses.js'
// 远程控制通道:/ws/remote(role=host 推流 / role=viewer 收流 + 键鼠回传)
import { wsRemote } from './plugins/ws-remote.js'
// 手机端一次性登录跳板:GET /r/:code(code 走 path,规避手机 Chrome 丢 query)
import { remoteLoginRoutes } from './routes/remote-login.js'
// 实时语音整轮编排入口:/ws/voice/stream(音频帧上行 / 分句 TTS 逐段下发 / 逐帧审计)
import { wsVoiceStream } from './plugins/ws-voice-stream.js'
import { wsMessages } from './plugins/ws-messages.js'
import { wsTasks } from './plugins/ws-tasks.js'
import otelPlugin from './plugins/otel.js'
import businessMetricsPlugin from './plugins/business-metrics.js'
import xssProtectionPlugin from './plugins/xss-protection.js'
import sqliGuardPlugin from './plugins/sqli-guard.js'
// 2026-10-28 DDoS 加固:失稳安全限流存储(Redis 故障→本地保守兜底,而非 fail-open 放行)
import { createFailSafeRateLimitStore } from './plugins/rate-limit-failsafe-store.js'
// 2026-10-28 DDoS 加固:WebSocket 守卫(单 IP 连接/握手上限 + 心跳保活)
import { wsGuard, wsClientIp, wsHandshakeGate } from './plugins/ws-guard.js'
// 2026-10-28 DDoS 加固:HTTP 单 IP 并发连接守卫(防慢速连接耗尽 FD)
import { httpConnGuard, resolveMaxConnections } from './plugins/http-conn-guard.js'
import apiVersioningPlugin from './plugins/api-versioning.js'
import compressionPlugin from './plugins/compression.js'
import apiLoggerExtendedPlugin from './plugins/api-logger-extended.js'
import aiCostPlugin from './plugins/ai-cost.js'
import tenantPlugin from './plugins/tenant.js'
import { slowSqlKiller } from './plugins/slow-sql-killer.js'
import {
  buildSwaggerTheme,
  buildSwaggerLogo,
  buildSwaggerUiConfig,
  buildSwaggerCsp,
  buildSwaggerApiKeyHook,
} from './plugins/swagger-theme.js'
import { IHUI_OPENAPI_INFO, IHUI_OPENAPI_TAGS } from './utils/openapi-helpers.js'
import { dbKeepalive } from './plugins/db-keepalive.js'
import { n1Detector } from './plugins/n1-detector.js'
import { promptInjectionGuard } from './plugins/prompt-injection-guard.js'
import { tenantDbIsolation } from './plugins/tenant-db-isolation.js'
import tenantDbPlugin from './plugins/tenant-db.js'
import { tokenBalanceService } from './plugins/token-balance-service.js'
import { resilienceToolkit } from './plugins/resilience-toolkit.js'
import canaryRouterPlugin from './plugins/canary-router.js'
import { startAutoRollbackMonitor, stopAutoRollbackMonitor } from './services/auto-rollback.js'
import { registerPoolTrackerCleanup } from './db/index.js'
// D30 无人值守修复闭环(2026-09-26 立,计划行 659):PAT 基础,与 D15 installation 体系解耦。
// 内部 env 门控:IHUI_AUTOMATIONS_ENABLED 未开启时 startAutomationsScheduler() 直接返回,
// 零定时器/零网络;关闭走下方 onClose 钩子优雅停。
import {
  startAutomationsScheduler,
  stopAutomationsScheduler,
} from './services/automations/index.js'
import {
  startRepairCycleScheduler,
  stopRepairCycleScheduler,
} from './services/automation-repair-service.js'
// P0 第二批次(2026-07-31 立):响应缓存初始化(RELAY_CACHE_ENABLED=true 时启用)
import { initRelayResponseCache } from './services/relay-response-cache.js'
import {
  startSuperAgentPumpLoop,
  stopSuperAgentPumpLoop,
} from './services/super-agent-pump-service.js'
import searchAspectPlugin from './plugins/search-aspect.js'
import watchAspectPlugin from './plugins/watch-aspect.js'
import pointAspectPlugin from './plugins/point-aspect.js'
// 2026-07-24 国安级安全升级(E2-E5):mTLS / 网络分段 / 审计链 / 反自动化
import mtlsPlugin from './plugins/mtls.js'
import networkSegmentPlugin from './plugins/network-segment.js'
import auditLoggerPlugin from './plugins/audit-logger.js'
import antiAutomationPlugin from './plugins/anti-automation.js'
import threatDetectorPlugin from './plugins/threat-detector.js'
import { anomalyDetectorPlugin } from './plugins/anomaly-detector-plugin.js'
import smsSendCaptchaPlugin from './utils/sms-send-captcha.js'

// Fastify 5 的 logger 选项只接受配置对象(不接受 pino 实例)
const loggerConfig = {
  level: process.env.LOG_LEVEL ?? 'info',
  // 档位判定走 config 出口(安全分支禁裸读 process.env.NODE_ENV,守门语义见 config/index.ts 头注)
  transport: isDevelopmentRuntime ? { target: 'pino-pretty' } : undefined,
  // 2026-11-01 安全强化:结构化字段的结构性脱敏。
  //
  // 为什么需要第二道闸:`utils/logger.ts` 已经在**唯一落盘口**对自由文本打码,但那是
  // 全仓 169 个 `import { logger }` 走的通道;本文件这枚 pino 是**独立实例**(errorHandler
  // 在 server 创建前就要用日志,拿不到 server.log),结构上不经 `plugins/log-sanitizer.ts`
  // 的 Proxy,也不经 utils/logger 的包装。它同时被 Fastify 当作 server logger 使用
  // (见 buildServer 的 `logger: loggerConfig`),所以凡调用方显式把 headers / 上游响应体
  // 塞进 meta 的位置,都靠这条 redact 兜底。
  //
  // 分工要说清:redact 只认**字段名**(路径匹配),管不了 message 里内嵌的凭据串 ——
  // 那一半由 errorHandler 里的 redactCredentialText 负责,两者缺一都是漏。
  // 清单本体住在 utils/redact-credential-text.ts(叶子模块),测试拿同一份去构造真
  // pino 实例验证 —— 不在这里复制第二份。
  redact: {
    paths: [...LOG_REDACT_PATHS],
    censor: LOG_REDACT_CENSOR,
  },
  // 2026-11-01 凭据外泄收口:Fastify 默认的 `req` 序列化器把 `req.url` **原样**
  // 写进 "incoming request" 日志,而 `/api/ws/ai?token=…`、`/v1/realtime?api_key=…`
  // 的凭据就在 query 里。这条日志发生在 onRequest 钩子之前(Fastify log-controller),
  // log-sanitizer 的 Proxy 够不着它 —— 必须在序列化这一层切掉 query。
  // 覆盖默认实现只丢 host/remoteAddress;method + path + statusCode + 响应耗时
  // 仍由 Fastify 的完成日志给出,排障信息不缩水。
  serializers: {
    req: requestLogSerializer,
  },
}

// 独立 pino 实例(errorHandler 在 server 创建前定义,需要独立 logger)
const logger = pino(loggerConfig)

/**
 * 统一错误响应处理器。
 * 将抛出的带 statusCode 的错误转换为 { code, message } 格式。
 *
 * 2026-08-01 错误中文化:4xx 非 AppError 的裸 Error,如果 message 是英文,
 * 用 "操作失败,请稍后重试" 兜底,避免英文错误消息到达前端用户。
 * AppError 的 message 通常是业务方写的中文,原样透传。
 */
function isMostlyEnglish(s: string | undefined): boolean {
  if (!s) return false
  // 含中文 → 视为已中文化
  if (/[\u4e00-\u9fa5]/.test(s)) return false
  // 含英文字母 → 视为英文
  return /[a-zA-Z]/.test(s)
}

/**
 * 落盘前的错误影子(实现住在 utils/redact-credential-text.ts,与自由文本打码同一出口)。
 * 这里只做一次转发,不复制判据 —— 打码规则全仓只有一份。
 */
function errorForLog(error: FastifyError): FastifyError {
  return redactErrorForLog(error)
}

function errorHandler(error: FastifyError, _request: FastifyRequest, reply: FastifyReply) {
  // 2026-09-20 f5:响应已发出(在途或已结束)时,这里的 send 只会触发
  // FST_ERR_REP_ALREADY_SENT 级联 —— 生产日志 WARN#2 的发送者正是本函数(server.ts:167)。
  // 此时客户端拿到的已是首个成功响应,静默返回即可。
  if (reply.sent) return

  const isZodErr =
    error.name === 'ZodError' && Array.isArray((error as { issues?: unknown[] }).issues)
  // 2026-12-16:系统管理员行被触发器拒绝(PG P0001)是**设计内的拒绝**,不是服务端故障。
  // 之前它在两处都表现成 500「服务器错误」:安全中心点「启用两步验证」、设置页改昵称。
  // 这里提前改判成 400 + 中文说明,别把「不允许」伪装成「坏了」。
  const adminImmutableMsg = adminImmutabilityMessage(error)
  // 2026-12-29: 路径参数形状不对(非 UUID/非数字进强类型列 → PG 22P02)是请求方问题,应 400 而非 500。
  const invalidInputMsg = invalidInputSyntaxMessage(error)
  const statusCode = adminImmutableMsg
    ? 400
    : invalidInputMsg
      ? 400
      : isZodErr
        ? 400
        : error.statusCode && error.statusCode >= 400 && error.statusCode < 600
          ? error.statusCode
          : 500

  if (statusCode >= 500) {
    logger.error({ err: errorForLog(error) }, 'Unhandled error')
    // 2026-12-16:上面这颗 err 走 pino stdSerializers.err,遇循环引用整条退化(见
    // causeChainText 头注释)。补一条纯字符串 cause 链,保留排障要的根因与 PG 错误码。
    logger.error({ causeChain: causeChainText(error) }, 'Unhandled error cause')
  } else {
    logger.warn({ err: redactCredentialText(error.message ?? ''), statusCode }, 'Request error')
  }

  const errorCode = isAppError(error) ? error.errorCode : isZodErr ? 'VALIDATION_FAILED' : undefined
  // 2026-08-01 错误中文化强化:Zod 默认英文 + AppError 英文 + 裸 Error 英文 全部兜底中文。
  // 覆盖 ~150 处 Zod 默认错误透传 + 防御未来开发者写英文 AppError。
  const zodMsg = (error as { issues?: Array<{ message?: string }> }).issues?.[0]?.message
  const rawAppMsg = isAppError(error) ? error.message : undefined
  const rawErrMsg = error.message
  const message = adminImmutableMsg
    ? adminImmutableMsg
    : invalidInputMsg
      ? invalidInputMsg
      : isZodErr
        ? isMostlyEnglish(zodMsg)
          ? '参数错误'
          : (zodMsg ?? '参数错误')
        : statusCode >= 500
          ? '服务器错误'
          : isAppError(error)
            ? isMostlyEnglish(rawAppMsg)
              ? '操作失败,请稍后重试'
              : (rawAppMsg ?? '操作失败,请稍后重试')
            : isMostlyEnglish(rawErrMsg)
              ? '操作失败,请稍后重试'
              : rawErrMsg || '操作失败,请稍后重试'

  reply.status(statusCode).send({
    code: statusCode,
    message,
    ...(errorCode ? { errorCode } : {}),
  })
}

export async function buildServer(): Promise<FastifyInstance> {
  const server = Fastify({
    logger: loggerConfig,
    // 2026-07-21 安全审计第十轮加固:严禁 trustProxy: true
    // 必须显式列出可信代理 IP/CIDR,否则任意客户端可伪造 X-Forwarded-For
    // 头绕过 IP 限流 / 登录失败计数 / IP 拉黑
    // 反向代理场景:运维按实际 nginx / cdn / cloudflared 出口 IP 填入 TRUSTED_PROXIES
    trustProxy: config.TRUSTED_PROXIES
      ? config.TRUSTED_PROXIES.split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : false,
    // 2026-10-28 DDoS P2 收敛:全局请求体上限从 10MiB 收到 2MiB。
    // 约束对象:一切经 Fastify 内存解析的请求体,含 multipart 的"整包"大小
    // (multipart 单文件另由 @fastify/multipart 的 100MiB fileSize 限制,见下方注册处)。
    // 目的:把普通 JSON/urlencoded 接口的内存耗尽面从 10MiB 压到 2MiB。
    // 值来自 config/body-limits.ts(单一真相源);凡请求体天然携带二进制媒体的路由
    // (multipart 上传 / base64 图片音频 / 协议透传)必须在那里取常量显式放开,
    // 否则会被本值静默 413 —— 判据与静态守卫见 tests/body-limit-regression.test.ts。
    bodyLimit: GLOBAL_JSON_BODY_LIMIT,
    // 2026-09-18 P0:插件注册超时(默认 10s)必须放宽。adminMissingRoutes 内部动态 import
    // 十余个子路由,注册耗时随 import 图增长;超过 avvio 默认 10s 时抛
    // AVV_ERR_PLUGIN_EXEC_TIMEOUT —— **进程不退出**(仅 unhandled rejection)但也永不
    // 执行 server.listen(),服务「活着却不监听」。
    // 生产与开发都走 TS 运行(生产 NSSM run-api.ps1 用 tsx loader),两条链路同样中招:
    // 2026-09-18 生产 8802 实测(日志 AVV_ERR × 3,进程启动后零 listening,web 反代 500
    // 持续数小时);本地冷启动 8821 亦复现一次。本仓测试对同一插件早已统一 120_000。
    pluginTimeout: 120_000,
    // G-586(2026-10-02):启动期 2,348 行 "strict mode: use allowUnionTypes" 告警刷满
    // stderr,日志运行手册教的按级别过滤整个废掉。Fastify 默认 ajv 未开 allowUnionTypes,
    // 而本仓 schema 大量使用联合类型 —— 本项只关闭该类编译期告警,数据校验语义不变;
    // 其余 strict 告警类保持默认(再出现按类修,不开 catch-all 放行)。
    ajv: {
      customOptions: { allowUnionTypes: true },
    },
  })

  server.setErrorHandler(errorHandler)

  // Library 专用 API Key（ihui_lib_…）守卫（2026-12-21）：只放行 /v1/magpie/admin/library/*，
  // 其他任何路由（含 /v1 模型转发、MCP、管理接口）一律 403，避免它被当通用网关 Key 使用。
  server.addHook('onRequest', async (request, reply) => {
    const path = (request.url || '').split('?')[0] ?? ''
    if (path.startsWith('/v1/magpie/admin/library/')) return
    const auth = request.headers.authorization
    const bearer = auth && auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
    const xKey = request.headers['x-api-key']
    const cred = bearer || (typeof xKey === 'string' ? xKey.trim() : '')
    if (cred.startsWith('ihui_lib_')) {
      return reply.status(403).send({
        error: 'Library 专用 API Key 只能访问 /v1/magpie/admin/library/*',
      })
    }
  })

  // 2026-10-28 安全加固:slowloris / 慢速 HTTP 拒绝服务防护。
  // headersTimeout:客户端必须在 20s 内发完请求头,否则断开(防慢头攻击);
  // keepAliveTimeout:空闲 keep-alive 连接 15s 后回收(防连接池耗尽)。
  // 二者都只作用于「握手/空闲」阶段,不影响已建立的 SSE/流式响应。
  //
  // requestTimeout 量的是「**接收**整个请求」的耗时(Node 语义:请求体收完即停止计时),
  // 与响应时长无关 —— 早期这里写着「设了会掐断 AI 流式长连接」是错的,故一并更正。
  // 取值 300s 与 Node 默认一致,显式写出是为了不隐式依赖上游默认值(改了没人知道);
  // **不取更小**:multipart 上限 100MB,慢上行(2Mbps)合法上传就要 ~400s,
  // 掐短是误伤真实用户。慢速 body 攻击的真闸在别处:headersTimeout 挡慢头,
  // httpConnGuard 按 IP 限并发槽(慢连接每个占一格),requestTimeout 只作兜底。
  if (server.server) {
    server.server.headersTimeout = 20_000
    server.server.keepAliveTimeout = 15_000
    // L06(2026-11-26):上界改由 runtime-policy 提供(默认 300s,与上面取值理由一致),
    // 热更新时同步生效 —— Node 在每次请求开始时读该值,不需要重启进程。
    server.server.requestTimeout = getRuntimePolicy().timeout.requestMs
    const unsubscribePolicy = subscribeRuntimePolicy((policy) => {
      if (server.server) server.server.requestTimeout = policy.timeout.requestMs
    })
    server.addHook('onClose', async () => {
      unsubscribePolicy()
    })
    // 全局活跃连接硬顶：per-IP 闸管不住「上万个 IP 各开几条」这一型，这一档管的是
    // 单实例 FD/内存被耗尽的最后一格。0 可由 IHUI_HTTP_MAX_CONNECTIONS 明确关掉，
    // 取值算式与"为什么宁可取宽"见 resolveMaxConnections 头注。
    server.server.maxConnections = resolveMaxConnections(process.env.IHUI_HTTP_MAX_CONNECTIONS)
  }

  await registerPlugins(server)

  // 2026-10-28 安全加固:/uploads/public 静态目录的兜底 CSP。
  //
  // 为什么只挂这个前缀、不全局开 helmet 的 CSP:
  //   · API 的响应绝大多数是 JSON,CSP 对它们没有任何作用;
  //   · 唯一的 HTML 面是 /docs,而 swagger-ui 自带 `staticCSP`(路由级),
  //     若在 helmet 里全局设 `default-src 'none'`,onSend 阶段会把 swagger-ui
  //     自己设的头覆盖掉 ⇒ 文档页白屏。踩这个坑不值得。
  //   · 真正需要兜底的是静态文件:上传白名单已排除 svg/html,但 PDF 仍可在浏览器
  //     里被直接打开(PDF 阅读器有沙箱,但历史上有绕过)。`sandbox` 指令把这类
  //     文档放进空源沙箱,脚本与表单一律禁掉;图片不受影响。
  server.addHook('onSend', async (request, reply, payload) => {
    applyUploadsStaticHardening(request, reply)
    return payload
  })

  // 2026-07-24 国安级零信任策略:对 /api/admin/* 及敏感业务路由自动注入网络分段配置
  // 设计原则:
  // - DRY:不逐个路由文件修改,用 onRoute hook 统一注入
  // - 不覆盖:保留路由已显式配置的 config(?? 合并)
  // - 分层保护:
  //   * admin 路由:强制内网(allowExternal:false)+ mTLS,公网不可达
  //   * 敏感业务路由(auth/users/wallet/finance/order/payment 等):允许公网访问,
  //     但启用网络分段策略,strict 模式下 unknown IP 会被拒绝
  //   * 公开路由(health/landing/public/oss/metrics):不注入,保持可达
  // - 降级:MTLS_CLIENT_CERT_REQUIRED=true 时强制 mTLS,false 时仅可选验证
  // 2026-10-28:改走 config 单一出口(原为裸读 process.env,违反 config 头注的守门语义)。
  // 默认仍为 false —— 改默认值是部署决策(强制客户端证书会让现有 admin 客户端全部握手失败),
  // 不由代码单方面收紧;这里只补一条启动告警,让"没开"这件事在日志里可见。
  const mtlsRequired = config.MTLS_CLIENT_CERT_REQUIRED === 'true'
  if (config.isProductionGuard && !mtlsRequired) {
    server.log.warn(
      'MTLS_CLIENT_CERT_REQUIRED=false: /api/admin/* 目前只靠网络分段 + JWT 两层,' +
        '未启用双向证书。生产建议开启(需先给运维侧客户端分发证书,否则 admin 全部握手失败)。',
    )
  }

  /**
   * 归一 routeOptions.config.network 的既有声明,供本例按前缀追加更严的键。
   * 旧实现写 `existingConfig.network ?? {...}` —— 路由自己声明过 network 时整份覆盖会
   * 把这份更严的策略静默丢掉;这里改为合并后显式覆盖要收紧的两枚键。
   */
  const toNetworkConfig = (value: unknown): Record<string, unknown> =>
    typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}

  // 敏感业务路由前缀(需网络分段保护,但允许公网访问;strict 模式下 unknown IP 拒绝)
  const SENSITIVE_BUSINESS_PREFIXES = [
    '/api/auth/',
    '/api/users/',
    '/api/zhihui-value/',
    '/api/finance/',
    '/api/order/',
    '/api/payment/',
    '/api/fund/',
    '/api/billing/',
    '/api/withdrawal/',
    '/api/settings/',
  ]

  server.addHook('onRoute', (routeOptions) => {
    const url = routeOptions.url ?? ''
    const existingConfig = (routeOptions.config ?? {}) as Record<string, unknown>

    // admin 路由:强制内网 + mTLS(公网不可达)
    if (url.startsWith('/api/admin/') || url === '/api/admin') {
      routeOptions.config = {
        ...existingConfig,
        network: existingConfig.network ?? { allowExternal: false },
        mtls: existingConfig.mtls ?? { required: mtlsRequired },
      }
      return
    }

    // DAP 调试代理(/api/debug/*):P0 安全加固(2026-10-29)。
    // 该面能在 ai-service 上 launch 任意程序 / eval 任意表达式 / attach 任意进程 = 服务器级 RCE 面;
    // 而 ai-service 侧 debug.py 无鉴权、无 userId 作用域隔离。
    // 入口已收为「管理员」(debug.ts 用 requireAdmin),此处再叠加「强制内网」,公网一律 403。
    // 根因修复(ai-service 侧按 userId 隔离 + 限定 program/cwd 在项目目录内)完成前,不对公网开放。
    // 2026-10-31 第 14 批:再叠 denyProxied —— 本机前门是 Next rewrite,经它进来 request.ip
    // 恒为 127.0.0.1(XFF 可整写),仅靠 allowExternal:false 结构上挡不住公网。
    if (url.startsWith('/api/debug/') || url === '/api/debug') {
      routeOptions.config = {
        ...existingConfig,
        network: {
          ...toNetworkConfig(existingConfig.network),
          allowExternal: false,
          denyProxied: true,
        },
      }
      return
    }

    const INTERNAL_ONLY_PREFIXES = ['/api/internal/']

    // 小浣熊云主机滚动续期写回(2026-12-07 立):这是 /api/internal/ 里唯一需要公网可达的
    // 机器回调。云主机不在本机内网,只能经 Cloudflare → 8802 进来;若沿用下方
    // allowExternal:false + denyProxied:true,请求在 handler 的独立密钥校验之前就被 403。
    // 安全边界不靠网络位置:路由自身校验 X-Raccoon-Keepalive-Secret(未配置 503、错误 401),
    // 且只写 raccoon 单行 token/exp,不接受管理员 JWT。只放这一条精确路径。
    if (url === '/api/internal/relay/account-pool/raccoon-token') {
      routeOptions.config = {
        ...existingConfig,
        network: {
          ...toNetworkConfig(existingConfig.network),
          allowExternal: true,
          allowInternal: true,
          denyProxied: false,
        },
      }
      return
    }

    // 内部服务路由:强制内网(公网不可达)+ 拒绝经代理转发,不追加 mTLS(见上方立据)
    if (INTERNAL_ONLY_PREFIXES.some((p) => url.startsWith(p))) {
      routeOptions.config = {
        ...existingConfig,
        network: {
          ...toNetworkConfig(existingConfig.network),
          allowExternal: false,
          denyProxied: true,
        },
      }
      return
    }

    // 公开路由:不注入网络分段(保持公网可达)。BUG-4:复用单一真相源的段边界安全匹配。
    if (isPublicPath(url.split('?')[0] ?? url)) return

    // 敏感业务路由:允许公网但启用网络分段(strict 模式下 unknown IP 拒绝)
    if (SENSITIVE_BUSINESS_PREFIXES.some((p) => url.startsWith(p))) {
      routeOptions.config = {
        ...existingConfig,
        network: existingConfig.network ?? { allowExternal: true },
      }
    }
    // 其他路由:不注入(保持现状,由全局策略兜底)
  })

  registerRoutes(server)
  startRelayLibraryAutoUpdate()

  // 总管智能体统一注册表（R1）。独立插件注册，避免把新端点塞进 routes/index.ts
  // 那个巨型清单；前缀与 01 §4.1 固定契约一致。
  server.register(agentRegistryRoutes, { prefix: '/api/agent-registry' })
  server.register(agentRegistryInternalRoutes, { prefix: '/api/internal/agent-registry' })
  server.register(workspaceAgentsInternalRoutes, { prefix: '/api/internal/workspace-agents' })
  // 2026-12-07 补挂载:subagent-roles 有真实消费方(master_tools/subagent_roles.py:171),
  // fleet-overview 的 scope 已预登记、随同批接上。两者均走 checkInternalServiceToken 鉴权。
  server.register(subagentRolesInternalRoutes, { prefix: '/api/internal/subagent-roles' })
  server.register(fleetInternalRoutes, { prefix: '/api/internal/fleet' })

  // 根路径健康检查(兼容 CI e2e.yml 的 curl localhost:8802/health 与 k8s/dns 存活探针)
  // 完整就绪探针走 /api/health/ready(DB/Redis/AI service 三项连通性)
  server.get('/health', async () => ({
    status: 'ok',
    service: '@ihui/api',
    timestamp: new Date().toISOString(),
  }))

  // 探活别名族(2026-11-17 立,对标 qoder2api-hub 的 `/ping /healthz /livez /readyz`)。
  // 纪律:全部**纯文本**、免鉴权、不查账号池/不查依赖 —— 只回答「进程在不在」。
  // readyz 在这里是**轻量就绪**(仅回答进程可服务),不冒充「DB/Redis/AI 三项都通」;
  // 后者唯一真相源仍是 /api/health/ready,响应头 X-Ready-Scope 把这一区别写明。
  server.register(livenessRoutes)

  // 主机诊断只读面(2026-11-17 立,对标 qoder2api-hub 的 /diag/vm):
  // 只交本仓自己能量到的虚拟化三态与运行时事实;不伪造"与官方风控桥交叉校验"。
  server.register(relayDiagnosticsRoutes, { prefix: '/api' })

  // 应用更新检测(2026-11-17 立,对标 qoder2api-hub 的 /update/check):
  // 本机版本 vs GitHub 最新 release,6h 缓存;取不到远端一律 determined:false + 原因。
  server.register(systemUpdateCheckRoutes, { prefix: '/api' })

  // 未上架/不可用模型清单(2026-11-17 立,对标 qoder2api-hub 的「未开通条目不过滤、附原因原文」):
  // 交出 /v1/models 的补集与逐条原因;库内没有原因时如实标注,不编造。
  server.register(relayModelAvailabilityRoutes, { prefix: '/api' })

  // DSML 解析预览(2026-11-17 立,对标 qoder2api-hub 的 DSML 回退解析):
  // 判据先装车(排障可立即回答「这段上游正文能不能还原」);自动回退接入点在案。
  server.register(relayDsmlParseRoutes, { prefix: '/api' })

  // 签到连续天数(2026-11-17 立,对标 qoder2api-hub 的 streak 面板字段):
  // 历史按天落 ai_relay_checkin_history(一天一条、幂等),判据纯算;无历史时报 available:false。
  server.register(relayCheckinStreakRoutes, { prefix: '/api' })

  // 稳定设备身份派生(2026-11-18 立):为一枚账号派生恒定的 machineid/machinetoken/sessionid。
  // 双通道:上游自带 machine_id 优先用上游的;盐(RELAY_DEVICE_SALT)缺失时一律拒绝派生,
  // 不退化成可穷举的弱标识 —— 与 qoder2api 系网关的 derive_id 同一目的(账号间身份隔离),不冒充真机。
  server.register(relayDeviceIdentityRoutes, { prefix: '/api' })

  // 客户端接入配置拼装(2026-11-18 立,对标 qoder2api-hub 的「客户端配置生成器」):
  // 七档客户端 × 协议格式,纯函数拼装、单一真相源(web/CLI/客服话术共用);
  // baseUrl 由调用方传入,模块绝不内置域名(猜错一次就是 404 工单)。
  server.register(relayClientConfigRoutes, { prefix: '/api' })

  // 权益活动领取判据预览(2026-11-18 立,对标 qoder2api-hub 的「签到 + Pro 福利真实领取」):
  // 端点未实证 ⇒ 整批 refuse(一枚都不拨);开闸只能由机主设 RELAY_WELFARE_ENDPOINT_VERIFIED=1,
  // 请求方不可传该布尔(否则闸可被任何人拨开)。
  server.register(relayWelfareClaimRoutes, { prefix: '/api' })

  // 接入套件(2026-11-18 立,对标 qoder2api-hub 的 LAN 模式「随机 Key + 持久化 + 带 Key 直达链接」):
  // 一次调用完成建 Key + 接入四行 + 面板链接 + 可选客户端配置;直达链接默认不带 Key(比对照更安全)。
  server.register(relayAccessKitRoutes, { prefix: '/api' })

  // Cosy 能力自述(2026-11-18 立):把「设备头族有哪些 / 请求签名可不可复现 / 走哪条通路」
  // 变成可对账的数据。不实现也不伪造签名算法,只如实陈述边界。
  server.register(relayCosyCapabilityRoutes, { prefix: '/api' })

  // 签名协议与 PAT 引导(2026-11-18 立):只开放公开标准签名协议(HMAC/SigV4/OAuth1a/JWT),
  // 并把「PAT 去哪拿、票形对不对、验没验过」固化成可查询的计划与判据。
  server.register(relaySigningAdminRoutes, { prefix: '/api' })

  // BYOK 一键配置向导步骤 3:验证用户 API Key(POST /api/llm/verify-key)
  server.register(llmVerifyKeyRoutes, { prefix: '/api/llm' })

  // 下载量统计(POST /api/downloads/track + GET /api/downloads/stats,2026-08-06 新增)
  server.register(downloadsRoutes, { prefix: '/api/downloads' })
  // 网络加速 · 8K：登录用户专属永久订阅地址（按 userId 固定 token，每 4 小时自动换最新节点）
  server.register(netAccelSubscriptionRoutes, { prefix: '/api/net-accel' })
  server.register(staticFontRoutes)

  // 崩溃上报(POST /api/crash-reports,匿名可上报,2026-08-06 新增打通崩溃率链路)
  server.register(crashReportsRoutes, { prefix: '/api' })

  // 注入到统一 logger，使 service/util 层可通过 fastify pino 输出日志
  setFastify(server)

  // P0 第二批次响应缓存(2026-07-31 立):非流式 chat completions Redis 缓存
  // RELAY_CACHE_ENABLED=true 时启用,未启用 / Redis 不可用时为 no-op
  initRelayResponseCache()

  // 启动金丝雀自动回滚监控（CANARY_ENABLED=true 时生效，默认空操作）
  startAutoRollbackMonitor()
  // F-524:关停相位必须落在 buildServer() 内,worker 只走 server.close() 的 onClose,
  // 若 stop 留在 index.ts 的关停相位,worker 侧的 ref 定时器永远停不掉。
  server.addHook('onClose', async () => {
    stopAutoRollbackMonitor()
  })

  // D30 无人值守修复闭环:env 门控启动(IHUI_AUTOMATIONS_ENABLED=true 才生效);
  // 未开启 = 完全不启动(零定时器、零网络)。onClose 钩子负责优雅关停。
  server.addHook('onClose', async () => {
    stopAutomationsScheduler()
    stopRepairCycleScheduler()
  })
  startAutomationsScheduler()
  // D30 第二段(2026-09-26):修复认领环 + 状态机 + App 通道回帖。同一 env 门控;
  // Redis 不可达时认领整族 fail-closed(设计行为,不降级为无锁放行)。
  startRepairCycleScheduler(() => server.redis)

  // 超级智能体 Watchdog 泵：env 门控启动(IHUI_SUPER_AGENT_PUMP=true 才生效;
  // 未开启 = 零定时器。端口注册表为空时 runOnce 本身也是零动作)。
  // 间隔 env IHUI_SUPER_AGENT_PUMP_MS 可调,默认 60s。
  const superAgentPumpEnabled = process.env.IHUI_SUPER_AGENT_PUMP === 'true'
  if (superAgentPumpEnabled) {
    void startSuperAgentPumpLoop(Number(process.env.IHUI_SUPER_AGENT_PUMP_MS ?? 60_000)).catch(
      () => {
        /* 恢复/节拍启动失败不崩装配;持久健康读数由 superAgentPersistHealth() 点名 */
      },
    )
    server.addHook('onClose', async () => {
      stopSuperAgentPumpLoop()
    })
  }

  // F-524:poolTracker onClose 清理同样必须在 buildServer() 内注册,worker 不执行 index.ts 的
  // 关停相位;此前 worker 进程的 DB 连接/定时器无清理路径。
  registerPoolTrackerCleanup(server)

  return server
}

/**
 * 递归剔除 JSON 里的原型污染键(与 Fastify 默认 secure-json-parse 的过滤同语义)。
 * 只在下面自定义的 application/json 解析器里使用 —— 该解析器覆盖了 Fastify 默认解析器,
 * 必须自己守住 __proto__ / constructor / prototype 这三个键。
 */
function stripDangerousKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => stripDangerousKeys(item))
  if (value === null || typeof value !== 'object') return value
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue
    out[k] = stripDangerousKeys(v)
  }
  return out
}

async function registerPlugins(server: FastifyInstance) {
  // 支付宝异步回调用 application/x-www-form-urlencoded,Fastify 默认只解析 JSON
  // 注册 content type parser,把 form-urlencoded 解析成 key-value 对象
  // Fastify 5 回调签名是 (req, body, done),body 是 string(parseAs: 'string')
  server.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_req, body, done) => {
      try {
        const bodyStr = typeof body === 'string' ? body : String(body ?? '')
        const params = new URLSearchParams(bodyStr)
        const obj: Record<string, string> = {}
        params.forEach((value, key) => {
          obj[key] = value
        })
        done(null, obj)
      } catch (err) {
        done(err as Error)
      }
    },
  )
  // 2026-10-28 修复:客户端(实测为 RN App)在"无 body 的 POST"上仍带
  // Content-Type: application/json,空串 body 被 Fastify 默认 JSON 解析器判为
  // FST_ERR_CTP_EMPTY_JSON_BODY(400)。实测后果:App 的 POST /ws/ticket 拿不到票 →
  // 再以空 token 连 /ws/notifications → 404 → 每 1~2 秒一轮的重连风暴。
  // 这里把"空 JSON body"按 {} 处理;合法 JSON 仍严格解析,非法 JSON 仍 400,
  // 缺字段由各路由 schema 决定(空对象不会绕过任何校验)。
  // 键名过滤保持与 Fastify 默认 secure-json-parse 同语义,避免 __proto__ 污染面。
  // 必须先移除 Fastify 内置的同名解析器:Fastify 5 对重复注册直接抛
  // FST_ERR_CTP_ALREADY_PRESENT(routes/live.ts 的直播回调子作用域也依赖这条,
  // 那里同样"先 remove 再 add")。
  server.removeContentTypeParser('application/json')
  server.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    const raw = typeof body === 'string' ? body : String(body ?? '')
    if (raw.trim() === '') {
      done(null, {})
      return
    }
    try {
      done(null, stripDangerousKeys(JSON.parse(raw)))
    } catch (err) {
      done(err as Error)
    }
  })
  // 2026-09-18 修复:无 Content-Type 的 POST(前端 fetchApi 无 body 写操作,如
  // POST /auth/qr/generate App 扫码出码)经代理链路到达时被 Fastify 5 判为
  // Unsupported Media Type → 415,面板进入错误态(App 扫码不出码根因)。
  // 注册通配解析器兜底:未匹配任何已注册 Content-Type 的请求。
  //
  // 2026-10-28 安全审计修正:原实现把**任何**未知 Content-Type 的请求体都换成
  // `Buffer.alloc(0)` 静默吞掉。后果不是漏洞而是"静默丢数据":第三方 webhook 用
  // `text/plain` / `text/xml` 推过来(微信支付 v2 就是 XML),body 被吞成空、
  // handler 按空处理、照样回 200 ⇒ 发送方以为送达,实际什么都没发生,且没有任何日志。
  // 现在的口径:
  //   · body 为空(含无 body 的 POST 与空串) ⇒ 仍按空 body 放行 —— RN App 的
  //     "无 body 写操作"依赖这条,不能动;
  //   · body 非空 ⇒ 显式 415,让调用方立刻看见"你用的 Content-Type 我们不认",
  //     而不是以为成功。要支持某种格式,正确做法是在路由侧注册精确解析器,
  //     不是在通配里猜。
  server.addContentTypeParser(
    '*',
    { parseAs: 'buffer', bodyLimit: 64 * 1024 },
    wildcardContentTypeParser,
  )

  // OpenTelemetry 追踪（最先注册，最大化 instrument 覆盖；OTEL_ENABLED=false 时自动跳过）
  await server.register(otelPlugin)
  // 2026-08-14 P0 修复:@fastify/cookie 必须在主作用域注册,否则子作用域注册
  // (csrfPlugin) 的装饰器不会冒泡,主路由读取 request.cookies 永远是 undefined
  // → /auth/refresh 永远读不到 refresh_token cookie → 永远 400 → 自动登录失效
  // csrfPlugin 用 fp 包装,运行在主作用域,自动继承 cookie 装饰器,故不在子插件内重复 register
  await server.register(cookie)
  await server.register(helmet, {
    contentSecurityPolicy: false,
    // 2026-08-04: 允许跨域资源共享(mobile-rn web 8805 / miniapp-taro 8804 需跨域调用 API 8802)
    // helmet 默认 same-origin 会阻止浏览器读取跨域响应,即使 CORS 配置正确
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
  // 桌面端 / 移动壳固定 origin 已迁至 plugins/cors-origin.ts(DESKTOP_ORIGINS /
  // MOBILE_CAP_ORIGINS,单一真源),同时供 CORS 回调与 WebSocket verifyClient 白名单复用。
  await server.register(cors, {
    // 2026-08-02 安全加固:CORS origin 从 zod 校验过的 config 读取(而非裸 process.env),
    // 并过滤 split 后的空字符串条目(防 "a,b," 尾逗号产生空 origin 匹配项)
    // 2026-09-02 增补:放行 chrome-extension:// 前缀(浏览器扩展 popup/sidepanel 页面)。
    //   安全论证:该 origin 是浏览器可信边界,只有真实安装的扩展页面能产生,任意恶意网页
    //   (origin=http(s)://site)无法伪造;扩展 service worker 免 CORS,但页面上下文 HTTP
    //   请求必须带此 Origin,不放行则扩展端 UI 全部 API 调用失败。
    // 2026-09-02 桌面端 SaaS 化:固定放行 Tauri WebView2 origin(见下方 DESKTOP_ORIGINS
    //   常量)。该 Origin 只有桌面应用自身 webview 页面能产生,恶意网页无法伪造;
    //   加入固定白名单后不依赖部署侧 CORS_ORIGIN 环境变量,生产/测试环境开箱即支持
    //   桌面端跨域调用。
    // 2026-10-29 收紧为 fail-closed:chrome-extension:// 不再整体放行 —— 任何已安装扩展
    // (含恶意)都能产生该 Origin,前缀放行等于给全部扩展发全站带凭据通行证。
    // 已配置 IHUI_EXTENSION_IDS 时按精确 ID 放行;未配置时**拒绝**(不给任何扩展通行证)。
    // 需要支持自家扩展时,把扩展 ID 逐枚填入 IHUI_EXTENSION_IDS。
    // 决策逻辑收敛到 plugins/cors-origin.ts 的 evaluateOriginAllowance(单一真源 + 可单测钉死)。
    origin: (origin: string | undefined, cb: (err: Error | null, allow: boolean) => void) => {
      const { allowedOrigins, extensionIds: extIds } = deriveCorsAllowanceInputs(
        config.CORS_ORIGIN,
        config.EXTENSION_IDS,
      )
      const r = evaluateOriginAllowance({
        origin,
        allowedOrigins,
        desktopOrigins: DESKTOP_ORIGINS,
        mobileCapOrigins: MOBILE_CAP_ORIGINS,
        extensionIds: extIds,
      })
      if (r.unconfiguredExtension) {
        // 未配置 IHUI_EXTENSION_IDS:fail-closed,不给任何扩展发全站带凭据通行证。
        // 需要支持自家扩展时,把扩展 ID 逐枚填入 IHUI_EXTENSION_IDS。
        server.log.warn(
          { origin },
          'chrome-extension origin 拒绝(未配置 IHUI_EXTENSION_IDS,精确白名单未生效)',
        )
      }
      cb(null, r.allow)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
  // 全局 IP 限流:按运行档位分级(防止开发期热点路由反复触发 429)
  // - production: 100 req/min/IP(生产安全,DoS 防护)
  // - development: 1000 req/min/IP(单人开发几乎不触发,避免误伤 dev 体验)
  // 档位判定走 config.isProductionGuard 单源(2026-10-27 收口:原裸读
  // process.env.NODE_ENV 违反 config 头注的守门语义 —— "生产"由 ZCODE_RUNTIME_ENV/
  // NODE_ENV 声明表解析,不是字符串比较)
  const isDev = !config.isProductionGuard
  // 2026-12-02 并发调优:生产全局 IP 限流原写死 100/min/IP,20 路 Agent 会话的
  // 工具扇出会先撞自己的闸。改为 IHUI_HTTP_RATE_MAX 可配,缺省保持 100/1000。
  const globalRateMaxRaw = Number(process.env.IHUI_HTTP_RATE_MAX ?? '')
  const globalRateMax =
    Number.isInteger(globalRateMaxRaw) && globalRateMaxRaw > 0
      ? globalRateMaxRaw
      : isDev
        ? 1000
        : 100
  /**
   * 内部服务通道豁免全局限流(2026-12-15 立)。
   * 判据与理由见 plugins/internal-service-channel.ts 头注;这里只做接线。
   */
  // 2026-10-28 修复(安全审计 P1):限流计数必须是**跨实例共享**的。
  // 原实现未传 store ⇒ @fastify/rate-limit 落到 LocalStore(进程内存),后果有两个:
  //   ① 多副本部署时额度按副本数放大(登录 5/min 实际 = 5×N),爆破成本被摊薄;
  //   ② 进程重启即清零,攻击者可配合重启发难。
  // 现改为 Redis 单源计数。三个决定各有理由,别顺手改:
  //   · 用**独立连接**(createRedisClient)而不是 server.redis —— rateLimit 必须在路由
  //     注册前构造 store,而 redis 插件注册在它之后;把 redis 插件整体上移会改变
  //     onClose 执行顺序,连带影响队列/调度的优雅关闭(见 createRedisClient 头注)。
  //   · 限流存储用**失稳安全存储**(createFailSafeRateLimitStore)包裹 Redis:
  //     Redis 正常时走分布式计数(与内置 RedisStore 等价的原子 Lua);Redis 抖动/不可用时
  //     **不**放行(fail-open 会打穿限流、放大 DDoS),也**不**把全站打成 429/500
  //     (硬 fail-closed 牺牲可用性),而是回退到**进程内保守计数**(本地 LRU),
  //     在故障窗口内仍保留基本限流。这与 distributed-rate-limit 的"Redis 故障→本地
  //     token bucket"判据同源同思路(原 fail-open 判据已弃用)。
  //     nameSpace 与 distributedRateLimit 的 `ihui:ratelimit` 区分开,便于运维按前缀
  //     分别观测/清理,避免两套限流互相污染计数。
  const rateLimitRedis = createRedisClient(
    (err) => {
      server.log.error({ err }, 'rate-limit redis client error')
    },
    // 覆盖基础参数的 `maxRetriesPerRequest: null`(BullMQ 要求,但对限流是致命的):
    // 那一档让命令永不失败、排队等重连,请求会挂死在限流这一步,本地兜底结构上走不到。
    // 详见 FAST_FAIL_REDIS_OPTIONS 头注。
    FAST_FAIL_REDIS_OPTIONS,
  )
  server.addHook('onClose', async () => {
    try {
      await rateLimitRedis.quit()
    } catch {
      /* 关闭期断开失败不影响退出 */
    }
  })
  await server.register(rateLimit, {
    max: globalRateMax,
    timeWindow: '1 minute',
    // 开发档放行回环/内网来源:本机调试(接口连点、刷新重试、前端扇出)会先撞上
    // 路由级 5~10 次/分钟的登录限流,而那不是外部滥用。只在非生产档生效,
    // 且只豁免私有地址 —— 公网来源在开发档也照常限流。
    // 管理员(JWT roleId>=1)在任何档位都不限流(2026-11-15):管理面联调/公网调试不该被自己的额度挡住。
    allowList: async (req: FastifyRequest) =>
      (isDev && isPrivateIp(req.ip)) ||
      isRateLimitExempt(req) ||
      (await isAdminRequest(req)),
    // 失稳安全存储:Redis 故障 → 进程内保守兜底计数,而非 fail-open 放行
    store: createFailSafeRateLimitStore(
      rateLimitRedis,
      'ihui:rl:',
    ) as unknown as FastifyRateLimitStoreCtor,
    nameSpace: 'ihui:rl:',
    // skipOnError 交由存储自身处理:存储层已对 Redis 故障做本地兜底;即便兜底也意外抛错,
    // 这里保持 false 按 fail-closed 处理,绝不静默放行。
    skipOnError: false,
  })
  await server.register(underPressure, { maxEventLoopDelay: 1000 })
  // 2026-10-28 DDoS 加固:HTTP 单 IP 并发连接守卫(防慢速连接耗尽 FD),
  // 与下方 requestTimeout(慢速请求体)形成互补两道闸;部署无关,两端等效。
  await server.register(httpConnGuard)
  // Swagger / OpenAPI 文档(2026-07-28 P0-4a 品牌化)
  // - 开发环境:默认开放(/docs 路由 + 自定义品牌页)
  // - 生产环境:SWAGGER_ENABLED=true 才挂载(默认 false,避免未授权 schema 泄露)
  // - 可选 API Key 鉴权:SWAGGER_API_KEY 配置后,/docs 与 /docs/json、/docs/yaml
  //   全部需要 X-API-Key header(2026-10-28 收紧:spec 端点不再豁免 —— 它含全部端点/
  //   参数/枚举,公开它等于把 key 保护架空;仓内导出器走进程内 server.swagger(),
  //   不受影响)。留空 = 全公开(仅推荐开发环境)
  //   swagger-ui 静态资源(/docs/static/*)始终公开,无业务信息
  const swaggerEnabled = config.SWAGGER_ENABLED || !config.isProductionGuard
  if (swaggerEnabled) {
    await server.register(swagger, {
      openapi: {
        info: IHUI_OPENAPI_INFO,
        servers: [
          { url: '/api', description: 'API 网关(/api/* 业务路由)' },
          { url: '/api/v1', description: 'v1 公开 API(OpenAI 兼容)' },
        ],
        tags: [...IHUI_OPENAPI_TAGS],
      },
    })
    await server.register(swaggerUi, {
      routePrefix: '/docs',
      theme: buildSwaggerTheme(),
      logo: buildSwaggerLogo(),
      uiConfig: buildSwaggerUiConfig(),
      staticCSP: buildSwaggerCsp(),
      uiHooks: {
        onRequest: buildSwaggerApiKeyHook(config.SWAGGER_API_KEY),
      },
    })
  }

  // multipart 插件：文件上传支持（限制单文件 100MB）
  await server.register(multipart, {
    limits: { fileSize: 100 * 1024 * 1024 },
  })

  // 静态文件服务：仅暴露 uploads/public 子目录（白名单，防私有文件泄露）
  // P2 修复(2026-08-06):此前整个 uploads/ 目录被挂载到 /uploads/*，工作区文件
  // (uploads/private) 与文件版本 (uploads/private/versions) 等私有资源可被无鉴权
  // 猜 UUID 访问。现在 root 改为 uploads/public —— 公开资源(头像/图片/附件)写入
  // public 子目录且 URL 不变，私有文件写入 uploads/private/ 不再对外提供。
  // 确保公开静态目录存在(全新环境首启时目录缺失会让 fastify-static WARN "must exist")
  // 2026-12-03:改走 utils/upload-paths 单一真相源 —— UPLOAD_DIR 的语义在仓里曾有
  // 两种解释(根 vs public 目录),部署设该变量时会把文件写到静态白名单之外。
  const publicUploadRoot = publicUploadsDir()
  mkdirSync(publicUploadRoot, { recursive: true })
  await server.register(fastifyStatic, {
    root: publicUploadRoot,
    prefix: '/uploads/',
    decorateReply: false,
  })

  // auth 插件：注册 @fastify/jwt + request.userId 装饰器
  await server.register(authPlugin)

  // O4 统一调用主体:把 JWT / API Key / internal token 归一为 request.principal(惰性,
  // 鉴权完成后读数才有效),并用 AsyncLocalStorage 把主体上下文罩住后续整条生命周期。
  // 未挂 capability 的请求只多了一个只读视图,零 DB 开销、零行为变化。
  await server.register(principalPlugin)

  // 请求上下文(RLS 会话变量 + 非超级用户断言):钩子经 onRoute 追加到各路由
  // preHandler 链末尾,严格晚于鉴权与能力闸;同时覆盖 /v1/*。
  await server.register(rlsContextPlugin)

  // 鉴权默认拒绝兜底:同一招(onRoute 追加到 preHandler 链末尾),但排在 rls 之后注册
  // ⇒ 同一数组内更靠后,见 request.userId 时前面的鉴权已经跑过。只兜"完全没人挂鉴权"
  // 的路由;默认 observe 档只记日志不拦人。
  await server.register(authDefaultDenyPlugin)

  // 多租户中间件：从 header/subdomain 解析租户, 装饰 request.tenantId
  await server.register(tenantPlugin)

  // Redis 客户端：server.redis + server.redisForQueue 装饰器（供 BullMQ / Pub/Sub 使用）
  await server.register(redis)

  // SSE 流注册表状态层：server.sseRegistry 装饰器（#22 多副本就绪，
  // config.SSE_REGISTRY_BACKEND 选择 memory|redis；redis 时启用回放帧旁路复制
  // + 会话元数据跨副本可见 + abort 跨副本 Pub/Sub 广播）
  await server.register(sseRegistry)

  // BullMQ 队列：server.emailQueue / notificationQueue / aiCallbackQueue 装饰器
  await server.register(queue)

  // 定时任务调度器：BullMQ repeatable jobs（cron），由 scheduler-worker 消费
  await server.register(scheduler)

  // 「不落 LLM 调用原文」用户选择的内存缓存预热（2026-10-03 数据出域合规整改）。
  // 必须在 scheduler/计费相关注册**之前**:计费热路径的 buildRawTextColumns 读的是
  // 这份缓存,预热未完成时一律按"默认留存"处理(方向选择见 raw-retention-optout.ts
  // 文件头 —— 这个方向与本仓其它 fail-closed 闸门相反,是刻意的)。
  // preload 内部已吞异常:预热失败只记 error,不让服务起不来。
  await preloadRawRetentionOptOuts()

  // 「不建代码语义索引出域」排障视图的预热（2026-10-03 数据出域合规整改）。
  // 与上面那个 preload 的**性质不同**，别照抄它的理由：那个缓存的读入口在本进程
  // （计费热路径），预热是为了"启动期别按错方向跑"；**闸门的读入口在 ai-service**，
  // 本进程这份缓存对它没有性能意义，所以这里**不重推** ai-service。
  // 闸门状态的启动自愈在 **ai-service 自己的 lifespan**（直读 user_preferences，
  // 见 code_index_consent.preload_opt_outs_from_db）——启动期没有"某个用户"的
  // JWT 可用，让 api 猜该重推给谁不如让 ai-service 自己读库可靠。
  // 本 preload 只保证 getConsentSyncStats/isCodeIndexEgressOptedOut 这类
  // **排障视图**在进程刚起来时就是对的，否则会把"没预热"误读成"用户没选阻止"。
  await preloadCodeIndexEgressOptOuts()

  // 分布式限流：Redis 滑动窗口 + 公平权重 + 自适应负载（多实例生效）
  await server.register(distributedRateLimit)

  // 支付幂等性：Redis SETNX 锁，防止支付回调重复处理
  await server.register(paymentIdempotency)

  // 缓存韧性：熔断器 + singleflight + 双删一致性
  await server.register(cacheResilience)

  // WebSocket 实时通知推送：/ws/notifications + server.pushNotification 装饰器
  // 内部使用 Redis Pub/Sub 支持多实例横向扩展
  // 2026-07-24 安全加固:verifyClient 校验 Origin(CSWFH 防护,CWE-346)
  // 攻击场景:恶意网站 JS 用用户浏览器发起 WebSocket 连接窃听消息。
  // 防护:Origin 必须在 CORS_ORIGIN 白名单内;缺失 Origin(非浏览器客户端)允许通过,
  // 因为 ws-chat/ws-tasks 等已有 JWT wsAuth 认证,无 cookie 自动携带风险。
  const wsAllowedOrigins = new Set([
    ...config.CORS_ORIGIN.split(',')
      .map((o) => o.trim().toLowerCase())
      .filter(Boolean),
    // 2026-09-02 桌面端 SaaS 化:Tauri webview WS 连接(与 CORS 同名安全论证)
    ...DESKTOP_ORIGINS,
    // 2026-09-06 移动壳 Capacitor 本地资产模式(与 CORS MOBILE_CAP_ORIGINS 同源)
    ...MOBILE_CAP_ORIGINS,
  ])
  await server.register(websocket, {
    options: {
      // verifyClient callback:next(res: boolean, code?, reason?) — res=true 允许,res=false 拒绝
      verifyClient: (
        info: { origin: string; req: IncomingMessage },
        next: (res: boolean, code?: number, reason?: string) => void,
      ) => {
        const origin = (info.origin ?? '').toLowerCase()
        // 2026-10-28 DDoS 加固:WebSocket 握手闸门(单 IP 握手频率 + 单 IP 并发上限)。
        // 在 Origin 校验之前先挡握手洪水/连接耗尽,失败直接拒绝,不进入后续逻辑。
        const wsIp = wsClientIp(info.req)
        const gate = wsHandshakeGate(wsIp)
        if (!gate.ok) {
          next(false, gate.code ?? 429, gate.reason ?? 'rate limited')
          return
        }
        // 缺失 Origin(非浏览器/curl/服务端客户端):允许,依赖 JWT wsAuth
        // 2026-10-29 与 CORS 同步收紧为 fail-closed:chrome-extension:// 不再整体放行。
        // 已配置 IHUI_EXTENSION_IDS 时按精确 ID 放行;未配置时**拒绝**(见 CORS 同名注释)。
        // 决策逻辑收敛到 plugins/cors-origin.ts 的 evaluateOriginAllowance(与 CORS 同一真源)。
        const { extensionIds: extIds } = deriveCorsAllowanceInputs(
          config.CORS_ORIGIN,
          config.EXTENSION_IDS,
        )
        const r = evaluateOriginAllowance({
          origin: origin || undefined, // '' 视为缺失 Origin
          allowedOrigins: [...wsAllowedOrigins],
          desktopOrigins: DESKTOP_ORIGINS,
          mobileCapOrigins: MOBILE_CAP_ORIGINS,
          extensionIds: extIds,
        })
        if (r.unconfiguredExtension) {
          // 未配置 IHUI_EXTENSION_IDS:fail-closed,不给任何扩展发全站带凭据通行证。
          server.log.warn({ origin }, 'chrome-extension WS 握手拒绝(未配置 IHUI_EXTENSION_IDS)')
        }
        if (r.allow) {
          next(true)
        } else {
          next(false, 403, 'Origin not allowed')
        }
      },
    },
  })
  // 2026-10-28 DDoS 加固:WebSocket 守卫(单 IP 连接/握手上限 + 心跳保活)。
  // 必须在 websocket 插件之后注册,才能拿到 server.websocketServer 挂载 connection 监听。
  await server.register(wsGuard)
  await server.register(wsNotifications)
  // WebSocket AI 能力:agent_stream / tts_stream / realtime_pcm(1:1 流式连接)
  await server.register(wsAi)
  // WebSocket 聊天室:房间维度实时广播(Redis Pub/Sub 多实例)
  await server.register(wsChat)
  await server.register(wsCustomerService)
  // WebSocket 支付状态实时推送:/ws/payment/status/:orderNo
  await server.register(wsPayment)
  // WebSocket 公共广播推送:/ws/broadcast + server.broadcastToUser 装饰器
  await server.register(wsBroadcast)
  // WebSocket 运营面板实时推送:/ws/relay/ops (#58,告警/渠道状态/用量快照,仅管理员)
  await server.register(wsRelayOps)
  // WebSocket 号池长连接入口:/ws/relay/chat (一条连接多轮复用,端到端贯通到上游长连接)
  await server.register(wsRelayChat)
  // WebSocket OpenAI Responses 协议入口:/v1/responses(复用既有 HTTP 路由与计费链路)
  await server.register(wsResponses)
  // WebSocket 实时语音整轮编排:/ws/voice/stream (音频帧 → ASR → 引擎 → 分句 TTS 逐段下发,
  // 与 /ws/realtime/pcm 的分工见插件文件头:后者是 ASR/TTS 能力通道,前者是端到端编排 + 帧审计)
  await server.register(wsVoiceStream)
  // WebSocket IM 消息推送:/ws/messages (Redis Pub/Sub 多实例,频道 im:user:{userId})
  await server.register(wsMessages)
  // WebSocket 任务进度推送:/ws/tasks/:taskId (Redis Pub/Sub 多实例,频道 task:{taskId})
  await server.register(wsTasks)
  // WebSocket 远程控制:/ws/remote(host 上报帧与设备信息,viewer 收流并回传输入;
  // 房间表在进程内存,GET /api/remote/devices 读同一张表表达"此刻能连谁")
  await server.register(wsRemote)
  // 手机端一次性登录跳板:/r/:code(code 在 path 里,手机 Chrome 不会丢)
  await server.register(remoteLoginRoutes)

  // 审计日志插件：onResponse 异步记录所有 POST/PATCH/PUT/DELETE 写请求
  await server.register(auditPlugin)

  // P0-11 AOP 切面等价实现(Fastify 钩子):搜索索引 / 浏览去重 / 积分奖励
  await server.register(searchAspectPlugin)
  await server.register(watchAspectPlugin)
  await server.register(pointAspectPlugin)

  // 上传内容安全扫描：装饰 server.createUploadPreHandler + request.scannedFile
  await server.register(uploadScannerPlugin)

  // 请求指标收集插件：onRequest/onResponse 收集计数/响应时间，暴露 /metrics 端点
  await server.register(metricsPlugin)
  // Trace 中间件(P2-4):为每个请求生成/透传 W3C traceparent,记录端到端调用链
  await server.register(tracePlugin)
  // 业务漏斗与自定义业务指标（暴露 /business-metrics 端点）
  await server.register(businessMetricsPlugin)

  // API 日志插件：onResponse 异步记录所有 /api 请求到 api_logs
  await server.register(apiLoggerPlugin)
  // ELK 结构化日志管线：请求 ID 追踪 + 敏感字段脱敏（ELK_LOG_ENABLED 控制）
  await server.register(apiLoggerExtendedPlugin)

  // 全局安全插件（必须在路由注册前注册，Fastify 在路由注册时捕获钩子链）：
  // - 日志脱敏：onRequest 包装 request.log，自动脱敏敏感字段
  // - CSRF 防护：双提交 Cookie + GET /api/csrf-token 签发，写请求校验 X-CSRF-Token
  // - 响应脱敏管线：onSend 递归脱敏 JSON 响应敏感字段
  await server.register(logSanitizerPlugin)
  await server.register(csrfPlugin)
  await server.register(responseSanitizerPlugin)
  // XSS 防护：onRequest 净化输入 + onSend 安全头
  await server.register(xssProtectionPlugin)
  // SQL 注入运行时检测：preHandler 扫描 body/query/params 字符串值(P0-4 安全加固)
  await server.register(sqliGuardPlugin)
  // API 版本控制：URL 路径 /api/v1/ + Header Accept-Version
  await server.register(apiVersioningPlugin)
  // AI 成本治理：token 预算控制 + prompt 缓存 + 成本记录 + 看板 API
  await server.register(aiCostPlugin)
  // 响应压缩（最后注册，压缩已脱敏的最终响应体）
  await server.register(compressionPlugin)
  // 数据库基础设施：慢 SQL 检测 + 连接保活
  await server.register(slowSqlKiller)
  await server.register(dbKeepalive)
  // 运维能力：N+1 查询检测 + Prompt 注入防护
  await server.register(n1Detector)
  await server.register(promptInjectionGuard)
  // 多租户 DB 级隔离：per-tenant schema + AsyncLocalStorage 上下文传递
  await server.register(tenantDbIsolation)
  // 多租户分库路由：per-tenant DATABASE_URL（物理分库），未配置时 fallback 到默认库
  await server.register(tenantDbPlugin)
  // Token 余额服务：用户 credit 余额管理（查询/扣减/缓存）
  await server.register(tokenBalanceService)

  // 韧性工具集：分布式锁 / 风控引擎 / 热配置 / DLQ / 退款DLQ / 租户审计
  await server.register(resilienceToolkit)

  // 金丝雀路由插件：CANARY_ENABLED=true 时按百分比路由流量到金丝雀版本（默认禁用）
  await server.register(canaryRouterPlugin)

  // 2026-07-24 国安级安全升级(E2-E5):
  // - 反自动化插件:onRequest 阶段 IP/UA/频率分析,扫描器即时封禁,>100/min 要求 CAPTCHA
  // - 网络分段:IP 分类 + 黑名单 + 路由级访问策略(高敏感路由仅内网访问)
  // - mTLS 客户端证书:高敏感路由要求双向证书认证(降级模式可关闭)
  // - HMAC 链审计日志:onResponse 记录所有写请求,链式哈希防篡改
  // 注意:顺序敏感,反自动化必须最先(onRequest 拦截),审计日志最后(覆盖全请求)
  await server.register(antiAutomationPlugin)
  // 国安级威胁检测:基于 IP 信誉评分主动封禁(与 anti-automation 互补:
  // anti-automation 基于 specific events,threat-detector 基于 reputation score)
  await server.register(threatDetectorPlugin)
  // 异常行为检测(6 维度行为评分):基于频率/时间/地理/指纹/扫描器/基线实时分析,
  // 与 threat-detector(IP 信誉评分)互补——信誉先行,行为补充。
  // 顺序敏感:必须在 threatDetectorPlugin 之后、networkSegmentPlugin 之前。
  await server.register(anomalyDetectorPlugin)
  // 短信发码人机验证闸(2026-10-27):全站发码端点 escalate/required/off 三模,
  // 阈值内零摩擦、超阈值强制 token;带 token 即校验,无效必拒。preHandler 阶段,
  // 须在路由注册前挂上(routes 在 registerRoutes 中后置注册,时序满足)。
  await server.register(smsSendCaptchaPlugin)
  await server.register(networkSegmentPlugin)
  await server.register(mtlsPlugin)
  await server.register(auditLoggerPlugin)

  // O10 开放面幂等重放保护。放在**最后**注册是有原因的,不是随手追加:
  // ① onRoute 会把 preHandler 追加到各路由自身数组的末尾 —— 它必须在路由注册之前挂上,
  //    而 registerPlugins 整体跑在 registerRoutes(server) 之前,所以每个路由都吃得到
  //    (与 rls-context 同一招);
  // ② 它的 onSend 要拿到"客户端真正收到的那串字节"才能原样重放,所以必须排在
  //    responseSanitizer / compression 等所有改包体的 onSend 之后 —— 早一步就把脱敏前的
  //    原文缓存进 Redis 了。挪到前面等于把脱敏结果丢掉,别顺手重排。
  await server.register(openIdempotency)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
