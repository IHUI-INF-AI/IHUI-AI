// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序构建前置门：缺 API base 就在构建期失败，不要等到运行时。
 *
 * 2026-12-01 实测事故：本机没有 `.env.production`（只有 `.env.example`），直接跑
 * `build:weapp` 编译零告警、出包成功，但产物里 `TARO_APP_API_BASE_URL` 是空串 ⇒
 * 启动链 `assertApiBaseConfigured()` 硬失败 ⇒ try 块整段跳过、`setTransport` 从未注入 ⇒
 * 小程序运行时没有 fetch，走 defaultTransport 的 `fetch(url, …)` 当场报
 * `fetch is not a function`。现象是"能编译、能进首页、一点数据就崩"，最难查的一类。
 *
 * 判据与 .env.example 的 BUG-41① / BUG-68 同源：键名 `TARO_APP_API_BASE_URL`，
 * 必须存在、必须 https（微信平台只收 https 且需加入 request 合法域名）。
 * 取值顺序与 Taro 的 env 加载一致：进程环境变量 > .env.production > .env.local > .env。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 机主 2026-12-07 强制:小程序端只做同步开发,不编译、不跑产物验证。
// 本文件是 `build` / `build:weapp` 的第一个环节,放在最前面先拦,连 i18n/路由生成都不跑。
// 直接 `taro build` 的绕行由 config/index.ts 同款闸门兜住;发布构建须显式设 IHUI_MINAPP_BUILD_ALLOW=release。
if ((process.env.IHUI_MINAPP_BUILD_ALLOW || '').trim() !== 'release') {
  console.error('[mini-build-policy] 小程序端只做同步开发，不编译、不产物验证。')
  console.error('[mini-build-policy] 已阻断本次构建；确需发布构建请显式设置 IHUI_MINAPP_BUILD_ALLOW=release。')
  process.exit(1)
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const KEY = 'TARO_APP_API_BASE_URL'
const ENV_FILES = ['.env.production', '.env.local', '.env']

function readFromEnvFile(name) {
  const path = resolve(root, name)
  if (!existsSync(path)) return undefined
  const line = readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .find((row) => row.trim().startsWith(`${KEY}=`))
  if (!line) return undefined
  return line
    .slice(line.indexOf('=') + 1)
    .trim()
    .replace(/^["']|["']$/g, '')
}

const value = (process.env[KEY] || '').trim() || ENV_FILES.map(readFromEnvFile).find(Boolean)

if (!value) {
  console.error(`[build-env] 缺少 ${KEY}:小程序构建必须先给出 API 地址`)
  console.error('[build-env] 否则启动链 assertApiBaseConfigured() 硬失败、Taro transport 不注入,')
  console.error('[build-env] 运行时会报 "fetch is not a function"(小程序没有原生 fetch)。')
  console.error(`[build-env] 修法:在 apps/miniapp-taro/.env.production 写 ${KEY}=https://api.aizhs.top/api,`)
  console.error(`[build-env] 或构建时设置同名环境变量。`)
  process.exit(1)
}

if (!/^https:\/\//i.test(value)) {
  console.error(`[build-env] ${KEY} 必须是 https 地址(当前: ${value})`)
  console.error('[build-env] 微信/支付宝平台只允许 https,且域名需加入 request 合法域名。')
  process.exit(1)
}

console.log(`[build-env] ${KEY} = ${value}`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
