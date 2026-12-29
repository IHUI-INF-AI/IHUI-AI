// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { NextIntlClientProvider } from 'next-intl'
import type { AbstractIntlMessages } from 'next-intl'
import { mergeNamespace } from '@/i18n/merge-namespace'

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

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { mergeMessages } from '@ihui/i18n/loader'
import type { Messages } from '@ihui/i18n/types'
import deferredShellNamespaces from '@/i18n/shell-deferred-ns.json'
import { useLanguageStore } from '@/stores/language'
import { writeLocaleCookie } from '@/lib/locale-cookie'
import { isTauri, setWindowTitle } from '@/lib/tauri-bridge'
import {
  makeMessageFallback,
  missingNamespaceOf,
  reportI18nError,
  setRuntimeMessages,
} from '@/i18n/fallback'

// 缺键 / 缺参的运行期兜底(2026-11-23):next-intl 这两种情况都会把整条键路径
// (`nav.hrGroup` / `appearanceSettings.autoContrastHint`)原样画到界面上。静态门在提交链上拦,
// 这里再挂一层 getMessageFallback —— 漏网时显示「文案暂不可用」而不是键名,并在控制台点名。

// 默认语言不再静态 import 全量词库（2026-12-13）：
// 旧实现 `sharedZhCN + webZhCN` 会把约 1.5MB JSON 打进所有路由的公共 JS chunk。
// 现在首帧词库由服务端按路由裁剪后经 RSC 下发；客户端只保留按需加载器，
// 空闲时再补全量，首页首包因此不再携带整份词库。
const EMPTY_MESSAGES: AbstractIntlMessages = {}

// 标签栏标题独立成片：整本 web 词库被并发编辑整体覆盖时，标签标题不会随之丢失。
function mergeSharedWebAndTagsviewTitles(
  shared: Messages,
  web: Messages,
  titles: Messages,
): AbstractIntlMessages {
  return mergeMessages(mergeMessages(shared, web), {
    tagsview: { titles },
  } as unknown as Messages) as unknown as AbstractIntlMessages
}

const LOADERS: Record<string, () => Promise<AbstractIntlMessages>> = {
  'zh-CN': async () =>
    mergeSharedWebAndTagsviewTitles(
      (await import('@ihui/i18n/messages/shared/zh-CN.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/zh-CN.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/zh-CN.json')).default as Messages,
    ),
  en: async () =>
    mergeSharedWebAndTagsviewTitles(
      (await import('@ihui/i18n/messages/shared/en.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/en.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/en.json')).default as Messages,
    ),
  ja: async () =>
    mergeSharedWebAndTagsviewTitles(
      (await import('@ihui/i18n/messages/shared/ja.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/ja.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/ja.json')).default as Messages,
    ),
  ko: async () =>
    mergeSharedWebAndTagsviewTitles(
      (await import('@ihui/i18n/messages/shared/ko.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/ko.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/ko.json')).default as Messages,
    ),
  'zh-TW': async () =>
    mergeSharedWebAndTagsviewTitles(
      (await import('@ihui/i18n/messages/shared/zh-TW.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/zh-TW.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/zh-TW.json')).default as Messages,
    ),
}

// 2026-12-11 重点页 title 客户端覆写：全站 metadata 仍是构建期中文(NEXT metadata 与
// next-intl 解耦)，非中文偏好下 <title> 停在中文。此处按 pathname 精确匹配覆盖 7 个
// 重点页的英文标题；中文偏好与 Tauri 桌面端(标题固定品牌名)不动；其余页面登记为已知项。
const TITLE_EN: Record<string, string> = {
  '/news/blog': 'Tech Blog',
  '/pricing': 'VIP Pricing',
  '/apps': 'My Apps',
  '/context': 'Context',
  '/agent-runtime': 'Runtime Center',
  '/news/ai-news': 'AI News',
  '/distribution/commission': 'Distribution',
}

// 定向词库补丁合并：同名分片在 shared/web 两本里各占一半，必须按命名空间并集合并。
function mergeNsPatch(
  base: AbstractIntlMessages,
  patch: AbstractIntlMessages,
): AbstractIntlMessages {
  const next: AbstractIntlMessages = { ...base }
  for (const [k, v] of Object.entries(patch)) {
    next[k] = mergeNamespace(next[k], v) as AbstractIntlMessages[keyof AbstractIntlMessages]
  }
  return next
}

export function I18nProvider({
  children,
  initialLocale,
  initialMessages,
  messagesComplete = true,
}: {
  children: React.ReactNode
  /** 服务端按 cookie 解析出的语言(2026-12-11);与 <html lang> 同源 */
  initialLocale?: string
  /** 服务端直出的词库(RSC payload);首页为裁剪集,非首页为全量 */
  initialMessages?: AbstractIntlMessages
  /** 服务端下发的词库是否完整；首页裁剪集为 false，客户端空闲时补全 */
  messagesComplete?: boolean
}) {
  const locale = useLanguageStore((s) => s.locale)
  const preference = useLanguageStore((s) => s.preference)
  const syncSystemLocale = useLanguageStore((s) => s.syncSystemLocale)
  const setInitialized = useLanguageStore((s) => s.setInitialized)
  // 提前取(原在下方 <title> 覆写段声明):<html lang> 同步 effect 也要判 /en 路由
  const pathname = usePathname()

  // 标记初始化完成(供需要等待 i18n 就绪的客户端逻辑使用)
  useEffect(() => {
    setInitialized(true)
  }, [setInitialized])

  // 「跟随系统语言」:浏览器/系统语言变化时重新解析。只在用户偏好为 system 时生效;
  // 若用户已明确选了某种语言,系统语言变化不得覆盖其选择。
  useEffect(() => {
    if (preference !== 'system' || typeof window === 'undefined') return
    syncSystemLocale()
    const onChange = () => syncSystemLocale()
    window.addEventListener('languagechange', onChange)
    return () => window.removeEventListener('languagechange', onChange)
  }, [preference, syncSystemLocale])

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
    // 2026-12-30:必须带上来源标记(system 仅作渲染缓存、user 才是用户明确选择),
    // 否则旧版残留 / 跟随系统缓存会被服务端当成永久显式偏好。
    writeLocaleCookie(locale, preference === 'system' ? 'system' : 'user')
  }, [locale, pathname, preference])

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

  // 首帧优先用服务端下发的词库；静态导出无服务端词库时先空，挂载后立即按需加载。
  // 首页的裁剪集在首帧足够渲染全局壳与营销区，其余命名空间由下方空闲补全。
  const [messages, setMessages] = useState<AbstractIntlMessages>(initialMessages ?? EMPTY_MESSAGES)
  if (typeof window !== 'undefined') setRuntimeMessages(messages)
  // 已就位的消息对应的语言；无首帧词库时置空，让下方 effect 立即加载。
  const [loadedLocale, setLoadedLocale] = useState<string>(
    initialMessages ? (initialLocale ?? 'zh-CN') : '',
  )
  useEffect(() => {
    if (!locale || locale === loadedLocale) return
    const load = LOADERS[locale]
    if (!load) return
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

  // 2026-12-13：只在**真的发生客户端路由切换**时补词。
  // 旧实现「空闲 3 秒 / 任意点击或按键」就下载全量：首页静置 3 秒会偷偷拉约 1.5MB
  // 词库，首屏刚快起来又被网络长尾拖住；用户点一下侧栏也要先等整本词库。
  // 2026-12-14：切页补词改走 `/i18n-messages` 切片接口 —— 只回本页新增的命名空间
  // （几十 KB），壳级词库首帧客户端已持有，不再重复下载整本（生产实测整本 chunk 约 999KB）。
  // 接口映射不到该路由（messages=null）或请求失败时回落整本，行为不退化。
  const initialPathRef = useRef(pathname)
  // 切页补词请求在途标记：这期间触发的 MISSING_MESSAGE 先攒着，等切片落地再决定要不要补，
  // 避免切片刚好包含本页命名空间时又并发发一轮 ?ns= 补丁 + 多一次全树重渲染。
  const pathSlicePendingRef = useRef(false)
  useEffect(() => {
    if (pathname === initialPathRef.current) return
    if (messagesComplete || !locale || loadedLocale !== locale) return
    let cancelled = false
    const applyFull = () => {
      const load = LOADERS[locale]
      if (!load) return Promise.resolve()
      return load().then((m) => {
        if (!cancelled) setMessages(m)
      })
    }
    // 首帧词库是否已含壳级 CORE：首页/普通路由首帧就带完整 CORE，但 /login 只发 5 个最小命名空间。
    // 首页 web 侧 ai 命名空间由空闲补词补进来，所以每次切页按当前 messagesRef 现判，不能只看首帧。
    const known = messagesRef.current as Record<string, unknown>
    const hasShellCore = 'ai' in known && 'chat' in known
    pathSlicePendingRef.current = true
    const settle = () => {
      pathSlicePendingRef.current = false
      if (nsPatchPendingRef.current && nsPatchPendingRef.current.size > 0) flushNsPatch()
    }
    fetch(
      `/i18n-messages?locale=${encodeURIComponent(locale)}&path=${encodeURIComponent(pathname)}${hasShellCore ? '' : '&core=1'}`,
      { credentials: 'same-origin' },
    )
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{
              messages: AbstractIntlMessages | null
              mapped?: boolean
            }>)
          : null,
      )
      .then((data) => {
        if (cancelled) return
        const slice = data?.messages
        if (slice && Object.keys(slice).length > 0) {
          // 顶层浅合并:切片只带本页命名空间,与已持有的壳级词库不重叠,不破坏既有引用
          setMessages((prev) => ({ ...prev, ...slice }))
          // 切片已覆盖的命名空间当场销账并同步更新 ref:避免渲染尚未提交时 60ms 定时器
          // 仍按旧词库判定缺失,又发一轮 ?ns= 补丁并触发第二次全树重渲染。
          messagesRef.current = { ...messagesRef.current, ...slice }
          if (nsPatchPendingRef.current) {
            for (const k of Object.keys(slice)) nsPatchPendingRef.current.delete(k)
          }
          settle()
          return
        }
        // 2026-12-20:路由在映射里、本页切片本来就空(空 ns 路由) ⇒ 不必回落整本
        if (data?.mapped) {
          settle()
          return
        }
        settle()
        return applyFull()
      })
      .catch(() => {
        settle()
        return applyFull()
      })
      .catch((err: unknown) => {
        pathSlicePendingRef.current = false
        reportI18nError(err instanceof Error ? err : new Error(String(err)))
      })
    return () => {
      cancelled = true
      pathSlicePendingRef.current = false
    }
  }, [pathname, locale, loadedLocale, messagesComplete])

  // 2026-12-20 首屏词库再瘦身：GlobalShell 静态图里通过 next/dynamic 才会挂载的面板词库
  // 不再随每个路由首屏下发；文档 load 完成后的空闲时段按接口上限 12 个/批定向补回，
  // 用户打开面板前词库已经就位。未命中或接口失败时仍由下方 MISSING_MESSAGE 自愈兜底。
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  useEffect(() => {
    if (messagesComplete || typeof window === 'undefined' || !locale || loadedLocale !== locale) {
      return
    }
    let cancelled = false
    let idleId: number | null = null
    let timerId: ReturnType<typeof setTimeout> | null = null
    let delayTimerId: ReturnType<typeof setTimeout> | null = null
    let started = false
    const deferred = deferredShellNamespaces as string[]
    const run = async () => {
      if (cancelled || started) return
      started = true
      // 延迟壳词库一次性整批取回(接口上限已放到 80,当前 61 个命名空间只要 1 个请求):
      // 旧实现每 12 个一批、每批各触发一次全树重渲染,首页空闲期实测 6 批≈2 秒长任务,
      // 用户刚加载完就点导航会被整段阻塞。
      const missing = deferred.filter(
        (ns) => !(ns in (messagesRef.current as Record<string, unknown>)),
      )
      if (missing.length === 0) return
      const patchAll: AbstractIntlMessages = {}
      for (let i = 0; i < missing.length && !cancelled; i += 80) {
        try {
          const res = await fetch(
            `/i18n-messages?locale=${encodeURIComponent(locale)}&ns=${encodeURIComponent(missing.slice(i, i + 80).join(','))}`,
            { credentials: 'same-origin' },
          )
          if (!res.ok || cancelled) continue
          const data = (await res.json()) as { messages: AbstractIntlMessages | null }
          const patch = data?.messages
          if (!patch || cancelled) continue
          Object.assign(patchAll, patch)
        } catch {
          // 后台补词失败不打扰用户：真打开面板时仍有 MISSING_MESSAGE 自愈
        }
      }
      if (cancelled || Object.keys(patchAll).length === 0) return
      // 延迟壳词库只服务尚未挂载的 next/dynamic 面板，当前页面组件并不使用这些命名空间。
      // 直接并入当前词库对象(不 setMessages)：首页空闲期整树重渲染实测单次也要 1.4 秒长任务；
      // 面板稍后挂载时读到的就是已补齐的词库，仍未命中由 MISSING_MESSAGE 自愈兜底。
      const base = messagesRef.current
      for (const [k, v] of Object.entries(patchAll)) {
        base[k] = mergeNamespace(base[k], v) as AbstractIntlMessages[keyof AbstractIntlMessages]
      }
    }
    const schedule = () => {
      if (cancelled) return
      const scheduleIdle = () => {
        if (cancelled) return
        const w = window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
          cancelIdleCallback?: (id: number) => void
        }
        if (typeof w.requestIdleCallback === 'function') {
          idleId = w.requestIdleCallback(() => void run(), { timeout: 4000 })
        } else {
          timerId = setTimeout(() => void run(), 1500)
        }
      }
      // 文档 load 后先让出 2.5 秒给首屏水合与用户首次交互，再借空闲时段补词；
      // 首屏已由边缘下发完整壳词库时 run() 会直接命中已存在清单，不发任何请求。
      delayTimerId = setTimeout(() => {
        delayTimerId = null
        scheduleIdle()
      }, 2500)
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
      cancelled = true
      window.removeEventListener('load', schedule)
      if (delayTimerId !== null) clearTimeout(delayTimerId)
      if (idleId !== null)
        (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(
          idleId,
        )
      if (timerId !== null) clearTimeout(timerId)
    }
    // pathname 进依赖：切页时立刻取消上一页尚未完成的延迟补词，避免与切页切片抢主线程。
  }, [locale, loadedLocale, messagesComplete, pathname])

  // 2026-12-11 首帧语言守卫收尾：layout 的 bootstrap 脚本对非中文偏好挂了
  // data-i18n-pending（避免先看到中文）。服务端已直出词库时 messages 首帧就是目标语言
  // （非 ZH_CN 对象）⇒ 挂载即摘；客户端切换语言时等 LOADERS 取回后摘；取失败保持原有
  // 语言，由脚本的 4 秒兜底摘除(2026-12-11 由 8 秒收紧)；守卫现在只兜
  // 「cookie 与 localStorage 被手工改乱」的边缘态，不会永久隐藏页面。
  useEffect(() => {
    if (locale.startsWith('zh') || initialMessages || messagesComplete) {
      document.documentElement.removeAttribute('data-i18n-pending')
    }
  }, [locale, messagesComplete, initialMessages])

  // 重点页 <title> 按语言覆写(非 Tauri、非中文偏好、精确匹配才动)
  useEffect(() => {
    if (isTauri() || locale.startsWith('zh') || !pathname) return
    // 容错尾斜杠;messages 变化后重跑 —— 服务端直出前首帧 messages 可能是 ZH_CN
    const key = pathname.replace(/\/+$/, '') || '/'
    const en = TITLE_EN[key]
    if (en) document.title = en
  }, [pathname, locale, messages])

  // 2026-12-14 词库切片自愈：全路由裁剪后首屏只带本页需要的命名空间，
  // 万一机械扫描的映射漏了某个 ns，next-intl 会抛 MISSING_MESSAGE（界面短暂显示
  // 「文案暂不可用」）。
  // 2026-12-15 收紧：旧实现直接 import 整本词库（生产实测 970KB 解码 / 302KB br）——
  // 缺一个键就把 1MB 词库拖回首屏。现在先按缺键的**顶层命名空间**向
  // `/i18n-messages?ns=` 要定向补丁（几 KB，合并进已持有词库），
  // 补丁拿不到才回落整本；整本最多一次（hydrateFullRef 兜住）。
  const hydrateFullRef = useRef(false)
  const nsPatchPendingRef = useRef<Set<string> | null>(null)
  const nsPatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // 在途补丁命名空间：同一命名空间还没回来前不再重复请求（旧实现等待期间每次重渲染
  // 都可能再次 MISSING_MESSAGE，导致 /ns=ai 76KB 这类大命名空间被并发拉多份）。
  const nsPatchInflightRef = useRef<Set<string>>(new Set())

  const flushNsPatch = () => {
    if (nsPatchTimerRef.current) return
    nsPatchTimerRef.current = setTimeout(() => {
      nsPatchTimerRef.current = null
      const pending = nsPatchPendingRef.current
      nsPatchPendingRef.current = null
      const knownNow = messagesRef.current as Record<string, unknown>
      const inflight = nsPatchInflightRef.current
      const ns = Array.from(pending ?? [])
        .filter((k) => Boolean(k) && !(k in knownNow) && !inflight.has(k))
        .slice(0, 80)
      if (ns.length === 0) return
      for (const k of ns) inflight.add(k)
      const releaseInflight = () => {
        for (const k of ns) inflight.delete(k)
      }
      const fallbackFull = () => {
        releaseInflight()
        if (hydrateFullRef.current) return
        const load = LOADERS[locale]
        if (!load) return
        hydrateFullRef.current = true
        load()
          .then((m) => {
            setMessages(m)
            setLoadedLocale(locale)
          })
          .catch(() => {})
      }
      fetch(
        `/i18n-messages?locale=${encodeURIComponent(locale)}&ns=${encodeURIComponent(ns.join(','))}`,
        { credentials: 'same-origin' },
      )
        .then((res) =>
          res.ok ? (res.json() as Promise<{ messages: AbstractIntlMessages | null }>) : null,
        )
        .then((data) => {
          releaseInflight()
          const patch = data?.messages
          if (patch && Object.keys(patch).length > 0) {
            setMessages((prev) => mergeNsPatch(prev, patch))
            // 同步刷新引用：补丁渲染提交前若再次报同一缺键，不会重复发请求。
            messagesRef.current = mergeNsPatch(messagesRef.current, patch)
            return
          }
          fallbackFull()
        })
        .catch(() => fallbackFull())
    }, 60)
  }

  const handleError = (error: { code?: string; message?: string }) => {
    reportI18nError(error)
    if (messagesComplete) return
    if (String(error.code ?? '') !== 'MISSING_MESSAGE') return
    if (!LOADERS[locale]) return
    // next-intl 的报错有开发期 `Could not resolve \`ns.key\`` 与生产期
    // `MISSING_MESSAGE: ns (zh-CN)` 两种形态 —— 解析统一走单一实现，整命名空间
    // 缺失（没有点号）也能触发定向补词，不再卡在「文案暂不可用」。
    const ns = missingNamespaceOf(String(error.message ?? ''))
    if (!ns) return
    // 切页渲染可能早于切页切片 effect 执行（主线程被长任务占满时）：只要 pathname 已变且
    // 词库尚未完整，就先记为切片在途，等切片落地销账后再决定是否真的补词，避免并发补丁。
    if (pathname !== initialPathRef.current) pathSlicePendingRef.current = true
    if (!nsPatchPendingRef.current) nsPatchPendingRef.current = new Set<string>()
    nsPatchPendingRef.current.add(ns)
    if (!pathSlicePendingRef.current) flushNsPatch()
  }

  return (
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      timeZone="Asia/Shanghai"
      onError={handleError}
      getMessageFallback={makeMessageFallback(messages)}
    >
      {children}
    </NextIntlClientProvider>
  )
}

// 2026-07-31 触发 Turbopack 重新编译(修复 publish.cancel/close JSON 缓存)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
