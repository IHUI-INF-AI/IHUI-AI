// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * L07 桌面桥握手（2026-12-10 改为「静默降级 + 按功能禁用」）。
 *
 * 历史：旧版在每次桌面端启动/刷新时都弹一条「桌面端部分功能正在准备中…」。
 * 实测同一晚刷新 7 次就留痕 7 条——它回答的是"壳比网页旧"这个环境事实，
 * 不是用户当下做错了什么，也不是可恢复的故障；每次启动重复播报只会制造噪声。
 *
 * 现口径：
 * - 握手结果只写 `native-bridge-state`，缺哪条命令就只禁用对应入口（单点降级）；
 * - 技术细节只进 console 与壳日志，界面不再主动弹提示；
 * - 用户真的点到不可用入口时，由该入口自己的禁用态/说明回答，不再全局喊话。
 *
 * dev 壳(本机 8801)不握手，避免首屏误报。
 */

import { useEffect } from 'react'
import { isLocalWebDevOrigin, isTauriRuntime } from '../lib/api-base-url'
import { runNativeBridgeHandshake } from '../lib/native-bridge-handshake'
import {
  setNativeBridgeAvailability,
  setNativeBridgeFeaturesEnabled,
} from '../lib/native-bridge-state'

export function NativeBridgeBanner() {
  useEffect(() => {
    if (!isTauriRuntime()) return
    // dev 壳(窗口由本机 8801 承载)按设计不在桌面端 remote ACL 里,握手必失败;
    // 这不是"壳过期",跳过握手并保持桌面入口禁用,避免首屏误报。
    if (isLocalWebDevOrigin()) {
      setNativeBridgeFeaturesEnabled(false)
      return
    }
    let alive = true
    void (async () => {
      const { invoke } = await import('@tauri-apps/api/core')
      const handshake = await runNativeBridgeHandshake((command) => invoke(command))
      if (!alive) return
      setNativeBridgeFeaturesEnabled(handshake.ok)
      setNativeBridgeAvailability(handshake.available ?? [])
      if (handshake.ok && !handshake.degraded) return
      // 技术细节留给控制台与壳日志，不渲染给用户。
      console.warn('[desktop-bridge] 能力降级', {
        reason: handshake.reason,
        nativeVersion: handshake.nativeVersion,
        missing: handshake.missing,
        detail: handshake.detail,
      })
    })()
    return () => {
      alive = false
    }
  }, [])

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
