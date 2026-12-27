// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CSP 的**单一真相源**(2026-10-30 抽出)。
 *
 * 立因:同一份策略原先有两处消费者,而两处必须逐字一致才不出现"两个 CSP 头取交集"
 * 的意外收窄或放宽 —— 一处是 `next.config.ts` 的 `headers()`(静态、无 nonce),
 * 一处是 `middleware.ts`(逐请求、带 nonce)。两处各抄一份,迟早写歪,而写歪的表现
 * 是**白屏或某类第三方 SDK 静默加载失败**,不是报错。
 *
 * 为什么需要两套(nonce 有/无)而不是统一上 nonce —— 见 `PUBLIC_HTML_CACHE_SOURCES` 的注释:
 * 站内有一批公开内容页走 EO 边缘缓存(`s-maxage`),per-request nonce 与共享缓存互斥:
 * 要么缓存件里的 nonce 被跨用户复用(削弱 nonce 的唯一性保证),要么这批页面不能再被缓存
 * (推翻 2026-10-21 的公网提速成果,而那是针对境内回源慢做的)。故按"页面有无用户态"分档,
 * 而不是一刀切。
 */

/**
 * 扫码登录 / 人机校验类 SDK 的脚本源白名单。
 * 只在**无 nonce** 的分支里是有效约束;有 nonce + strict-dynamic 时,CSP3 浏览器会忽略
 * 这份 host 列表(改由"已信任脚本动态插入"决定),保留它是为了老浏览器仍能加载这些 SDK。
 */
const SCRIPT_SRC_HOSTS = [
  // res.wx.qq.com:微信 WxLogin.js
  // wwcdn.weixin.qq.com:企业微信 wwLogin-1.2.7.js
  // g.alicdn.com:钉钉 h5-dingtalk-login 0.21.0
  // lf-package-cn.feishucdn.com:飞书 LarkSSOSDKWebQRCode-1.0.3.js
  'https://res.wx.qq.com',
  'https://wwcdn.weixin.qq.com',
  'https://g.alicdn.com',
  'https://lf-package-cn.feishucdn.com',
  'https://cdn.jsdelivr.net',
  'https://challenges.cloudflare.com',
].join(' ')

interface BuildCspOptions {
  /** 逐请求 nonce。给了就走"nonce + strict-dynamic"分支,不给走"unsafe-inline"分支。 */
  nonce?: string
  /** 开发模式:Next dev 的 HMR / React Refresh 与 eval-based source map 依赖 eval。 */
  dev: boolean
}

/**
 * 生成 CSP 字符串。
 *
 * 有 nonce 时**必须**同时摘掉 `'unsafe-inline'`:按 CSP3,`script-src` 里一旦出现 nonce,
 * `'unsafe-inline'` 会被浏览器**忽略**。留着它不会"多一层兜底",只会让读代码的人误以为
 * 内联脚本仍被放行,而实际已被拦 —— 这种"看起来有、实际没有"的双写是排查事故时最费时间的。
 *
 * ⚠️ 2026-12-01 起 `proxy.ts` 不再使用 nonce:Next 16 的流式 hydration bootstrap
 * 无法稳定拿到与响应头同一份 nonce,实测会把 inline bootstrap 拦掉,页面停在
 * loading 骨架或 SSR 空态。proxy 改为直接使用本函数的**无 nonce 静态分支**
 * (`script-src 'self' 'unsafe-inline'`),与 next.config.ts 的 headers() 同源。
 * nonce 分支保留给未来 Next 官方支持稳定的请求头 nonce 传递后再启用。
 */
export function buildCsp({ nonce, dev }: BuildCspOptions): string {
  // 2026-12-27 HEIC/HEIF 预览需要 WebAssembly(libheif-js),Chromium 在无
  // 'wasm-unsafe-eval' / 'unsafe-eval' 的 script-src 下会拒绝 new WebAssembly.Module。
  // 只加 'wasm-unsafe-eval'(仅放行 WebAssembly 编译,不放行 JS eval/eval 字符串执行),
  // 生产档继续不含 'unsafe-eval'。四档同加,避免 nonce/dev 分叉时某档静默失效。
  const wasm = "'wasm-unsafe-eval'"
  const scriptSrc = nonce
    ? dev
      ? // dev-only 放宽:只加 'unsafe-eval',绝不加 'unsafe-inline'(CSP3 下会被忽略的双写)
        `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval' ${wasm} ${SCRIPT_SRC_HOSTS}`
      : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${wasm} ${SCRIPT_SRC_HOSTS}`
    : dev
      ? `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${wasm} ${SCRIPT_SRC_HOSTS}`
      : `script-src 'self' 'unsafe-inline' ${wasm} ${SCRIPT_SRC_HOSTS}`

  return [
    "default-src 'self'",
    scriptSrc,
    // style-src 保留 'unsafe-inline':样式注入的利用面远小于脚本执行,且 Next/Tailwind
    // 的运行时 <style> 与组件内联 style 依赖它;上 nonce 需要全链路改造(样式属性无法带 nonce),
    // 收益与成本不成比例。这是一处**明确接受**的残余风险,不是遗漏。
    "style-src 'self' 'unsafe-inline'",
    // 2026-10-30 收口:AI 对话 / 文章 / 用户附件里的图经同源代理 /api/media/image 加载,
    // 保留 7 个头像/图标信任域名(与 images.remotePatterns 一致)。
    // 2026-12-19 增补:资讯封面按李总要求直连原文原图地址,不落自有磁盘;新闻来源覆盖
    // 数十家外部站点,域名无法事先枚举,故 img-src 额外放行 `https:` 通配。仅放宽图片
    // 加载(图片字节不执行脚本),script-src/connect-src 等其余指令保持收口不放宽;
    // 远程封面在入库前已探测可用,前端 NewsCoverImage 加载失败还会回退站内默认封面。
    // 2026-12-19 增补:停靠浏览器标签 favicon 支持 http 站点(后端抓取 favicon 后返回其原始
    // http URL),WebView2 在 dev 的 http://localhost 页面下会被本响应头拦截成 naturalWidth=0,
    // 故 img-src 放行 `http:`;HTTPS 页面的混合内容拦截仍由浏览器兜底,图片字节不执行脚本。
    // 与桌面壳 tauri.conf.json 的 CSP 同源同名单,改一处必须同改另一处。
    "img-src 'self' data: blob: https: http: https://www.aizhs.top https://*.aizhs.top https://api.dicebear.com https://lh3.googleusercontent.com https://avatars.githubusercontent.com https://platform-lookaside.fbsx.com https://test-for-dp.oss-cn-guangzhou.aliyuncs.com",
    "font-src 'self' data:",
    dev
      ? "connect-src 'self' blob: https: wss: ws: http://localhost:* http://127.0.0.1:* http://ipc.localhost https://ipc.localhost"
      : // 2026-10-31 收口:生产档原为 `https: wss:` 通配 —— 那等于让"任意 https 域"都能当
        // XSS 之后的数据外泄信道(同源策略里 connect-src 是最后一道)。逐目标枚举过
        // (apps/web/src + app + packages,含 WS/EventSource/beacon/tauri-http 四类出口):
        // 浏览器真正会连的外部源只有 api.aizhs.top 的 https + wss(WS 换票与流式),
        // 其余(静态图/下载/媒体)都经同源 /api/* 代理;桌面壳另有 ipc.localhost(自定义协议)。
        // 与 apps/desktop/src-tauri/tauri.conf.json 的 CSP 同源同名单,改一处必须同改另一处。
        // 2026-11-15 增补:浏览器 local 引擎连通性 —— 引擎模式为 local 时浏览器 fetch 直连
        // 用户本机 ai-service,故生产档放行该**精确 host:port**(http://127.0.0.1:8803)。
        // 只放本机 ai-service 的精确地址,绝不引入 `127.0.0.1:*` / `localhost:*` 端口通配
        // —— 那等于开放用户机全部端口给 XSS 探测。守卫见 csp-connect-src-tight.test.ts:
        // ① 只禁裸通配 token(https:/wss:/*),带具体主机的照旧允许 → 加精确地址不破守卫。
        // 2026-11-27 增补(统一文件查看器真实浏览器验收):先取件成 blob: 再交给预览器,
        // `next/image` 校验尺寸、PDF.js 读字节、Office 解包都会 `fetch(blob:)`。blob: 只能由
        // 同源脚本创建,不是外部域,放行它不引入跨域外泄面;不放则所有带鉴权文件预览显示
        // “没有可预览内容”(生产首次部署已实测)。dev 档同样补,否则本地验证与生产分叉。
        // 2026-12-05 增补:直播 HLS 走独立灰云子域 live.aizhs.top(hls.js 拉清单/分片走
        // fetch ⇒ connect-src),只放这一个精确主机,不放开 https: 通配。
        // 2026-12-18 增补:全端自动直连 —— www 页面探测/切到 IPv6 直连入口 fast.aizhs.top:8443,
        // 页面同源加载后的 REST/SSE/WS 也走该入口,故精确放行它的 https + wss(非端口通配)。
        "connect-src 'self' blob: https://api.aizhs.top wss://api.aizhs.top https://fast.aizhs.top:8443 wss://fast.aizhs.top:8443 http://ipc.localhost https://ipc.localhost http://127.0.0.1:8803 https://live.aizhs.top",
    // 2026-10-30 末已根治收紧:视频/音频全部走同源代理(<video src="/api/media/stream?url=…">,
    // 经 web rewrites 同源访问,浏览器自动带 httpOnly auth cookie),故不需要 https: 通配;
    // 后端复用下载代理的 SSRF 闸门并透传 Range(播放器可拖拽 seek)。blob: 保留 —— 下载按钮
    // 走 fetch→ObjectURL 落盘,正是 blob: 源。
    // 2026-12-05 例外:直播 HLS 在独立灰云子域 live.aizhs.top,走 MediaMTX 直出,
    // Chrome 的 hls.js 分支直连(connect-src 已放行);Safari 原生 HLS 回退给 video.src,
    // 必须让 media-src 放行该精确主机,否则 Safari 黑屏。dev 档只放本机测试口 8888。
    dev
      ? "media-src 'self' blob: http://127.0.0.1:8888"
      : "media-src 'self' blob: https://live.aizhs.top",
    "object-src 'none'",
    "base-uri 'self'",
    // 必须是 'self' 而非 'none' —— WorkPanel 内置浏览器用 iframe 嵌同源页面,
    // 'none' 会连自己都嵌不了(2026-08-02 踩过)。
    "frame-ancestors 'self'",
    // 扫码登录 SDK 内部创建 iframe 渲染二维码;frame-src 放开 https: 供 WorkPanel 内嵌外部站点。
    "frame-src 'self' https: https://open.weixin.qq.com https://open.work.weixin.qq.com https://login.dingtalk.com https://passport.feishu.cn https://challenges.cloudflare.com",
    "form-action 'self'",
  ].join('; ')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠