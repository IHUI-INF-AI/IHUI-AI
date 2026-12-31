// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WorkBuddy 号池 → 成长巡检只读凭据导出腿（2026-11-17 立；2026-12-29 彻底隔离改造）。
 *
 * 旧实现把号池完整凭据（含 refreshToken）写成 `~/.wb-switch/backups/workbuddy-desktop.pool-<uid>.info`，
 * 与 WorkBuddy 客户端的切号快照库混放 —— 客户端/一键切号加载后会与号池共用同一枚轮换刷新票，
 * 一端刷新就把另一端顶成 HTTP 401。成长巡检只用到 accessToken 做任务列表/签到请求，
 * 根本不需要 refreshToken。
 *
 * 新红线：
 * · 只读数据库，不写库；
 * · 只导出 `accessToken`（不读取、不写 refreshToken），落点固定为独立目录
 *   `~/.ihui/workbuddy-growth/`（单一真相源 scripts/lib/workbuddy-growth-paths.mjs），
 *   绝不写入 `~/.wb-switch/backups` 客户端快照库；
 * · stdout 永不回显 token 全文，只打长度与 sha12；
 * · 取不到 DATABASE_URL / 解密失败 ⇒ 该行跳过并点名，绝不写半残文件。
 *
 * ## 用法
 *
 *   node scripts/workbuddy-pool-info-export.mjs            # 导出
 *   node scripts/workbuddy-pool-info-export.mjs --dry-run  # 只报将写哪些,零写盘
 *
 * 环境: DATABASE_URL + CREDENTIALS_ENCRYPTION_KEY(优先进程环境,回落到 --env-file 或默认生产 .env)。
 * 退出码: 0 至少导出一份 / 1 全部失败 / 2 未判定(无库可用或副本目录不可建)。
 */
import { createDecipheriv, createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  WORKBUDDY_GROWTH_CREDENTIAL_DIR,
  workbuddyGrowthCredentialPath,
} from './lib/workbuddy-growth-paths.mjs'

// 从本脚本位置推导仓库根/默认 env,不再写死盘符(生产在 C:\DevEnv\ihui-prod,
// 旧代码硬编码 D:\DevEnv\... 导致计划任务每 6h 空转「缺 DATABASE_URL」)。
const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const DEFAULT_ENV_FILE = resolve(REPO_ROOT, 'apps', 'api', '.env')
const CN_GROWTH_HOSTS = new Set(['www.workbuddy.cn', 'workbuddy.cn', 'copilot.tencent.com', 'wb.tencentbuddy.com'])

/** 解 JWT payload(只用于取 iss/exp,不验签、不打印 token) */
function jwtClaimsOf(token) {
  try {
    const seg = String(token || '').split('.')[1]
    if (!seg) return null
    return JSON.parse(Buffer.from(seg, 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

function issHostOf(claims) {
  if (!claims || typeof claims.iss !== 'string') return ''
  try {
    return new URL(claims.iss).hostname.toLowerCase()
  } catch {
    return ''
  }
}

/** 解析命令行(纯函数,离线可测) */
function parseArgs(argv) {
  const opts = { dryRun: false, help: false, envFile: null }
  const arr = Array.isArray(argv) ? argv : []
  for (let i = 0; i < arr.length; i++) {
    const a = arr[i]
    if (a === '--dry-run') opts.dryRun = true
    else if (a === '--help' || a === '-h') opts.help = true
    else if (a === '--env-file') opts.envFile = arr[i + 1] ?? null
  }
  return opts
}

/** 极简 .env 解析(纯函数):忽略注释与空行,去成对引号 */
function parseEnvText(text) {
  const map = {}
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const m = raw.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
    if (!m) continue
    let v = m[2].trim()
    if (v.length >= 2) {
      const q = v[0]
      if ((q === '"' || q === "'") && v.endsWith(q)) v = v.slice(1, -1)
    }
    map[m[1]] = v
  }
  return map
}

/** AES-256-GCM 解密(与 api 侧同参数);payload 为 {iv,ciphertext,tag} base64 的 JSON 字符串 */
function decryptStored(stored, keyBuf) {
  if (stored === null || stored === undefined) return null
  let p
  try {
    p = JSON.parse(stored)
  } catch {
    return String(stored)
  }
  if (!p || typeof p !== 'object' || typeof p.ciphertext !== 'string') return String(stored)
  try {
    const d = createDecipheriv('aes-256-gcm', keyBuf, Buffer.from(p.iv, 'base64'))
    d.setAuthTag(Buffer.from(p.tag, 'base64'))
    const out = Buffer.concat([d.update(Buffer.from(p.ciphertext, 'base64')), d.final()]).toString('utf8')
    try {
      return JSON.parse(out)
    } catch {
      return out
    }
  } catch {
    return null
  }
}

/** 从解密结果里取 accessToken(容忍字符串或对象两态) */
function accessTokenOf(decrypted) {
  if (typeof decrypted === 'string') return decrypted
  if (decrypted && typeof decrypted === 'object') {
    const v = decrypted.accessToken ?? decrypted.access_token ?? decrypted.token
    if (typeof v === 'string' && v) return v
  }
  return null
}

/**
 * 组装成长巡检凭据树（仅 accessToken；绝不写 refreshToken）。
 * 形状只需覆盖 workbuddy-growth-experts / -daily / -oauth 的读取面：
 *   account.uid / account.nickname / auth.accessToken / auth.domain
 */
function buildSnapshotTree({ uid, name, accessToken, domain, rowId, now }) {
  return {
    account: { uid: String(uid), nickname: String(name ?? ''), phoneNumber: String(name ?? '') },
    auth: {
      accessToken: String(accessToken),
      domain: String(domain || 'www.workbuddy.cn'),
    },
    _source: {
      from: 'ai_relay_account_pool_access_only',
      rowId: String(rowId),
      poolUid: String(uid),
      generatedAt: String(now ?? new Date().toISOString()),
    },
  }
}

const HELP = `用法:
  node scripts/workbuddy-pool-info-export.mjs [--dry-run] [--env-file <path>]
    从 ai_relay_account_pool 导出 enabled 的 workbuddy 只读访问令牌（仅 accessToken，不含 refreshToken）
    到独立目录 ~/.ihui/workbuddy-growth/（workbuddy-growth-sweep / -daily / -experts 的凭据来源）
    绝不写入 ~/.wb-switch/backups 客户端快照库。

环境: DATABASE_URL + CREDENTIALS_ENCRYPTION_KEY(优先进程环境,回落 .env)
退出码: 0 有导出的份 / 1 全失败 / 2 未判定(无库或目录不可建)
`

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) {
    console.log(HELP)
    return 0
  }
  const envFile = opts.envFile || process.env.IHUI_ENV_FILE || DEFAULT_ENV_FILE
  const fileEnv = existsSync(envFile) ? parseEnvText(readFileSync(envFile, 'utf8')) : {}
  const databaseUrl = process.env.DATABASE_URL || fileEnv.DATABASE_URL
  const keyRaw = process.env.CREDENTIALS_ENCRYPTION_KEY || fileEnv.CREDENTIALS_ENCRYPTION_KEY
  if (!databaseUrl || !keyRaw) {
    console.log(`未判定: 缺 DATABASE_URL 或 CREDENTIALS_ENCRYPTION_KEY(envFile=${envFile})`)
    return 2
  }
  const keyBuf = Buffer.from(String(keyRaw).slice(0, 32))

  const poolDir = WORKBUDDY_GROWTH_CREDENTIAL_DIR
  if (!existsSync(poolDir)) {
    if (opts.dryRun) {
      console.log(`dry-run: 成长专用凭据目录尚不存在,将创建 ${poolDir}`)
    } else {
      try {
        mkdirSync(poolDir, { recursive: true })
      } catch {
        console.log(`未判定: 无法创建成长专用凭据目录 ${poolDir}`)
        return 2
      }
    }
  }

  const pnpmDir = readdirSync(resolve(REPO_ROOT, 'node_modules/.pnpm')).find((d) => /^postgres@/.test(d))
  if (!pnpmDir) {
    console.log('未判定: node_modules 里找不到 postgres 包')
    return 2
  }
  const mod = await import(
    pathToFileURL(resolve(REPO_ROOT, `node_modules/.pnpm/${pnpmDir}/node_modules/postgres/src/index.js`)).href
  )
  const pg = mod.default || mod
  const sql = pg(databaseUrl, { max: 1 })

  let rows
  try {
    rows = await sql`
      SELECT id, uid, name, token_enc, secrets_enc, extra_metadata, health_status, temp_unschedulable
      FROM ai_relay_account_pool
      WHERE provider_code = 'workbuddy' AND is_enabled = true
      ORDER BY id
    `
  } catch (e) {
    console.log('未判定: 读库失败', String(e && e.message ? e.message : e).slice(0, 160))
    await sql.end({ timeout: 5 }).catch(() => {})
    return 2
  }

  let wrote = 0
  let failed = 0
  let skipped = 0
  const writtenFiles = new Set()
  for (const r of rows) {
    // 成长巡检只认「健康、未摘除、国内版、票没过期」的号:down/摘除号或国际版(.ai)
    // 的 access token 打 www.workbuddy.cn 成长接口只会 401,留在导出目录会让每轮巡检
    // 白记失败(2026-12-31 生产实证:4 枚 down 号 + 1 枚 .ai 号全 401)。
    if (r.temp_unschedulable === true || r.health_status === 'down') {
      console.log(`跳过(down/已摘除): ${String(r.uid).slice(0, 12)} ${r.name}`)
      skipped++
      continue
    }
    const tok = decryptStored(r.token_enc, keyBuf)
    const accessToken = accessTokenOf(tok)
    if (!accessToken) {
      console.log(`跳过(无可用 accessToken): ${String(r.uid).slice(0, 12)} ${r.name}`)
      failed++
      continue
    }
    const claims = jwtClaimsOf(accessToken)
    const issHost = issHostOf(claims)
    const expSec = Number(claims?.exp)
    if (Number.isFinite(expSec) && expSec > 0 && expSec * 1000 <= Date.now() + 5 * 60_000) {
      console.log(`跳过(access token 已过期): ${String(r.uid).slice(0, 12)} ${r.name}`)
      skipped++
      continue
    }
    if (issHost && /(^|\.)workbuddy\.ai$/.test(issHost)) {
      console.log(`跳过(国际版 .ai 号,CN 成长接口不适用): ${String(r.uid).slice(0, 12)} ${r.name}`)
      skipped++
      continue
    }
    const metaDomain =
      r.extra_metadata && typeof r.extra_metadata === 'object' ? String(r.extra_metadata.domain || '') : ''
    const rawDomain = String(metaDomain || issHost || 'www.workbuddy.cn').toLowerCase()
    const domain = CN_GROWTH_HOSTS.has(rawDomain) ? rawDomain : 'www.workbuddy.cn'
    const tree = buildSnapshotTree({
      uid: r.uid,
      name: r.name,
      accessToken,
      domain,
      rowId: r.id,
    })
    const file = workbuddyGrowthCredentialPath(r.uid)
    const sha12 = createHash('sha256').update(accessToken).digest('hex').slice(0, 12)
    if (opts.dryRun) {
      console.log(`dry-run: 将写 ${file} (uid=${String(r.uid).slice(0, 12)} domain=${domain} tokenLen=${accessToken.length} sha12=${sha12})`)
    } else {
      writeFileSync(file, JSON.stringify(tree, null, 2), 'utf8')
      writtenFiles.add(file)
      console.log(`写入 ${String(r.uid).slice(0, 12)} ${r.name} domain=${domain} tokenLen=${accessToken.length} sha12=${sha12}`)
    }
    wrote++
  }

  // 清掉上一轮遗留、本轮不再合格的凭据文件(掉线/摘除/国际版/已删号):
  // listPoolAccounts() 不看健康态,残留文件会让巡检对着死票每轮重试并报失败。
  let pruned = 0
  if (!opts.dryRun && existsSync(poolDir)) {
    for (const name of readdirSync(poolDir)) {
      if (!/^workbuddy-desktop\.pool-.+\.info$/.test(name)) continue
      const full = resolve(poolDir, name)
      if (writtenFiles.has(full)) continue
      try {
        unlinkSync(full)
        pruned++
        console.log(`清理过期凭据: ${name}`)
      } catch (e) {
        console.log(`清理失败(不阻断): ${name} ${String(e && e.message ? e.message : e).slice(0, 80)}`)
      }
    }
  }

  await sql.end({ timeout: 5 }).catch(() => {})
  console.log(
    `WORKBUDDY-POOL-EXPORT ${JSON.stringify({ mode: opts.dryRun ? 'dry-run' : 'apply', rows: rows.length, wrote, skipped, failed, pruned })}`,
  )
  if (wrote > 0) return 0
  return rows.length === 0 ? 2 : 1
}

const isMain = import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}`
if (isMain) {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      console.log('未判定: 未捕获异常', String(e && e.message ? e.message : e).slice(0, 200))
      process.exit(2)
    })
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
