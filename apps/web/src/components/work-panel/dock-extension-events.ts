// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

export const DOCK_EXTENSIONS_CHANGED_EVENT = 'ihui-dock-extensions-changed'

/** 扩展安装、启停或移除后通知停靠浏览器工具栏刷新图标。 */
export function notifyDockExtensionsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DOCK_EXTENSIONS_CHANGED_EVENT))
  }
}