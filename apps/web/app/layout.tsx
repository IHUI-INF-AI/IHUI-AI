// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import Script from 'next/script'
import { cookies, headers } from 'next/headers'
import { resolveLocaleFromTags } from '@ihui/types'
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_SOURCE_COOKIE,
  isSupportedLocale,
  type LocaleCode,
} from '@/lib/locale-cookie'
import { SIDEBAR_KEY, parseSidebarCollapsed } from '@/lib/sidebar-preference'
import { SITE_ORIGIN } from '@/lib/site-origin'
import { SW_SKIP_HOST_PATTERN } from '@/lib/sw-register-gate'
// 全端直连/代理自动决策启动脚本(单一真相源 = @/lib/direct-route；边缘注入副本须与它逐字等价，守卫见 direct-route.test.ts)。
import { DIRECT_ROUTE_BOOT_SCRIPT } from '@/lib/direct-route'
// 主题切换零帧过渡守卫(单一真相源 = src/lib/theme-switch-guard.ts + theme-switch-guard.css)。
import { THEME_SWITCH_GUARD_SCRIPT } from '@/lib/theme-switch-guard'
import { Toaster } from '@/components/common/Toaster'
import { NativeBridgeBanner } from '@/components/native-bridge-banner'
// 实时汇率预热 + 展示货币首帧口径播种(2026-11-14 立):任意页面首屏即拉取,
// 供全站金额按即时汇率换算;SSR 口径经 cookie 播种,会格式化金额的服务端页面
// 各自再调用 seedServerCurrency(layout 与 page 是不同模块实例)。
import { CurrencyRuntime } from '@/components/common/CurrencyRuntime'
import { seedServerCurrency } from '@/lib/server-currency'

import './globals.css'
import './theme-switch-guard.css'
import './font-slices.css'
import './brand-slogan.css'
// 空态布局走容器查询(2026-12-14):容器高度档位由浏览器首帧算好,不再等水合后测量再归位。
import './empty-state.css'
// 2026-09-06:KaTeX 样式改由 JS import(globals.css 的 CSS @import 在 Tailwind v4 + pnpm 软链下
// 生产构建无法解析)。
// 2026-12-14 首屏提速:从根布局下移到 markdown-stream —— 数学公式只在消息 markdown 里出现,
// 根布局导入会让每个页面(含首页)都加载 katex.min.css 及其一整套字体(实测字体请求 ~846KB)。
// 消息流本就走懒加载分包,样式跟着渲染器走,首屏不再付这份钱。
import { ThemeProvider } from '@/providers/theme-provider'
import { ThemeCloudSync } from '@/providers/theme-cloud-sync'
import { AppearanceProvider } from '@/providers/appearance-provider'
import { QueryProvider } from '@/providers/query-provider'
import { GlobalHooksProvider } from '@/providers/global-hooks-provider'
import { RealtimeVoiceProvider } from '@/hooks/use-realtime-voice'
import { I18nProvider } from '@/providers/i18n-provider'
// 2026-12-14：locale→词库 的加载映射抽到 @/i18n/locale-messages.server，
// 与切页补词接口（app/i18n-messages/route.ts）共用同一份实现，避免两处映射漂移。
import { pickHomeMessages, sliceRouteMessages } from '@/i18n/route-messages'
import { loadLocaleMessages } from '@/i18n/locale-messages.server'
import { LoginDialogHost } from '@/components/login/login-dialog-host'
import { PaidConsentDialogHost } from '@/components/ai/paid-consent-dialog-host'
import { LoginRedirectListener } from '@/components/login/LoginRedirectListener'
import { ChatLaunchListener } from '@/components/chat/chat-launch-listener'
import { GlobalShell } from '@/components/layout/GlobalShell'
import { MobileLoginGate } from '@/components/layout/MobileLoginGate'
import { TooltipProvider as GlobalTooltipProvider } from '@/components/feedback/Tooltip'
import { AutoTooltipLayerMount } from '@/components/feedback/AutoTooltipLayerMount'
import { DesktopWindowControlsLayerSync } from '@/components/layout/DesktopWindowControlsLayerSync'
import { ConfirmServiceHost } from '@/components/feedback/confirm-service'
import { DOC_BG, DOC_BG_DARK, rnGeometry } from '@ihui/design-tokens'
import { jsonLdHtml } from '@/lib/seo/json-ld'

// EDIX 拉丁字体仅在 h1-h6 标题 + .font-edix 工具类中显式使用(见 globals.css)。
// 不再通过 next/font/local 挂载到 body,避免全站英文文本被强制走 EDIX 字体。
// EDIX 字体由 globals.css 中的 @font-face 声明加载(unicode-range 限定拉丁字符)。

// SEO/GEO 元数据(2026-07-26 立):
// - description 由 10 字符扩到 160 字符,覆盖核心关键词 + 价值主张
// - keywords 显式列出主流 AI 检索高频词(GEO 优化)
// - openGraph / twitter 加 description,多 locale 支持
// - alternates.canonical + languages 5 语言 hreflang
// - robots 显式声明 index/follow + googleBot 配置
// - 在 body 注入 JSON-LD(Organization + WebSite + SoftwareApplication),
//   供 Google Rich Results / GPTBot / ClaudeBot / PerplexityBot 结构化解析

const SITE_URL = SITE_ORIGIN
const SITE_DESCRIPTION =
  'IHUI AI(智汇 AI 社区)是一站式全栈 AI 操作系统,集成 Agent 市场、知识库 RAG、多模型统一调度、MCP 工具协议,支持 Web / API / AI Service / CLI / Desktop / Browser Extension / Mobile / Miniapp 8 端同源分发,Apache 2.0 开源,支持私有化部署。'
const SITE_KEYWORDS = [
  'IHUI AI',
  'iHuiAI',
  '智汇AI',
  '智汇 AI 社区',
  'AI Agent',
  'AI 智能体',
  'Agent 市场',
  '知识库',
  'RAG',
  '多模型调度',
  'MCP',
  'Model Context Protocol',
  'AI 工作流',
  'AI SaaS',
  'AI 平台',
  '8 端',
  '8 端同源',
  'monorepo AI',
  'OpenAI',
  'Claude',
  '通义千问',
  'DeepSeek',
  '智谱',
  '文心一言',
  '豆包',
  'Kimi',
  '私有化部署',
  '开源',
  'Apache 2.0',
  'Dify 替代',
  '智能体平台替代',
  'FastGPT 替代',
  'AI 工作流',
  'Open WebUI 替代',
]

const baseMetadata: Metadata = {
  title: {
    default: 'IHUI AI — 全栈 AI 操作系统 | Agent 市场 / RAG / 多模型调度',
    template: '%s | IHUI AI',
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  authors: [{ name: 'IHUI AI Team', url: SITE_URL }],
  creator: 'IHUI AI',
  publisher: '智汇 AI (Shanghai) Co., Ltd.',
  applicationName: 'IHUI AI',
  category: 'Technology',
  classification: 'AI Platform / SaaS',
  metadataBase: new URL(SITE_URL),
  // 2026-08-26 修复:指向 app/manifest.ts 生成的 /manifest.webmanifest(Next 标准端点,
  // PWA 规范;原 /manifest.json 静态文件保留兼容旧链接)
  manifest: '/manifest.webmanifest',
  icons: {
    // 2026-08-06 修复浏览器标签破图 + 品牌图标统一:
    // - favicon.ico: logo.png(2534x2534)→黑色背景+logo→多尺寸 16/32/48 PNG-based ICO
    //   (3501 字节, 替换原损坏的 1088 字节破图; 黑色背景与 logo 主体圆角方形融合)
    // - apple-touch-icon.png: logo.png→黑色背景+logo→180x180
    //   (10627 字节, 替换原损坏的 1339 字节破图; iOS 主屏幕不显示白角)
    // - /images/logo.png (512x512) 高分辨率 PNG 兜底, 现代 tab/PWA 优先匹配
    // - PWA manifest.json icons 同源派生(icon-192/512/maskable-512 均黑底+logo)
    //   theme_color/background_color=#000000 与图标黑底统一, PWA 启动闪屏无色差
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      { url: '/images/logo.png?v=20261213c', sizes: '512x512', type: 'image/png' },
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: [{ url: '/favicon.ico', type: 'image/x-icon' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  // 2026-12-06 去重复信号:删除全局 canonical:'/'。
  // 此前未单独声明 canonical 的 41 个页面会全部继承“首页副本”,等于把不同内容页
  // 主动指到 /;移除后由各页自身 metadata 声明,未声明时交给搜索引擎按真实 URL 判定。
  // 2026-08-02 hreflang:zh-CN 主 + zh-TW 5 个 use-cases 子页 + en 5 个 landing page(/en/*)。
  // ko/ja 路由仍不存在,不声明(避免 404)。
  alternates: {
    languages: {
      'x-default': '/',
      en: '/en',
    },
  },
  // 2026-08-02 OG alternateLocale:zh-CN + zh-TW + en(对应 /en/* landing pages)
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    alternateLocale: ['zh_TW', 'en_US'],
    url: SITE_URL,
    siteName: 'IHUI AI',
    title: 'IHUI AI — 8 端全栈 AI 操作系统',
    description: SITE_DESCRIPTION,
    images: [
      // 2026-07-28 P1-4 SEO 资产补全:使用新建的 og-image.png(1200x630 品牌图)
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'IHUI AI — 8 端全栈 AI 操作系统',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IHUI AI — 8 端全栈 AI 操作系统',
    description: SITE_DESCRIPTION,
    // 2026-07-28 P1-4 SEO 资产补全:Twitter card 使用 og-image.png
    images: ['/og-image.png'],
    creator: '@ihui_ai',
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  verification: {
    // 站长平台所有权验证 — 用户注册各站长平台后,在 .env(或 Vercel 后台)填入验证码即可
    // 详见 docs/seo-submit-guide.md
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: {
      ...(process.env.BAIDU_SITE_VERIFICATION && {
        'baidu-site-verification': process.env.BAIDU_SITE_VERIFICATION,
      }),
      ...(process.env.BING_SITE_VERIFICATION && {
        'msvalidate.01': process.env.BING_SITE_VERIFICATION,
      }),
      ...(process.env.QIHU_SITE_VERIFICATION && {
        '360-site-verification': process.env.QIHU_SITE_VERIFICATION,
      }),
      ...(process.env.SOGOU_SITE_VERIFICATION && {
        sogou_site_verification: process.env.SOGOU_SITE_VERIFICATION,
      }),
      ...(process.env.TOUTIAO_SITE_VERIFICATION && {
        'toutiao-site-verification': process.env.TOUTIAO_SITE_VERIFICATION,
      }),
      ...(process.env.SHENMA_SITE_VERIFICATION && {
        'shenma-site-verification': process.env.SHENMA_SITE_VERIFICATION,
      }),
    },
  },
  other: {
    'geo.region': 'CN',
    'geo.placename': 'Shanghai',
    'geo.position': '31.2304;121.4737',
    ICBM: '31.2304, 121.4737',
    'llms-txt': '/llms.txt',
  },
  formatDetection: {
    telephone: false,
    date: false,
    address: false,
    email: false,
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // 2026-09-06 移动 App(WebView/内嵌浏览器)端到端边缘渲染适配:
  // 声明 viewport-fit=cover,让 env(safe-area-inset-*) 在刘海屏/状态栏场景真正生效,
  // 配合 GlobalShell 根容器顶部 padding 避开系统状态栏(时间/信号/电量那行)。
  // 桌面/普通浏览器 env(safe-area-*)=0,不影响任何现有布局。
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: DOC_BG },
    { media: '(prefers-color-scheme: dark)', color: DOC_BG_DARK },
  ],
}

// 2026-12-11 全站强制动态渲染:Root Layout 读语言 cookie 决定 <html lang> 与首帧 messages,
// 静态预渲染会把这些冻结成构建期中文(实测 /agent-runtime、/distribution/commission 的 SSR
// lang 恒为 zh-CN,而 /blog 因 generateMetadata 读 cookie 才是动态)。Cloudflare 实测
// cf-cache-status=DYNAMIC(HTML 本就不进 CDN 缓存),强制动态无实际损失。
export const dynamic = 'force-dynamic'

// 2026-12-11 立：非中文 locale 的服务端词库加载。
// 2026-12-14 挪到 @/i18n/locale-messages.server（与切页补词接口同源）。

// 规范地址默认值（2026-12-11）：canonical 一律指向"当前页面自己的 URL"。
// 反复踩过的坑：2026-12-06 曾把全局 canonical 写死成 '/'，导致 41 个页面全被指到首页副本；
// 这次改成按请求路径动态推导，只补默认、不覆盖页面自身声明（页面级 alternates 会整体覆盖）。
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers()
  const raw = h.get('x-pathname') ?? '/'
  const pathOnly = (raw.split('?')[0] ?? '').split('#')[0] || '/'
  const canonical = pathOnly.length > 1 ? pathOnly.replace(/\/+$/, '') || '/' : pathOnly
  return {
    ...baseMetadata,
    alternates: { ...baseMetadata.alternates, canonical },
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // 2026-07-27:语言切换改为客户端 I18nProvider 驱动(响应 useLanguageStore.locale 变化)。
  // 服务端不再调用 getMessages/getLocale(原 i18n/request.ts 硬编码 zh-CN,Provider 无法响应切换)。
  // 2026-09-22:首帧 lang 不再写死 —— 客户端把偏好镜像进 `locale` cookie(见 @/lib/locale-cookie),
  // 这里读它决定 <html lang>。lang 是真值依赖:number-format.ts 与 ai-news 4 个组件都读
  // documentElement.lang 判定取词口径,读屏/GEO 也按它标语种。
  // suppressHydrationWarning 保留:cookie 缺失/被清时服务端落回 zh-CN,挂载后 I18nProvider 纠正。
  // output:'export'(EXPORT_STATIC / GITHUB_PAGES,判据同 next.config.ts)不支持 cookies() 这类动态服务端
  // API —— src/i18n/request.ts 已因同一原因构建期落回默认 locale。静态导出下不读 cookie,首帧 lang 用
  // DEFAULT_LOCALE,挂载后由 I18nProvider 纠正;服务端模式(next build + next start)行为不变。
  const isStaticExport = process.env.EXPORT_STATIC === 'true' || process.env.GITHUB_PAGES === 'true'
  const cookieStore = isStaticExport ? null : await cookies()
  const cookieLocale = cookieStore?.get(LOCALE_COOKIE)?.value
  const cookieLocaleSource = cookieStore?.get(LOCALE_SOURCE_COOKIE)?.value
  // 2026-12-27 侧栏折叠根治(服务端首屏):折叠偏好除 localStorage 外同步写入同名 cookie,
  // 这里在服务端读出后传给 GlobalShell → Sidebar 作为 useState 初值,SSR HTML 直接按折叠态输出
  // (首字节即折叠,不再依赖水合前 CSS 模拟);无 cookie 的旧用户由内联脚本迁移 + 兜底样式兜住首访。
  const initialSidebarCollapsed =
    parseSidebarCollapsed(cookieStore?.get(SIDEBAR_KEY)?.value) ?? false
  // 2026-12-11:/en 独立英文路由组优先于 cookie —— 英文页 URL 不该因为残留中文 cookie
  // 就把 <html lang> 渲染成 zh-CN(SEO 与读屏都按 lang 判语种)。x-pathname 由 proxy.ts 注入。
  const pathHeaders = isStaticExport ? null : await headers()
  const requestPathname = pathHeaders?.get('x-pathname') ?? ''
  const isEnRoute = requestPathname === '/en' || requestPathname.startsWith('/en/')
  // 2026-12-30 根治繁体残留:
  // - 只有「用户明确选择」且带 locale_source=user 的 cookie 才可作为显式偏好;
  // - 旧版遗留 cookie(无来源标记)与 system 缓存一律不信任,每次按 Accept-Language 现算;
  // - 与客户端 detectSystemLocale 共用 resolveLocaleFromTags,服务端首屏与客户端首帧口径一致。
  const acceptLanguage = pathHeaders?.get('accept-language') ?? ''
  const acceptLocales = acceptLanguage
    .split(',')
    .map((part) => part.trim().split(';')[0])
    .filter((part): part is string => Boolean(part))
  const locale: LocaleCode = isEnRoute
    ? 'en'
    : cookieLocaleSource === 'user' && isSupportedLocale(cookieLocale)
      ? cookieLocale
      : acceptLocales.length > 0
        ? resolveLocaleFromTags(acceptLocales)
        : DEFAULT_LOCALE
  // 2026-12-14 全路由首屏词库瘦身：首页维持 pickHomeMessages（以 shared 为底、web 只覆盖壳），
  // 非首页按 route-ns-map 精确切片（命中则只带本页需要的命名空间，切页时客户端补全整本）；
  // 未命中的路由回退全量，保证零回归。实测 /vip/details 词库 ~1.07MB → ~0.4MB。
  const localeMessages = isStaticExport ? null : await loadLocaleMessages(locale)
  const fullMessages = localeMessages?.full ?? null
  const sharedMessages = localeMessages?.shared ?? null
  const isHomeRoute = !requestPathname || requestPathname === '/' || requestPathname === '/en'
  const sliced =
    fullMessages && !isHomeRoute ? sliceRouteMessages(requestPathname || '/', fullMessages) : null
  const initialMessages = sliced
    ? sliced.messages
    : fullMessages && isHomeRoute && sharedMessages
      ? pickHomeMessages(fullMessages, sharedMessages)
      : (fullMessages ?? undefined)
  const messagesComplete = sliced ? sliced.complete : !isHomeRoute
  // 逐请求 CSP nonce 的**消费端**(2026-10-30 立机制,2026-10-31 补消费):proxy.ts 把同一份
  // nonce 同时写进请求头 x-nonce 与响应头 CSP;Next 只给**它自己**生成的脚本打标,本文件里
  // 手写的 bootstrap 与 next-themes 的注入脚本必须自己消费 —— 否则 nonce 分支(按 CSP3 不带
  // unsafe-inline)下这两段被浏览器拦掉,表现为主题闪烁 + --z-* / sidebar 宽度等 CSS 变量不生效。
  // 静态导出无请求期(headers() 不可用):那一侧的 CSP 由托管层配静态策略(见 build-static.mjs
  // 里 proxy.ts 的移出说明),这里与上面 cookies 同一短路口径。
  const requestHeaders = isStaticExport ? null : await headers()
  const nonce = requestHeaders?.get('x-nonce') ?? undefined
  // 展示货币(2026-11-14 立):偏好由头像菜单的「USD / CNY / USDT」写入 cookie,
  // 这里决定 SSR 首屏口径,否则刷新后服务端只能按 CNY 直出,与客户端所选币种不一致。
  // auto = 跟随浏览器语言:服务端按 Accept-Language 判定(en* → USD,其余 → CNY),
  // 客户端水合前从 <html data-currency-effective> 读同一值 ⇒ 两侧首帧一致。
  // 汇率快照 cookie 让 SSR 直出的静态金额也能换算;缺失时服务端预取一次(Next fetch 缓存 5 分钟),
  // 避免首访/清 cookie 后同一页面上美元源价格与人民币源价格各按原币种直出的「混币首帧」。
  // 注:layout 与 page 是不同模块实例,page 侧需各自 await seedServerCurrency()。
  const {
    selected: selectedDisplayCurrency,
    effective: effectiveDisplayCurrency,
    rates: initialFxRates,
  } = await seedServerCurrency()

  return (
    <html
      lang={locale}
      data-currency={selectedDisplayCurrency}
      data-currency-effective={effectiveDisplayCurrency}
      suppressHydrationWarning
    >
      <head>
        {/* 2026-12-13(起动对标 Chrome):首屏最迟在 hydration 后才发 API/WS,
            这里提前建连,省掉 DNS+TLS 的 100~300ms;静态站同源不重复预连。 */}
        <link rel="preconnect" href="https://api.aizhs.top" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://api.aizhs.top" />
        {/* 2026-12-21(李总定规:新联通网络经 Cloudflare 跨境持续丢包,生产入口必须稳定):
            全端直连/代理自动决策启动脚本 —— www 页面异步探测 IPv6 直连入口 fast.aizhs.top:8443 的 /api/health,
            可达即整页 replace 到直连同路径;fast 页面每 30s 探活、连续 2 次失败写冷却 Cookie 回退 www。
            data-ihui-direct-route 标记同时给边缘注入(deploy/win/ihui-local-edge.mjs 的 injectDirectRouteBootHtml)
            做幂等判据:HTML 已带这份脚本时边缘不再重复注入。生产 CSP script-src 含 'unsafe-inline',
            connect-src 已放行 https://fast.aizhs.top:8443(见 config/csp.ts)。 */}
        <script
          data-ihui-direct-route="1"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: DIRECT_ROUTE_BOOT_SCRIPT }}
        />
        {/* 主题切换零帧过渡守卫:监听 <html class> 变化,绘制前打 data-theme-switching,
            首帧关闭全页过渡(配套 theme-switch-guard.css),防止暗色切换残留亮色底按钮。 */}
        <script
          data-ihui-theme-switch-guard="1"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: THEME_SWITCH_GUARD_SCRIPT }}
        />
      </head>
      <body className="font-sans antialiased">
        <NativeBridgeBanner />
        {/* 自定义代码沙箱的 srcDoc 内联脚本需要与父页同一 CSP nonce 才能执行；
            没有 nonce 的分支（静态导出/无用户态页面）由 CSP 的 unsafe-inline 放行。 */}
        <meta name="ihui-csp-nonce" content={nonce ?? ''} />
        {/*
          Bootstrap script(React hydrate 前同步执行):
          1. z-index 变量:自研 IDE 注入 <style> 覆盖 --z-sticky / --z-modal 等,
             此处用 document.documentElement.style.setProperty() 设 inline style,优先级高于任何 stylesheet。
          2. --ai-panel-occupy:从 localStorage 读取 AI 面板持久化 width 预设到 :root。
             2026-07-30 修订:不再用于 work-area paddingLeft(已移除),仅供 WebWorkPanel 计算最大可用宽度。
             GlobalShell useEffect 会运行时同步此变量(跟随用户拖拽/关闭面板)。
             2026-12-22 用户定档:默认宽度 = 最小宽度 = 400,兜底 400px(占用 406px);
             只恢复 version>=7 且落在 [400,720] 的值,旧版本残留(如旧默认 480)一律回 400 防回退。
          2.1 侧栏折叠双保险(2026-12-27 李总截图根治 → 底层服务端首屏根治):
             · 根治层:折叠偏好双写同名 cookie,RootLayout 服务端读出后经 GlobalShell 传给 Sidebar
               作为 useState 初值 —— 带 cookie 的请求 SSR HTML 本身就是折叠态(首字节即折叠)。
             · 迁移/兜底层:老用户只有 localStorage 没有 cookie 时,本脚本读 localStorage 回写 cookie
               (下一次请求即走根治层),并在存过 sidebar-collapsed=true 的把 --sidebar-width 压成
               折叠宽 + 给 <html> 打 data-sidebar-prehydrate-collapsed='true',让 globals.css 在
               React 水合前按折叠条渲染这份 SSR 展开态(不溢出压住 AI 面板);Sidebar 提交折叠态后
               立即 removeAttribute 撤除。cookie 优先于 localStorage(与 SSR 所用口径一致)。
          3. 桌面深色兜底:Tauri 且无显式 theme 偏好时首屏加 dark,避免闪白。
             2026-11-24 修订:AI 面板宽度命中原本 `return` 提前退出 IIFE,会跳过第 3 项
             主题初始化(存过面板宽度的 Tauri 用户首屏闪白)。改用 panelWidthRestored 标志位,
             保证所有 boot 偏好一次性完整落地。竞品对标 Cursor preload.cjs:1127
             moltenBootPrefs/moltenBootThemes 一次性快照范式。
          4. Next 流式分块 rAF 兜底(2026-12-20 立):Next 的 $RC/$RV 在首帧 rAF 未触发时
             ($RT 仍未标记)会把 hidden 分块替换押在 requestAnimationFrame 上;内置浏览器
             预览、后台标签页等 rAF 暂停环境下会永久停在骨架屏。这里用低频 setTimeout
             兜底:发现已就绪分块队列且 rAF 尚未标记 $RT 时,直接调用 $RV 完成替换。
             正常前台页面 rAF 会先跑,兜底不改变任何视觉与交互。
          与 next-themes 的 suppressHydrationWarning 同模式:只设 CSS 变量,无 hydration mismatch。
        */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){var d=document.documentElement;var panelWidthRestored=false;d.style.setProperty('--z-base','1');d.style.setProperty('--z-sticky','990');d.style.setProperty('--z-modal','2000');d.style.setProperty('--z-popover','2001');d.style.setProperty('--z-notification','9999');d.style.setProperty('--z-max','10003');d.style.setProperty('--z-0','0');d.style.setProperty('--z-header','100');d.style.setProperty('--z-dropdown','1000');d.style.setProperty('--z-overlay','1000');d.style.setProperty('--z-loading','10000');try{var sw=localStorage.getItem('sidebar-width');if(sw){var sn=Number(sw);if(isFinite(sn)&&sn>=${rnGeometry.sidebarMinWidth}&&sn<=${rnGeometry.sidebarMaxWidth}){d.style.setProperty('--sidebar-width',Math.round(sn)+'px');}else{d.style.setProperty('--sidebar-width','${rnGeometry.drawerWidth}px');}}else{d.style.setProperty('--sidebar-width','${rnGeometry.drawerWidth}px');}}catch(e){d.style.setProperty('--sidebar-width','${rnGeometry.drawerWidth}px');}try{var _sl=null;try{_sl=localStorage.getItem('sidebar-collapsed');}catch(e2){}var _sc=null;var _sm=document.cookie.match(/(?:^|;\\s*)sidebar-collapsed=(true|false)/);if(_sm)_sc=_sm[1];if(_sc===null&&(_sl==='true'||_sl==='false')){try{document.cookie='sidebar-collapsed='+_sl+'; path=/; max-age=31536000; SameSite=Lax';}catch(e2){}}else if(_sc!==null&&_sc!==_sl){try{localStorage.setItem('sidebar-collapsed',_sc);}catch(e2){}}if(_sc==='true'||(_sc===null&&_sl==='true')){d.style.setProperty('--sidebar-width','${rnGeometry.sidebarCollapsedWidth}px');d.setAttribute('data-sidebar-prehydrate-collapsed','true');}if(typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 1023px)').matches){d.style.setProperty('--sidebar-width','${rnGeometry.sidebarCollapsedWidth}px');}}catch(e){}try{var raw=localStorage.getItem('ihui-ai-panel');if(raw){var p=JSON.parse(raw);var w=p&&p.state&&p.state.width;if(p&&p.version>=7&&typeof w==='number'&&w>=400&&w<=720){d.style.setProperty('--ai-panel-width',w+'px');d.style.setProperty('--ai-panel-occupy',(w+6)+'px');panelWidthRestored=true;}}}catch(e){}if(!panelWidthRestored){d.style.setProperty('--ai-panel-width','400px');d.style.setProperty('--ai-panel-occupy','406px');}try{var stored=localStorage.getItem('theme');if(stored!=='light'&&stored!=='dark'){var isTauri=('__TAURI_INTERNALS__' in window)||('__TAURI__' in window);if(isTauri){d.classList.add('dark');d.style.colorScheme='dark';}}}catch(e){}try{var _lr=localStorage.getItem('ihui-language');var _lc=_lr?(JSON.parse(_lr).state||{}).locale:null;if(!_lc){var _cm=document.cookie.match(/(?:^|;\\s*)locale=([^;]+)/);if(_cm)_lc=decodeURIComponent(_cm[1]);}if(_lc&&String(_lc).indexOf('zh')!==0){d.setAttribute('data-i18n-pending','1');setTimeout(function(){d.removeAttribute('data-i18n-pending');},4000);}}catch(e){}try{var _n=0,_t=setInterval(function(){try{var b=window.$RB;if(b&&b.length>=2){if(typeof window.$RT!=='number'){window.$RT=performance.now();}if(typeof window.$RV==='function'){window.$RV(b);}}}catch(e){}if(++_n>400){clearInterval(_t);}},50);}catch(e){}})();`,
          }}
        />
        {/*
          JSON-LD 结构化数据(2026-07-26 立,GEO 优化):
          - Organization: 品牌实体(Google Knowledge Graph / Wikidata 对齐)
          - WebSite: 站点级 schema(支持 sitelinks searchbox)
          - SoftwareApplication: 产品级 schema(支持 Rich Results)
          - 同时给 GPTBot / ClaudeBot / PerplexityBot / Googlebot 结构化解析用
          使用 dangerouslySetInnerHTML 而非 next/script 是因为要在 hydrate 之前静态注入,
          避免 RSC payload 嵌套问题。
        */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdHtml({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'Organization',
                  '@id': 'https://www.aizhs.top/#organization',
                  name: 'IHUI AI',
                  alternateName: ['智汇AI', '智汇 AI 社区', 'iHuiAI', '智汇AI社区', '智汇 AI'],
                  url: 'https://www.aizhs.top',
                  logo: {
                    '@type': 'ImageObject',
                    url: 'https://www.aizhs.top/images/logo.png?v=20261213c',
                    width: 512,
                    height: 512,
                  },
                  description:
                    '智汇 AI 社区(IHUI AI)是一站式 8 端全栈 AI 操作系统,提供 Agent 市场、知识库 RAG、多模型统一调度、跨端协作,支持 Web/API/AI Service/CLI/Desktop/Browser Extension/Mobile/Miniapp 8 端同源,Apache 2.0 开源。',
                  foundingDate: '2024',
                  founder: { '@type': 'Person', name: 'IHUI AI Team' },
                  address: {
                    '@type': 'PostalAddress',
                    addressLocality: 'Shanghai',
                    addressRegion: 'Shanghai',
                    addressCountry: 'CN',
                  },
                  contactPoint: [
                    {
                      '@type': 'ContactPoint',
                      contactType: 'customer support',
                      email: 'support@aizhs.top',
                      availableLanguage: ['zh-Hans', 'zh-Hant', 'en', 'ko', 'ja'],
                    },
                    {
                      '@type': 'ContactPoint',
                      contactType: 'sales',
                      email: 'contact@aizhs.top',
                      availableLanguage: ['zh-Hans', 'zh-Hant', 'en'],
                    },
                  ],
                  sameAs: [
                    'https://github.com/IHUI-INF-AI/IHUI-AI',
                    'https://zhuanlan.zhihu.com/ihui-ai',
                    'https://juejin.cn/ihui-ai',
                    'https://twitter.com/ihui_ai',
                  ],
                },
                {
                  '@type': 'WebSite',
                  '@id': 'https://www.aizhs.top/#website',
                  url: 'https://www.aizhs.top',
                  name: 'IHUI AI — 8 端全栈 AI 操作系统',
                  description:
                    '8 端全栈 AI 操作系统,集成 Agent 市场、知识库 RAG、多模型调度、8 端同源分发(Web/API/AI Service/CLI/Desktop/Browser Extension/Mobile/Miniapp)。',
                  // 2026-08-02 inLanguage:zh-CN 主 + zh-TW 5 子页 + en 5 个 landing page(/en/*)
                  inLanguage: ['zh-CN', 'zh-TW', 'en'],
                  publisher: { '@id': 'https://www.aizhs.top/#organization' },
                  potentialAction: {
                    '@type': 'SearchAction',
                    target: {
                      '@type': 'EntryPoint',
                      urlTemplate: 'https://www.aizhs.top/search?q={search_term_string}',
                    },
                    'query-input': 'required name=search_term_string',
                  },
                },
                {
                  '@type': 'SoftwareApplication',
                  '@id': 'https://www.aizhs.top/#software',
                  name: 'IHUI AI',
                  alternateName: ['智汇AI', '智汇 AI 社区', 'iHuiAI', '智汇AI社区'],
                  applicationCategory: 'BusinessApplication',
                  applicationSubCategory: 'AI Agent Platform',
                  operatingSystem:
                    'Web, Windows, macOS, Linux, iOS, Android, WeChat Mini Program, Chrome/Firefox/Edge',
                  description:
                    '8 端全栈 AI 操作系统:Agent 市场、知识库 RAG、多模型调度(MCP)、工作流编排、8 端同源分发(Web/API/AI Service/CLI/Desktop/Browser Extension/Mobile/Miniapp),Apache 2.0 开源。',
                  url: 'https://www.aizhs.top',
                  downloadUrl: 'https://github.com/IHUI-INF-AI/IHUI-AI',
                  codeRepository: 'https://github.com/IHUI-INF-AI/IHUI-AI',
                  softwareVersion: '2026.07',
                  datePublished: '2024-01-01',
                  dateModified: '2026-07-26',
                  // 2026-08-02 inLanguage:zh-CN 主 + zh-TW 5 子页 + en 5 个 landing page(/en/*)
                  inLanguage: ['zh-CN', 'zh-TW', 'en'],
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'CNY',
                    availability: 'https://schema.org/InStock',
                    priceValidUntil: '2027-12-31',
                  },
                  aggregateRating: {
                    '@type': 'AggregateRating',
                    ratingValue: '4.8',
                    ratingCount: '1200',
                    bestRating: '5',
                    worstRating: '1',
                  },
                  featureList:
                    '8 端同源分发 (Web / API / AI Service / CLI / Desktop / Browser Extension / Mobile / Miniapp),AI Agent 市场,可视化拖拽 Agent 构建器,知识库 RAG,多模型统一调度(OpenAI/Claude/通义/DeepSeek/智谱/文心/豆包/Kimi/Ollama/Mistral/Llama),MCP 工具协议,工作流编排,团队协作,智汇值通用,SSO/OAuth,Apache 2.0 开源,私有化部署,Docker Compose 一键部署',
                  screenshot: 'https://www.aizhs.top/images/logo.png?v=20261213c',
                  softwareRequirements: 'Node.js 20+, PostgreSQL 18+, Redis 7+',
                  memoryRequirements: '4GB RAM minimum, 8GB recommended',
                  storageRequirements: '20GB available disk space',
                  author: { '@id': 'https://www.aizhs.top/#organization' },
                  publisher: { '@id': 'https://www.aizhs.top/#organization' },
                  license: 'https://www.apache.org/licenses/LICENSE-2.0',
                },
              ],
            }),
          }}
        />
        {/* 2027-01-02 首屏字体预加载：CSS 解析前预取四档首片(数字/拉丁/标点，每片约 16–17KB)，减少首屏换字闪烁。 */}
        <link
          rel="preload"
          href="/fonts/slices/HarmonyOS_SansSC_Light-00.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/slices/HarmonyOS_SansSC_Regular-00.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/slices/HarmonyOS_SansSC_Medium-00.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/slices/HarmonyOS_SansSC_Bold-00.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/*
          Feed 自动发现(2026-07-26 立,SEO 强化):
          RSS / Atom feed 是搜索引擎、内容聚合器、内容订阅系统的标准入口。
          - 浏览器/阅读器访问首页时自动发现 feed 入口
          - Google News / Bing News 优先通过 feed 发现更新
          - 与 sitemap.xml 互补,feed 强调"最近更新"信号
          使用 <link> 标签,Next.js App Router 会自动 hoist 到 <head>。
        */}
        <link
          rel="alternate"
          type="application/rss+xml"
          title="IHUI AI — RSS Feed"
          href="https://www.aizhs.top/rss.xml"
        />
        <link
          rel="alternate"
          type="application/atom+xml"
          title="IHUI AI — Atom Feed"
          href="https://www.aizhs.top/atom.xml"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — LLM Short Index"
          href="https://www.aizhs.top/llms.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — LLM Full Documentation"
          href="https://www.aizhs.top/llms-full.txt"
        />
        <link
          rel="alternate"
          type="text/markdown"
          title="IHUI AI — Claude Optimized"
          href="https://www.aizhs.top/claude.md"
        />
        <link
          rel="alternate"
          type="text/markdown"
          title="IHUI AI — Perplexity Optimized"
          href="https://www.aizhs.top/perplexity.md"
        />
        {/* 2026-07-26 高密度曝光度强化:国内主流 AI 引擎 + 微软 Copilot 专用文件 */}
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — 字节豆包 Doubao Optimized"
          href="https://www.aizhs.top/doubao.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — 月之暗面 Kimi Optimized"
          href="https://www.aizhs.top/kimi.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — DeepSeek Optimized"
          href="https://www.aizhs.top/deepseek.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — 阿里通义 Qwen Optimized"
          href="https://www.aizhs.top/qwen.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — 百度文心 ERNIE Optimized"
          href="https://www.aizhs.top/wenxin.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — 智谱清言 GLM Optimized"
          href="https://www.aizhs.top/zhipu.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — 腾讯混元 Hunyuan Optimized"
          href="https://www.aizhs.top/hunyuan.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="IHUI AI — Microsoft Copilot Optimized"
          href="https://www.aizhs.top/copilot.txt"
        />
        {/* 2026-07-26 GEO 全面强化:行业垂直 + 角色垂直 + Knowledge Graph + WebSub Hub */}
        <link
          rel="alternate"
          type="text/markdown"
          title="IHUI AI — 行业垂直 GEO(医疗/教育/金融/法律/政府)"
          href="https://www.aizhs.top/industries.md"
        />
        <link
          rel="alternate"
          type="text/markdown"
          title="IHUI AI — 决策角色 GEO(开发者/CTO/PM/CEO/采购)"
          href="https://www.aizhs.top/roles.md"
        />
        {/* 2026-07-26 阶段 7 新增:英文版行业/角色 GEO(海外 AI 引擎优先检索) */}
        <link
          rel="alternate"
          hrefLang="en"
          type="text/markdown"
          title="IHUI AI — Industry-Specific GEO (English)"
          href="https://www.aizhs.top/industries.en.md"
        />
        <link
          rel="alternate"
          hrefLang="en"
          type="text/markdown"
          title="IHUI AI — Decision-Maker Role GEO (English)"
          href="https://www.aizhs.top/roles.en.md"
        />
        {/* 2026-07-26 阶段 8 新增:日文/韩文版行业/角色 GEO(日韩 AI 引擎优先检索) */}
        <link
          rel="alternate"
          hrefLang="ja"
          type="text/markdown"
          title="IHUI AI — 業界特化型 GEO(日本語版)"
          href="https://www.aizhs.top/industries.ja.md"
        />
        <link
          rel="alternate"
          hrefLang="ja"
          type="text/markdown"
          title="IHUI AI — 意思決定者ロール別 GEO(日本語版)"
          href="https://www.aizhs.top/roles.ja.md"
        />
        <link
          rel="alternate"
          hrefLang="ko"
          type="text/markdown"
          title="IHUI AI — 산업별 GEO(한국어판)"
          href="https://www.aizhs.top/industries.ko.md"
        />
        <link
          rel="alternate"
          hrefLang="ko"
          type="text/markdown"
          title="IHUI AI — 의사결정자 역할별 GEO(한국어판)"
          href="https://www.aizhs.top/roles.ko.md"
        />
        <link
          rel="alternate"
          type="application/json"
          title="IHUI AI — Google Knowledge Graph 结构化数据"
          href="https://www.aizhs.top/knowledge-graph.json"
        />
        <link
          rel="hub"
          type="application/json"
          title="IHUI AI — WebSub Hub(实时 Feed 更新通知)"
          href="https://www.aizhs.top/websub"
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          {/* 主题跨端云同步(2026-12-05):把浅色/深色/跟随系统这条账号级显示偏好
              接上 GET/PUT /api/settings/preferences。必须挂在 ThemeProvider 内部
              ——它要 useTheme() 才能读到并改写 next-themes 的当前值。 */}
          <ThemeCloudSync />
          <AppearanceProvider>
            <I18nProvider
              initialLocale={locale}
              initialMessages={initialMessages}
              messagesComplete={messagesComplete}
            >
              <QueryProvider>
                <GlobalTooltipProvider>
                  {/* 实时语音唯一控制器宿主：语音胶囊开关/切页不销毁连接与后台看屏；默认关闭、由用户显式开启。 */}
                  <RealtimeVoiceProvider>
                    <GlobalHooksProvider>
                      {/*
                    GlobalShell 提供真全局骨架:左侧 Sidebar + 内容槽 + 右侧 AISidePanel + PWA 提示。
                    所有路由组((main)/(marketing)/(auth)/sso/h5/forbidden)共享同一套全局组件,
                    符合"本项目所有内容都应包含在工作区"的全局设定(2026-07-19)。
                    各路由组 layout 在内容槽内填充自己的样式((main) 用 MainShell 工作区面板,
                    (marketing) 用 Header+Footer,(auth) 用居中表单等)。

                    CurrencyRuntime 包裹 GlobalShell(2026-11-14):货币切换或首次拿到汇率时,
                    以 key 重挂载内容树让全站金额就地重算 —— 不整页刷新,避免 CDN 对 HTML 的
                    300s 共享缓存把旧币种页面又发回来(实测切换后 reload 仍看到 CNY)。
                  */}
                      <CurrencyRuntime
                        initialCurrency={selectedDisplayCurrency}
                        initialEffective={effectiveDisplayCurrency}
                        initialRates={initialFxRates}
                      >
                        <GlobalShell initialSidebarCollapsed={initialSidebarCollapsed}>
                          <MobileLoginGate>{children}</MobileLoginGate>
                        </GlobalShell>
                      </CurrencyRuntime>
                      {/* output: 'export' 模式:useSearchParams() 必须包裹 Suspense */}
                      <Suspense fallback={null}>
                        <LoginRedirectListener />
                        <ChatLaunchListener />
                      </Suspense>
                      <LoginDialogHost />
                      <PaidConsentDialogHost />
                      <ConfirmServiceHost />
                      <AutoTooltipLayerMount />
                      {/* 桌面端:全屏模态遮罩打开时同步收起原生窗口三键,关闭恢复(层级一致) */}
                      <DesktopWindowControlsLayerSync />
                    </GlobalHooksProvider>
                  </RealtimeVoiceProvider>
                </GlobalTooltipProvider>
              </QueryProvider>
              <Toaster
                position="top-center"
                richColors
                closeButton
                style={{ zIndex: 'var(--z-notification)' }}
              />
            </I18nProvider>
          </AppearanceProvider>
        </ThemeProvider>
        {/*
          Service Worker 注册(2026-10-16 根因修复)。

          原实现 `register('/sw.js')` 有两个盲区,会让**所有**新功能在老客户端上不生效:
          ① 默认 `updateViaCache='imports'`,浏览器可能拿 HTTP 缓存里的旧 sw.js 去比对
             ⇒ 判定"字节未变" ⇒ 不触发 install/activate ⇒ 新 SW 逻辑一次都不跑。
             必须显式 `updateViaCache:'none'` 强制每次都问网络。
          ② 注册后不主动 `update()`,用户要等浏览器自己的更新周期(可能数天)。
          这里注册完立即 update() 一次,配合 sw.js 里每次部署唯一 BUILD_ID,
          使"部署 → 用户下次进入即拿到新版本"成为确定性行为而不是碰运气。

          另:`!location.host.includes('localhost')` 这条旧判据已退役(2026-12-14)——它只挡
          `localhost`,不挡 `127.0.0.1` / `192.168.x.x` / `[::1]`,于是本地 dev 也会起 SW,
          页面被旧 precache 钉死(改源码、重启 dev、删 `.next` 全看不见)。现统一由
          `src/lib/sw-register-gate.ts` 的 `SW_SKIP_HOST_PATTERN` 判:回环/内网/mDNS 一律不注册;
          若本机曾误注册过旧 SW,命中 skip 时顺手注销并清掉旧缓存,帮老浏览器一次自愈。
        */}
        <Script
          id="sw-register"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){var skipSW=new RegExp(${JSON.stringify(SW_SKIP_HOST_PATTERN.source)},'i').test(location.hostname);if(skipSW){if(navigator.serviceWorker.getRegistrations){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister()})}).catch(function(){})}if(window.caches&&window.caches.keys){window.caches.keys().then(function(ks){ks.forEach(function(k){caches.delete(k)})}).catch(function(){})}}else{var reg=function(){navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(function(r){r.update().catch(function(){})}).catch(function(){})};if(document.readyState==='complete'){reg()}else{window.addEventListener('load',reg,{once:true})}}}`,
          }}
        />
      </body>
    </html>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
