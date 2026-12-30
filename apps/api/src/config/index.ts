// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { z } from 'zod'
import { logger } from '../utils/logger.js'
import { booleanFromString } from '../utils/parse-boolean.js'
import { DEFAULT_AI_SERVICE_URL, DEFAULT_VOICE_SERVICE_URL } from '../constants.js'

// ── 运行档位唯一出口(G-998138,b76-09b 票3,2026-09-30)────────────────────────
//
// 为什么需要一个自己的档位出口:NODE_ENV 是用户 shell 和 Node 生态都会使用的通用变量,
// 不能直接作为运行时判据 —— Bash/登录 shell 里的 NODE_ENV 会泄漏进 host/agent runtime;
// 而部署链任一环没设它时,旧默认档直接落到 development,cookie `secure` 静默变 false、
// 生产专属守卫静默跳过(typecheck/lint/其余门全都不响)。所以:
//   1. 安全分支**不得**直接读 `process.env.NODE_ENV`(守门语义;本文件是唯一例外,
//      因为它就是那份出口) —— 一律经这里导出的 `isProductionGuard` / `runtimeEnv`;
//   2. `ZCODE_RUNTIME_ENV` 是 app 显式注入的档位口,优先级最高;
//   3. `NODE_ENV` 只作过渡期兼容:仅在**显式设置**且取值在声明表内时才被认;
//   4. 两者都没有 ⇒ 缺省 `production`(fail-safe 方向):守卫宁可误开,不可静默跳过。
//
// 声明表对账:`RUNTIME_ENV_VALUES` 是档位的闭集声明,z.enum 与解析器共用同一份,
// tests/runtime-env-guard.test.ts 钉"解析器产出 ⊆ 声明表 + 缺省方向"。
export const RUNTIME_ENV_VALUES = ['development', 'production', 'test'] as const
type RuntimeEnvValue = (typeof RUNTIME_ENV_VALUES)[number]

const isDeclaredRuntimeEnv = (v: string | undefined): v is RuntimeEnvValue =>
  (RUNTIME_ENV_VALUES as readonly string[]).includes(v ?? '')

export function resolveEffectiveNodeEnv(
  env: Record<string, string | undefined> = process.env,
): RuntimeEnvValue {
  const explicit = env.ZCODE_RUNTIME_ENV?.trim()
  if (isDeclaredRuntimeEnv(explicit)) return explicit
  // 过渡期兼容:只有显式设置才认,未设置/空串/声明表外的值一律不认(fail-safe 兜底)
  const legacy = env.NODE_ENV?.trim()
  if (isDeclaredRuntimeEnv(legacy)) return legacy
  return 'production'
}

export const runtimeEnv: RuntimeEnvValue = resolveEffectiveNodeEnv()
/** 安全分支的档位判据:**这一份**。原 `process.env.NODE_ENV === 'production'` 分支一律改读它。 */
export const isProductionGuard: boolean = runtimeEnv === 'production'
/** dev 专属放行(如 csrf cookie 的 secure 关档):只在**显式声明**的 development 档才成立。 */
export const isDevelopmentRuntime: boolean = runtimeEnv === 'development'

const optionalUrl = (def: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : v))
    .pipe(z.url().or(z.literal('')))

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  // G-998138:运行档位的显式注入口(判据见文件头 resolveEffectiveNodeEnv;
  // 取值合法性在那里按声明表闭集判,声明表外的值不认 → 落 fail-safe 兜底档)。
  ZCODE_RUNTIME_ENV: z.string().optional(),
  PORT: z.coerce.number().default(8802),
  // 2026-10-28 安全加固:默认回环监听(详见 index.ts HOST 说明)。
  HOST: z.string().default('127.0.0.1'),
  LOG_LEVEL: z.string().default('info'),
  // 2026-09-02 默认追加 Tauri 桌面端 origin(comma 分隔白名单);即便部署未设 env,
  // server.ts 也会固定放行,此处仅保证本地/测试默认配置一致可查。
  // 2026-09-22 追加 http://localhost:8806(mobile-rn Expo web 开发预览,`expo start --web
  // --port 8806`):不加则浏览器端全部 API 调用被 CORS 拦截,OfflineBanner 误报"网络已断开"。
  // localhost 开发源与既有 8801 同级信任;生产部署不监听该端口,无暴露面。
  CORS_ORIGIN: z
    .string()
    .default(
      'http://localhost:8801,http://localhost:8806,http://tauri.localhost,tauri://localhost',
    ),

  /**
   * 浏览器扩展的精确 origin 白名单(2026-10-27):`chrome-extension://<扩展ID>` 逐枚登记,
   * 逗号分隔。此前 CORS/WS 对 `chrome-extension://` 前缀整体放行 —— 浏览器里**任何**已
   * 安装扩展(含恶意扩展)都能产生该形态 Origin,叠加 credentials:true 等于给全部扩展发
   * 全站带凭据通行证(无 host_permissions 的恶意扩展本被 CORS 挡在响应外,前缀放行把这
   * 一层拆了)。配置后仅列表内的扩展 ID 可过;**未配置时保持旧行为**(扩展端 UI 不断),
   * 但服务端会逐次打 warn 点名实际请求的扩展 ID —— 运维把自家扩展 ID 填进来即完成收紧。
   */
  EXTENSION_IDS: z.string().default(''),

  DATABASE_URL: z.url(),
  DATABASE_READ_REPLICA_URL: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v))
    .pipe(z.url().optional()),
  /**
   * O13(2026-09-21):**受控出口专用**的应用角色连接串(非超级用户,如 `ihui_app`)。
   *
   * 为什么要有它:`dbScoped()` / `dbReadScoped()` 上的数据闸对 scoped-* 能力有
   * fail-closed 断言「连接必须被证实非超级用户」,而 `DATABASE_URL` 那条连接历史上
   * 就是超级用户 ⇒ 已接线的开放面读路径在生产恒 503 DATA_ISOLATION_UNAVAILABLE。
   * 角色与逐表 GRANT 由迁移 20260921160000_scoped_app_role_owner_rls.sql 落。
   *
   * 语义(向后兼容优先):
   *  - 未配置(空 / 缺省)→ 受控出口仍与 `db` 同池、探针仍打在主库连接上,
   *    行为与今天逐字节一致,只是启动时会 **明确告警**「隔离前提不成立」;
   *  - 配置了 → 受控出口 + 超级用户探针都改挂到这条连接上(探针必须测**服务 scoped
   *    查询的那条连接**,测主池等于测了个不相干的超级用户);
   *  - 它**只**服务受控出口,`db` / `dbRead` 一律不动 ⇒ 存量第一方链路零回归。
   *
   * 部署要求:该角色只能拿到开放面实际触达表的 DML(见上面那份迁移),
   * 且 `NOSUPERUSER NOBYPASSRLS`;密码由运维在库上 `ALTER ROLE` 设置,不落仓。
   */
  DATABASE_APP_URL: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v))
    .pipe(z.url().optional()),
  REDIS_URL: z.url().default('redis://localhost:8811'),
  // F-204(2026-11-13):Redis 不可用时工作区锁的降级策略。
  // false(默认,保持现行为)= 退化为带 TTL/owner 校验的进程内锁,每次降级打 warn 并计数;
  // true = fail-fast:acquire/renew/release 直接抛 WORKSPACE_LOCK_REDIS_UNAVAILABLE,
  //        宁可拒绝进入临界区,也不在多实例下假装互斥。
  WORKSPACE_LOCK_FAIL_FAST: booleanFromString(false),
  // 文件 CDN 域名(可选):上传接口返回的 path 自动加前缀,生产可指向 file.aizhs.top
  // (需 Nginx 反代 /uploads 到本服务;未配置时返回相对路径 /uploads/<id>)
  FILE_CDN_BASE: z.string().optional().default(''),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET 必须至少 32 字符')
    .refine(
      (v) => {
        // 仅在生产档拒绝弱默认值/已知占位符(2026-07-21 安全审计加固)
        // 测试环境允许弱密钥(测试套件历史使用 'test-jwt-secret-...' 占位)
        // G-998138:档位经本文件唯一出口(fail-safe:未显式声明 ⇒ 按生产档拒)
        if (!isProductionGuard) return true
        if (v === 'a'.repeat(32)) return false
        if (/^(.)\1+$/.test(v)) return false // 全相同字符
        if (v.toLowerCase() === 'change-me' || v.toLowerCase() === 'changeme') return false
        if (/^test[-_]/i.test(v)) return false // test- 前缀(测试密钥误用)
        if (/^dev[-_]/i.test(v)) return false // dev- 前缀
        if (/^placeholder/i.test(v)) return false
        if (/^your[-_]?secret/i.test(v)) return false // your-secret / your_secret
        return true
      },
      { message: 'JWT_SECRET 不能使用弱默认值/全相同字符/test- 前缀/已知占位符' },
    ),
  // P2 修复(2026-08-06):删除死配置 JWT_EXPIRES_IN。
  // access token 实际 TTL 由 @ihui/auth 的 ACCESS_TOKEN_TTL_SECONDS 控制
  // (packages/auth/src/jwt.ts,默认 15 分钟,可用 env.JWT_ACCESS_TTL_SECONDS 覆盖);
  // refresh token 由 REFRESH_TOKEN_TTL_SECONDS 控制(默认 30 天,env.JWT_REFRESH_TTL_SECONDS)。
  // 原默认 '7d' 从未被 jwt.ts 读取,属误导性死配置,统一为实际值并移除。
  CREDENTIALS_ENCRYPTION_KEY: z
    .string()
    .min(32, 'CREDENTIALS_ENCRYPTION_KEY 必须至少 32 字符')
    .refine(
      (v) => {
        // 仅在生产档拒绝弱默认值/已知占位符(2026-07-21 安全审计加固)
        // 测试环境允许弱密钥(测试套件历史使用 'a'.repeat(32) 占位)
        // G-998138:档位经本文件唯一出口(fail-safe:未显式声明 ⇒ 按生产档拒)
        if (!isProductionGuard) return true
        if (v === 'a'.repeat(32)) return false
        if (/^(.)\1+$/.test(v)) return false // 全相同字符(如 aaaa...)
        if (v.toLowerCase() === 'change-me' || v.toLowerCase() === 'changeme') return false
        if (/^test[-_]/i.test(v)) return false // test- 前缀(测试密钥误用)
        if (/^dev[-_]/i.test(v)) return false // dev- 前缀
        if (/^placeholder/i.test(v)) return false
        return true
      },
      { message: 'CREDENTIALS_ENCRYPTION_KEY 不能使用弱默认值/全相同字符/已知占位符' },
    ),

  // 多企业 SaaS:现有进程环境里的那套平台应用凭据归属哪个租户。
  // 留空 = 只有"没有租户上下文"的单租户请求才回退环境凭据;显式指定后,
  // 该租户可直接使用环境凭据,其他租户必须各自配置 tenant_platform_apps。
  PLATFORM_DEFAULT_TENANT_ID: z.union([z.literal(''), z.uuid()]).default(''),

  AI_SERVICE_URL: z.url().default(DEFAULT_AI_SERVICE_URL),

  // 语音专用上游（2026-12-03 立）：实时语音对首响极敏感，必须走独立精简进程，
  // 否则全功能 ai-service 的后台任务（browser_hub / keepalive / publish scheduler）
  // 会占满 asyncio 线程池，把一次 4 秒音频的转写从 150ms 拖到 7.8 秒。
  // 留空则回落到 AI_SERVICE_URL（单进程部署仍可用）。
  VOICE_SERVICE_URL: z.string().default(DEFAULT_VOICE_SERVICE_URL),

  // AI 回调共享密钥(可选,为空则不校验;配置后 ai-service 回调需带 X-Internal-Secret 头)
  AI_CALLBACK_SECRET: z.string().default(''),

  // 小浣熊号池云主机滚动续期专用写回密钥(2026-12-07 立)。
  // 只用于 POST /api/internal/relay/account-pool/raccoon-token:
  // 云主机拿到新 30 天票后,用此密钥把 access_token 写回号池。
  // 为空 => 该端点 503 fail-closed,绝不裸奔;与管理员 JWT / AI_CALLBACK_SECRET 完全隔离。
  RACCOON_KEEPALIVE_SECRET: z.string().default(''),

  // ── 内部服务鉴权通道档位(2026-10-06 立,2026-11-05 默认收口)──
  // ticket = 只认一次性短期票(强校验 + 可轮换;默认档);
  // dual   = 两档并存(**必须显式写环境变量才开启**,启动打显著告警,仅兼容窗口用);
  // legacy = 只认老门(应急回退,**生产环境启动即失败**,保的是"能进"不是"安全")。
  // 未知值在运行期解析里一律落回 ticket(fail-closed):拼错档位名不得静默把老门打开。
  INTERNAL_SERVICE_AUTH_MODE: z.enum(['ticket', 'dual', 'legacy']).default('ticket'),

  // ── X-Internal-Secret 族鉴权档位(2026-11-06)──
  // 与上面的 INTERNAL_SERVICE_AUTH_MODE 分开:那一档管 x-internal-service-token /
  // x-user-id 老通道,这一档管 5 个仍以 x-internal-secret 为唯一凭据的内网端点。
  // ticket = 只认短期票(默认,fail-closed);dual = 兼容窗口;legacy = 应急回退(生产启动失败)。
  INTERNAL_SECRET_AUTH_MODE: z.enum(['ticket', 'dual', 'legacy']).default('ticket'),

  // 票的 TTL 上限(秒),**由验票侧封顶**——发票方误配大值时"短期"这个前提必须还成立。
  INTERNAL_SERVICE_TICKET_MAX_TTL_SECONDS: z.coerce.number().int().positive().default(300),

  // ── 管理员 TOTP 闸档位(2026-10-28 安全审计)──
  // 背景:TOTP 此前只对"已开启 2FA 的账号"生效 —— 管理员只要不主动开 2FA,纯密码登录
  // 后即可走 requireAdmin 保护的全部 admin 路由。本档位给 requireAdmin /
  // requireAdminRouteGuard 加一道"管理员必须绑 TOTP"的闸。
  //   off     = 完全不检查(回滚口子,行为与加固前逐字节一致)
  //   warn    = 未绑 TOTP 的管理员**放行**,但每次打一条结构化告警(默认档,
  //             供运维统计有多少管理员没绑;绝不锁死生产管理后台)
  //   enforce = 未绑 TOTP 的管理员访问 admin 面 → 403(文案直接给用户看)
  // 默认 warn 而非 enforce 的理由:enforce 一旦上线,所有未绑 TOTP 的管理员立刻失去
  // 管理后台访问权,属于"上线即锁死"的破坏面,必须先经 warn 期盘点存量账号。
  // 未知值落回 warn(拼错档位名不该静默把门关掉,也不该静默把门锁死)。
  // 2026-10-29 由 warn 升 enforce:管理员只凭密码即可进后台是真实缺口(生产实测 1 个
  // 管理员、TOTP 未绑)。存量管理员需先绑定才能进 admin 面;生产 .env 可显式写 warn
  // 作过渡(见 docs/SECURITY.md),但代码默认必须是安全的一档 —— 新部署不会再裸奔。
  ADMIN_TOTP_MODE: z.enum(['off', 'warn', 'enforce']).default('enforce'),
  // 鉴权默认拒绝的兜底闸(见 plugins/auth-default-deny.ts)。
  // 默认 observe:只记"不在公开名单且无凭据"的请求,不拦人 —— 名单不可能一次写全,
  // 先观察真实流量再收紧。切 enforce 的前置:observe 满一个完整流量周期且日志里没有新的方法+路径。
  // 2026-11-01 安全强化:**生产运行时默认改为 enforce**,非生产仍是 observe。
  // 立因(现读实测,不是推测):本机线上那枚值只写在**不进仓**的
  // `D:\DevEnv\ihui-prod\apps\api/.env`(`AUTH_DEFAULT_DENY_MODE=enforce`),仓内 `.env.example`
  // 与整片 `deploy/` 对这一键零登记。于是"生产有没有这道兜底"取决于一个本地文件的存在:
  // 一次 `.env` 整体替换(2026-09-26 实测过 55 键被清空)或一次新机重建,都会静默落回
  // observe(= 不拦人)且什么都不响。把默认做成"生产即武装"之后,关掉必须**显式写** `off`,
  // 而显式写 `off`/`observe` 依旧照办(那是有意的灰度/回退,缺省不夺权)。
  // 同批配套:兜底闸现在认得"鉴权在 handler 内完成"的路由面(SELF_AUTHENTICATED_PREFIXES),
  // 不会再抢在内部票/内部密钥/WS `?token=` 之前把第一方调用 401 掉 —— 实测本机
  // `POST /api/ai/callback`(ai-service→api 回环调用)在 enforce 下真返回 401,就是这一格。
  AUTH_DEFAULT_DENY_MODE: z
    .enum(['off', 'observe', 'enforce'])
    .default(runtimeEnv === 'production' ? 'enforce' : 'observe'),
  // 按用户限流(认证后计一层,补 IP 桶在 NAT/回环下的失真)。
  // 默认 600/min 远高于正常使用,只拦按用户维度的滥用;IP 层 100/min 仍在兜底。
  USER_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(600),

  // TBox webhook 签名密钥(可选,为空则不校验;配置后设备事件通知需带 X-Signature 头)
  TBOX_WEBHOOK_SECRET: z.string().default(''),

  // GitHub webhook 签名密钥(可选,为空则 503 拒绝;配置后 webhook 需带 X-Hub-Signature-256 头)
  GITHUB_WEBHOOK_SECRET: z.string().default(''),

  // 腾讯云直播回调验签密钥(可选,为空时回调端点返回 503;配置后回调需带 X-Signature/X-Timestamp/X-Nonce 头)
  TENCENT_LIVE_CALLBACK_KEY: z.string().default(''),
  // 腾讯云直播 AppID(用于流管理 API,预留)
  TENCENT_LIVE_APP_ID: z.string().default(''),
  // 腾讯云直播 API 密钥(用于流管理 API 签名,预留)
  TENCENT_LIVE_API_KEY: z.string().default(''),

  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('智汇AI <IHUI-AI@aizhs.top>'),
  // P1 修复(2026-08-06):z.coerce.boolean() 把 "false"/"0" 解析为 true,
  // 导致 SMTP_ENABLED=false 实际开启,改为严格布尔解析。
  SMTP_ENABLED: booleanFromString(false),

  // 邮件服务商 (auto=按收件域名智能路由国内/国外; smtp/resend 强制指定)
  MAIL_PROVIDER: z.enum(['auto', 'smtp', 'resend']).default('auto'),
  RESEND_API_KEY: z.string().default(''),
  RESEND_FROM: z.string().default(''),

  // 微信开放平台-移动应用(RN App 内一键登录 /login/wechat,react-native-wechat-lib)。
  // oauth-providers.ts 现仍直读 process.env,此处声明使 config 也携带;缺失时 /login/wechat 返回 501。
  WECHAT_MOBILE_APP_ID: z.string().optional().default(''),
  WECHAT_MOBILE_SECRET: z.string().optional().default(''),

  // 微信支付 V3(全部 optional,缺失时降级 mock;wechat-pay.ts 仍直接读 process.env,此处仅校验存在性)
  WX_API_BASE: optionalUrl('https://api.mch.weixin.qq.com'),
  WX_MINI_APPID: z.string().optional().default(''),
  WX_MINI_SECRET: z.string().optional().default(''),
  // 小程序订阅消息模板 ID(微信公众平台 → 订阅消息 中申请,形如 "AbC123...")。
  // 配置后催费提醒走真实订阅消息外发;未配置则仅站内信兜底。
  WX_MINI_REMIND_TMPL_ID: z.string().optional().default(''),
  // 人事审批通知模板 ID(HR-3,2026-11-11 立)。与催费模板分开申请:
  // 订阅消息模板字段 key 由微信按模板生成,催费模板是学费催缴语义,HR 复用会发错内容。
  // 配置后 HR 审批待办走真实订阅消息外发;未配置则 HR 通知仅站内信(优雅降级)。
  WX_MINI_HR_APPROVAL_TMPL_ID: z.string().optional().default(''),
  WX_APP_APPID: z.string().optional().default(''),
  WX_SHOP_ID: z.string().optional().default(''),
  WX_PAY_V3_KEY: z.string().optional().default(''),
  WX_PAY_CERT_SERIAL: z.string().optional().default(''),
  WX_PAY_PRIVATE_KEY: z.string().optional().default(''),
  WX_PAY_PRIVATE_KEY_PATH: z.string().optional().default(''),
  WX_PAY_PLATFORM_CERT: z.string().optional().default(''),
  WX_PAY_PLATFORM_CERT_PATH: z.string().optional().default(''),
  WX_PAY_NOTIFY_URL: optionalUrl(''),
  WX_PAY_COURSE_NOTIFY_URL: optionalUrl(''),
  WX_ANDROID_NOTIFY_URL: optionalUrl(''),

  // USDT 链上取证确认数阈值(P0 资金安全修复 2026-09-06)
  // 实收 USDT 转账达到该确认数后才允许确认入账(防短时间 double-spend/重组回滚)。
  USDT_CONFIRM_TRC20_MIN: z.coerce.number().int().min(0).default(3),
  USDT_CONFIRM_ERC20_MIN: z.coerce.number().int().min(0).default(12),

  // 以太坊主网 USDC（ERC20，6 位小数，合约 0xA0b8…eB48）：复用 ERC20_RPC_URL。
  USDC_ERC20_ADDRESS: z.string().optional(),
  USDC_ERC20_CONFIRM_MIN: z.coerce.number().int().min(0).default(12),

  // Polygon USDC（多币种扩展）：收款地址、公共 JSON-RPC 节点、确认数阈值。
  // 地址或节点未配置 ⇒ 该渠道自动隐藏（fail-closed），不影响 TRC20 / ERC20 USDT。
  USDC_POLYGON_ADDRESS: z.string().optional(),
  POLYGON_RPC_URL: z.string().optional(),
  POLYGON_CONFIRM_MIN: z.coerce.number().int().min(0).default(32),

  // X Layer（OKX 的以太坊 L2，chainId 196）：USDT/USDC 收款地址、公共 JSON-RPC 节点、确认数阈值。
  // 地址或节点未配置 ⇒ 对应渠道自动隐藏（fail-closed）。
  XLAYER_RPC_URL: z.string().optional(),
  USDT_XLAYER_ADDRESS: z.string().optional(),
  USDC_XLAYER_ADDRESS: z.string().optional(),
  XLAYER_CONFIRM_MIN: z.coerce.number().int().min(0).default(12),

  // BNB Smart Chain（币安链，chainId 56）：USDT/USDC 收款地址、公共 JSON-RPC 节点、确认数阈值。
  // 地址或节点未配置 ⇒ 对应渠道自动隐藏（fail-closed）。两种代币均为 18 位小数。
  BSC_RPC_URL: z.string().optional(),
  USDT_BSC_ADDRESS: z.string().optional(),
  USDC_BSC_ADDRESS: z.string().optional(),
  BSC_CONFIRM_MIN: z.coerce.number().int().min(0).default(15),

  // 信任代理配置(2026-07-21 安全审计第十轮加固)
  // 严禁 `trustProxy: true` 一刀切 — 任意客户端可伪造 X-Forwarded-For 头绕过 IP 限流/IP 拉黑
  // 生产环境必须显式列出可信代理 IP/CIDR(逗号分隔),如:
  //   TRUSTED_PROXIES=10.0.0.0/8,172.16.0.0/12,192.168.0.0/16
  // 留空 = 不信任任何代理(直接用 socket remoteAddress,安全但反向代理场景 IP 全部一样)
  // 开发环境默认信任 127.0.0.1(本地起 nginx/cloudflared 时可识别真实 IP)
  //
  // ⚠️ 往本表里加 CDN / cloudflared 出口 IP 之前，先读这段（2026-10-28 实测三态，不是推测）：
  //   fastify 的数组形态在 socket 对端命中本表时，**取 X-Forwarded-For 最左值**当 request.ip，
  //   而那是客户端可整写的字段。实测：
  //     ① 本机回环直连 GET /api/admin/stats ⇒ 401（过分段，仍要鉴权）
  //     ② 同上再加 `X-Forwarded-For: 8.8.8.8` ⇒ 403 —— 证明 request.ip 完全由该头决定
  //     ③ 公网经 EdgeOne ⇒ 403，且加 `X-Forwarded-For: 127.0.0.1` 也无效
  //   ③ 成立的原因**只是**"EdgeOne/CF 的出口 IP 恰好不在本表里"。一旦有人按常见做法把代理
  //   出口 IP 填进来，admin 的网络分段（allowExternal:false）、IP 信誉封禁、限流键会同时
  //   退化成"攻击者填 127.0.0.1 即以内网身份通行"。
  //   正确前置 = 先把权威客户端 IP 改成只认边缘设置的 `cf-connecting-ip`（客户端自带的那条
  //   会被边缘覆盖，不可伪造），再考虑扩本表。现状由只读尺子
  //   scripts/check-ip-attribution-trust.mjs 看守（判机器状态，不进提交链 §12e）。
  TRUSTED_PROXIES: z.string().default('127.0.0.1,::1'),

  // 登录异地提醒抑制名单(2026-11-27)
  // 回环 / 内网恒不告警(见 services/login-region-memory.ts 的 INTERNAL_CIDRS);
  // 本项只在回环/内网之外追加"自动化 / 代理出口"的 IP 或 CIDR,逗号分隔。
  // 只影响「异地登录」站内信/邮件/Webhook 是否发送,不参与鉴权、限流、封禁。
  //  例:LOGIN_REGION_ALERT_IGNORE_CIDRS=142.91.108.0/24,64.120.92.0/24
  LOGIN_REGION_ALERT_IGNORE_CIDRS: z.string().default(''),

  // 「已知登录地区」记忆天数:只有最近这么多天没出现过的地区,才算新地区并提醒。
  // 之前是"和上一次登录比",换一次网络就报一次;改成记忆后,自家宽带/手机流量互切不再刷屏。
  LOGIN_REGION_MEMORY_DAYS: z.coerce.number().int().min(1).max(365).default(90),

  // Swagger / OpenAPI 文档(2026-07-21 安全审计第十轮加固 + 2026-07-28 P0-4a 品牌化)
  // 生产环境必须 SWAGGER_ENABLED=true 才暴露 /docs 路由,默认 false(避免未授权 schema 泄露)
  // P1 修复(2026-08-06):同上,SWAGGER_ENABLED=false 不能被解析为 true
  // (生产环境错误暴露 /docs 属未授权 schema 泄露)。
  SWAGGER_ENABLED: booleanFromString(false),
  // Swagger UI 访问 API Key(可选,2026-07-28 P0-4a 立)
  // 配置后访问 /docs 必须带 `X-API-Key: <key>` header(timing-safe 比较)
  // 留空 = /docs 公开(仅推荐开发环境)
  // 生产环境强烈建议配置,推荐:node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  SWAGGER_API_KEY: z.string().default(''),

  // P2 修复(2026-08-06):API_LOG_SAMPLE_RATE 默认 0.1(仅 10% 2xx 落库)→ 1.0(全量)。
  // 原默认导致 90% 正常请求无 api_logs,排查问题盲区大;需要降量可在环境变量显式调低。
  API_LOG_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(1),
  API_LOG_ENABLED: booleanFromString(true),
  API_LOG_BATCH_SIZE: z.coerce.number().int().min(1).default(100),
  API_LOG_FLUSH_INTERVAL_MS: z.coerce.number().int().min(100).default(5000),

  // ===== 国安级安全(2026-07-24 立,E1-E5 五层防御)=====
  // E3 审计日志 HMAC 链(未配置降级为空字符串,配置时必须 ≥32 字符)
  AUDIT_LOG_HMAC_SECRET: z.string().min(32).or(z.literal('')).optional().default(''),
  // E4 mTLS 双向证书
  MTLS_CA_CERT_PATH: z.string().optional().default(''),
  MTLS_SERVER_CERT_PATH: z.string().optional().default(''),
  MTLS_SERVER_KEY_PATH: z.string().optional().default(''),
  MTLS_CLIENT_CERT_REQUIRED: z.string().optional().default('false'),
  // E4 零信任
  ZERO_TRUST_ENABLED: z.string().optional().default('false'),
  ZERO_TRUST_POLICY_PATH: z.string().optional().default(''),
  // E5 网络分段(国安级默认 strict:unknown IP 拒绝;开发环境设 NETWORK_SEGMENT_POLICY=permissive 放行)
  NETWORK_SEGMENT_POLICY: z.string().optional().default('strict'),
  // E4 服务间认证(未配置降级为空字符串,配置时必须 ≥32 字符)
  SERVICE_MESH_JWT_SECRET: z.string().min(32).or(z.literal('')).optional().default(''),
  ALLOWED_SERVICES: z.string().optional().default('ihui-web,ihui-ai-service'),
  // E5 CAPTCHA
  RECAPTCHA_SECRET: z.string().optional().default(''),
  // E5 IP 信誉
  SECURITY_TOR_EXIT_NODES: z.string().optional().default(''),
  SECURITY_PROXY_CIDRS: z.string().optional().default(''),
  SECURITY_DATACENTER_CIDRS: z.string().optional().default(''),
  SECURITY_MALICIOUS_ASNS: z.string().optional().default(''),

  // SSE 流注册表状态后端(2026-09-19 立,多副本就绪):memory=进程内(默认,单副本行为
  // 与历史完全一致);redis=回放帧旁路复制 + 会话元数据跨副本可见 + abort 跨副本广播
  // (连接绑定层 raw/controller 永远留在本进程,Redis 只共享可序列化状态)
  SSE_REGISTRY_BACKEND: z.enum(['memory', 'redis']).default('memory'),

  // ===== O2 开发者 API Key 配额强制与凭据形态(2026-09-21 立)=====
  // 限流后端(Redis/DB 计数)不可用时的降级形态:
  // - close(默认):billable / M2M(/v1 等能力目录登记)端点返回 503 RATE_BACKEND_UNAVAILABLE,
  //   纯只读低危端点仍放行 —— 判据来自 @ihui/types capability-catalog 的 risk/billable,不硬编码路由名。
  // - open:维持历史 fail-open 行为(全部放行,仅告警)。
  API_KEY_RATE_LIMIT_FAIL_MODE: z.enum(['close', 'open']).default('close'),
  // 双因子凭据:requireApiKeyAuth 主链路默认必须携带 X-Api-Secret(缺失 → 401 SECRET_REQUIRED)。
  // 置 false 恢复历史"不带即跳过"行为(过渡期/存量纯 key 客户端)。
  API_KEY_REQUIRE_SECRET: booleanFromString(true),

  // ===== O7 OAuth 2.1 / OIDC 授权服务器(2026-09-21 立)=====
  // 对外可达的规范 issuer。优先级见 utils/oauth-as.ts resolveIssuer():
  //   PUBLIC_BASE_URL > OAUTH_ISSUER > env.BASE_URL > x-forwarded-proto + host
  // 两者都留空时才会退化到请求头推导 —— 发现文档里的 issuer 一旦被推导错,
  // 第三方 AS 客户端会缓存错误的端点表,故显式配置其一为生产硬要求。
  PUBLIC_BASE_URL: z.string().default(''),
  OAUTH_ISSUER: z.string().default(''),
  // 授权码链路 PKCE 灰度开关(与 packages/auth pkcePolicyFromEnv() 读的是同一个 env)。
  // 默认 false 的理由(破坏面):不带 code_challenge 的存量授权请求今天被静默降级为
  // plain 比对并正常发 token;硬默认 true 会让这些存量客户端在 **authorize 阶段**
  // 就直接 400(而非换 token 时失败),等于对未升级客户端全线断服。
  // 灰度期由本开关兜住:false 时只强制"带了 challenge 就必须校验 verifier"(不可豁免,
  // 见 evaluatePkce),true 时连未带 challenge 的机密客户端也拒。
  // 公开客户端 / DCR 注册的现代客户端不受本开关影响,永远强制 PKCE。
  OAUTH_REQUIRE_PKCE: booleanFromString(false),
  // 是否允许公开客户端(token_endpoint_auth_method=none → client_secret 落 '!public' 哨兵)
  // 在 token 端点不携带 secret。默认 false = 失败关闭:未显式开启前,公开客户端形态
  // 一律按 invalid_client 拒绝,避免"无 secret 即匿名可换 token"的默认放行面。
  // ⚠️ 打开它必须与 PKCE 判定在同一步骤内完成(evaluatePkce 对公开客户端无条件强制),
  //    分两步写会出现"空 secret 先被 sha256/HMAC 校验和判失败"的假阴性,永远排不掉。
  OAUTH_ALLOW_PUBLIC_WITHOUT_SECRET: booleanFromString(false),
  // error_uri 白名单域名(逗号分隔)。RFC 6749 §5.2 的 error_uri 会被客户端渲染成可点
  // 链接,任何来自请求参数的值都能投毒 → 只允许本清单内的 host,且只走 https。
  // 留空 = 只允许 issuer 自身 host(见 utils/oauth-as.ts isSafeExternalUrl)。
  OAUTH_ERROR_URI_HOSTS: z.string().default(''),
  // 错误文档基址(可选,如 https://aizhs.top/docs/oauth-errors)。设置后 RFC 错误体会带
  // `error_uri#<error>`;该地址仍必须通过 OAUTH_ERROR_URI_HOSTS 白名单,否则字段被丢弃
  // —— 白名单是"是否出这个字段"的唯一判据,配置本身不构成豁免。
  OAUTH_ERROR_URI_BASE: z.string().default(''),
  // M2M(client_credentials)access token TTL 上限;实际签发取 min(请求 scope 集, 该值)
  OAUTH_M2M_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),

  // ===== O10 开放面幂等重放保护(2026-09-21 立)=====
  // 带 Idempotency-Key 的写请求,其"进行中"槽位与已缓存结果在同一 Redis 键上共用的存活秒数。
  // 600s 的依据:覆盖 RATE_PROFILES 里 high 档单次请求最长占用(600_000ms),低于 critical 档,
  // 再短就会出现"原请求还在跑、锁先过期"从而重复计费。它同时是崩溃兜底 —— 进程中途死掉时
  // 锁最多滞留本时长即自愈(正常收口路径由 onResponse 主动删键,不等 TTL)。
  // 只影响"带了 Idempotency-Key 且能力目录 idempotencyRequired=true"的请求,其余不受任何影响。
  IDEMPOTENCY_TTL_SECONDS: z.coerce.number().int().min(60).max(86_400).default(600),

  // ===== G-876 注册验证码校验 fail-soft 开关(2026-10-23 立)=====
  // 默认 false = fail-hard:短信通道已配置时注册缺码/错码一律 400 拒。
  // 置 true = fail-soft:核验不过仅告警放行,供通道切换/客户端灰度期的回退窗口
  // (与 OAUTH_REQUIRE_PKCE 同型的"灰度期不关死存量客户端"取向)。
  AUTH_REGISTER_CODE_FAIL_SOFT: booleanFromString(false),

  // d1jiema 接码平台 API Token(C 类可选第三方,2026-10-08 立,管理员短信接码 /admin/sms-receive)。
  // 留空 = 未配置:d1jiema-service 消费点显式报"未配置"错误,不影响启动。
  // 创建入口:平台网页版 个人中心 → API对接中心 → 创建 API Token(一次创建长期使用,勿频繁更换)。
  D1JIEMA_TOKEN: z.string().default(''),

  // d1jiema 平台网页版账密(C 类可选第三方,2026-10-09 立,不入 git,apps/api/.env 本地保存)。
  // 仅用于网页版「号码相关短信」全局时间线(trsCode=relatedMsgs,自动筛新号热度过滤数据源)。
  // 留空 = 热度查询不可用:消费点显式报"未配置",不影响启动。
  D1JIEMA_ACCT: z.string().default(''),
  D1JIEMA_PASSWORD: z.string().default(''),
  // G1 跨设备互联闭环(2026-10-30 立):设备委托/认领特性开关。默认开;
  // 显式设为 'false' 或 '0' 时 delegate/claim 端点返回 503。
  DEVICE_DELEGATION_ENABLED: z.string().optional().default('true'),
  // G1 设备 bearer token 的 HMAC 密钥;为空时回退 JWT_SECRET(见 services/device-service.ts)。
  DEVICE_TOKEN_SECRET: z.string().optional().default(''),
  // G1b(2026-10-31):设备兑换的最低客户端版本闸;空 = 不启用(默认行为不变)。
  DEVICE_MIN_CLIENT_VERSION: z.string().optional().default(''),

  // ===== G4 计费弹性(2026-10-30 立)=====
  // pricing_rules 组合定价(基础价 × 会员档位系数 × 错峰时段系数)结算接入开关。
  // 默认 false = 逐字节旧行为(结算继续走 ai_pricing / calculateCost 存量路径);
  // 开启后 recordAiCost 优先按生效规则解析,未命中规则仍回退旧路径,存量结算不受影响。
  PRICING_RULES_ENABLED: booleanFromString(false),

  // ===== G6 企业治理面(2026-10-30 立)=====
  // org_policies 组织策略准入链(模型白/黑名单、特性开关、组织日预算)总开关。
  // 默认 false = 所有检查点直通,逐字节旧行为(无组织/无策略用户完全不受影响);
  // 开启后仅对有生效策略的组织成员生效,治理面自身故障一律 fail-open 放行。
  ORG_POLICIES_ENABLED: booleanFromString(false),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  logger.error('❌ Invalid environment variables', {
    errors: z.flattenError(parsed.error).fieldErrors,
  })
  process.exit(1)
}

export const config = Object.assign(parsed.data, {
  // G-998138:运行档位守卫挂进 config 本体 —— 消费方(以及它们的测试 mock)只依赖
  // config 一份形状,不必新增模块级命名导出。注意:旧测试 mock 的 config 对象缺这两个
  // 字段 ⇒ undefined(嵌套对象缺属性返回 undefined,不像模块命名空间那样取值即抛),
  // 消费方据此按旧判据回退(见 csrf/agents/auth-extended 消费点);生产侧 config 恒带
  // 这两个字段,恒走 resolveEffectiveNodeEnv 的唯一出口(缺省 fail-safe)。
  isProductionGuard,
  isDevelopmentRuntime,
})
export type Config = z.infer<typeof envSchema> & {
  /** 生产守卫档位(resolveEffectiveNodeEnv 产出;旧测试 mock 缺省 ⇒ 消费方回退旧判据)。 */
  isProductionGuard?: boolean
  /** 显式 development 档才为 true(旧测试 mock 缺省 ⇒ 消费方回退旧判据)。 */
  isDevelopmentRuntime?: boolean
}

/**
 * Google 登录链路 + 出站代理的**启动自检判据**(纯函数,无 IO —— 可单测,不占启动面重复实现)。
 *
 * 立因(2026-11-21 线上事故,实测):前端构建期内联的 redirect_uri 是
 * `https://aizhs.top/google/callback`,后端运行期 `GOOGLE_PC_REDIRECT_URI` 却是
 * `http://localhost:8801/google/callback`。这不是"两个配置项",而是**同一件事的两份真相** ——
 * Google 换 token 要求 redirect_uri 与发起授权时逐字符相等,不一致就 400 redirect_uri_mismatch。
 * 同一窗口还叠着第二层:本机直连 Google 不通(oauth2.googleapis.com 超时),而 `PROXY_URL`
 * 根本没配 ⇒ 就算地址对齐,换 token 也会超时。用户侧只看到回调页上"登录失败"。
 *
 * 为什么不在这里判死:把一次登录故障换成"服务永久不起"更糟(§5e 同一条纪律)。
 * 这里只把两件**必然导致线上失败**的配置喊出来,让下一次启动/部署自己说:
 *   ① 回调指向 localhost / 127.0.0.1 / ::1 —— 线上用户的浏览器永远回不到这台机器的本机回环;
 *   ② PROXY_URL 未配 —— proxy-dispatcher 对白名单域名一律直连,受限网络下必超时。
 */
interface OAuthConfigEnv {
  GOOGLE_PC_REDIRECT_URI?: string
  PROXY_URL?: string
}

/** 判据本体:返回 0..N 条要在启动日志里喊出来的告警(空数组 = 本维无问题)。 */
export function collectOAuthConfigWarnings(env: OAuthConfigEnv): string[] {
  const warnings: string[] = []

  const redirectUri = (env.GOOGLE_PC_REDIRECT_URI ?? '').trim()
  if (redirectUri) {
    try {
      const host = new URL(redirectUri).hostname.toLowerCase()
      // `URL.hostname` 对 IPv6 字面量带方括号(`[::1]`),不能只比 `::1` —— 单测逮到过这一格。
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') {
        warnings.push(
          `⚠ Google 回调地址指向本机(${redirectUri}):线上用户授权后浏览器会去访问自己机器的该地址,登录必失败。` +
            '请把 GOOGLE_PC_REDIRECT_URI 改成与前端 NEXT_PUBLIC_GOOGLE_REDIRECT_URI 逐字符一致的公网地址。',
        )
      }
    } catch {
      warnings.push(
        `⚠ GOOGLE_PC_REDIRECT_URI 不是合法 URL(${redirectUri}):Google 换 token 会直接 400。`,
      )
    }
  }

  const proxy = (env.PROXY_URL ?? '').trim()
  if (!proxy.startsWith('http://') && !proxy.startsWith('https://')) {
    warnings.push(
      '⚠ PROXY_URL 未配置:proxy-dispatcher 对所有域名走直连;受限网络下 Google OAuth 与墙外厂商调用都会超时。',
    )
  }

  return warnings
}

/** 启动面出口:仅生产档位收集(开发/测试允许 localhost 回调),由 index.ts 逐条 logger.warn。 */
export function collectOAuthConfigWarningsAtStartup(): string[] {
  if (!isProductionGuard) return []
  return collectOAuthConfigWarnings(process.env as OAuthConfigEnv)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠