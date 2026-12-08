// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用生产就绪门（只读，不打印任何密钥值）
// 用法：node scripts/gen-app-prod-readiness.mjs [env-file]
// 退出码：0=全部通过；1=存在阻断项；2=读取失败
import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'

const envFile = process.argv[2] ?? path.resolve(process.cwd(), '.env')
if (!fs.existsSync(envFile)) {
  console.error(JSON.stringify({ ok: false, error: `env file not found: ${envFile}` }))
  process.exit(2)
}

const raw = fs.readFileSync(envFile, 'utf8')
const envDir = path.dirname(path.resolve(envFile))
const env = {}
for (const line of raw.split(/\r?\n/)) {
  const match = line.match(/^([A-Za-z0-9_]+)=(.*)$/)
  if (!match) continue
  env[match[1]] = match[2].trim().replace(/^"|"$/g, '')
}

const has = (key) => typeof env[key] === 'string' && env[key].length > 0
const len = (key) => (has(key) ? env[key].length : 0)
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok, detail })

async function canConnect(host, port, timeoutMs = 3000) {
  return await new Promise((resolve) => {
    const socket = net.createConnection({ host, port: Number(port) })
    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
  })
}

check(
  'database_url',
  has('DATABASE_URL'),
  has('DATABASE_URL') ? `set len=${len('DATABASE_URL')}` : 'missing',
)
check(
  'database_app_url_separate',
  has('DATABASE_APP_URL') && env.DATABASE_APP_URL !== env.DATABASE_URL,
  !has('DATABASE_APP_URL')
    ? 'missing; scoped connections fall back to main pool'
    : env.DATABASE_APP_URL === env.DATABASE_URL
      ? 'same as DATABASE_URL; owner/app separation not configured'
      : `set len=${len('DATABASE_APP_URL')}`,
)
check('redis_url', has('REDIS_URL'), has('REDIS_URL') ? `set len=${len('REDIS_URL')}` : 'missing')
check(
  'jwt_secret',
  len('JWT_SECRET') >= 32,
  len('JWT_SECRET') >= 32 ? `set len=${len('JWT_SECRET')}` : 'missing or shorter than 32',
)
check(
  'asset_secret',
  len('GEN_APP_ASSET_SECRET') >= 32,
  len('GEN_APP_ASSET_SECRET') >= 32
    ? `set len=${len('GEN_APP_ASSET_SECRET')}`
    : 'missing; asset signing falls back to JWT_SECRET, production should set a dedicated key',
)

const storage = (env.GEN_APP_ASSET_STORAGE ?? 'local').trim().toLowerCase()
if (storage === 'oss') {
  const missing = ['OSS_ACCESS_KEY_ID', 'OSS_ACCESS_KEY_SECRET', 'OSS_BUCKET', 'OSS_ENDPOINT']
    .filter((key) => !has(key))
  check('asset_storage_oss', missing.length === 0, missing.length ? `missing ${missing.join(', ')}` : 'all OSS keys set')
} else {
  const configuredDir = env.GEN_APP_ASSET_DIR
  const dir = configuredDir
    ? path.resolve(envDir, configuredDir)
    : path.resolve(envDir, '.data/gen-app-assets')
  let probeDir = dir
  while (!fs.existsSync(probeDir) && path.dirname(probeDir) !== probeDir) {
    probeDir = path.dirname(probeDir)
  }
  let writable = false
  try {
    fs.accessSync(probeDir, fs.constants.W_OK)
    writable = true
  } catch {
    writable = false
  }
  check(
    'asset_storage_local',
    storage === 'local' && writable,
    storage !== 'local'
      ? `unknown GEN_APP_ASSET_STORAGE=${storage}`
      : writable
        ? `local dir=${dir} writable=${probeDir}`
        : `local dir=${dir} not writable (parent ${probeDir})`,
  )
}

const clamavRequired = (env.GEN_APP_CLAMAV_REQUIRED ?? '').trim().toLowerCase()
if (['1', 'true'].includes(clamavRequired)) {
  const host = env.GEN_APP_CLAMAV_HOST
  const port = env.GEN_APP_CLAMAV_PORT
  const reachable = has('GEN_APP_CLAMAV_HOST') && has('GEN_APP_CLAMAV_PORT')
    ? await canConnect(host, port)
    : false
  check(
    'clamav_required_ready',
    has('GEN_APP_CLAMAV_HOST') && has('GEN_APP_CLAMAV_PORT') && reachable,
    has('GEN_APP_CLAMAV_HOST') && has('GEN_APP_CLAMAV_PORT')
      ? reachable
        ? `host=${host} port=${port} tcp=open`
        : `host=${host} port=${port} tcp=unreachable`
      : 'required but GEN_APP_CLAMAV_HOST/PORT missing',
  )
} else {
  check(
    'clamav_required_enabled',
    false,
    'GEN_APP_CLAMAV_REQUIRED is not 1/true; production uploads would be marked skipped',
  )
}

const smtpEnabled = (env.SMTP_ENABLED ?? '').trim().toLowerCase()
const smtpReady = ['1', 'true'].includes(smtpEnabled) && has('SMTP_HOST') && has('SMTP_USER') && has('SMTP_PASS') && has('SMTP_FROM')
const resendReady = has('RESEND_API_KEY') && has('RESEND_FROM')
check(
  'mail_channel',
  smtpReady || resendReady,
  smtpReady ? 'smtp ready' : resendReady ? 'resend ready' : 'neither complete SMTP nor complete Resend config',
)

const switchValue = (env.GEN_APP_PLATFORM_ENABLED ?? 'true').trim().toLowerCase()
check(
  'platform_switch',
  ['true', 'false', '1', '0'].includes(switchValue),
  `GEN_APP_PLATFORM_ENABLED=${switchValue} (default true; use false for first deployment)`,
)

const ok = checks.every((item) => item.ok)
console.log(
  JSON.stringify(
    {
      ok,
      envFile,
      storageMode: storage,
      blocking: checks.filter((item) => !item.ok).map((item) => item.name),
      checks,
    },
    null,
    2,
  ),
)
process.exit(ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
