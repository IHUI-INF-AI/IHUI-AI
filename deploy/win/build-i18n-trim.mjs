// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成公开营销页首帧词库裁剪配置：键名白名单 + 共享词库结构遮罩。
// 词条值始终取自线上页面自己的 initialMessages（不替换译文），这里只决定保留哪些键。
// 用法：node deploy/win/build-i18n-trim.mjs [extraSharedDir]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..')
const extraDir = process.argv[2] || ''
const LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']
const ROUTES = ['/plugins', '/self-media/automation', '/artifacts', '/company', '/agents', '/community', '/news', '/ecosystem', '/all', '/pricing', '/vip/enterprise', '/about', '/vip', '/vip/details', '/vip/license', '/vip/referral', '/vip/refund', '/agreement/user-agreement', '/agreement/privacy-policy', '/models-pricing']
const OUT = join(HERE, 'public-edge', 'i18n-trim')
mkdirSync(OUT, { recursive: true })

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
function maskOf(value) {
  if (!isObj(value)) return true
  const out = {}
  for (const key of Object.keys(value)) out[key] = maskOf(value[key])
  return out
}
function mergeMask(a, b) {
  if (a === true || b === true) return true
  if (!isObj(a) && !isObj(b)) return true
  const out = {}
  for (const key of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    out[key] = mergeMask(isObj(a) ? a[key] : undefined, isObj(b) ? b[key] : undefined)
  }
  return out
}

for (const locale of LOCALES) {
  const file = `${locale}.json`
  const local = JSON.parse(readFileSync(join(REPO, 'packages/i18n/messages/shared', file), 'utf8'))
  let mask = maskOf(local)
  if (extraDir) {
    try {
      const extra = JSON.parse(readFileSync(join(extraDir, `shared-${file}`), 'utf8'))
      mask = mergeMask(mask, maskOf(extra))
    } catch {}
  }
  const json = JSON.stringify(mask)
  writeFileSync(join(OUT, `mask-${locale}.json`), json)
  console.log(`mask-${locale}.json ${json.length} bytes`)
}

const routeMessages = readFileSync(join(REPO, 'apps/web/src/i18n/route-messages.ts'), 'utf8')
const m = routeMessages.match(/const WEB_SHELL_KEYS = \[([\s\S]*?)\] as const/)
if (!m) throw new Error('WEB_SHELL_KEYS not found')
const fullBase = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])
const routeMap = JSON.parse(readFileSync(join(REPO, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'))
const routeExtras = {}
for (const route of ROUTES) {
  const keys = routeMap[route] || []
  if (keys.length) routeExtras[route] = keys
}
const keysJson = JSON.stringify({ fullBase, routeExtras })
writeFileSync(join(OUT, 'keys.json'), keysJson)
console.log(`keys.json ${keysJson.length} bytes`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
