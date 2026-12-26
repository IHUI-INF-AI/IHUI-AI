#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 铸一把管理员 CLI token 并写进 CLI 配置(2026-12-11 立)。
//
// 立因:IHUI-CLI-TOKEN-REFRESH 任务原来靠 .ihui-tmp 里的 mint_admin_token.py + install-token.mts,
// 这两份临时件随临时目录清理一起失踪 ⇒ 每周 ERR_MODULE_NOT_FOUND、Last Result=1;而且配置里
// 存着的 apiKey 实测已 401 过期。本脚本按仓内已核准的签发口径(benchmarks/brain/mint_token.py:
// HS256 + sub=管理员账号 + roleId=9 + aud=ihui-ai-users)重铸,只读 apps/ai-service/.env 的
// JWT_SECRET,不落第二份凭据,也不打印 token 本体。
//
// 用法:
//   node scripts/mint-cli-token.mjs [--ttl-days 30] [--settings <路径>] [--api <url>] [--check]
// 退出码:0 写入并(可选)校验通过 / 1 失败 / 2 输入异常
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const ENV_PATH = resolve(ROOT, 'apps/ai-service/.env')
const ADMIN_SUB = '30763d9f-a4c4-4f0c-84c3-16d6b8a67c35'
const ROLE_ID = 9

const argv = process.argv.slice(2)
const argVal = (name, dflt) => {
  const i = argv.indexOf(name)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt
}
const ttlDays = Number(argVal('--ttl-days', '30'))
if (!Number.isFinite(ttlDays) || ttlDays <= 0) {
  console.error('--ttl-days 必须是正数')
  process.exit(2)
}
const settingsPath = resolve(argVal('--settings', String(process.env.IHUI_SETTINGS_PATH || join(homedir(), '.ihui', 'settings.json'))))
const apiUrl = String(argVal('--api', process.env.IHUI_API_URL || 'http://127.0.0.1:8802')).replace(/\/+$/, '')

function readSecret() {
  const envSecret = String(process.env.JWT_SECRET || '').trim()
  if (envSecret) return envSecret
  if (!existsSync(ENV_PATH)) throw new Error(`JWT_SECRET 未找到:${ENV_PATH} 不存在`)
  for (const line of readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (t.startsWith('JWT_SECRET=')) {
      return t.slice('JWT_SECRET='.length).trim().replace(/^["']|["']$/g, '')
    }
  }
  throw new Error(`JWT_SECRET 未找到:${ENV_PATH} 里没有该键`)
}

const b64 = (buf) => Buffer.from(buf).toString('base64url')

function mint(secret) {
  const now = Math.floor(Date.now() / 1000)
  const header = { alg: 'HS256', typ: 'JWT' }
  const payload = {
    sub: ADMIN_SUB,
    roleId: ROLE_ID,
    type: 'access',
    iss: 'ihui-ai',
    aud: 'ihui-ai-users',
    iat: now,
    exp: now + Math.round(ttlDays * 86400),
    jti: randomUUID().replace(/-/g, ''),
  }
  const input = `${b64(JSON.stringify(header))}.${b64(JSON.stringify(payload))}`
  const sig = createHmac('sha256', secret).update(input).digest()
  return `${input}.${b64(sig)}`
}

function main() {
  const secret = readSecret()
  const token = mint(secret)
  if (!existsSync(settingsPath)) throw new Error(`配置文件不存在:${settingsPath}(先 ihui login)`)
  const cfg = JSON.parse(readFileSync(settingsPath, 'utf8'))
  cfg.apiKey = token
  cfg.apiUrl = apiUrl
  const tmp = `${settingsPath}.tmp.${process.pid}`
  writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n')
  renameSync(tmp, settingsPath)
  console.log(`已写入新 token:${settingsPath}(TTL ${ttlDays} 天,apiUrl ${cfg.apiUrl})`)

  if (argv.includes('--check')) {
    // 校验走 CLI 自己的 refresh 脚本(它负责 /api/auth/info 判 200/401)
    execFileSync('node', [resolve(ROOT, 'scripts/refresh-cli-token.mjs')], {
      windowsHide: true,
      encoding: 'utf8',
      env: { ...process.env, IHUI_SETTINGS_PATH: settingsPath, IHUI_API_URL: cfg.apiUrl },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    console.log('校验通过(/api/auth/info 200)')
  }
}

try {
  main()
} catch (e) {
  console.error(`铸 token 失败:${String(e.message || e).slice(0, 300)}`)
  process.exit(1)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
