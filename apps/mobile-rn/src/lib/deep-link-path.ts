// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'

import { Linking } from '../platform/linking'
import { DEEP_LINK_PREFIXES } from './deep-link-prefixes'

/**
 * 深链路径读取。
 *
 * 为什么需要:react-navigation 的 linking 里,`admin/*` 与 `developer/*` 是一长串
 * 静态别名(alias),静态别名只决定"打开哪块屏幕",不产生路由参数 —— 深链进来后
 * 屏幕拿不到具体是哪一页,只能落到默认段。这里把原始 URL 的路由段读出来交给屏幕
 * 自己判断,与 params 传参互不冲突(params 优先,取不到才回落深链)。
 *
 * 前缀在 ./deep-link-prefixes,**本文件不 import navigation/linking**
 * (反向引用会循环依赖,2026-12-15 实测导致冷启动黑屏)。
 */

/** 前缀按长度降序,避免短前缀先命中。 */
function prefixesByLength(): readonly string[] {
  return [...DEEP_LINK_PREFIXES].sort((a, b) => b.length - a.length)
}

/**
 * 从原始 URL 里剥出路由段(`ihui://admin/live` → `admin/live`;
 * `https://aizhs.top/developer/billing?x=1` → `developer/billing`)。
 * 取不到有效段返回 null。
 */
export function pathOfDeepLink(url: string | null | undefined): string | null {
  const raw = (url ?? '').trim()
  if (!raw) return null

  let rest = raw
  const hit = prefixesByLength().find((p) => rest.toLowerCase().startsWith(p.toLowerCase()))
  if (hit) {
    rest = rest.slice(hit.length)
  } else {
    // 不在已知前缀里(例如自定义 scheme 带 host 的写法):丢掉 scheme 与 host,只留路径。
    const schemeAt = rest.indexOf('://')
    if (schemeAt < 0) return null
    const afterScheme = rest.slice(schemeAt + 3)
    const slashAt = afterScheme.indexOf('/')
    rest = slashAt < 0 ? '' : afterScheme.slice(slashAt)
  }

  // 先切查询串、再切锚点（解构默认值避开 noUncheckedIndexedAccess 的 undefined）
  const [beforeQuery = ''] = rest.split('?')
  const [beforeHash = ''] = beforeQuery.split('#')
  const cleaned = beforeHash.replace(/^\/+/, '').replace(/\/+$/, '')
  return cleaned || null
}

/**
 * 取深链里挂在某个父路径下的子段:`admin/live` + 父 `admin` → `live`;
 * `admin/edu/course/audit` + 父 `admin` → `edu/course/audit`;不匹配返回 null。
 */
export function subPathOfDeepLink(path: string | null, parent: string): string | null {
  if (!path) return null
  if (path === parent) return null
  if (!path.startsWith(`${parent}/`)) return null
  const sub = path.slice(parent.length + 1).replace(/\/+$/, '')
  return sub || null
}

/** 冷启动深链只该被「真正认领它的那一屏」消费一次（见 useDeepLinkSubPath）。 */
let initialClaimed = false

/** 单测用：复位冷启动认领标记，避免用例间互相污染。 */
export function __resetDeepLinkInitialClaim(): void {
  initialClaimed = false
}

/**
 * 最近一次运行期 url 事件（热链）。为什么要有它（2026-12-16 真机实测）：
 * App.tsx 收到 url 事件后要等 runAfterInteractions + 300ms 才 navigationRef.reset 到目标屏，
 * 目标屏挂载时那个 url 事件早已发完，屏内的 addEventListener 订阅不到 ⇒
 * `ihui://self-media/koubo` 热链进屏后仍停在「技能」页签。
 * 这里把热链记在模块里，让 300ms 后才挂载的目标屏能在窗口期内补读一次。
 */
let runtimeDeepLinkHit: { url: string; at: number } | null = null

/** App.tsx 的运行期 url 事件入口调用：记下最近一次热链（供随后挂载的屏认领）。 */
export function recordRuntimeDeepLinkUrl(url: string | null | undefined): void {
  const raw = (url ?? '').trim()
  if (!raw) return
  runtimeDeepLinkHit = { url: raw, at: Date.now() }
}

/** 单测用：复位运行期热链记录。 */
export function __resetRuntimeDeepLinkHit(): void {
  runtimeDeepLinkHit = null
}

/**
 * 未登录时收到的深链先存这里，登录成功（令牌无→有）后再补落一次（见 App.tsx）。
 * 未登录分支的导航树里只有 Login / Register 等少数屏，目标屏尚未注册，当场 reset 落不进去，
 * 点开分享链接的人登录后只能看到首页。
 */
let deferredDeepLink: string | null = null

/** App.tsx 在未登录时收到深链调用：记下 URL，等登录后再落。 */
export function deferDeepLinkForAuth(url: string | null | undefined): void {
  const raw = (url ?? '').trim()
  if (!raw) return
  deferredDeepLink = raw
}

/** 取走待补落的深链（只返回一次，取完即清）。 */
export function takeDeferredDeepLink(): string | null {
  const url = deferredDeepLink
  deferredDeepLink = null
  return url
}

/** 单测用：复位待补落深链。 */
export function __resetDeferredDeepLink(): void {
  deferredDeepLink = null
}

/**
 * 订阅深链并取某父路径下的子段，带新鲜度控制。
 *
 * 为什么不直接拼 `subPathOfDeepLink(useDeepLinkPath(), parent)`：`useDeepLinkPath`
 * 返回的是「最后一次深链」，永不过期 —— 用户一次深链进来、退出该屏、之后正常从
 * 菜单点进同一屏，仍会被旧路径拽回去（2026-12-16 复核 SelfMediaScreen /
 * DeveloperConsoleScreen / AdminConsoleScreen 三处均有此型风险）。
 *
 * 这里的规矩：只让「刚发生的深链」生效 —— 冷启动的启动参数被认领一次即作废，
 * 运行期 url 事件给 `windowMs` 毫秒后自动失效。
 */
export function useDeepLinkSubPath(parent: string, windowMs = 8000): string | null {
  const [hit, setHit] = useState<{ url: string; at: number } | null>(null)

  useEffect(() => {
    let alive = true

    void Linking.getInitialURL().then((url) => {
      if (!alive || !url) return
      // 只认领属于自己的那条：先判命中，再置标记，否则别的父段的屏会把机会吃掉。
      if (initialClaimed) return
      if (!subPathOfDeepLink(pathOfDeepLink(url), parent)) return
      initialClaimed = true
      setHit({ url, at: Date.now() })
    })

    // 热链竞态：reset 到目标屏要等 ~300ms，屏挂载时 url 事件已发完（见 recordRuntimeDeepLinkUrl）。
    // 认领即清零：别把这枚热链留给后续正常进屏的挂载（8s 窗口内退出去再从菜单点进来，不该被旧子段拽走）。
    if (runtimeDeepLinkHit && Date.now() - runtimeDeepLinkHit.at <= windowMs) {
      if (subPathOfDeepLink(pathOfDeepLink(runtimeDeepLinkHit.url), parent)) {
        setHit(runtimeDeepLinkHit)
        runtimeDeepLinkHit = null
      }
    }

    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (alive) setHit({ url, at: Date.now() })
    })

    return () => {
      alive = false
      subscription.remove()
    }
  }, [parent, windowMs])

  const sub = hit ? subPathOfDeepLink(pathOfDeepLink(hit.url), parent) : null
  const [live, setLive] = useState<string | null>(null)

  useEffect(() => {
    setLive(sub)
    if (!sub) return
    const timer = setTimeout(() => setLive(null), windowMs)
    return () => clearTimeout(timer)
  }, [sub, windowMs])

  return live
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
