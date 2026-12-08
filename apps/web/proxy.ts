// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IHUI-AI Web 顶层 Middleware(P0-1 + P3-4)。
 *
 * ============================================================================
 * P3-4:SSO 路径变更文档化(D 盘历史项目 → G 盘 IHUI-AI)
 * ============================================================================
 * D 盘历史项目(3 套独立登录入口,已废弃):
 *   - D1 admin(sso):/sso/login           (Vue Router 守卫跳转)
 *   - D2 web:        /login               (Vue Router beforeEach 守卫)
 *   - D4 mobile:     /auth/login          (uni-app)
 *
 * G 盘 IHUI-AI(两条入口,语义不同,不是"统一到一条"):
 *   - 普通登录入口: /login                (软路由 app/login/:挂载即打开全局 LoginDialog 再回前一页,
 *                                          无来路降级首页;并承担 ?method=qr&embed=true 的 RN WebView 嵌二维码)
 *   - SSO 授权页:   /sso/login            (全屏独立页,供外部子项目带 ?redirect= 进来授权;
 *                                          即本文件下方鉴权射程 307 的目标页)
 *   - 弹窗基座:     src/lib/login-dialog-trigger.ts(openLoginDialogOnce,懒触发)
 *   - 移动端:       (auth)/callback/*     (OAuth callback 路由组)
 *
 * 兼容性:若需保留 D 盘旧路径,可在此处添加 redirect 规则,例如:
 *   if (pathname === '/auth/login') {
 *     return NextResponse.redirect(new URL('/sso/login', request.url))
 *   }
 * 当前未启用:`/auth/login` 在本仓无任何引用面,故不需要这条规则。另一条同型规则已经出过事故并
 * 被摘除:2026-08-25 随 D 盘老口径接线的 `/login → /sso/login` 永久重定向,会把上面那条 /login
 * 软路由整页顶成本 SSO 授权页(普通用户被引导进"为 web 授权"的话术),现已不在
 * src/config/redirects.config.ts 中,该表内注释 + apps/web/tests/auth-login-route-redirect.test.ts
 * 是它的锁;不得加回。
 *
 * ============================================================================
 * P0-1:未登录访问受保护页(仅 /admin/* 与 /edu/edu-management/*)时 307 重定向到 SSO 授权页
 * ============================================================================
 * - token 校验:src/lib/auth-utils.ts 的 verifyAccessTokenEdge(Web Crypto API,Edge 兼容)
 * - cookie 读取:auth_token(与 src/lib/cookie-utils.ts 一致),只验签不查库
 * - 重定向目标:/sso/login?redirect=<encoded-original-url>(307 保留 method)
 * - 不阻塞:/admin/unauthorized(让用户看到无权限页)
 * - 不覆盖:/login(普通登录入口 = 打开全局 LoginDialog 的软路由),它若被重定向成本页下方那条
 *   SSO 授权页即是 2026-08-25 那次接线事故的复现
 *
 * ============================================================================
 * D2 web guard 公开页白名单(迁移自 D:\历史项目存档\code\edu\client\web\web\src\router\guard.js L10-31)
 * ============================================================================
 * config.matcher 现为全站 `/:path*`(源站直连守卫要求全请求面生效,见文件末 config),但**鉴权射程
 * 仍由函数内 isProtectedPath 限定为 /admin 与 /edu/edu-management**;以下白名单仅作文档化:
 *   /, /login, /register, /forget-password, /forgot-password, /reset-password,
 *   /agreement, /about, /help, /feedback, /contact, /pricing, /docs,
 *   /sso/*, /share/*, /api/*, /_next/*, /favicon.ico, /admin/unauthorized
 * G 盘扩展(与 src/lib/login-dialog-trigger.ts PUBLIC_PATHS 对齐):
 *   /sso/register, /sso/auth, /sso/redirect, /api/health
 *
 * ============================================================================
 * ⚠️ 关键限制:output:'export' 模式下 middleware 生产环境不生效
 * ============================================================================
 * next.config.ts L5 配置 output:'export'(静态导出供 Tauri WebView 加载),
 * Next.js 官方文档明确 middleware 在该模式下不工作(只在 `next dev` 模式生效):
 *   https://nextjs.org/docs/app/api-reference/file-conventions/middleware
 *
 * 生产部署等价方案(由 nginx/CDN 层实现):
 *   location /admin/ {
 *     if ($cookie_auth_token = "") { return 307 /sso/login?redirect=$request_uri; }
 *     # token 验签由后端 /api/auth/verify 完成(可选;性能敏感时可只判 cookie 存在性)
 *   }
 *   location = /admin/unauthorized { try_files $uri /index.html; }
 *
 * 当前 middleware 在 dev 模式(pnpm dev)生效,提供开发期 FOUC 防护 + JS bundle 信息泄露防护;
 * 生产环境需配合上述 nginx 配置(由部署侧负责)。
 * ============================================================================
 */

import { NextResponse, type NextRequest } from 'next/server'
import { verifyAccessTokenEdge } from '@/lib/auth-utils'
import {
  docsDetailGateStatusOf,
  docsGateResponseHeaders,
  isDocsGateDocumentRequest,
  renderDocsGateHtml,
} from '@/lib/docs-detail-gate'
import { brand404Body, loadBrand404Html } from '@/lib/brand-404'
import { evaluateOriginHostGuard } from '@/lib/origin-direct-host-guard'
// 鉴权射程(2026-10-21 随 matcher 全站化迁入函数内,逐字等价于旧 matcher
// `['/admin/:path*', '/edu/edu-management/:path*']` 的命中集,不多不少)。
// 2026-10-26:判据迁到 lib/protected-paths 单一源 —— /sso/login 的自动回跳要问同一件事。
import { isProtectedPath } from '@/lib/protected-paths'
import { buildCsp } from '@/config/csp'

const AUTH_COOKIE = 'auth_token'
const REFRESH_COOKIE = 'refresh_token'
const LOGIN_PATH = '/sso/login'
const UNAUTHORIZED_PATH = '/admin/unauthorized'

const isDev = process.env.NODE_ENV === 'development'

/**
 * 研发/自检临时页在生产默认封禁。
 *
 * 这些路径没有侧栏、域入口或站内链接,只服务于开发期排障;直接暴露在公网时既
 * 增加攻击面(调试接口、运行态探针),又让搜索结果和用户误入无业务含义的页面。
 * 保留页面源码,开发期自动可用;生产如需临时排障,显式设置
 * `IHUI_ENABLE_DEV_ROUTES=1` 后重启即可,不做任何永久放行开关。
 *
 * 注意:`/remote`、`/channel-status`、`/boot-status`、`/hooks`、`/security-audit`
 * 虽然也偏工具属性,但它们是可被用户直接使用的业务/状态页(`/remote` 还是连接码
 * 免密协助入口),不属于研发临时页,不能列进来。
 */
const DEV_ONLY_PATHS = new Set<string>([
  '/agent-kanban',
  '/agent-plan',
  '/agent-plan/progress',
  '/agent-runtime',
  '/agent-step-recorder',
  '/api-test',
  '/design',
  '/design-system',
  '/patrol',
  '/qoder-reset',
  '/self-healing',
  '/token-value',
  '/workbuddy-reset',
  '/e2e-harness/markdown-stream',
])

const devRoutesEnabled = isDev || process.env.IHUI_ENABLE_DEV_ROUTES === '1'

/** 纯资产路径不挂 CSP(静态文件由浏览器/缓存层处理,不需要文档策略)。 */
function isNonHtmlPath(pathname: string): boolean {
  if (pathname.startsWith('/_next/')) return true
  if (pathname.startsWith('/__nextjs')) return true
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1)
  return lastSegment.includes('.')
}

/**
 * 逐请求 CSP nonce 已移除(2026-12-01)。
 *
 * 原因:Next 16 的流式页面在 proxy 逐请求 nonce 下,inline hydration bootstrap 会
 * 被浏览器按另一份 nonce 校验而拦掉。直接打开 /edu/edu-management/history 时,
 * 页面会停在 (main)/loading.tsx 的骨架,或只显示 SSR 的 0 值;同一请求的 HTML
 * 与响应头实测会拿到不同 nonce。Next 的 bootstrap 必须与响应头逐字节同一 nonce,
 * 这里无法稳定保证,于是改回 next.config.ts 的静态策略
 * (script-src 'self' 'unsafe-inline')。静态策略不随请求变化,公开缓存页也安全。
 * nonce 机制待 Next 官方支持后再恢复。
 *
 * 只在进程间存在的内部端点前缀(不允许从公网/浏览器到达)。
 * 与 apps/api 的 `/api/internal/` 族、ai-service 的 `/ai-service/internal/` 族一一对应;
 * 新增内部族必须同步这里与 apps/api 的 INTERNAL_ONLY_PREFIXES(两处都是显式列举,
 * 不做正则兜底 —— 兜底会把同名静态子路由一起放行)。
 */
const INTERNAL_PATH_PREFIXES = ['/api/internal', '/ai-service/internal'] as const

/** 命中判据:整段等于前缀,或其后紧跟 `/`。不做子串匹配(`/api/internal-audit` 不受影响)。 */
function isInternalPath(pathname: string): boolean {
  return INTERNAL_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

/**
 * HTTP→HTTPS 301 的域名白名单(精确匹配,不含端口)。
 * 为什么不用后缀匹配:Host 是客户端可伪造头,直连源站时 `Host: evil.com` + 伪造的
 * `x-forwarded-proto: http` 若被放行,本跳转就成了任意域开放重定向;只认站点自身域名把这条路焊死。
 * api.aizhs.top 不在列:机器客户端(移动端轮询等)可能被 301 打断,机器面另议。
 */
const HTTPS_REDIRECT_HOSTS = new Set(['aizhs.top', 'www.aizhs.top'])

/** 机器面/后端代理面前缀:301 不改这些路径的语义(健康探针、rewrite 透传、资产)。 */
function isMachineSurfacePath(pathname: string): boolean {
  return (
    pathname.startsWith('/api') ||
    pathname.startsWith('/ws') ||
    pathname.startsWith('/v1') ||
    pathname.startsWith('/remote-images') ||
    pathname.startsWith('/uploads') ||
    pathname.startsWith('/_next')
  )
}

/**
 * 客户端侧协议:**只取正向证据,绝不猜**。
 *   ① `cf-visitor {"scheme":"..."}` —— Cloudflare 按**客户端真实协议**写,穿过 CF→隧道/EO→源站
 *      链路到源站时即便回源传输是 http,这里仍是客户端的 https ⇒ 不会自我循环;
 *   ② `x-forwarded-proto` 第一跳 —— CF/EO 同样按客户端协议写。
 * 两者都没有(本机直连 127.0.0.1、健康探针、进程间调用)⇒ null ⇒ 一律不跳。
 * 这是防死循环的 fail-closed 边界:判据不是"源站看到的传输协议",而是"CDN 声明的客户端协议"。
 */
function clientScheme(request: NextRequest): string | null {
  const cv = request.headers.get('cf-visitor')
  if (cv) {
    try {
      const parsed = JSON.parse(cv) as { scheme?: unknown }
      if (typeof parsed.scheme === 'string' && parsed.scheme) return parsed.scheme.toLowerCase()
    } catch {
      /* 畸形 ⇒ 忽略这一路信号,落到 x-forwarded-proto */
    }
  }
  const xfp = request.headers.get('x-forwarded-proto')
  if (xfp) return xfp.split(',')[0]?.trim().toLowerCase() || null
  return null
}

export async function proxy(request: NextRequest) {
  // 源站直连守卫:只拒「Host 为裸公网 IP 字面量」;空/畸形/域名/私网一律放行。
  // 判据与立项边界见 src/lib/origin-direct-host-guard.ts。403 响应体不携带任何内部信息。
  const hostGuard = evaluateOriginHostGuard(request.headers.get('host'))
  if (!hostGuard.allowed) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  const { pathname, search } = request.nextUrl

  // ── 内部服务端点边缘封禁(2026-10-31 安全强化第 14 批)──────────────────────
  // 本机前门是 EdgeOne/Cloudflared → 本进程(8801) → rewrites → Fastify(8802)。
  // `/api/:path*` 是通配 rewrite,所以 `/api/internal/*`(号池凭据回写、用户池
  // upsert/delete、MCP 状态广播、工具调用台账摄入)结构上会从公网直达,防线只剩
  // 单一 X-Internal-Secret。这些端点的语义是「本机进程间调用」,不经过本进程 ——
  // 内部服务直连 127.0.0.1:8802,不经 8801,故此处拒绝一切外部到达。
  // 第二层在 apps/api 的 network-segment `denyProxied`(与 IP 分类解耦,不信 XFF)。
  if (isInternalPath(pathname)) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  // ── HTTP→HTTPS 301(全站 HTTPS 合规,2026-11-03 立)──────────────────────────
  // 判据与安全边界见 clientScheme 头注:只在**正向证据**表明客户端用了 http 时才跳;
  // 无 cf-visitor / x-forwarded-proto(本机直连、健康探针、进程间调用)一律放行 ⇒ 源站
  // 传输协议是 http 也绝不跳,这正是"CDN 终止 TLS、源站只见 http"场景不死循环的原因。
  // 只动 GET/HEAD(301 不改非幂等语义);机器面与白名单外域名不动;
  // 注:CF 控制台 Always Use HTTPS 仍是边缘层第一优先(即时生效、覆盖机器面),本腿是应用层兜底。
  const hostHeader = request.headers.get('host')
  if (
    (request.method === 'GET' || request.method === 'HEAD') &&
    hostHeader &&
    HTTPS_REDIRECT_HOSTS.has(hostHeader.split(':')[0]?.toLowerCase() ?? '') &&
    !isMachineSurfacePath(pathname) &&
    clientScheme(request) === 'http'
  ) {
    return NextResponse.redirect(`https://${hostHeader}${pathname}${search}`, 301)
  }

  // ── CSP 分发(2026-12-01 起改为静态策略)──
  // 不再按请求生成 nonce:Next 16 的流式 hydration bootstrap 无法稳定拿到同一 nonce,
  // 浏览器会把 bootstrap 拦掉,页面停在 loading 骨架或 SSR 空态。静态策略与
  // next.config.ts 的 headers() 同源,可安全用于公开缓存页。详见文件头注释。
  const csp = buildCsp({ dev: isDev })
  // 所有"放行"出口都走这里:响应头带静态策略。不再写 x-nonce。
  const pass = (): NextResponse => {
    const res = NextResponse.next()
    if (!isNonHtmlPath(pathname)) {
      res.headers.set('content-security-policy', csp)
    }
    return res
  }

  // 研发临时页生产封禁:必须在 csp 初始化之后返回,响应同样带策略头。
  if (!devRoutesEnabled && DEV_ONLY_PATHS.has(pathname)) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-security-policy': csp,
      },
    })
  }

  // matcher 已扩为全站:非鉴权射程的请求在此原样放行(行为与旧窄 matcher 等价)
  if (!isProtectedPath(pathname)) {
    // /docs/[slug] 硬状态码闸(2026-11-03):不存在 ⇒ 404,后端故障 ⇒ 500。
    // 必须在 Proxy 落状态码——页面侧 notFound()/抛错会被根段与 (main) 段的 loading.tsx
    // 流式外壳吞成 200(探针矩阵 v-b/c/d/g 实测),判据与理由见 src/lib/docs-detail-gate.ts。
    // 非文档详情请求(含静态文档页、/docs 索引、/docs/manual/xxx)直接返回 null,零开销。
    // 落码方式(2026-11-04 生产纠正):Proxy 直接返回 Response,不用 rewrite-with-status ——
    // 生产 `next start -H 0.0.0.0` + 反代 `x-forwarded-proto: https` 下,rewrite 目标与请求 Host
    // 不同源 ⇒ Next 当外部代理去 fetch 无 TLS 端口 ⇒ 线上 500 `Internal Server Error`(21 字节)。
    const docsStatus = await docsDetailGateStatusOf(request)
    if (docsStatus === null) return pass()
    // RSC 取数请求放行:响应体必须是 RSC 载荷,硬码与 not-found 界面交给页面自身。
    if (!isDocsGateDocumentRequest(request.headers)) return pass()
    // 404 用构建期预渲染的品牌资产(scripts/build-brand-404.mts → <distDir>/static/brand-404.html);
    // 资产缺失只可能是开发期或旧产物,才退回旧手写页。500 保持独立故障文案,两种语义不合并。
    const body =
      docsStatus === 404
        ? brand404Body(await loadBrand404Html(), renderDocsGateHtml(404))
        : renderDocsGateHtml(500)
    return new NextResponse(body, { status: docsStatus, headers: docsGateResponseHeaders(csp) })
  }

  // 不阻塞 /admin/unauthorized(让用户看到无权限页)
  if (pathname === UNAUTHORIZED_PATH) {
    return pass()
  }

  const token = request.cookies.get(AUTH_COOKIE)?.value
  if (token && (await verifyAccessTokenEdge(token))) {
    return pass()
  }

  // access JWT 只有 15 分钟,cookie 却活 30 天:过期是**常态**,不是登出。
  // 此前这里直接 307,把用户扔进 /sso/login 的授权卡片(该页只有企业 SSO 回跳才自动回去),
  // 表现就是「后台待一会儿,点什么都被要求重新登录/授权」(2026-10-26 用户实测)。
  // refresh_token 仍在 ⇒ 会话可恢复 ⇒ 放行到页面,由客户端 bootstrap / 401 拦截器
  // 静默刷新并续种 auth_token(后端 /auth/refresh 会 setAuthCookies)。
  // 没有 refresh 的匿名访问照旧 307 —— 守卫不失效;数据面仍由 API 验签兜底。
  if (request.cookies.get(REFRESH_COOKIE)?.value) {
    return pass()
  }

  // 无 token 且无 refresh → 307 重定向到 SSO 登录页
  const loginUrl = request.nextUrl.clone()
  loginUrl.pathname = LOGIN_PATH
  loginUrl.search = `?redirect=${encodeURIComponent(pathname + search)}`
  const redirectRes = NextResponse.redirect(loginUrl, 307)
  if (csp) redirectRes.headers.set('content-security-policy', csp)
  return redirectRes
}

export const config = {
  // 2026-10-21 源站直连守卫要求全请求面生效(8801 已公网可达,拦截面不能只住在 /admin 下),
  // matcher 由窄射程扩为全站;原「仅 /admin/* 与 /edu/edu-management/* 走鉴权重定向」的
  // 射程逐字保持,由函数内 isProtectedPath 判定(命中集与旧 matcher 等价,不多不少)。
  matcher: ['/:path*'],
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
