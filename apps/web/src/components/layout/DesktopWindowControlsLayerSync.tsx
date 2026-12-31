// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { subscribeModalDim } from '@/lib/modal-overlay-watcher'
import { setCaptionButtonsSuppressed } from '@/lib/tauri-bridge'

/**
 * 桌面端原生窗口三键的层级同步(2026-12-31 立,李总实报"右上角三个按钮不分层级,
 * 任何界面都高亮最前显示")。
 *
 * 桌面壳用独立 WS_EX_LAYERED 分层窗自绘右上角三键,天然压在网页所有层之上;
 * 网页侧 `modal-overlay-watcher` 已能实时判出「全视口模态遮罩正在显示」(HTML 兜底按钮
 * 靠 data-window-controls-dim 等效压暗),但原生三键不认这条状态就一直亮在遮罩最前。
 * 这里做单一真相源桥接:modalDim.active 一翻转就通知壳整窗收起/恢复原生三键,让三键
 * 与页面内容同层(遮罩关闭后立刻恢复)。判据复用既有 modal-overlay-watcher,不另造。
 */
export function DesktopWindowControlsLayerSync(): null {
  React.useEffect(() => {
    let last: boolean | null = null
    const apply = (active: boolean): void => {
      if (last === active) return
      last = active
      void setCaptionButtonsSuppressed(active)
    }
    // 首帧先归零:页面重载后清掉上一轮可能残留的 suppress 态,随后由订阅同步现值。
    apply(false)
    const unsubscribe = subscribeModalDim((state) => apply(state.active))
    return () => {
      unsubscribe()
      void setCaptionButtonsSuppressed(false)
    }
  }, [])
  return null
}
