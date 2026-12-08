// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTauriIpcReady } from '@/hooks/use-desktop'

/**
 * 停靠浏览器“打开请求”的常驻接收器(2026-12-03)。
 *
 * 之前监听写在 WebWorkPanel 内部:面板关闭时该组件被 dynamic(ssr:false) 懒加载,
 * 冷启动首屏可能根本不在 DOM 里,原生 `embedded_browser_dock_new_tab` 发出的
 * `embedded-browser://dock-open-request` 无人接收 ⇒ AI 打开了浏览器,工作区却不展开。
 *
 * 本组件挂在 GlobalShell 常驻位置,只用动态 import 拉 store / 桥,不把工作面板
 * 整条重依赖链塞回首屏;事件到达时再按需加载并复用唯一 openPanel 入口。
 */
export function DockOpenBridge(): null {
  const desktop = useTauriIpcReady()

  React.useEffect(() => {
    if (!desktop) return
    let alive = true
    let off: (() => void) | null = null
    void (async () => {
      try {
        const { onDockedBrowserOpenRequest, getDockedBrowserTabs } = await import(
          '@/lib/tauri-bridge'
        )
        off = await onDockedBrowserOpenRequest(async (url) => {
          if (!alive) return
          const { useWorkPanelStore } = await import('@/stores/work-panel')
          const store = useWorkPanelStore.getState()
          if (url && /^https?:\/\//i.test(url)) store.openPanel({ url, source: 'ai-tool' })
          else store.openPanel()
        })
        // 事件投递面没有队列：若 AI 在建好原生标签后、本监听注册前就发了请求，
        // 事件已经丢了。这里在挂载后主动读一次原生标签，把“已经开着的浏览器”
        // 补成工作区 Tab；只在挂载时补一次，用户之后手动关面板不会被反复弹开。
        const { useWorkPanelStore } = await import('@/stores/work-panel')
        for (let i = 0; i < 20 && alive; i++) {
          const tabs = await getDockedBrowserTabs()
          if (!alive) return
          if (tabs.length > 0) {
            const first = tabs[0]
            if (!first) break
            if (!useWorkPanelStore.getState().open) {
              useWorkPanelStore.getState().openPanel({ url: first.url, source: 'ai-tool' })
            }
            break
          }
          await new Promise((r) => setTimeout(r, 500))
        }
      } catch (e) {
        console.warn('[dock-open-bridge] listen failed:', e)
      }
    })()
    return () => {
      alive = false
      off?.()
    }
  }, [desktop])

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
