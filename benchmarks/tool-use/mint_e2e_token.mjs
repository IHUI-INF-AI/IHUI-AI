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
 *   node benchmarks/tool-use/mint_e2e_token.mjs            # 写 tmp_e2e_stub/token.txt
 *   node benchmarks/tool-use/mint_e2e_token.mjs --print     # 只打印（不落盘）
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

const databaseUrl = pick('DATABASE_URL')
const secret = pick('JWT_SECRET')
if (!databaseUrl || !secret) {
  console.error('[mint-e2e-token] 缺 DATABASE_URL 或 JWT_SECRET')
  process.exit(2)
}

const postgres = requireFromApi('postgres')
const sql = postgres(databaseUrl)

// 零依赖签 HS256：@fastify/jwt 默认就是 HS256，省掉在 benchmarks 目录装 jose 的麻烦。
const b64url = (value) => Buffer.from(value).toString('base64url')
const sign = (payload, key) => {
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64url(JSON.stringify(payload))
  const mac = createHmac('sha256', key).update(`${head}.${body}`).digest('base64url')
  return `${head}.${body}.${mac}`
}

try {
  // 取权限最高的一位用户：评测只读，但工具面里有些工具按角色收窄，用普通用户会误判成"工具不存在"。
  const [user] = await sql`
    select id, phone, role_id from users order by role_id desc, created_at asc limit 1
  `
  if (!user) {
    console.error('[mint-e2e-token] users 表为空，无法签发')
    process.exit(2)
  }
  const now = Math.floor(Date.now() / 1000)
  // 必须逐项对齐 packages/auth/src/jwt.ts 的 signAccessToken：
  //   sub = userId（jose 的 setSubject）、iss/aud 固定、type 不能是 refresh。
  const token = sign(
    {
      sub: user.id,
      userId: user.id,
      phone: '',
      familyId: 'e2e-eval',
      roleId: user.role_id ?? 0,
      iss: 'ihui-ai',
      aud: 'ihui-ai-users',
      iat: now,
      exp: now + 2 * 60 * 60,
    },
    secret,
  )
  if (process.argv.includes('--print')) {
    console.log(token)
  } else {
    mkdirSync(dirname(OUT), { recursive: true })
    writeFileSync(OUT, token + '\n', 'utf8')
    console.log(`[mint-e2e-token] 已写入 ${OUT}（user=${user.id} role=${user.role_id}）`)
  }
} finally {
  await sql.end()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
