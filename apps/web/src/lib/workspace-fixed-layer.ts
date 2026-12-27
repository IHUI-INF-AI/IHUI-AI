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
