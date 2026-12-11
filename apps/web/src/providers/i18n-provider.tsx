// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { NextIntlClientProvider } from 'next-intl'
import type { AbstractIntlMessages } from 'next-intl'

/**
 * 客户端 I18n Provider(2026-07-27 立,修复语言切换功能失效)。
 *
 * 背景:
 * 原 layout.tsx 在服务端用 getLocale() 取 locale、getMessages() 取 messages,
 * 但 i18n/request.ts 在 output:export 模式下硬编码 locale='zh-CN',
 * 导致 NextIntlClientProvider 永远拿 zh-CN + 中文 messages,
 * sidebar 切换语言只更新 useLanguageStore,Provider 不响应 → 切换无效。
 *
 * 方案:
 * 用客户端组件包裹 NextIntlClientProvider,从 useLanguageStore 读 locale,
 * 静态导入所有 locale 的 messages(shared + web 合并),按当前 locale 传给 Provider。
 * store.locale 变化 → Provider 自动重新渲染 → 真正切换语言。
 *
 * Hydration 安全:
 * 服务端首帧的 `<html lang>` 取自 `locale` cookie(见 @/lib/locale-cookie + app/layout.tsx),
 * 而消息语言取自本 store;两者由 setLocale 一并写入 ⇒ 正常情况下同源。
 * 只有"cookie 与 localStorage 被人手工改得不一致"这类边缘态会短暂错配,
 * 由 layout 的 suppressHydrationWarning 兜住,并在本 Provider 挂载时把 store 真值镜像回 cookie 收敛。
 */

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { mergeMessages } from '@ihui/i18n/loader'
import type { Messages } from '@ihui/i18n/types'
import { useLanguageStore } from '@/stores/language'
import { writeLocaleCookie } from '@/lib/locale-cookie'
import { isTauri, setWindowTitle } from '@/lib/tauri-bridge'
import { makeMessageFallback, reportI18nError } from '@/i18n/fallback'

// 缺键 / 缺参的运行期兜底(2026-11-23):next-intl 这两种情况都会把整条键路径
// (`nav.hrGroup` / `appearanceSettings.autoContrastHint`)原样画到界面上。静态门在提交链上拦,
// 这里再挂一层 getMessageFallback —— 漏网时显示「文案暂不可用」而不是键名,并在控制台点名。

// 默认语言(服务端恒按 zh-CN 渲染)静态保留;其余四种改为**按需动态加载**。
// 现读:改前 10 份 JSON 全静态 import,构建出单个 4,972KB 的客户端 chunk —— 每个访客都要
// 下五种语言,而其中四种永远不会被用到。改为动态 import 后首屏只带当前语言那一份。
import sharedZhCN from '@ihui/i18n/messages/shared/zh-CN.json'
import webZhCN from '@ihui/i18n/messages/web/zh-CN.json'

const ZH_CN = mergeMessages(
  sharedZhCN as Messages,
  webZhCN as Messages,
) as unknown as AbstractIntlMessages

const LOADERS: Record<string, () => Promise<AbstractIntlMessages>> = {
  en: async () =>
    mergeMessages(
      (await import('@ihui/i18n/messages/shared/en.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/en.json')).default as Messages,
    ) as unknown as AbstractIntlMessages,
  ja: async () =>
    mergeMessages(
      (await import('@ihui/i18n/messages/shared/ja.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/ja.json')).default as Messages,
    ) as unknown as AbstractIntlMessages,
  ko: async () =>
    mergeMessages(
      (await import('@ihui/i18n/messages/shared/ko.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/ko.json')).default as Messages,
    ) as unknown as AbstractIntlMessages,
  'zh-TW': async () =>
    mergeMessages(
      (await import('@ihui/i18n/messages/shared/zh-TW.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/zh-TW.json')).default as Messages,
    ) as unknown as AbstractIntlMessages,
}

// 2026-12-11 重点页 title 客户端覆写：全站 metadata 仍是构建期中文(NEXT metadata 与
// next-intl 解耦)，非中文偏好下 <title> 停在中文。此处按 pathname 精确匹配覆盖 7 个
// 重点页的英文标题；中文偏好与 Tauri 桌面端(标题固定品牌名)不动；其余页面登记为已知项。
const TITLE_EN: Record<string, string> = {
  '/blog': 'Tech Blog',
  '/pricing': 'VIP Pricing',
  '/apps': 'My Apps',
  '/context': 'Context',
  '/agent-runtime': 'Runtime Center',
  '/ai-news': 'AI News',
  '/distribution/commission': 'Distribution',
}

export function I18nProvider({
  children,
  initialLocale,
  initialMessages,
}: {
  children: React.ReactNode
  /** 服务端按 cookie 解析出的语言(2026-12-11);与 <html lang> 同源 */
  initialLocale?: string
  /** 服务端直出的词库(RSC payload);非中文 locale 才有,中文仍用静态 ZH_CN */
  initialMessages?: AbstractIntlMessages
}) {
  const locale = useLanguageStore((s) => s.locale)
  const setInitialized = useLanguageStore((s) => s.setInitialized)
  // 提前取(原在下方 <title> 覆写段声明):<html lang> 同步 effect 也要判 /en 路由
  const pathname = usePathname()

  // 标记初始化完成(供需要等待 i18n 就绪的客户端逻辑使用)
  useEffect(() => {
    setInitialized(true)
  }, [setInitialized])

  // 语言切换后同步 <html lang>:app/layout.tsx:219 服务端恒写 'zh-CN'(语言已改为客户端驱动),
  // 而 `document.documentElement.lang` 是 5+ 处取词口径的真值源(number-format.ts:23 与
  // ai-news 4 个组件都读它),不同步则英文界面仍按 zh-CN 格式化数字、AT 也读错语种。
  // 2026-12-11:/en 独立英文路由组强制 lang=en —— 干净访客的 store 默认 zh-CN,
  // 若照 store 覆盖,英文页 <html lang> 会在 hydration 后从 en 翻回 zh-CN(实测 2.5s 后翻转)。
  useEffect(() => {
    const isEnRoute = !!pathname && (pathname === '/en' || pathname.startsWith('/en/'))
    document.documentElement.lang = isEnRoute ? 'en' : locale
    // 同步补写 cookie:用户清过 cookie 但留着 localStorage 偏好时,只改 DOM 会让下一次
    // SSR 又退回 zh-CN(闪烁一次)。每次挂载都把 store 真值镜像回去,SSR 与客户端才收敛。
    writeLocaleCookie(locale)
  }, [locale, pathname])

  // 2026-09-06 产品名本地化(用户决策:中文→智汇AI,其他→IHUI AI)。
  // 仅桌面端(Tauri)同步窗口标题与 document.title;web 端 SEO 标题由 Next metadata 管理,不动。
  // 启动时 Rust 端已按系统 UI 语言设置初始标题(lib.rs localized_app_name),
  // 此处响应应用内语言切换。__TAURI_INTERNALS__ 注入有 100-500ms 延迟,
  // 首次未就绪时由 Rust 端默认标题兜底,不重试(避免与页面标题更新竞争)。
  useEffect(() => {
    if (!isTauri()) return
    const brand = locale.startsWith('zh') ? '智汇AI' : 'IHUI AI'
    document.title = brand
    setWindowTitle(brand).catch(() => {})
  }, [locale])

  // 非默认语言:按需取那一份(取回前先用 zh-CN,与服务端首屏一致,不产生 hydration 分歧;
  // 取失败就停在 zh-CN,不白屏 —— 词典缺失不该把页面打死)
  // 非默认语言:2026-12-11 起服务端已把当前 locale 的词库随 RSC payload 直出,
  // 首帧即正确语言,不再等 1MB chunk(公网实测 5s 仍未到);客户端切换语言时才走 LOADERS。
  const [messages, setMessages] = useState<AbstractIntlMessages>(initialMessages ?? ZH_CN)
  // 已就位的消息对应的语言:与 store.locale 一致时说明无需重新加载
  const [loadedLocale, setLoadedLocale] = useState<string>(
    initialMessages ? (initialLocale ?? 'zh-CN') : 'zh-CN',
  )
  useEffect(() => {
    if (locale === loadedLocale) return
    if (locale === 'zh-CN') {
      setMessages(ZH_CN)
      setLoadedLocale('zh-CN')
      return
    }
    const load = LOADERS[locale]
    if (!load) {
      setMessages(ZH_CN)
      setLoadedLocale('zh-CN')
      return
    }
    let cancelled = false
    load()
      .then((m) => {
        if (!cancelled) {
          setMessages(m)
          setLoadedLocale(locale)
        }
      })
      .catch((err: unknown) => {
        // 保持当前语言;同时上报一次(只点名不重试 —— 词典缺失不该把页面打死)
        reportI18nError(err instanceof Error ? err : new Error(String(err)))
      })
    return () => {
      cancelled = true
    }
  }, [locale, loadedLocale])

  // 2026-12-11 首帧语言守卫收尾：layout 的 bootstrap 脚本对非中文偏好挂了
  // data-i18n-pending（避免先看到中文）。服务端已直出词库时 messages 首帧就是目标语言
  // （非 ZH_CN 对象）⇒ 挂载即摘；客户端切换语言时等 LOADERS 取回后摘；取失败保持原有
  // 语言，由脚本的 4 秒兜底摘除(2026-12-11 由 8 秒收紧)；守卫现在只兜
  // 「cookie 与 localStorage 被手工改乱」的边缘态，不会永久隐藏页面。
  useEffect(() => {
    if (locale.startsWith('zh') || messages !== ZH_CN) {
      document.documentElement.removeAttribute('data-i18n-pending')
    }
  }, [locale, messages])

  // 重点页 <title> 按语言覆写(非 Tauri、非中文偏好、精确匹配才动)
  useEffect(() => {
    if (isTauri() || locale.startsWith('zh') || !pathname) return
    // 容错尾斜杠;messages 变化后重跑 —— 服务端直出前首帧 messages 可能是 ZH_CN
    const key = pathname.replace(/\/+$/, '') || '/'
    const en = TITLE_EN[key]
    if (en) document.title = en
  }, [pathname, locale, messages])

  return (
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      timeZone="Asia/Shanghai"
      onError={reportI18nError}
      getMessageFallback={makeMessageFallback(messages)}
    >
      {children}
    </NextIntlClientProvider>
  )
}

// 2026-07-31 触发 Turbopack 重新编译(修复 publish.cancel/close JSON 缓存)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
