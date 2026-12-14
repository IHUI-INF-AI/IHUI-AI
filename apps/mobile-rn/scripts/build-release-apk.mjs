#!/usr/bin/env node
/**
 * 生产 release APK 构建唯一入口（2026-12-15 立）。
 *
 * 为什么要有它：此前打生产包靠"把 .env 手工换成 .env.bak-prod，构建完再换回来"，
 * 而 `.env` 平时是开发档（localhost:8802）。两个后果实测都发生过：
 *   ① 忘了换 ⇒ 包里内联 localhost:8802，设备上 localhost 是手机自己 ⇒ 整 App 连不上；
 *   ② 换完忘了换回 ⇒ 开发期直连生产 API，刷新 token 判 401 把机主会话清掉
 *      （config.ts 里 2026-10-21 立的回环守卫就是为这两条事故补的闸）。
 *
 * 本脚本把"生产配置"收敛成唯一源，并按 try/finally 保证 `.env` 一定还原；
 * 构建后再解包中间产物 bundle 复验域名，把"包里到底连哪儿"变成机器判据而不再靠人眼。
 *
 * 用法：
 *   node scripts/build-release-apk.mjs                      # arm64-v8a，版本号沿用 app-version.json
 *   node scripts/build-release-apk.mjs --abi arm64-v8a --version-code 30000112
 *   node scripts/build-release-apk.mjs --version-name 1.33.2   # 覆盖显示版本（发版才用）
 *
 * 判据：bundle 必须含生产 API 域，且不得含回环 8802；任一不满足退出码 1。
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const APP_ROOT = resolve(HERE, '..')
const REPO_ROOT = resolve(APP_ROOT, '../..')
const ANDROID_DIR = join(APP_ROOT, 'android')
const ENV_FILE = join(APP_ROOT, '.env')
const ENV_BACKUP = join(APP_ROOT, '.env.build-backup')
const BUNDLE_PATH = join(
  ANDROID_DIR,
  'app/build/generated/assets/createBundleReleaseJsAndAssets/index.android.bundle',
)

/**
 * 生产构建唯一配置源（改这里就是改全项目生产包的去向）。
 * REST 与 WS 同走 api 臂；WebView 底座直接给 www，避免 aizhs.top 的 308 跨源让 SSO 换票失败。
 */
const PRODUCTION_ENV = {
  EXPO_PUBLIC_API_BASE_URL: 'https://api.aizhs.top',
  EXPO_PUBLIC_WEB_URL: 'https://aizhs.top',
  EXPO_PUBLIC_WEB_BASE_URL: 'https://www.aizhs.top',
}

/** 与 src/lib/config.ts 的回环守卫同一条正则口径（不新造第二套判据）。 */
const LOOPBACK_PATTERN = /^(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|10\.0\.2\.2)(?::\d+)?(?:\/|$)/

function parseArgs(argv) {
  const out = { abi: 'arm64-v8a', versionCode: '', versionName: '', skipVerify: false }
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i]
    const next = argv[i + 1]
    if (key === '--abi' && next) {
      out.abi = next
      i += 1
    } else if (key === '--version-code' && next) {
      out.versionCode = next
      i += 1
    } else if (key === '--version-name' && next) {
      out.versionName = next
      i += 1
    } else if (key === '--skip-verify') {
      out.skipVerify = true
    }
  }
  return out
}

/** 把生产三键写进 .env 文本，其余键（微信 AppID 等）原样保留。 */
function patchEnvText(text) {
  const lines = text.split(/\r?\n/)
  const remaining = new Map(Object.entries(PRODUCTION_ENV))
  const patched = lines.map((line) => {
    const match = /^(\s*)(EXPO_PUBLIC_[A-Z_]+)\s*=/.exec(line)
    if (!match) return line
    const key = match[2]
    if (!remaining.has(key)) return line
    const value = remaining.get(key)
    remaining.delete(key)
    return `${match[1]}${key}=${value}`
  })
  for (const [key, value] of remaining) patched.push(`${key}=${value}`)
  return `${patched.join('\n')}${patched.at(-1) === '' ? '' : '\n'}`
}

/** 上一次异常退出可能把 .env 留在生产档：先还原，再继续。 */
function restoreStaleBackup() {
  if (!existsSync(ENV_BACKUP)) return
  copyFileSync(ENV_BACKUP, ENV_FILE)
  unlinkSync(ENV_BACKUP)
  console.log('[release] 检测到上次构建的 .env 备份，已先还原开发配置')
}

function verifyBundle() {
  if (!existsSync(BUNDLE_PATH)) {
    console.error(`[release] 复验失败：找不到中间产物 bundle\n  ${BUNDLE_PATH}`)
    console.error('  说明 bundle 任务没跑（增量构建被判定为最新？）—— 用 --rerun-tasks 重跑。')
    return false
  }
  const text = readFileSync(BUNDLE_PATH, 'utf8')
  const problems = []
  for (const [key, value] of Object.entries(PRODUCTION_ENV)) {
    const host = value.replace(/^https?:\/\//, '')
    if (!text.includes(host)) problems.push(`bundle 里找不到 ${key} 的生产值(${host})`)
  }
  // 回环判据只认 8802（API 端口）；8081 是 Metro 调试端口，打进包里无害。
  if (text.includes('localhost:8802') || text.includes('127.0.0.1:8802')) {
    problems.push('bundle 里出现回环 API(localhost:8802 / 127.0.0.1:8802)')
  }
  for (const key of Object.keys(PRODUCTION_ENV)) {
    const m = new RegExp(`${key}=([^\\s"'\`]+)`).exec(text)
    if (m && LOOPBACK_PATTERN.test(m[1])) problems.push(`${key} 内联成了回环地址: ${m[1]}`)
  }
  if (problems.length > 0) {
    console.error('[release] bundle 复验不通过：')
    for (const p of problems) console.error(`  ✗ ${p}`)
    return false
  }
  console.log('[release] bundle 复验通过：生产域名已内联，无回环 API')
  return true
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  restoreStaleBackup()

  const originalEnv = readFileSync(ENV_FILE, 'utf8')
  let exited = false
  const restore = () => {
    if (exited) return
    exited = true
    try {
      writeFileSync(ENV_FILE, originalEnv)
      if (existsSync(ENV_BACKUP)) unlinkSync(ENV_BACKUP)
      console.log('[release] .env 已还原为开发配置')
    } catch (error) {
      console.error('[release] 还原 .env 失败，请手工恢复：', error)
    }
  }
  process.on('SIGINT', () => {
    restore()
    process.exit(130)
  })
  process.on('SIGTERM', () => {
    restore()
    process.exit(143)
  })

  try {
    copyFileSync(ENV_FILE, ENV_BACKUP)
    writeFileSync(ENV_FILE, patchEnvText(originalEnv))
    console.log(`[release] 生产配置已写入 .env（API=${PRODUCTION_ENV.EXPO_PUBLIC_API_BASE_URL}）`)

    const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew'
    const args = ['assembleRelease', `-PreactNativeArchitectures=${opts.abi}`, '--console=plain']
    if (opts.versionCode) args.push(`-PversionCode=${opts.versionCode}`)
    if (opts.versionName) args.push(`-PversionName=${opts.versionName}`)
    console.log(`[release] ${gradlew} ${args.join(' ')}`)
    const result = spawnSync(gradlew, args, {
      cwd: ANDROID_DIR,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })
    if (result.status !== 0) {
      console.error(`[release] gradle 退出码 ${result.status ?? 'null'}`)
      restore()
      process.exit(result.status ?? 1)
    }
  } finally {
    restore()
  }

  if (!opts.skipVerify && !verifyBundle()) process.exit(1)

  const apk = join(ANDROID_DIR, `app/build/outputs/apk/release/app-${opts.abi}-release.apk`)
  console.log(`[release] 产物：${apk}`)
  if (!existsSync(apk)) {
    console.error('[release] 产物不存在，检查 abi-splits 配置')
    process.exit(1)
  }
}

main()