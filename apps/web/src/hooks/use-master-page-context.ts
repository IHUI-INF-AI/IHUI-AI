// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管看到的「这一页」（2026-12-16）。
 *
 * 原先只有桌面悬浮窗在 `master-float/page.tsx` 里自己读广播；停靠面板虽然也
 * 能用 `MasterChatPanel` 的 pageContext，却没人给它值 —— 同一句「帮我看看这页」
 * 在悬浮窗里总管知道你在哪，在侧栏里它还得反问。这里把读取/订阅/翻人话收成
 * 一个钩子，两个宿主共用，避免第三份实现再漂。
 *
 * 总管自己的工作区不当作页面上下文：`/master` 与 `/master-float` 本身就是
 * 治理台/悬浮窗，告诉总管「你正在看总管」没有信息量，还会挤占输入框上方的位置。
 */

import { useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'

import { readMasterPage, subscribeMasterPage, type MasterPageView } from '@/lib/master-page-bridge'
import { entityIdFromPath, pageNameFromPath } from '@/lib/page-context'
import type { MasterChatPageContext } from '@/components/master/master-chat-panel-types'

/** 不在总管面前重复播报的路径。 */
const HIDDEN_PREFIXES = ['/master', '/master-float'] as const

function isHiddenPath(pathname: string): boolean {
  return HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

/**
 * 当前窗口是不是 /master 工作台本身（含子路由；不含独立悬浮窗 /master-float）。
 * 工作台一律不报「正在看」—— 悬浮窗 /master-float 仍靠广播读取主窗口的页面，不能一起关掉。
 */
export function isMasterWorkspacePath(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  return pathname === '/master' || pathname.startsWith('/master/')
}

/**
 * 把广播载荷翻成总管能直接用的页面上下文。
 *
 * 快照优先：主窗口在自己的 DOM 上读到的页名/标题/提示，比拿路径反查更贴近
 * 用户眼前实际写着什么。快照缺失时退回路径词典，不编造标题与提示。
 */
export function masterPageContextOf(view: MasterPageView | null): MasterChatPageContext | null {
  if (!view || isHiddenPath(view.pathname)) return null
  const snapshot = view.snapshot ?? null
  const name = snapshot?.pageName ?? pageNameFromPath(view.pathname)
  const entityId = snapshot?.entityId ?? entityIdFromPath(view.pathname)
  return {
    pageName: entityId ? `${name} #${entityId}` : name,
    pathname: view.pathname,
    heading: snapshot?.heading ?? null,
    alert: snapshot?.alert ?? null,
  }
}

export function useMasterPageContext(): MasterChatPageContext | null {
  const pathname = usePathname()
  const [view, setView] = useState<MasterPageView | null>(null)

  useEffect(() => {
    // 先同步读一次：停靠面板往往在主窗口已经广播之后才挂载，只订阅会永远
    // 等不到第一条；再订阅后续路由变化。
    setView(readMasterPage())
    return subscribeMasterPage(setView)
  }, [])

  return useMemo(() => {
    // 当前窗口本身就是 /master 工作台时一律不报：广播要等水合后才发，在那之前
    // localStorage 里可能还存着上一页或别的标签页留下的旧广播，会让 /master 顶部
    // 先闪出一条过期的「正在看 XX」。独立悬浮窗 /master-float 靠广播看主窗口的
    // 页面，不在 isMasterWorkspacePath 里，不受此限。
    if (isMasterWorkspacePath(pathname)) return null
    return masterPageContextOf(view)
  }, [view, pathname])
}
