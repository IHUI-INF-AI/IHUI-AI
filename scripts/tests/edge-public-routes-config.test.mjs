// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 公网边缘公开路由配置回归：
// ① 静态打包路由必须对应真实 Web 页面，已删除旧页不得残留回潮；
// ② 静态路由不得与动态模板重叠，否则精确静态命中会让预热缓存键错配、切流后首访重新回源；
// ③ HTTP/3 Alt-Svc 的 IPv4 广播端口必须与 Caddy QUIC 实际监听端口一致。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const readText = (rel) => readFileSync(join(ROOT, rel), 'utf8')
const staticRoutes = JSON.parse(readText('deploy/win/edge-bundle-app-routes.json'))

function walkPages(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walkPages(full, out)
    else if (/^page\.(?:tsx|jsx|js)$/.test(entry.name)) out.push(full)
  }
  return out
}

function actualPageRoutes() {
  return new Set(walkPages(join(ROOT, 'apps/web/app')).map((file) => {
    const segments = relative(join(ROOT, 'apps/web/app'), dirname(file))
      .replaceAll('\\', '/')
      .split('/')
      .filter((segment) => segment && !/^\([^)]*\)$/.test(segment))
    return `/${segments.join('/')}`
  }))
}

test('edge-bundle-app-routes 每条静态路由都必须有真实页面', () => {
  const pages = actualPageRoutes()
  const missing = staticRoutes.filter((route) => !pages.has(route))
  assert.deepEqual(missing, [], `发现没有真实页面支撑的静态路由（已删旧页不得残留）: ${missing.join(', ')}`)
})

test('四条登录后静态应用外壳页保持在合并包清单中（避免登录态落回逐请求 SSR）', () => {
  for (const route of ['/edu', '/hr', '/member', '/publish']) {
    assert.ok(
      staticRoutes.includes(route),
      `${route} 缺失：携带登录 Cookie 访问会绕过边缘外壳缓存并退回慢速 SSR`,
    )
  }
})

test('登录后管理/教务外壳清单只列受保护静态页且不与公开路由重叠', () => {
  const authRoutes = JSON.parse(readText('deploy/win/edge-auth-app-routes.json'))
  const pages = actualPageRoutes()
  assert.ok(authRoutes.length >= 200, `登录后外壳清单过少: ${authRoutes.length}`)
  assert.equal(new Set(authRoutes).size, authRoutes.length, '登录后外壳清单存在重复路由')
  const invalid = authRoutes.filter((route) => !(
    /^\/admin(?:\/|$)/.test(route) || /^\/edu\/edu-management(?:\/|$)/.test(route)
  ) || route === '/admin/unauthorized' || route.includes('[') || !pages.has(route))
  assert.deepEqual(invalid, [], `登录后外壳清单含不合格路由: ${invalid.join(', ')}`)
  const overlap = authRoutes.filter((route) => staticRoutes.includes(route))
  assert.deepEqual(overlap, [], `登录后外壳不得混入公开路由清单: ${overlap.join(', ')}`)
})

test('合并包构建器将登录后路由排除在公开核心包交集之外', () => {
  const builder = readText('deploy/win/build-edge-js-bundles.mjs')
  assert.match(builder, /AUTH_ROUTE_FILE = join\(HERE, 'edge-auth-app-routes\.json'\)/)
  assert.match(builder, /publicBuiltRoutes = builtRoutes\.filter\(\(r\) => !AUTH_ROUTE_SET\.has\(r\)\)/)
  assert.match(builder, /const sets = publicBuiltRoutes\.map\(/)
  const edge = readText('deploy/win/ihui-local-edge.mjs')
  assert.match(edge, /function authShellRouteFor\(req\)/)
  assert.match(edge, /if \(isAuthShellPathname\(pathname\)\) return null/)
  assert.match(edge, /verifyAuthShellAccessToken/)
  assert.match(edge, /AUTH:\$\{authRoute\.principalKey\}/)
  assert.match(edge, /prewarmAuthShells/)
  assert.match(edge, /受保护页面外壳的 RSC 预取必须验签并按角色分桶/)
  assert.match(edge, /const principal = token \? verifyAuthShellAccessToken\(token\) : null[\s\S]*?authBucket = `\\nAUTH:\$\{principal\.principalKey\}`/)
  assert.match(edge, /\$\{rewriteFlag\}\$\{authBucket\}`/)
})

test('静态路由不得与公开动态模板重叠（防预热缓存键错配）', () => {
  const edgeSource = readText('deploy/win/ihui-local-edge.mjs')
  const block = edgeSource.match(/const PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS = new Set\(\[([\s\S]*?)\]\)/)?.[1] || ''
  const publicDynamicKeys = new Set([...block.matchAll(/'([^']+)'/g)].map((m) => m[1]))
  assert.ok(publicDynamicKeys.size > 0, '未解析到 PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS')
  const patterns = JSON.parse(readText('deploy/win/edge-bundle-pattern-routes.json'))
    .filter((item) => publicDynamicKeys.has(item.key) && item.key.includes('['))
    .map((item) => ({ key: item.key, re: new RegExp(item.regex) }))
  const overlaps = staticRoutes.flatMap((route) => {
    const hit = patterns.find((item) => item.re.test(route))
    return hit ? [`${route} => ${hit.key}`] : []
  })
  assert.deepEqual(overlaps, [], `静态路由与动态模板重叠会让公开页绕过预热缓存: ${overlaps.join(', ')}`)
})

test('HTTP/3 Alt-Svc 广播端口必须与 Caddy 监听端口一致', () => {
  const caddy = readText('deploy/win/Caddyfile-quic')
  const match = caddy.match(/^https:\/\/:(\d+)\b/m)
  assert.ok(match, 'Caddyfile-quic 缺少 https://:<port> 监听配置')
  const port = match[1]
  const install = readText('deploy/win/install-public-edge.ps1')
  assert.ok(
    install.includes(`IHUI_LOCAL_EDGE_ALT_SVC_V4=h3=":${port}"`),
    `install-public-edge.ps1 的 IPv4 Alt-Svc 端口必须指向 ${port}`,
  )
  assert.ok(
    install.includes(`IHUI_LOCAL_EDGE_ALT_SVC=h3=":${port}"`),
    `install-public-edge.ps1 的默认 Alt-Svc 端口必须指向 ${port}`,
  )
})

test('HTTP/3 Caddy 必须主备双上游且主源故障时同请求内重试', () => {
  const caddy = readText('deploy/win/Caddyfile-quic')
  assert.match(caddy, /reverse_proxy\s+https:\/\/127\.0\.0\.1:1443\s+https:\/\/192\.168\.1\.37:8443\b/)
  assert.match(caddy, /lb_policy\s+first\b/)
  assert.match(caddy, /lb_try_duration\s+5s\b/)
  assert.match(caddy, /fail_duration\s+10s\b/)
  assert.match(caddy, /tls_insecure_skip_verify\b/)
  assert.doesNotMatch(caddy, /reverse_proxy\s+http:\/\/127\.0\.0\.1:8445\b/)
})

test('HTTP/3 Caddy 优雅停机必须有上限，避免滚动更新拖成三十秒以上空窗', () => {
  const caddy = readText('deploy/win/Caddyfile-quic')
  assert.match(caddy, /^\s*grace_period\s+[1-9]\d*s\b/m)
})

test('清单同构建热重载必须保留预水合快照里的动态应用外壳', () => {
  const edge = readText('deploy/win/ihui-local-edge.mjs')
  assert.doesNotMatch(
    edge,
    /if \(syncEdgeManifestFiles\(\)\) \{\s*try \{ dynamicHtmlCache\.clear\(\) \}/,
    '热重载恢复预水合快照后又清空 dynamicHtmlCache 会重跑 2695 个应用外壳并导致内存溢出',
  )
  assert.match(edge, /if \(syncEdgeManifestFiles\(\)\) return true/)
})

test('边缘切流与热重载必须释放旧快照缓存并暴露内存诊断', () => {
  const edge = readText('deploy/win/ihui-local-edge.mjs')
  assert.match(
    edge,
    /flightI18nAssetCache\.clear\(\); flightI18nCoreByLocale\.clear\(\)/,
    '旧快照的 flight/i18n 资产缓存必须随切流清理，否则多代快照常驻会把边缘推到内存溢出',
  )
  assert.match(edge, /scheduleEdgeAsyncMajorGc\('manifest-reload'\)/, '清单重载恢复快照后必须主动整堆回收')
  assert.match(edge, /IMG_OPT_CACHE_MAX_ENTRIES = \d+/, '图片优化缓存必须有上限')
  assert.match(edge, /memory: \(\(\) => \{/, '预热状态接口必须输出内存与缓存条目诊断')
  assert.match(edge, /staged\.body = null/, '切流前预水合必须及时释放暂存压缩体，避免与预水合正文叠加导致内存溢出')
  assert.match(
    edge,
    /scheduleEdgeAsyncMajorGc\('prehydrate-checkpoint'\)/,
    '预水合必须周期性并发整堆回收，避免临时 HTML 字符串堆到阶段结束才回收把边缘顶到堆上限',
  )
  assert.match(
    edge,
    /runEdgeMajorGcSync\('prehydrate-checkpoint'\)/,
    '预水合堆内存超阈值且访客空闲时必须同步整堆回收，压住临时字符串造成的 5GB 级内存峰值',
  )
  assert.match(edge, /edgeAsyncMajorGcInFlight/, '异步整堆回收必须互斥，避免并发回收叠加抢占主线程')
  assert.match(
    edge,
    /diskReady && webBuildRevision\(activeWebBuildSignature\) !== sha/,
    '备色预热快照落盘成功后必须释放内存副本，避免部署失败重试时上一版暂存与新构建叠加',
  )
  assert.match(
    edge,
    /preparedRestoredFromDisk = restorePreparedSnapshotForActiveBuild\(\)/,
    '切流时内存副本已释放必须能按同构建磁盘快照恢复缓存',
  )
})

test('快照恢复后的应用外壳缺桶补齐必须只处理应用外壳白名单路由', () => {
  const edge = readText('deploy/win/ihui-local-edge.mjs')
  assert.match(
    edge,
    /const appShellRoutes = new Set\(APP_SHELL_PREWARM_ROUTES\)/,
    '缺桶补齐必须先建立应用外壳路由白名单',
  )
  assert.match(
    edge,
    /if \(!appShellRoutes\.has\(route\.split\('\?'\)\[0\]\)\) continue/,
    '准备快照包含普通动态页，重启后不能把全部动态路由按应用外壳桶重拉数千次',
  )
})

test('按构建版本落盘的历史快照必须自动裁剪，避免 deploy/run 累积数十 GB', () => {
  const edge = readText('deploy/win/ihui-local-edge.mjs')
  assert.match(
    edge,
    /async function prunePreparedSnapshotRevisions\(keepRevision\)/,
    '必须存在按构建版本裁剪旧快照的函数',
  )
  assert.match(
    edge,
    /await prunePreparedSnapshotRevisions\(bucket\.revision\)/,
    '快照落盘后必须立刻裁剪旧构建版本，避免旧快照无限累积',
  )
  assert.match(
    edge,
    /prunePreparedSnapshotRevisions\(webBuildRevision\(activeWebBuildSignature\)\)/,
    '启动恢复后必须清理历史构建快照',
  )
})

test('公开页首帧词库裁剪必须覆盖 /models，且未配置 routeExtras 时不得按全局壳硬裁', () => {
  const builder = readText('deploy/win/build-i18n-trim.mjs')
  const routesBlock = builder.match(/const ROUTES = \[([\s\S]*?)\]/)?.[1] || ''
  const routes = new Set([...routesBlock.matchAll(/'([^']+)'/g)].map((m) => m[1]))
  assert.ok(routes.has('/models'), 'build-i18n-trim.mjs 的 ROUTES 必须包含 /models，否则边缘会把 models 命名空间裁掉')

  const keys = JSON.parse(readText('deploy/win/public-edge/i18n-trim/keys.json'))
  assert.ok(
    Array.isArray(keys.routeExtras?.['/models']) && keys.routeExtras['/models'].includes('models'),
    'keys.json 的 /models routeExtras 必须包含 models 命名空间',
  )

  const edge = readText('deploy/win/ihui-local-edge.mjs')
  const fnStart = edge.indexOf('function publicPagePickedMessages(')
  const fnEnd = edge.indexOf('function escapePublicHtmlText(', fnStart)
  assert.ok(fnStart > 0 && fnEnd > fnStart, '未定位到 publicPagePickedMessages')
  const fn = edge.slice(fnStart, fnEnd)
  const guardPos = fn.indexOf('if (routeExtras.length === 0) return null')
  const publicShellPos = fn.indexOf('if (Array.isArray(config.publicShell))')
  const globalShellPos = fn.indexOf('if (Array.isArray(config.globalShell))')
  assert.match(fn, /const routeExtras = Array\.isArray\(config\.routeExtras\?\.\[routePath\]\) \? config\.routeExtras\[routePath\] : \[\]/)
  assert.ok(guardPos > 0 && guardPos < publicShellPos && guardPos < globalShellPos, '未配置 routeExtras 的公开路由必须在所有白名单裁剪前原样放行')
})
