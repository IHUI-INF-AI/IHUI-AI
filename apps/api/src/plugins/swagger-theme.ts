// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Swagger UI 自定义品牌主题(2026-07-28 立,P0-4a Swagger 公开暴露策略)。
 *
 * 输出:
 * - theme: 自定义 CSS(品牌蓝 BRAND_PRIMARY + Logo 文字 + 顶栏 + 信息条)
 * - logo: 内联 SVG(不依赖外部资源,符合"无外部依赖"约束)
 * - uiConfig: Swagger UI 标准配置(深链/过滤/语法高亮/persistAuthorization)
 * - staticCSP: 显式 CSP 允许 swagger-ui 自己的 inline style/script
 *
 * 使用方式(在 server.ts 中):
 *   await server.register(swaggerUi, {
 *     routePrefix: '/docs',
 *     theme: buildSwaggerTheme(),
 *     logo: buildSwaggerLogo(),
 *     uiConfig: buildSwaggerUiConfig(),
 *     staticCSP: buildSwaggerCsp(),
 *     uiHooks: {
 *       onRequest: buildSwaggerApiKeyHook(config.SWAGGER_API_KEY),
 *     },
 *   })
 */
import type { FastifyRequest, FastifyReply } from 'fastify'
import { IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'
import { outlineSvgTexts } from '../services/svg-text-outline.js'
import { secretsEqual } from './internal-service-token.js'
import {
  BRAND_PRIMARY,
  BRAND_PRIMARY_DARK,
  BRAND_BG,
  CHART_GREEN,
  CHART_AMBER,
  CHART_RED,
  CHART_VIOLET,
  CHART_TEXT_LIGHT,
  CHART_AXIS_LIGHT,
  CHART_BG_LIGHT,
  ELEVATION_CSS,
  solidTintHex,
  RADIUS_CSS_PX,
  rnRadius,
} from '@ihui/design-tokens'

/**
 * 内联 SVG Logo(蓝色六边形 + "IHUI" 文字),不依赖外部资源。
 * 48x48 viewBox,data URL 形式输出。
 */
function buildLogoSvg(): string {
  // logo 以 SVG data URL 作为 <img> 展示:浏览器不会给它加载页面 @font-face,
  // 写了 font-family 也会回落系统字体;用项目 TTF 直接转轮廓才是真 Harmony 字形。
  return outlineSvgTexts(
    [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">',
      '<defs>',
      '<linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">',
      `<stop offset="0%" stop-color="${BRAND_PRIMARY}"/>`,
      `<stop offset="100%" stop-color="${BRAND_PRIMARY_DARK}"/>`,
      '</linearGradient>',
      '</defs>',
      '<path d="M24 3 L42 14 L42 34 L24 45 L6 34 L6 14 Z" fill="url(#g)"/>',
      `<text x="24" y="29" font-family="'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif" `,
      `font-size="14" font-weight="700" fill="${CHART_BG_LIGHT}" text-anchor="middle" letter-spacing="0.5">IHUI</text>`,
      '</svg>',
    ].join(''),
  )
}

/**
 * 自定义 CSS:覆盖 swagger-ui 顶栏色、按钮色、链接色、滚动条。
 * 全部 inline 写入 theme.css,无外部资源依赖。
 */
function buildThemeCss(): string {
  return [
    `/* IHUI 品牌主题覆盖(2026-07-28) */`,
    `@font-face { font-family: 'HarmonyOS Sans SC'; src: url('/fonts/HarmonyOS_SansSC_Light.woff2') format('woff2'), url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Light.woff2') format('woff2'); font-weight:300; font-style: normal; font-display: swap; }@font-face { font-family: 'HarmonyOS Sans SC'; src: url('/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2'), url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2'); font-weight: 400; font-style: normal; font-display: swap; }`,
    `@font-face { font-family: 'HarmonyOS Sans SC'; src: url('/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2') format('woff2'), url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2') format('woff2'); font-weight: 500; font-style: normal; font-display: swap; }`,
    `@font-face { font-family: 'HarmonyOS Sans SC'; src: url('/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2'), url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2'); font-weight: 600 800; font-style: normal; font-display: swap; }`,
    `html, body, .swagger-ui { font-family: ${IHUI_STATIC_FONT_STACK}; }`,
    `.swagger-ui input, .swagger-ui button, .swagger-ui select, .swagger-ui textarea { font-family: inherit; }`,
    `:root {`,
    `  --ihui-primary: ${BRAND_PRIMARY};`,
    `  --ihui-primary-dark: ${BRAND_PRIMARY_DARK};`,
    `  --ihui-bg: ${BRAND_BG};`,
    `  /* /docs 是独立页面,不加载 tokens.css:按唯一源 ELEVATION_CSS.sm 注入同值变量供本页引用 */`,
    `  --shadow-elevation-sm: ${ELEVATION_CSS.sm};`,
    `}`,
    `.swagger-ui .topbar { background: linear-gradient(135deg, var(--ihui-primary) 0%, var(--ihui-primary-dark) 100%); padding: 14px 0; }`,
    `.swagger-ui .topbar .download-url-wrapper { display: none; }`,
    `.swagger-ui .info { background: var(--ihui-bg); border-radius: ${RADIUS_CSS_PX.lg}; padding: 20px 24px; margin: 20px 0; }`,
    `.swagger-ui .info .title { color: var(--ihui-primary-dark); }`,
    `.swagger-ui .scheme-container { background: ${CHART_BG_LIGHT}; border-radius: ${RADIUS_CSS_PX.lg}; box-shadow: var(--shadow-elevation-sm); padding: 12px 20px; }`,
    `.swagger-ui .opblock-tag { font-size: 16px; border-bottom: 1px solid ${CHART_AXIS_LIGHT}; }`,
    `.swagger-ui .opblock .opblock-summary { border-radius: ${RADIUS_CSS_PX.md}; }`,
    `.swagger-ui .btn.execute { background: var(--ihui-primary); border-color: var(--ihui-primary); }`,
    `.swagger-ui .btn.execute:hover { background: var(--ihui-primary-dark); border-color: var(--ihui-primary-dark); }`,
    `.swagger-ui a { color: var(--ihui-primary-dark); }`,
    `.swagger-ui .opblock-tag-section .opblock-tag:hover { background: ${solidTintHex(BRAND_PRIMARY, 0.06, CHART_BG_LIGHT)}; }`,
    `.swagger-ui .opblock.opblock-post { border-color: var(--ihui-primary); background: ${solidTintHex(BRAND_PRIMARY, 0.04, CHART_BG_LIGHT)}; }`,
    `.swagger-ui .opblock.opblock-get { border-color: ${CHART_GREEN}; background: ${solidTintHex(CHART_GREEN, 0.04, CHART_BG_LIGHT)}; }`,
    `.swagger-ui .opblock.opblock-put { border-color: ${CHART_AMBER}; background: ${solidTintHex(CHART_AMBER, 0.04, CHART_BG_LIGHT)}; }`,
    `.swagger-ui .opblock.opblock-delete { border-color: ${CHART_RED}; background: ${solidTintHex(CHART_RED, 0.04, CHART_BG_LIGHT)}; }`,
    `.swagger-ui .opblock.opblock-patch { border-color: ${CHART_VIOLET}; background: ${solidTintHex(CHART_VIOLET, 0.04, CHART_BG_LIGHT)}; }`,
    `/* IHUI 品牌水印 */`,
    `.swagger-ui .info::after { content: 'Powered by IHUI AI'; display: block; margin-top: 12px; font-size: 12px; color: ${CHART_TEXT_LIGHT}; text-align: right; }`,
  ].join('\n')
}

/**
 * 小段 JS:在 swagger-ui 加载完成后,替换默认顶栏文字为品牌信息。
 * 不用 uiHooks,直接 DOM 操作,降低与 swagger-ui 版本耦合。
 */
function buildThemeJs(): string {
  return [
    `(() => {`,
    `  const apply = () => {`,
    `    const topbar = document.querySelector('.swagger-ui .topbar');`,
    `    if (topbar && !topbar.dataset.ihuiBranded) {`,
    `      topbar.dataset.ihuiBranded = '1';`,
    `      const link = topbar.querySelector('a');`,
    `      if (link) {`,
    `link.innerHTML = '<span style="color:${CHART_BG_LIGHT};font-weight:600;font-size:16px;letter-spacing:0.5px;">IHUI AI · API Docs</span>';`,
    `        link.setAttribute('href', 'https://aizhs.top');`,
    `        link.setAttribute('target', '_blank');`,
    `      }`,
    `    }`,
    `  };`,
    `  if (document.readyState === 'loading') {`,
    `    document.addEventListener('DOMContentLoaded', apply);`,
    `  } else {`,
    `    apply();`,
    `  }`,
    `  // swagger-ui 异步渲染,延迟再尝试一次`,
    `  setTimeout(apply, 500);`,
    `  setTimeout(apply, 1500);`,
    `})();`,
  ].join('\n')
}

/**
 * Favicon:与 Logo 同款的 16x16 内联 SVG。
 */
function buildFaviconSvg(): string {
  // favicon 由浏览器独立渲染,同样拿不到页面字体;直接转轮廓保证真 Harmony 字形。
  return outlineSvgTexts(
    [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">',
      `<rect width="16" height="16" rx="${rnRadius.xs}" fill="${BRAND_PRIMARY}"/>`,
      `<text x="8" y="11" font-family="'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif" font-size="8" font-weight="700" fill="${CHART_BG_LIGHT}" text-anchor="middle">I</text>`,
      '</svg>',
    ].join(''),
  )
}

/** 自定义主题:title/css/js/favicon。 */
export function buildSwaggerTheme() {
  return {
    title: 'IHUI AI · API Documentation',
    css: [{ filename: 'theme.css', content: buildThemeCss() }],
    js: [{ filename: 'theme.js', content: buildThemeJs() }],
    favicon: [
      {
        filename: 'favicon.svg',
        rel: 'icon',
        type: 'image/svg+xml',
        sizes: '16x16',
        content: buildFaviconSvg(),
      },
    ],
  }
}

/** 自定义 Logo(SVG data URL,内联不依赖外部资源)。 */
export function buildSwaggerLogo() {
  return {
    type: 'image/svg+xml',
    content: buildLogoSvg(),
    href: 'https://aizhs.top',
    target: '_blank' as const,
  }
}

/** Swagger UI 标准 uiConfig:深链/过滤/语法高亮/持久鉴权。 */
export function buildSwaggerUiConfig() {
  return {
    deepLinking: true,
    displayOperationId: false,
    defaultModelsExpandDepth: 1,
    defaultModelExpandDepth: 1,
    docExpansion: 'list' as const,
    filter: true,
    maxDisplayedTags: 50,
    operationsSorter: 'alpha' as const,
    tagsSorter: 'alpha' as const,
    showExtensions: true,
    showCommonExtensions: false,
    tryItOutEnabled: true,
    persistAuthorization: true,
    withCredentials: true,
    syntaxHighlight: {
      activate: true,
      theme: 'nord' as const,
    },
  }
}

/**
 * 显式 CSP:允许 swagger-ui 的 inline style/script(它自己生成),
 * 允许从自身 host 加载资源。inline img 用 data:。
 */
export function buildSwaggerCsp(): Record<string, string | string[]> {
  return {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'https:'],
    'font-src': ["'self'", 'data:', 'https:'],
    'connect-src': ["'self'"],
  }
}

/**
 * 构造 /docs 路径 API Key 鉴权 hook(可选)。
 *
 * - `apiKey` 为空字符串 → 不启用鉴权(开发模式/公开访问)
 * - `apiKey` 已配置 → 检查 `X-API-Key` header,匹配放行,否则 401
 *
 * 使用 timingSafeEqual 防时序攻击。
 *
 * 挂载方式:swaggerUi 的 uiHooks.onRequest
 */
export function buildSwaggerApiKeyHook(apiKey: string) {
  return async function swaggerApiKeyHook(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    // 未配置 = 公开访问(开发模式友好)
    if (!apiKey) return

    // 2026-10-28 收紧(安全审计):配置了 SWAGGER_API_KEY 时,**spec 端点一并受保护**。
    //
    // 旧行为豁免了 `/docs/json`,理由写的是"方便 CI / 自动化工具拉取 schema"。该理由
    // 在本仓不成立:唯一的 spec 消费方 `apps/api/scripts/export-openapi.ts` 走的是
    // `buildServer()` → `server.swagger()` **进程内**取文档,不监听端口、不发 HTTP
    // (见该脚本头注第 1 条);`.github/workflows/` 与 `scripts/` 里也没有任何一处拉
    // `/docs/json`。而 spec 里含全部端点、参数名、枚举与示例 —— 公开它等于把
    // SWAGGER_API_KEY 想守的东西放出去,只留一个 HTML 页面在门后,属于"守门守了个门牌"。
    // 同时旧行为与 `/docs/yaml` 不一致(后者一直要 key),两套口径并存本身就是缺陷。
    //
    // 现在只豁免 swagger-ui 自带静态资源(JS/CSS/字体,无业务信息):
    // - /docs                  → HTML 页面,需鉴权
    // - /docs/json、/docs/yaml → OpenAPI 文档,需鉴权(自动化工具带 X-API-Key 即可)
    // - /docs/static/...       → swagger-ui 静态资源,公开
    const path = request.url.split('?')[0] ?? ''
    if (path.startsWith('/docs/static/')) {
      return
    }
    // 仅对 /docs 根路径 / /docs 子路径做鉴权;其他路径放行
    if (path !== '/docs' && !path.startsWith('/docs/')) {
      return
    }

    const provided = request.headers['x-api-key']
    const providedStr = typeof provided === 'string' ? provided : ''
    if (!providedStr || providedStr.length !== apiKey.length) {
      reply.status(401).send({
        code: 401,
        message: 'X-API-Key 请求头无效或缺失',
      })
      return
    }

    // 时序安全比较(经全仓唯一比较出口 secretsEqual:定长散列,无长度泄漏)
    if (!secretsEqual(providedStr, apiKey)) {
      reply.status(401).send({
        code: 401,
        message: 'X-API-Key 请求头无效或缺失',
      })
      return
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
