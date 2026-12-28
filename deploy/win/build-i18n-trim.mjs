// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成公开营销页首帧词库裁剪配置：键名白名单 + 共享词库结构遮罩。
// 词条值始终取自线上页面自己的 initialMessages（不替换译文），这里只决定保留哪些键。
// 用法：node deploy/win/build-i18n-trim.mjs [extraSharedDir]
import { tryResolveSource as tryResolve } from './lib/i18n-source-resolve.mjs'
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..')
const extraDir = process.argv[2] || ''
const LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']
const ROUTES = [
  '/',
  '/plugins',
  '/self-media/automation',
  '/artifacts',
  '/company',
  '/agents',
  '/community',
  '/news',
  '/ecosystem',
  '/all',
  '/pricing',
  '/vip/enterprise',
  '/about',
  '/vip',
  '/vip/details',
  '/vip/license',
  '/vip/referral',
  '/vip/refund',
  '/agreement',
  '/models',
  '/models/pricing',
]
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
// 全局壳（根布局、(main)/(marketing) 布局、登录弹窗宿主、全局搜索）在公开页首屏也会挂载的命名空间。
// 线上 CORE 切片把 shared 全量 187 个命名空间都塞进 RSC，边缘按这张实测白名单只保留公开页真正会用到的。
const APP_DIR = join(REPO, 'apps/web/app')
const SRC_DIR = join(REPO, 'apps/web/src')
const PKG_APP_SRC = join(REPO, 'packages/app/src')
const NS_RE =
  /\b(?:useTranslations|getTranslations|createTranslator|useMessages)\s*\(\s*['"]([A-Za-z0-9_-]+)['"]/g
const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g

function resolveImport(spec, fromFile) {
  if (spec.startsWith('@/')) {
    const rel = spec.slice(2)
    for (const root of [join(SRC_DIR, rel), join(APP_DIR, rel)]) {
      const hit = tryResolve(root)
      if (hit) return hit
    }
    return null
  }
  if (spec.startsWith('.')) return tryResolve(resolve(dirname(fromFile), spec))
  if (spec.startsWith('@ihui/rn-app/'))
    return tryResolve(join(PKG_APP_SRC, spec.slice('@ihui/rn-app/'.length)))
  return null
}
function collectNamespaces(entryFiles, maxDepth) {
  const namespaces = new Set()
  const seen = new Set()
  const queue = entryFiles.map((file) => [file, maxDepth])
  while (queue.length) {
    const [file, left] = queue.shift()
    if (seen.has(file) || left < 0) continue
    seen.add(file)
    let text
    try {
      text = readFileSync(file, 'utf8')
    } catch {
      continue
    }
    for (const match of text.matchAll(NS_RE)) namespaces.add(match[1])
    if (left === 0) continue
    for (const match of text.matchAll(IMPORT_RE)) {
      const target = resolveImport(match[1], file)
      if (target && !seen.has(target)) queue.push([target, left - 1])
    }
  }
  return [...namespaces].sort()
}
// shell-ns.json 是根布局/全局壳静态闭包的唯一真相源（含 docs/streamErrors 等动态取词壳命名空间）；
// 与静态扫描结果取并集，避免边缘再按旧白名单把首屏已经下发的壳词条裁掉。
// admin 是 pickHomeMessages 保留的 shared 壳级小词典，首页根布局也会读取，必须一并放行。
const shellNs = JSON.parse(readFileSync(join(REPO, 'apps/web/src/i18n/shell-ns.json'), 'utf8'))
const globalShell = [
  ...new Set([
    ...collectNamespaces(
      [
        join(APP_DIR, 'layout.tsx'),
        join(APP_DIR, '(main)/layout.tsx'),
        join(APP_DIR, '(marketing)/layout.tsx'),
        join(SRC_DIR, 'components/login/login-dialog-host.tsx'),
        join(SRC_DIR, 'components/search/global-search-palette.tsx'),
      ],
      12,
    ),
    ...(Array.isArray(shellNs) ? shellNs : []),
    // 页脚营业执照弹层：shared/web 双源命名空间，首页实测会用到（静态扫描 root 路径取词扫不到）。
    'businessLicense',
    'admin',
  ]),
].sort()
const keysJson = JSON.stringify({ fullBase, routeExtras, globalShell })
writeFileSync(join(OUT, 'keys.json'), keysJson)
console.log(`globalShell ${globalShell.length}: ${globalShell.join(',')}`)
console.log(`keys.json ${keysJson.length} bytes`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
