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

export function WorkspacePortalScope({ children }: { children: React.ReactNode }) {
  const [container, setContainer] = React.useState<HTMLElement | null>(null)
  React.useEffect(() => {
    setContainer(document.querySelector<HTMLElement>('[data-workspace-card]'))
  }, [])
  return (
    <WorkspacePortalContext.Provider value={container}>{children}</WorkspacePortalContext.Provider>
  )
}

/** 当前是否处于工作区作用域内;返回工作区卡片元素,作用域外/SSR 返回 null。 */
export function useWorkspacePortalContainer(): HTMLElement | null {
  return React.useContext(WorkspacePortalContext)
}
