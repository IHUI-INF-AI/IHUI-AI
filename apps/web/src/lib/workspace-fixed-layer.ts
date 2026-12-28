// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * 工作区卡片的 fixed 浮层坐标换算(2026-12-28 立)。
 *
 * 背景:工作区卡片 [data-workspace-card] 是「封闭画框」——挂了 isolate + transform:translateZ(0),
 * 卡片内 position:fixed 的包含块因此变成卡片本身(不再是视口)。右键菜单等按鼠标 clientX/clientY
 * (视口坐标)直接写 left/top 的 fixed 浮层,在卡内会整体偏一个卡片原点,右侧还会被 overflow-hidden 裁掉。
 *
 * 本工具把视口坐标换算成卡片内坐标,并按卡片矩形做 clamp;找不到卡片(非工作区/SSR)时退回视口口径。
 */
export function clampWorkspaceFixedPos(
  x: number,
  y: number,
  menuWidth: number,
  menuHeight: number,
): { left: number; top: number } {
  if (typeof window === 'undefined') return { left: x, top: y }
  const fallback = {
    left: Math.min(x, window.innerWidth - menuWidth),
    top: Math.min(y, window.innerHeight - menuHeight),
  }
  const host = document.querySelector<HTMLElement>('[data-workspace-card]')
  if (!host) return fallback
  const rect = host.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return fallback
  const maxLeft = Math.max(0, rect.width - menuWidth)
  const maxTop = Math.max(0, rect.height - menuHeight)
  return {
    left: Math.min(Math.max(0, x - rect.left), maxLeft),
    top: Math.min(Math.max(0, y - rect.top), maxTop),
  }
}

/**
 * 工作区专属浮层的 portal 目标(2026-12-28 补):
 * 浮层属于「工作区」的一部分时,portal 进 [data-workspace-card] 而不是 document.body——
 * 卡片是封闭画框(isolate + translateZ(0)),挂进卡内后:
 *   · position: fixed 的包含块是卡片,right/top 等偏移相对卡片算,不再按整窗漂移;
 *   · z-index 只在卡内比较,不会再拿卡内层级去跟整窗浮层抢;
 *   · 卡片 overflow-hidden 会兜底裁掉越界部分。
 * 只有「需要盖住整窗」的全局层(通知/强更/AI 光标/站内模态)才允许挂 document.body。
 * 找不到卡片时(非工作区/SSR)回落到 document.body。
 */
export function workspacePortalHost(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.querySelector<HTMLElement>('[data-workspace-card]') ?? document.body
}

/**
 * 最近一次用户交互所在的工作区卡片。
 * 挂在 app/layout 根部的命令式弹层宿主(如确认框、付费模型授权)拿不到 WorkspacePortalScope,
 * 需要在触发时按交互来源判定归属:工作区内触发 → 挂卡片;顶栏/侧栏/AI 面板触发 → 整窗 body。
 */
let lastInteractionWorkspaceHost: HTMLElement | null = null
let interactionTracked = false

function workspaceHostOf(node: unknown): HTMLElement | null {
  if (!node || typeof node !== 'object') return null
  const candidate = node as { closest?: (selector: string) => Element | null }
  if (typeof candidate.closest !== 'function') return null
  const own = candidate.closest('[data-workspace-card]')
  if (own) return own as HTMLElement
  // 菜单/弹层仍挂 body 保持视口坐标,但 React 树属于工作区:
  // 共享下拉/选择/提示/统一浮层内容会标 data-workspace-origin(card|panel),
  // 点击其中删除项/确认项时按来源回收到工作区卡片或内置浏览器面板。
  const origin = candidate.closest('[data-workspace-origin]')
  if (origin && typeof document !== 'undefined') {
    if (origin.getAttribute('data-workspace-origin') === 'panel') {
      return document.querySelector<HTMLElement>('[data-testid="web-work-panel"]')
    }
    return document.querySelector<HTMLElement>('[data-workspace-card]')
  }
  return null
}

function recordInteractionHost(event: Event) {
  interactionTracked = true
  lastInteractionWorkspaceHost = workspaceHostOf(event.target)
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', recordInteractionHost, true)
  document.addEventListener('click', recordInteractionHost, true)
  document.addEventListener('keydown', recordInteractionHost, true)
}

/** 取最近一次交互对应的工作区卡片;最近交互在工作区外返回 null。 */
export function workspaceHostFromLastInteraction(): Element | null {
  if (lastInteractionWorkspaceHost && lastInteractionWorkspaceHost.isConnected !== false) {
    return lastInteractionWorkspaceHost
  }
  if (interactionTracked) return null
  if (typeof document !== 'undefined') return workspaceHostOf(document.activeElement)
  return null
}
