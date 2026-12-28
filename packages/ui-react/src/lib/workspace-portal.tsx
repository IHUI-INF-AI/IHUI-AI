'use client'

import * as React from 'react'

/**
 * 工作区浮层宿主作用域(2026-12-28 立,工作区根治)。
 *
 * 工作区卡片 [data-workspace-card] 是「封闭画框」(isolate + transform:translateZ(0) + overflow-hidden):
 * 卡片内 position:fixed 的包含块是卡片本身,z-index 也只在卡内比较。
 * 但 Radix 的 Dialog/Sheet/Drawer/SearchInput 弹层默认 portal 到 document.body,
 * 根本不在卡片 DOM 里 → 仍按整窗定位/分层,从工作区页面打开始终漂出工作区、盖住 AI 面板与标签栏。
 *
 * 本作用域把挂载在它下面的弹层默认 portal 到工作区卡片:
 *   · 页面组件树在工作区卡片里 → 拿得到本 context → 弹层挂进卡片,按卡片居中并封在卡内;
 *   · 全局弹层(登录/更新/通知)挂在作用域外 → context 为 null → 仍走 document.body 覆盖整窗。
 * 只约束「模态类」弹层;Select/DropdownMenu/Tooltip 等 popper 仍挂 body(它们跟随触发点定位,
 * 挂进 transform 卡片反而会因包含块变化而偏移)。
 */
const WorkspacePortalContext = React.createContext<HTMLElement | null>(null)
const WorkspacePopperBoundaryContext = React.createContext<HTMLElement | null>(null)

/**
 * popper 类浮层的局部边界作用域(2026-12-28 补)。
 * 内置浏览器停靠/悬浮/全屏面板挂在主工作区卡片之外;把面板根节点作为它的 popper 边界,
 * 面板内的 Tooltip/DropdownMenu/Select/PortalPanel 都按面板自身矩形翻转、内收、限宽,
 * 不再按整窗定位漂到 AI 面板或工作区之外。只影响 popper,不改变模态弹窗的 portal 宿主。
 */
export function WorkspacePopperBoundaryScope({
  container,
  children,
}: {
  container: HTMLElement | null
  children: React.ReactNode
}) {
  return (
    <WorkspacePopperBoundaryContext.Provider value={container}>
      {children}
    </WorkspacePopperBoundaryContext.Provider>
  )
}

// SSR 下 useLayoutEffect 会告警:同构写法(服务端退化为 useEffect)。
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect

export function WorkspacePortalScope({ children }: { children: React.ReactNode }) {
  const [container, setContainer] = React.useState<HTMLElement | null>(null)
  useIsomorphicLayoutEffect(() => {
    const find = () => document.querySelector<HTMLElement>('[data-workspace-card]')
    const found = find()
    if (found) {
      setContainer(found)
      return
    }
    // 卡片若晚一步挂载(分段渲染 / Suspense 等),持续观察到拿到为止:
    // 不能用一次 effect 的 null 结果永久回落 document.body——那样整个会话里
    // 该作用域的弹层都会按整窗定位、盖住 AI 面板/标签栏(表现为“漂出工作区”)。
    // 同时用 layoutEffect 在首帧绘制前拿到卡片,开屏即打开的弹层不会先按整窗画一帧。
    let cancelled = false
    const mo = new MutationObserver(() => {
      const next = find()
      if (next && !cancelled) {
        setContainer(next)
        mo.disconnect()
      }
    })
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      cancelled = true
      mo.disconnect()
    }
  }, [])
  return (
    <WorkspacePortalContext.Provider value={container}>{children}</WorkspacePortalContext.Provider>
  )
}

/** 当前是否处于工作区作用域内;返回工作区卡片元素,作用域外/SSR 返回 null。 */
export function useWorkspacePortalContainer(): HTMLElement | null {
  return React.useContext(WorkspacePortalContext)
}

/** popper 浮层边界:局部作用域(如内置浏览器面板)优先,其次工作区卡片。 */
export function useWorkspacePopperBoundary(): HTMLElement | null {
  const scoped = React.useContext(WorkspacePopperBoundaryContext)
  const workspace = React.useContext(WorkspacePortalContext)
  return scoped ?? workspace
}
