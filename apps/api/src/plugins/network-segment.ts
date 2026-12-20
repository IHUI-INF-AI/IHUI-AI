// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网络分段策略插件(国安级网络隔离)。
 *
 * 核心能力:
 * - IP 分类:internal / external / blacklisted / unknown
 * - 路由级网络分段策略(routeOptions.config.network = { allowInternal, allowExternal, allowedCidrs })
 * - 黑名单管理:Redis 优先(Redis Set + TTL),降级内存 Map(支持 TTL 过期)
 * - CIDR 匹配:基于 node:net.BlockList(零依赖,原生支持 IPv4/IPv6)
 *
 * 默认内网 CIDR:10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 127.0.0.0/8, ::1/128, fc00::/7
 * 违反分段策略 → 403;strict 模式下 unknown IP → 403。
 *
 * 与 CORS 协同:本插件不重复 CORS 逻辑,仅做 IP 来源分类与策略执行。
 */
import type { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import fp from 'fastify-plugin'
import { BlockList, isIP } from 'node:net'
import { logger } from '../utils/logger.js'
import { isAdminRequest } from './require-permission.js'

export type IpClassification = 'internal' | 'external' | 'blacklisted' | 'unknown'

export interface NetworkRouteConfig {
  /** 允许内网 IP 访问(默认 true) */
  allowInternal?: boolean
  /** 允许公网 IP 访问(默认 true) */
  allowExternal?: boolean
  /** 额外允许的 CIDR 列表(白名单,如 ['10.0.0.0/8']) */
  allowedCidrs?: string[]
  /**
   * 拒绝一切经反向代理转发的请求(默认 false)。
   *
   * 2026-10-31 安全强化第 14 批:仅靠 `allowExternal:false` 结构上挡不住本机前门。
   * 本机拓扑是 EdgeOne/Cloudflared → Next.js(8801) → rewrites → Fastify(8802),而
   * Fastify 的 `TRUSTED_PROXIES` 含 127.0.0.1 ⇒ `request.ip` 取 `X-Forwarded-For`
   * 最左值(= 客户端可整写字段)。攻击者加一枚 `X-Forwarded-For: 127.0.0.1` 即被判成
   * internal,`/api/internal/*` 的 `allowExternal:false` 直接失效(2026-10-31 实测:
   * 经 8801 打内部端点返回的是 CSRF 403,不是网络分段 403 ⇒ 已穿透)。
   *
   * 本档的判据与 IP 分类**无关**,只看"这枚请求是否经过了代理":内部服务(ai-service)
   * 直连 8802 不带任何转发头;凡经 Next/EdgeOne/Cloudflared 的请求必带。故它排在
   * IP 分类之前执行,不受 XFF 伪造影响。
   */
  denyProxied?: boolean
}

/**
 * 代理/边缘注入的转发头(小写)。
 *
 * 判据方向恒为 fail-closed:出现任意一枚即视为"经代理转发"。宁可让一次合法代理
 * 调用拿到 403 并来登记,也不能让公网请求以 127.0.0.1 的身份进内部端点。
 */
const PROXY_HEADERS = [
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-forwarded-port',
  'x-real-ip',
  'forwarded',
  'cf-connecting-ip',
  'cf-ray',
  'true-client-ip',
  'x-client-ip',
  'eo-connecting-ip',
] as const

/** 是否携带任一代理注入头。空值也算"带了" —— 客户端显式写空串同样是代理痕迹。 */
export function hasProxyHeaders(headers: Record<string, unknown>): boolean {
  return PROXY_HEADERS.some((name) => headers[name] !== undefined)
}

/** F-613:每 IP 一个 Redis 键(ip_blacklist:<ip>),成员级 TTL 由 SET EX 表达。
 * 旧实现用单个 Set + key 级 TTL:先有永封成员再整体 expire 会整批清除,
 * 临时封禁也会沿用别人的 TTL,与成员级封禁语义冲突。 */
const BLACKLIST_KEY_PREFIX = 'ip_blacklist:'
const blacklistKey = (ip: string): string => `${BLACKLIST_KEY_PREFIX}${ip}`

// 默认内网 CIDR 段(RFC 1918 + loopback + IPv6 本地)
const DEFAULT_INTERNAL_CIDRS: { address: string; prefix: number; family: 'ipv4' | 'ipv6' }[] = [
  { address: '10.0.0.0', prefix: 8, family: 'ipv4' },
  { address: '172.16.0.0', prefix: 12, family: 'ipv4' },
  { address: '192.168.0.0', prefix: 16, family: 'ipv4' },
  { address: '127.0.0.0', prefix: 8, family: 'ipv4' },
  { address: '::1', prefix: 128, family: 'ipv6' },
  { address: 'fc00::', prefix: 7, family: 'ipv6' },
]

// 内存黑名单降级存储(Redis 不可用时使用):ip → expireAt(ms),0 = 永久
const memoryBlacklist = new Map<string, number>()

declare module 'fastify' {
  interface FastifyContextConfig {
    network?: NetworkRouteConfig
  }
  interface FastifyInstance {
    networkSegment: {
      /** 分类 IP:internal / external / blacklisted / unknown */
      classifyIp(ip: string): IpClassification
      /** 检查 IP 是否在黑名单中(Redis 优先,降级内存) */
      isBlacklisted(ip: string): Promise<boolean>
      /** 添加 IP 到黑名单(ttlSec=0 永久) */
      addToBlacklist(ip: string, ttlSec?: number): Promise<void>
      /** 从黑名单移除 IP */
      removeFromBlacklist(ip: string): Promise<void>
    }
  }
  interface FastifyRequest {
    /** 当前请求的 IP 分类(由 preHandler 注入) */
    ipClassification?: IpClassification
  }
}

/**
 * 解析 CIDR 字符串 "10.0.0.0/8" → { address, prefix, family }。
 * 无前缀的 IP 视为 /32 (IPv4) 或 /128 (IPv6)。
 */
function parseCidr(
  cidr: string,
): { address: string; prefix: number; family: 'ipv4' | 'ipv6' } | null {
  const slashIdx = cidr.indexOf('/')
  if (slashIdx === -1) {
    const family = isIP(cidr)
    if (family === 4) return { address: cidr, prefix: 32, family: 'ipv4' }
    if (family === 6) return { address: cidr, prefix: 128, family: 'ipv6' }
    return null
  }
  const address = cidr.slice(0, slashIdx)
  const prefix = parseInt(cidr.slice(slashIdx + 1), 10)
  if (!Number.isInteger(prefix) || prefix < 0) return null
  const family = isIP(address)
  if (family === 4) return { address, prefix, family: 'ipv4' }
  if (family === 6) return { address, prefix, family: 'ipv6' }
  return null
}

/**
 * 构建 BlockList(从 CIDR 列表)。
 */
function buildBlockList(
  cidrs: { address: string; prefix: number; family: 'ipv4' | 'ipv6' }[],
): BlockList {
  const bl = new BlockList()
  for (const { address, prefix, family } of cidrs) {
    bl.addSubnet(address, prefix, family)
  }
  return bl
}

// 默认内网 BlockList(模块级单例,避免重复构建)
const defaultInternalBlockList = buildBlockList(DEFAULT_INTERNAL_CIDRS)

const networkSegmentPlugin: FastifyPluginAsync = async (server: FastifyInstance) => {
  const policy = process.env.NETWORK_SEGMENT_POLICY ?? 'permissive' // strict / permissive
  // 黑名单查询结果短缓存：敏感业务路由每请求一次 Redis EXISTS 是 45ms 地板的主因之一；
  // 本进程 add/remove 立即改写，跨实例封禁最多延迟 15s 生效。
  const BLACKLIST_CACHE_TTL_MS = 15_000
  const BLACKLIST_CACHE_MAX = 5_000
  const blacklistCache = new Map<string, { blocked: boolean; expiresAt: number }>()

  function cacheBlacklistVerdict(ip: string, blocked: boolean, expiresAt: number): void {
    if (blacklistCache.size >= BLACKLIST_CACHE_MAX && !blacklistCache.has(ip)) {
      const oldest = blacklistCache.keys().next().value
      if (oldest !== undefined) blacklistCache.delete(oldest)
    }
    blacklistCache.set(ip, { blocked, expiresAt })
  }

  /**
   * 分类 IP:internal / external / unknown
   * (blacklisted 由 isBlacklisted 异步检查,此处仅做网络位置分类)
   */
  function classifyIp(ip: string): IpClassification {
    const family = isIP(ip)
    if (family === 0) return 'unknown'
    if (defaultInternalBlockList.check(ip, family === 6 ? 'ipv6' : 'ipv4')) {
      return 'internal'
    }
    return 'external'
  }

  /**
   * 检查 IP 是否在黑名单中。
   * 先检查内存黑名单(含 TTL 过期清理),再查 Redis。
   */
  async function isBlacklisted(ip: string): Promise<boolean> {
    // 内存黑名单检查(含 TTL 过期清理)
    const memEntry = memoryBlacklist.get(ip)
    if (memEntry !== undefined) {
      if (memEntry === 0 || memEntry > Date.now()) return true
      memoryBlacklist.delete(ip) // 已过期,清理
    }

    const now = Date.now()
    const cached = blacklistCache.get(ip)
    if (cached) {
      if (cached.expiresAt === 0 || cached.expiresAt > now) return cached.blocked
      blacklistCache.delete(ip)
    }

    // Redis 黑名单检查(F-613:每 IP 单键,EXISTS 判该键是否仍在有效期内)
    try {
      const exists = await server.redis.exists(blacklistKey(ip))
      const blocked = exists === 1
      cacheBlacklistVerdict(ip, blocked, now + BLACKLIST_CACHE_TTL_MS)
      return blocked
    } catch (e) {
      // Redis 不可用时,内存黑名单已检查,返回 false(fail-open for non-blacklisted)
      logger.warn('Redis blacklist check failed, using memory only', {
        ip,
        error: (e as Error).message,
      })
      return false
    }
  }

  /**
   * 添加 IP 到黑名单。
   * @param ttlSec TTL(秒),0 或未指定 = 永久
   */
  async function addToBlacklist(ip: string, ttlSec: number = 0): Promise<void> {
    // 内存存储(TTL 转换为绝对过期时间)
    const expiresAt = ttlSec > 0 ? Date.now() + ttlSec * 1000 : 0
    memoryBlacklist.set(ip, expiresAt)
    cacheBlacklistVerdict(ip, true, expiresAt)

    try {
      const key = blacklistKey(ip)
      // F-613:成员级 TTL —— 每 IP 一个键,ttl>0 时 SET ... EX,永久则不带 EX。
      // 不再依赖整个 Set 的 key 级 TTL(会误清永封成员/沿用他人 TTL)。
      if (ttlSec > 0) {
        await server.redis.set(key, '1', 'EX', ttlSec)
      } else {
        await server.redis.set(key, '1')
      }
      logger.info('IP added to blacklist', { ip, ttlSec })
    } catch (e) {
      logger.warn('Failed to add IP to Redis blacklist, using memory only', {
        ip,
        error: (e as Error).message,
      })
    }
  }

  /**
   * 从黑名单移除 IP(内存 + Redis 双删)。
   */
  async function removeFromBlacklist(ip: string): Promise<void> {
    memoryBlacklist.delete(ip)
    try {
      await server.redis.del(blacklistKey(ip))
      cacheBlacklistVerdict(ip, false, Date.now() + BLACKLIST_CACHE_TTL_MS)
      logger.info('IP removed from blacklist', { ip })
    } catch (e) {
      blacklistCache.delete(ip)
      logger.warn('Failed to remove IP from Redis blacklist', {
        ip,
        error: (e as Error).message,
      })
    }
  }

  server.decorate('networkSegment', {
    classifyIp,
    isBlacklisted,
    addToBlacklist,
    removeFromBlacklist,
  })

  // preHandler:网络分段策略执行(仅对配置了 network 的路由生效)
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    const routeConfig = request.routeOptions.config
    const networkConfig = routeConfig?.network
    if (!networkConfig) return // 未配置 network 的路由不强制分段(向后兼容)

    // 系统管理员(JWT roleId>=1)不受网络分段限制(2026-11-15):机主需要从公网调试
    // /api/admin/* 与 /api/debug/*。服务间通道 /api/internal/* 不在此列 ——
    // 它靠 internal-secret 票据,不认用户身份,放行管理员会凭空多出一个提权入口。
    if (!request.url.startsWith('/api/internal/') && (await isAdminRequest(request))) return

    // denyProxied 必须排在任何 IP 分类之前:经代理的请求其 request.ip 可被 XFF 整写,
    // 先分类就等于把伪造值当事实(见 NetworkRouteConfig.denyProxied 头注)。
    if (networkConfig.denyProxied && hasProxyHeaders(request.headers)) {
      logger.warn('denyProxied 路由收到经代理转发的请求,拒绝', {
        url: request.url,
        ip: request.ip,
        ua: request.headers['user-agent'],
      })
      reply.status(403).send({ code: 403, message: '此路由不接受经代理转发的请求' })
      return
    }

    const clientIp = request.ip
    const classification = classifyIp(clientIp)
    request.ipClassification = classification

    // 黑名单检查(最高优先级)
    if (await isBlacklisted(clientIp)) {
      reply.status(403).send({ code: 403, message: 'IP is blacklisted' })
      return
    }

    // 额外允许 CIDR 检查(白名单优先于 internal/external 策略)
    if (networkConfig.allowedCidrs && networkConfig.allowedCidrs.length > 0) {
      const parsed = networkConfig.allowedCidrs
        .map(parseCidr)
        .filter(
          (c): c is { address: string; prefix: number; family: 'ipv4' | 'ipv6' } => c !== null,
        )
      if (parsed.length > 0) {
        const bl = buildBlockList(parsed)
        const family = isIP(clientIp)
        if (family > 0 && bl.check(clientIp, family === 6 ? 'ipv6' : 'ipv4')) {
          return // 在额外允许 CIDR 中,放行
        }
      }
    }

    // internal/external 策略
    const allowInternal = networkConfig.allowInternal ?? true
    const allowExternal = networkConfig.allowExternal ?? true

    if (classification === 'internal' && !allowInternal) {
      reply.status(403).send({ code: 403, message: '此路由不允许内网访问' })
      return
    }
    if (classification === 'external' && !allowExternal) {
      reply
        .status(403)
        .send({ code: 403, message: 'External network access not allowed for this route' })
      return
    }

    // strict 模式:unknown 分类拒绝
    if (policy === 'strict' && classification === 'unknown') {
      reply.status(403).send({ code: 403, message: '严格网络策略模式下无法识别 IP' })
      return
    }
  })
}

export default fp(networkSegmentPlugin, {
  name: 'network-segment',
  fastify: '5.x',
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
