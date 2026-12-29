// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { z } from 'zod'
import { createFamilyId, type JWTPayload, verifyRefreshToken } from '@ihui/auth'
import { isSameOriginRelativePath } from '@ihui/shared/auth/sso-core'
import { authenticate } from '../plugins/auth.js'
import { issueTokenPair } from '../services/token-service.js'
import { assessRefreshReplay } from '../services/refresh-replay-policy.js'
import { setAuthCookies } from '../utils/auth-cookies.js'
import { resolveLoginRemember } from '../services/login-remember.js'
import {
  findUserById,
  revokeAllUserRefreshTokens,
  findRefreshToken,
  revokeRefreshToken,
  revokeRefreshTokenFamily,
} from '../db/queries.js'
import { getUserPermissions } from '../db/rbac-queries.js'
import { success, error } from '../utils/response.js'
import { gateLoginIpWhitelist } from './user/ip-whitelist-guard.js'
import { recordSecurityEvent } from '../db/security-logs-queries.js'
import { recordLoginDevice } from '../utils/login-device.js'
import { randomBytes } from 'node:crypto'

const SSO_CODE_PREFIX = 'sso:code:'
// 移动端真机复验:WebView 冷启动 + 低端机首帧会让兑换晚于 30s,授权码在 exchange 前过期;
// 90s 只扩兑换窗口,码仍是一次性消费,不改变 exchange 绑定校验。
const SSO_CODE_TTL_SEC = 90
const ADMIN_ROLE_ID = 1
const ADMIN_WILDCARD_PERMISSIONS = ['*:*:*']

/**
 * redirectUri 校验(2026-08-01 扩展:支持 localhost + 配置化 origins + Chrome 扩展 chromiumapp.org + deep-link custom scheme):
 * - 相对路径:必须以 "/" 开头(站内路径,防 open redirect),第二字符不允许是 "/" 或 "\"
 *   (`//evil.com` 与 `/\evil.com` 在浏览器里都落到外站;2026-10-01 G-413① 补反斜杠这一族)
 * - localhost:http://localhost:NNNN/* 或 http://127.0.0.1:NNNN/*(CLI 本地回调服务器)
 * - 配置化 origins:env SSO_ALLOWED_ORIGINS(逗号分隔,如 http://localhost:8801,https://aizhs.top)
 * - Chrome 扩展 redirect:https://<extension-id>.chromiumapp.org/(chrome.identity.launchWebAuthFlow 固定域)
 * - deep-link custom scheme:env SSO_ALLOWED_DEEP_LINK_SCHEMES(逗号分隔,默认 ihui,ihui-miniapp)
 *   用于 mobile-rn(expo-linking)+ desktop(Tauri deep-link)SSO 回调,格式 ihui://sso[?sso_code=xxx]
 * - 不允许包含 "\n\r" 等控制字符
 * - 总长度不超过 2048
 *
 * 安全边界:relative path 防 open redirect;localhost 仅限 loopback;origins 走 env 白名单;
 * chromiumapp.org 是 Chrome 扩展 identity 固定 redirect 域,只有已安装的扩展能接收该 URL 回调;
 * deep-link custom scheme 由操作系统路由到注册该 scheme 的应用,白名单限制 scheme 名防滥发。
 */
const SSO_ALLOWED_ORIGINS = (process.env.SSO_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

/**
 * 允许的 deep-link custom scheme 白名单(2026-08-01 立,修复 H1 遗漏)。
 * 默认 `ihui`,与 mobile-rn(SSO_REDIRECT_URI = 'ihui://sso/callback')+
 * desktop(tauri.conf.json plugins.deep-link.schemes: ["ihui"])共用单一 scheme。
 * 2026-10-26(G-957):补 `ihui-miniapp` —— 小程序端 SSO 授权中转页
 * (/sso/login?client_id=miniapp-taro&redirect=ihui-miniapp://sso/callback)的回跳形态
 * 同样是 custom scheme(AGENTS §9 契约;微信 web-view 内实际回传走 wx.miniProgram
 * postMessage,custom scheme 只是该授权请求过服务端 isSafeRedirectUri 的合法形态)。
 * 生产环境如需多 scheme(如企业定制),通过 env SSO_ALLOWED_DEEP_LINK_SCHEMES 逗号分隔扩展。
 */
const SSO_ALLOWED_DEEP_LINK_SCHEMES = (
  process.env.SSO_ALLOWED_DEEP_LINK_SCHEMES ?? 'ihui,ihui-miniapp'
)
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean)

function isAllowedOrigin(url: string): boolean {
  try {
    const parsed = new URL(url)
    // 仅允许 http(s) scheme,防 javascript:/data: 等
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    return SSO_ALLOWED_ORIGINS.includes(parsed.origin)
  } catch {
    return false
  }
}

function isLocalhostUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:') return false
    // 仅 loopback 地址(cli 本地回调服务器),不允许 0.0.0.0 或外网 IP
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1'
    )
  } catch {
    return false
  }
}

/**
 * Chrome 扩展 chrome.identity.launchWebAuthFlow 的固定 redirect 域。
 * 格式:https://<extension-id>.chromiumapp.org/
 * 安全性:只有已安装的 Chrome 扩展能接收该 URL 回调,第三方无法截获。
 */
function isChromeExtensionRedirectUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    // chromiumapp.org 是 Chrome 扩展 identity 固定 redirect 域
    // 子域是 extension-id(32 字符 a-p),path 通常为 / 或 /callback
    return parsed.hostname.endsWith('.chromiumapp.org')
  } catch {
    return false
  }
}

/**
 * deep-link custom scheme 校验(2026-08-01 立,修复 H1 遗漏)。
 * 用于 mobile-rn(expo-linking ihui://sso/callback)+ desktop(Tauri deep-link ihui://sso)SSO 回调。
 * 安全性:custom scheme 由操作系统路由到注册该 scheme 的应用,白名单限制 scheme 名防滥发。
 * 校验规则:scheme 必须在 SSO_ALLOWED_DEEP_LINK_SCHEMES 白名单中,且必须有 host(防 ihui:// 裸 scheme)。
 */
function isAllowedDeepLinkScheme(url: string): boolean {
  try {
    const parsed = new URL(url)
    // protocol 形如 "ihui:",去掉末尾冒号得到 scheme 名
    const scheme = parsed.protocol.replace(/:$/, '').toLowerCase()
    if (!scheme) return false
    if (!SSO_ALLOWED_DEEP_LINK_SCHEMES.includes(scheme)) return false
    // 必须有 host(防 ihui:// 裸 scheme,要求 ihui://sso 或 ihui://sso/callback)
    if (!parsed.host) return false
    return true
  } catch {
    return false
  }
}

const isSafeRedirectUri = (s: string): boolean => {
  if (!s || s.length > 2048) return false
  if (/[\r\n\t]/.test(s)) return false
  // 1. 相对路径(站内重定向)
  //    G-387,2026-10-07(承 G-413 同型残余①):反斜杠这一族由 G-413① 于 2026-10-01 补上;
  //    2026-10-02 web 侧已把判据本体下沉到 @ihui/shared/auth/sso-core(G-1018194),
  //    此处"两份实现待下沉"的尾巴一并清偿 —— 服务端签发侧与 web 守卫从此问同一个函数,
  //    判据(前缀 `/` + 第二字符既非 `/` 也非 `\`)不再两份各写各的。
  if (isSameOriginRelativePath(s)) return true
  // 2. localhost(cli 本地回调服务器)
  if (isLocalhostUrl(s)) return true
  // 3. 配置化 origins(env SSO_ALLOWED_ORIGINS)
  if (isAllowedOrigin(s)) return true
  // 4. Chrome 扩展 redirect(chromiumapp.org 固定域)
  if (isChromeExtensionRedirectUrl(s)) return true
  // 5. deep-link custom scheme(env SSO_ALLOWED_DEEP_LINK_SCHEMES,默认 ihui)
  if (isAllowedDeepLinkScheme(s)) return true
  return false
}

const generateCodeSchema = z.object({
  clientId: z.string().min(1).max(128),
  redirectUri: z.string().refine(isSafeRedirectUri, {
    message:
      'redirectUri 必须是站内相对路径、localhost、白名单 origin、chromiumapp.org 或已注册的 deep-link scheme(如 ihui://)',
  }),
})

const exchangeCodeSchema = z.object({
  code: z.string().min(1).max(256),
  clientId: z.string().min(1).max(128),
})

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'refreshToken 不能为空'),
})

const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60

async function buildTokenPair(
  user: {
    id: string
    phone: string | null
    roleId: number | null
    familyId: string | null
  },
  reply?: FastifyReply,
  options?: { reuseFamilyId?: string | null },
) {
  // 2026-12-08 李总定案("登录态绝不允许再自己掉"):SSO 换会话属登录型入口,
  // 每次签发独立 family;此前"沿用用户级 familyId(缺省甚至退化成 userId 当 family)"
  // 让同账号所有 SSO 会话共享一条链,任一端 reuse 吊销会连坐所有端。
  // 旧的 user.familyId 入参保留形状但不再读取;
  // 只有 /sso/refresh 续期那条腿显式传 options.reuseFamilyId 沿用原链。
  // 完整病灶说明见 auth-extended.ts 的 buildTokenPair 注释。
  const familyId = options?.reuseFamilyId || createFamilyId()
  const payload: JWTPayload = {
    userId: user.id,
    phone: user.phone ?? '',
    familyId,
    roleId: user.roleId ?? 0,
  }
  const tokens = await issueTokenPair(payload)
  // P2-18:签发成功设置 httpOnly auth cookie(浏览器场景)
  if (reply) setAuthCookies(reply, tokens, await resolveLoginRemember(String(user.id)))
  return { ...tokens, refreshExpiresIn: REFRESH_TOKEN_TTL_SECONDS }
}

async function resolveUserPermissions(userId: string, roleId: number | null): Promise<string[]> {
  if (roleId !== null && roleId >= ADMIN_ROLE_ID) return ADMIN_WILDCARD_PERMISSIONS
  return getUserPermissions(userId)
}

export const authSsoRoutes: FastifyPluginAsync = async (server) => {
  // SSO 路由响应中携带 accessToken/refreshToken,必须跳过响应脱敏
  // 否则会被 response-sanitizer 的 'token' 子串匹配误伤为 '***'
  server.addHook('onRequest', async (request) => {
    request.skipResponseSanitization = true
  })

  server.post(
    '/sso/code',
    {
      preHandler: authenticate,
      // P1 安全修复(2026-08-02):SSO 授权码生成端点无限流可被滥用。
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        summary: '生成 SSO 一次性授权码',
        description: '已登录用户生成一次性 code（90 秒有效），用于跨子项目共享登录态',
        tags: ['sso'],
        body: {
          type: 'object',
          required: ['clientId', 'redirectUri'],
          properties: {
            clientId: { type: 'string', description: '子项目标识（如 miniapp/ai-service/admin）' },
            redirectUri: { type: 'string', description: '授权后重定向地址' },
          },
        },
      },
    },
    async (request, reply) => {
      const parsed = generateCodeSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.code(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const { clientId, redirectUri } = parsed.data
      const userId = request.userId!

      const user = await findUserById(userId)
      if (!user) {
        return reply.code(404).send(error(404, '用户不存在'))
      }

      const code = randomBytes(32).toString('base64url')
      const codeData = JSON.stringify({ userId, clientId, redirectUri, createdAt: Date.now() })
      await server.redis.set(SSO_CODE_PREFIX + code, codeData, 'EX', SSO_CODE_TTL_SEC)

      request.log.info({ userId, clientId }, 'SSO code generated')

      return reply.send(success({ code, redirectUri, expiresIn: SSO_CODE_TTL_SEC }))
    },
  )

  server.post(
    '/sso/exchange',
    {
      // P1 安全修复(2026-08-02):SSO code 换 token 端点无限流可暴力破解 code。
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        summary: 'SSO 授权码换取 Token',
        description: '子项目用一次性 code 换取 accessToken + refreshToken，实现跨子项目共享登录',
        tags: ['sso'],
        body: {
          type: 'object',
          required: ['code', 'clientId'],
          properties: {
            code: { type: 'string', description: 'SSO 一次性授权码' },
            clientId: { type: 'string', description: '子项目标识' },
          },
        },
      },
    },
    async (request, reply) => {
      const parsed = exchangeCodeSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.code(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const { code, clientId } = parsed.data

      // 2026-08-01 修复:Redis 5.x 不支持 GETDEL(6.2+ 才引入),
      // 退化为 GET + DEL 两步(非原子,但 sso_code 有 30s TTL + 一次性,
      // 重放窗口极小,可接受;升级到 Redis 6.2+ 后可改回 getdel)。
      const redisKey = SSO_CODE_PREFIX + code
      const stored = await server.redis.get(redisKey)
      if (!stored) {
        return reply.code(401).send(error(401, '授权码无效或已过期'))
      }
      // 拿到 code 后立即删除(原子性靠 TTL + 一次性消费语义兜底)
      await server.redis.del(redisKey)

      let codeData: { userId: string; clientId: string; redirectUri: string; createdAt: number }
      try {
        codeData = JSON.parse(stored)
      } catch {
        return reply.code(401).send(error(401, '授权码格式错误'))
      }

      if (codeData.clientId !== clientId) {
        request.log.warn({ expected: codeData.clientId, got: clientId }, 'SSO clientId mismatch')
        return reply.code(401).send(error(401, 'clientId 不匹配'))
      }

      const user = await findUserById(codeData.userId)
      if (!user) {
        return reply.code(404).send(error(404, '用户不存在'))
      }
      if (user.status !== 1) {
        return reply.code(403).send(error(403, '用户已被禁用'))
      }

      const gate = await gateLoginIpWhitelist(request, reply, user.id)
      if (!gate.allowed) return gate.reply
      // @token-issue-exempt: 一次性授权码换 token(码来自已过 2FA 的浏览器会话,Redis 一次性消费)
      const tokens = await buildTokenPair(user, reply)
      const permissions = await resolveUserPermissions(user.id, user.roleId)

      // 桌面端/移动端最常用的登录入口：同样登记设备并写入登录历史，避免安全中心的设备与登录记录长期为空。
      await recordLoginDevice(request, user.id)
      await recordSecurityEvent(
        request,
        'login_success',
        { method: 'sso', clientId },
        { principalUserId: user.id },
      )
      request.log.info({ userId: user.id, clientId }, 'SSO token exchanged')

      return reply.send(
        success({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresIn: tokens.expiresIn,
          refreshExpiresIn: tokens.refreshExpiresIn,
          user: {
            id: user.id,
            phone: user.phone ?? '',
            email: user.email ?? '',
            nickname: user.nickname ?? '',
            avatar: user.avatar ?? '',
            roleId: user.roleId ?? 0,
            status: user.status ?? 1,
            permissions,
          },
        }),
      )
    },
  )

  server.post(
    '/sso/refresh',
    {
      // P1 安全修复(2026-08-02):SSO refresh 端点无限流可暴力破解 refreshToken。
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        summary: 'SSO 刷新 Token',
        description: '使用 refreshToken 轮换签发新的 accessToken / refreshToken（旧 token 吊销）',
        tags: ['sso'],
        body: {
          type: 'object',
          required: ['refreshToken'],
          properties: {
            refreshToken: { type: 'string', description: '刷新令牌' },
          },
        },
      },
    },
    async (request, reply) => {
      const parsed = refreshTokenSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.code(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const { refreshToken: token } = parsed.data

      // 1. 验证 refresh token 签名 + 过期
      let payload: JWTPayload
      try {
        payload = await verifyRefreshToken(token)
      } catch {
        return reply.code(401).send(error(401, 'refresh_token 无效或已过期'))
      }

      // 2. 查库确认未被吊销;已被吊销的重放走三档裁决唯一出口
      //    (services/refresh-replay-policy.ts,与 routes/auth.ts 的 /refresh 同一把尺子,
      //    AGENTS §0.6 单一真相源)。此前这里"只要被轮转过就一律 401",多窗口/外部集成
      //    的正常并发刷新会被端内当成"凭据被服务端明确否定"而清掉本地凭据 —— 本端点是
      //    对外 API,状态码维持 401 不变,仅新增 errorCode=REFRESH_TOKEN_STALE 分型。
      const record = await findRefreshToken(token)
      if (!record) {
        return reply.code(401).send(error(401, 'refresh_token 无效或已被吊销'))
      }
      if (record.revokedAt) {
        const replay = await assessRefreshReplay(new Date(record.revokedAt), payload.familyId)
        if (replay.verdict === 'reuse') {
          // 超出宽限期且整族已无活 token:保留 RFC 6749 §10.4 的家族吊销与审计留痕。
          if (payload.familyId) {
            try {
              const revokedCount = await revokeRefreshTokenFamily(payload.familyId)
              request.log.warn(
                {
                  familyId: payload.familyId,
                  userId: payload.userId,
                  revokedCount,
                  revokedAgeMs: replay.revokedAgeMs,
                },
                '[security] SSO refresh token reuse detected, family revoked',
              )
            } catch (e) {
              request.log.error({ err: e }, '[security] SSO family revocation failed')
            }
          }
          // 2026-12-08 机器可读分型(与 /auth/refresh 同码):reuse ≠ access 失效。
          return reply
            .code(401)
            .send(error(401, 'refresh_token 无效或已被吊销', 'REFRESH_TOKEN_REUSED'))
        }
        // F-268:超出宽限期一律按 reuse 拒绝并吊销整族,不再有 stale-sibling 放行档。
        // race:宽限期内竞态放行(记 info 便于观测),不吊销家族,继续下方正常轮转。
        request.log.info(
          {
            familyId: payload.familyId,
            userId: payload.userId,
            revokedAgeMs: replay.revokedAgeMs,
          },
          '[sso] refresh token replay within leeway, treated as multi-context race',
        )
      }

      // 3. 确认用户仍然存在且启用
      const user = await findUserById(payload.userId)
      if (!user) {
        return reply.code(404).send(error(404, '用户不存在'))
      }
      if (user.status !== 1) {
        return reply.code(403).send(error(403, '用户已被禁用'))
      }

      // 4. 吊销旧 refresh token（轮转）
      // 宽限期竞态放行的 token 已处于"被吊销"状态,重复 revoke 只会把 revokedAt 刷成
      // now(窗口滑动,多次重放可不断续窗)—— 跳过,保持首次吊销时间,固定窗口
      // (与 routes/auth.ts 的 /refresh 轮转步同形)。
      if (!record.revokedAt) {
        await revokeRefreshToken(token)
      }

      // 5. 用同一 familyId 签发新 token 对
      // @token-issue-exempt: refresh token 轮转(令牌本身即已认证会话的续期,再过 2FA 会死锁)
      // 2026-12-08:续期显式沿用原 family(链不换)。
      const tokens = await buildTokenPair(
        {
          id: user.id,
          phone: user.phone,
          roleId: user.roleId,
          familyId: payload.familyId,
        },
        reply,
        { reuseFamilyId: payload.familyId },
      )
      const permissions = await resolveUserPermissions(user.id, user.roleId)

      request.log.info({ userId: user.id }, 'SSO token refreshed')

      return reply.send(
        success({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresIn: tokens.expiresIn,
          refreshExpiresIn: tokens.refreshExpiresIn,
          user: {
            id: user.id,
            phone: user.phone ?? '',
            email: user.email ?? '',
            nickname: user.nickname ?? '',
            avatar: user.avatar ?? '',
            roleId: user.roleId ?? 0,
            status: user.status ?? 1,
            permissions,
          },
        }),
      )
    },
  )

  server.post(
    '/sso/logout',
    {
      preHandler: authenticate,
      schema: {
        summary: 'SSO 统一登出',
        description: '吊销当前用户的所有 token（踢下线所有子项目），实现单点登出',
        tags: ['sso'],
      },
    },
    async (request, reply) => {
      const userId = request.userId!
      await revokeAllUserRefreshTokens(userId)
      request.log.info({ userId }, 'SSO global logout')
      return reply.send(success({ loggedOut: true }))
    },
  )

  server.get(
    '/sso/validate',
    {
      preHandler: authenticate,
      schema: {
        summary: '验证当前 token 是否有效',
        description: '子项目调用此端点验证 token 有效性，返回用户信息',
        tags: ['sso'],
      },
    },
    async (request, reply) => {
      const userId = request.userId!
      const user = await findUserById(userId)
      if (!user) {
        return reply.code(404).send(error(404, '用户不存在'))
      }
      const permissions = await resolveUserPermissions(user.id, user.roleId)
      return reply.send(
        success({
          valid: true,
          user: {
            id: user.id,
            phone: user.phone ?? '',
            email: user.email ?? '',
            nickname: user.nickname ?? '',
            avatar: user.avatar ?? '',
            roleId: user.roleId ?? 0,
            status: user.status ?? 1,
            permissions,
          },
        }),
      )
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
