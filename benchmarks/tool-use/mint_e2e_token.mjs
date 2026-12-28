// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 给 execution 层评测签一枚短时令牌（只读用途）。
 *
 * 为什么需要它：`/api/agents/execute` 走 JWT 鉴权，而 execution 层要在真服务上跑
 * 真任务。手抄前端 token 既会过期也把人凭据落进临时文件；这里直接按 `apps/api`
 * 自己的 `JWT_SECRET` 签一枚 2 小时、只指向指定用户的令牌，用完即弃。
 *
 * 用法：
 *   node benchmarks/tool-use/mint_e2e_token.mjs            # 写 tmp_e2e_stub/token.txt（连库选最高权限用户，2h）
 *   node benchmarks/tool-use/mint_e2e_token.mjs --print     # 只打印（不落盘）
 *
 * Agent/运维免密登录（2026-12-15 李总定规：不许索要/猜解/重置 admin 密码，一律令牌登录）：
 *   # 从仓库外已保活的会话 JSON 解出身份，签 10 分钟短期令牌，stdout 只输出 token：
 *   node benchmarks/tool-use/mint_e2e_token.mjs --print --ttl-sec 600 \
 *     --identity-file D:/DevEnv/secrets/ihui-admin-session.prod.bak.json
 *   # 或显式指定主体（持有 JWT_SECRET 即等同本机最高信任，仅限本人运维，禁止把 token/密钥写入仓库或日志）：
 *   node benchmarks/tool-use/mint_e2e_token.mjs --print --ttl-sec 600 \
 *     --user-id <uuid> --role-id 1 [--phone <e164>] [--family-id <id>]
 * 系统健康探活（system-worker 主体）另用 deploy/win/ihui-deploy.ps1 的 New-SystemProbeToken。
 */

import { createRequire } from 'node:module'
import { createHmac } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..')
const API_DIR = join(REPO, 'apps', 'api')
const OUT = join(REPO, 'tmp_e2e_stub', 'token.txt')
const requireFromApi = createRequire(join(API_DIR, 'package.json'))

const env = readFileSync(join(API_DIR, '.env'), 'utf8')
const pick = (key) => (env.match(new RegExp(`^${key}=(.*)$`, 'm')) || [])[1]?.trim()

// ── 参数（2026-12-15 起支持“不连库、短期、指定身份”的 Agent/运维免密登录）────────
const argv = process.argv.slice(2)
const hasFlag = (name) => argv.includes(name)
const option = (name, fallback) => {
  const i = argv.indexOf(name)
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback
}
const PRINT = hasFlag('--print')
// 运维/Agent 登录默认 10 分钟；E2E 旧用法不传时仍是 2 小时。下限 60s 防止误签超短令牌。
const TTL_SEC = Math.max(60, Number(option('--ttl-sec', 7200)) || 7200)
const IDENTITY_FILE = option('--identity-file', '')
const USER_ID_ARG = option('--user-id', '')
const ROLE_ID_ARG = option('--role-id', '')
const PHONE_ARG = option('--phone', undefined)
const FAMILY_ARG = option('--family-id', undefined)

const secret = pick('JWT_SECRET')
if (!secret) {
  console.error('[mint-token] 缺 JWT_SECRET（apps/api/.env）')
  process.exit(2)
}

// 零依赖签 HS256：@fastify/jwt 默认就是 HS256，省掉在 benchmarks 目录装 jose 的麻烦。
const b64url = (value) => Buffer.from(value).toString('base64url')
const sign = (payload, key) => {
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64url(JSON.stringify(payload))
  const mac = createHmac('sha256', key).update(`${head}.${body}`).digest('base64url')
  return `${head}.${body}.${mac}`
}

// 从一份可能嵌套或把令牌字符串化的会话 JSON 里解出身份 claims。
// 只做 base64 解码（不验签）：最终令牌仍用本机 JWT_SECRET 重签，验签由 apps/api 完成。
// access（无 type 或 type!=='refresh'）优先，refresh 仅作兜底（其 sub/角色同样可用）。
function identityFromTokenFile(file) {
  const text = readFileSync(file, 'utf8')
  const jwtRe = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g
  let refreshFallback = null
  for (const match of text.matchAll(jwtRe)) {
    try {
      let seg = match[0].split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
      while (seg.length % 4) seg += '='
      const claims = JSON.parse(Buffer.from(seg, 'base64').toString('utf8'))
      if (!claims?.sub) continue
      if (claims.type !== 'refresh') return claims
      refreshFallback ??= claims
    } catch {
      // 不是合法 JWT 载荷，跳过这一段。
    }
  }
  return refreshFallback
}

// 数据库连接按需懒加载：走 --identity-file / 完整 --user-id 参数时不必连库，
// 也就不会在排障机上误连业务库（旧 E2E 选用户路径行为不变）。
let sql = null
async function getDb() {
  if (sql) return sql
  const databaseUrl = pick('DATABASE_URL')
  if (!databaseUrl) {
    console.error('[mint-token] 该身份来源需要 DATABASE_URL；或改用 --identity-file，或同时给 --user-id 与 --role-id')
    process.exit(2)
  }
  const requireFromApi = createRequire(join(API_DIR, 'package.json'))
  sql = requireFromApi('postgres')(databaseUrl)
  return sql
}

try {
  let userId = USER_ID_ARG
  let roleId = ROLE_ID_ARG === '' ? null : Number(ROLE_ID_ARG)
  let phone = PHONE_ARG
  let familyId = FAMILY_ARG

  const fileClaims = IDENTITY_FILE ? identityFromTokenFile(IDENTITY_FILE) : null
  if (IDENTITY_FILE && !fileClaims) {
    console.error(`[mint-token] 在 ${IDENTITY_FILE} 中没有解出含 sub 的令牌`)
    process.exit(2)
  }
  if (fileClaims) {
    userId ||= fileClaims.sub
    roleId ??= Number(fileClaims.roleId)
    phone ??= fileClaims.phone
    familyId ??= fileClaims.familyId
  }

  // 仍缺主体或角色：沿用原 E2E 路径，连库取权限最高的一位用户。
  if (!userId || roleId == null) {
    const db = await getDb()
    // 评测只读，但工具面里有些工具按角色收窄，用普通用户会误判成"工具不存在"。
    const [user] = await db`
      select id, phone, role_id from users order by role_id desc, created_at asc limit 1
    `
    if (!user) {
      console.error('[mint-token] users 表为空，无法签发')
      process.exit(2)
    }
    userId = user.id
    roleId ??= user.role_id ?? 0
  }

  const now = Math.floor(Date.now() / 1000)
  // 必须逐项对齐 packages/auth/src/jwt.ts 的 signAccessToken：
  //   sub = userId（jose 的 setSubject）、iss/aud 固定；access 不带 type（只有 refresh 带 type:'refresh'）。
  const token = sign(
    {
      sub: userId,
      userId,
      phone: phone ?? '',
      familyId: familyId || 'e2e-eval',
      roleId: Number.isFinite(roleId) ? roleId : 0,
      iss: 'ihui-ai',
      aud: 'ihui-ai-users',
      iat: now,
      exp: now + TTL_SEC,
    },
    secret,
  )

  if (PRINT) {
    // --print 时 stdout 只能有 token，方便脚本捕获；诊断信息一律走 stderr。
    process.stdout.write(token + '\n')
  } else {
    mkdirSync(dirname(OUT), { recursive: true })
    writeFileSync(OUT, token + '\n', 'utf8')
    console.error(`[mint-token] 已写入 ${OUT}（role=${roleId}，ttl=${TTL_SEC}s）`)
  }
} finally {
  if (sql) await sql.end()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
