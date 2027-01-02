// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IHUI AI Service Worker
 * - 页面请求(html/navigate):network-first,失败回退缓存 / offline.html
 * - 静态资源(/_next/static/*):cache-first
 * - 不缓存 /api/* 与认证相关请求(避免数据不一致与 token 泄露)
 * - 不处理 SSE / 流式响应
 *
 * ⚠️ 部署铁律(2026-10-16 根因修复):**每次部署必须让 sw.js 的字节内容发生变化**。
 *
 * 病因(实测复现):`CACHE_VERSION` 原为写死的常量 'v2'。部署构建后 sw.js 字节与上一版
 * 完全一致 ⇒ 浏览器比对脚本内容发现"无变化"⇒ **不触发 install/activate** ⇒ 新 SW 的
 * 任何逻辑(包括下面的缓存清理)**一次都不会跑** ⇒ 用户端长期停留在旧缓存上。
 * 表现:新功能已上线、HTML 也是最新的,但页面行为仍是旧的,刷新/清缓存都不一定好。
 * 修复:SW_BUILD_ID 由构建期注入(见 scripts/stamp-sw-version.mjs),每次部署唯一,
 * 保证 sw.js 字节必变 ⇒ 必然触发更新 ⇒ activate 里清掉旧 cache。
 * 若该占位符未被替换(本地直开 / 未走构建脚本),退化为带时间戳的兜底值而不是固定串。
 *
 * ⚠️ push 订阅腿的现状(2026-11-26 实测,别读错):本文件里的 `push` 监听**目前没有触发源** ——
 * 前端全仓 0 处 `pushManager.subscribe`、服务端 0 处 web-push/VAPID 发送,所以"关闭标签页
 * 还能响"在浏览器里并不成立(桌面 App 只要进程在、网页只要标签页在,都由页面内铃声负责)。
 * 监听本体保留并已把"有可见窗口 ⇒ silent"的防双响逻辑做对:将来接入 VAPID 订阅时直接生效,
 * 不需要再改这里。谁要宣称"关页也响",先补齐 subscribe + 服务端 web-push 两条腿再改这句话。
 */
/*
 * SW_BUILD_ID 由构建期注入(见 scripts/stamp-sw-version.mjs)。
 * 未被替换时(本地直开 / 未走构建脚本)会退化为带时间戳的兜底值,而不是固定串 ——
 * 这里比较的是哨兵串 SW_BUILD_ID_PLACEHOLDER,
 * 它与构建脚本替换的目标字面量**不是同一个字符串**,所以替换不会破坏本判断。
 */
const SW_BUILD_ID = 'SW_BUILD_ID_PLACEHOLDER'
const CACHE_VERSION =
  SW_BUILD_ID === 'SW_BUILD_ID_PLACEHOLDER' ? 'dev-' + Date.now() : SW_BUILD_ID
const CORE_CACHE = `ihui-core-${CACHE_VERSION}`
const STATIC_CACHE = `ihui-static-${CACHE_VERSION}`
// 页面导航最多等网络 5 秒再回退本机旧页：边缘动态页命中仅需几毫秒，冷回源实测约 0.4~2 秒；
// 旧值 250ms 会在正常回源时把上一构建的旧页面（引用旧脚本分片）抢在最新页面前返回，导致刷新后仍是旧页或卡加载。
// 1.8 秒在英文环境冷回源（实测 1.94 秒）与服务重启后仍会抢跑旧页，放宽到 5 秒确保新构建总能覆盖本机旧缓存。
const PAGE_NETWORK_TIMEOUT_MS = 5000
// 注意:这里**不放 '/'**。首页 HTML 若进 precache,install 那一刻的快照会被永久留在
// CORE_CACHE 里,而页面请求虽走 network-first,离线兜底却会翻出这份陈旧 HTML,
// 其内引用的 chunk hash 可能已被新构建取代 ⇒ 白屏。只预缓存与业务内容无关的静态壳。
// 2026-12-13 根因修复：原列表含 `/offline.html`，但 Next 生产环境不会把 public 下的
// `.html` 当静态文件发（实测 404）⇒ cache.addAll 整体 reject ⇒ SW 永不 install/activate。
// 离线页改为下方内联字符串，不再依赖任何文件。
const CORE_ASSETS = ['/manifest.json', '/fonts/HarmonyOS_SansSC_Light.woff2', '/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2', '/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2', '/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2']
const HOTFIX_MARK = 'IHUI 2026-12-13 hotfix'
// 2026-12-13 根治布局漂移：这里曾把工作区强制 right/bottom=8px、padding=0，
// 会覆盖页面自己的壳层留白，导致每次修好布局后老客户端又被这段 CSS 拽回去。
// 布局只允许由组件样式决定，SW 不再注入任何几何规则；只保留动画降耗。
const HOTFIX_CSS = `
.pointer-events-none.opacity-0 .animate-pulse{animation:none!important}
[class*="animate-[pulse"]{animation:none!important}
[class*="animate-mag-value-glow"]{animation:none!important}
.animate-pulse{animation:none!important}
`
async function cssWithHotfix(response) {
  try {
    if (!response || response.status !== 200) return response
    const text = await response.text()
    if (text.includes(HOTFIX_MARK)) return new Response(text, response)
    const headers = new Headers(response.headers)
    headers.delete('content-length')
    headers.set('content-type', 'text/css; charset=utf-8')
    return new Response(text + HOTFIX_CSS, { status: 200, statusText: response.statusText, headers })
  } catch { return response }
}
const OFFLINE_HTML = `<!doctype html><html lang="zh-CN"><head>
<!-- ihui-static-controls:start (generated from packages/shared/src/design/static-html-controls.ts) -->
<style data-ihui-static-controls="v1">
button,input,textarea,select{font:inherit}
button{cursor:pointer}
button:disabled,input:disabled,textarea:disabled,select:disabled{cursor:not-allowed}
button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid currentColor;outline-offset:2px}
</style>
<!-- ihui-static-controls:end -->
<style data-ihui-static-buttons="v3">
.ihui-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:36px;padding:0 16px;border-radius:var(--radius-md,6px);font:inherit;font-size:14px;line-height:1;cursor:pointer;text-decoration:none;box-sizing:border-box;white-space:nowrap;vertical-align:middle}
.ihui-btn-lg{height:40px;padding:0 32px;gap:8px;font-size:14px}
.ihui-btn-sm{height:32px;padding:0 12px;gap:6px;font-size:12px}
.ihui-btn-xs{height:28px;padding:0 10px;gap:6px;font-size:12px}
</style><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>智汇AI · 网络暂时不可用</title><style data-ihui-static-fonts="v1">@font-face{font-family:'HarmonyOS Sans SC';src:url('/fonts/HarmonyOS_SansSC_Light.woff2') format('woff2');font-weight:300;font-style:normal;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC';src:url('/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2');font-weight:400;font-style:normal;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC';src:url('/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2') format('woff2');font-weight:500;font-style:normal;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC';src:url('/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2');font-weight: 600 800;font-style:normal;font-display:swap}</style><style>html,body{height:100%}body{margin:0;background:#f5f5f5;color:#111;font:15px/1.7 'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;display:grid;place-items:center;padding:24px}main{width:min(520px,100%);background:#fff;border:1px solid #e5e5e5;border-radius:16px;padding:40px 36px;text-align:center;box-shadow:0 12px 40px rgb(0 0 0/.08)}.logo{font-size:30px;font-weight:800;margin:0 0 4px}.logo i{font-style:normal;color:#0b6bcb}.sub{color:#666;margin:0 0 28px;font-size:13px}h1{font-size:20px;margin:0 0 10px}p{color:#666;margin:0 0 24px}button{border:0;background:#0b6bcb;color:#fff;font-weight:600}</style></head><body><main><div class="logo">智汇<i>AI</i></div><div class="sub">不止于办公</div><h1>网络暂时不可用</h1><p>页面已经保存在本机，恢复网络后会自动加载最新内容。</p><button class="ihui-btn" onclick="location.reload()">重新加载</button></main></body></html>`

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CORE_CACHE)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  // 版本变了 ⇒ 新旧 cache 名不同 ⇒ 这里把非当前的整批删掉。
  // SW_BUILD_ID 每次部署唯一,所以这段代码现在**每次部署都会真的执行**(修复前从不执行)。
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CORE_CACHE && k !== STATIC_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // 不缓存 API 路径(避免数据不一致)
  if (url.pathname.startsWith('/api/')) return

  // 不缓存认证相关请求(避免 token 泄露)
  if (request.headers.has('authorization')) return

  // 不缓存 SSE / 流式响应
  const accept = request.headers.get('accept') ?? ''
  if (accept.includes('text/event-stream')) return

  // 工作区热修复：样式响应追加修正，CDN 缓存旧 CSS 也能立即生效
  if (request.destination === 'style' || url.pathname.endsWith('.css')) {
    event.respondWith((async () => {
      const cached = await caches.match(request)
      if (cached) return cssWithHotfix(cached)
      const response = await fetch(request)
      if (response && response.status === 200 && response.type === 'basic') {
        caches.open(STATIC_CACHE).then((cache) => cache.put(request, response.clone()))
      }
      return cssWithHotfix(response)
    })().catch(() => fetch(request)))
    return
  }

  // 静态资源:cache-first（Next 静态分包与边缘 immutable 合并包/字体同策；版本号变更会整批清旧缓存）
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/__edge/js/') || url.pathname.startsWith('/__edge/fonts/') || url.pathname.startsWith('/fonts/') || request.destination === 'font') {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              const clone = response.clone()
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone))
            }
            return response
          }),
      ),
    )
    return
  }

  // 页面请求：网络优先，最多等 1.8 秒；只有网络确实超时或失败才回退本机缓存，
  // 网络返回后继续把最新整页写回缓存。这样既不会在正常回源（边缘冷命中约 0.4~1.1 秒）时
  // 误把上一构建的旧页面甩给浏览器，也仍能兜住 Cloudflare 个别边缘 IP 响应悬挂 3~15 秒的情况。
  const isPageRequest = request.mode === 'navigate' || accept.includes('text/html')
  if (!isPageRequest) return

  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      const network = fetch(request)
        .then(async (response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            // 关键：必须等正文真正下载完，不能只等响应头。
            // 旧实现 fetch 一拿到 200 头就 resolve，Cloudflare 边缘“头快、正文悬挂”时
            // 350ms 竞速会把这条半截流当成功返回，缓存里的完整页面反而永远用不上，
            // 冷启动依旧卡 3~15s。这里先把正文读满，再交给缓存/页面。
            await response.clone().arrayBuffer()
            await caches.open(CORE_CACHE).then((cache) => cache.put(request, response.clone()))
          }
          return response
        })
        .catch(() => null)
      if (!cached) {
        const response = await network
        if (response) return response
        return new Response(OFFLINE_HTML, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      }
      let timer = null
      const timeout = new Promise((resolve) => {
        timer = setTimeout(() => resolve(cached), PAGE_NETWORK_TIMEOUT_MS)
      })
      const first = await Promise.race([network, timeout])
      if (timer) clearTimeout(timer)
      return first || cached
    })(),
  )
})

/**
 * W30 多入口集成(2026-09-14 立):Web Push 接收端(架构就绪收口)。
 * - push:展示服务端下发的推送通知(payload 支持 {title, body, url})
 * - notificationclick:点击通知聚焦已开窗口或打开 payload.url
 *
 * 双响治理(2026-11-26 立):页面在前台时,页面内 playRingtone 已响铃,SW 通知再带系统声
 * 就会"铃声 + 系统推送声"双响;故前台可见窗口 ⇒ 通知 silent: true,声音交给页面内。
 * 反之(无窗口 / 仅隐藏窗口,即 App 全关或后台)不带 silent 键,保留系统声,绝不能无声。
 * matchAll 抛错 / 返回非数组等任何异常一律回落"不静默"——宁可系统响一声。
 */

/**
 * client 列表里是否存在任一可见窗口。
 * 对 null/undefined/非数组安全返回 false(防御 matchAll 返回脏值)。
 * @param {Array<{ visibilityState?: string }> | null | undefined} clientList
 * @returns {boolean}
 */
function hasVisibleClient(clientList) {
  if (!Array.isArray(clientList)) return false
  return clientList.some((client) => client && client.visibilityState === 'visible')
}

/**
 * 组装 push 通知展示选项。
 * silent === true ⇒ 带 silent: true;否则整个 silent 键都不出现(保留系统默认声)。
 * @param {{ title?: string, body?: string, url?: string, silent?: boolean }} args
 */
function buildPushNotificationOptions({ title, body, url, silent }) {
  const options = { body, data: { url }, tag: 'ihui-push' }
  if (silent === true) options.silent = true
  return options
}

/**
 * 解析本次 push 是否应静默:任一可见窗口 ⇒ true;
 * 无窗口 / 仅隐藏窗口 / matchAll 抛错 / 返回非数组 ⇒ false。
 * @param {{ matchAll: (opts: object) => Promise<unknown[]> }} clientsApi
 * @returns {Promise<boolean>}
 */
async function resolvePushSilent(clientsApi) {
  try {
    const list = await clientsApi.matchAll({ type: 'window', includeUncontrolled: true })
    return hasVisibleClient(list)
  } catch {
    return false
  }
}

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = { body: event.data ? event.data.text() : '' }
  }
  const title = payload.title || 'IHUI AI'
  const body = payload.body || ''
  const url = payload.url || '/'
  event.waitUntil(
    (async () => {
      const silent = await resolvePushSilent(self.clients)
      await self.registration.showNotification(
        title,
        buildPushNotificationOptions({ title, body, url, silent }),
      )
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus()
      }
      return self.clients.openWindow(target)
    }),
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

