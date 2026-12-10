// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * L07 首屏提示（2026-12-10 改为项目统一弹窗）。
 *
 * 历史：旧版把提示做成 fixed 在 top:0 的横幅，被窗口自身布局裁掉半截、还压住
 * 顶部工具条。项目里所有用户提示统一走 `@/components/common` 的 toast（sonner，
 * top-center、4s 自动消失、可关闭），这里不再自绘 DOM，只做“握手结果 → toast”。
 *
 * 状态语义保持：只回答「现在哪些功能能用、什么时候恢复」；技术细节只进 console
 * 与壳日志，界面只说人话。dev 壳(本机 8801)不握手，避免首屏误报。
 */

import { useEffect, useState } from 'react'
import { toast } from '@/components/common'
import { isLocalWebDevOrigin, isTauriRuntime } from '../lib/api-base-url'
import { runNativeBridgeHandshake } from '../lib/native-bridge-handshake'
import {
  setNativeBridgeAvailability,
  setNativeBridgeFeaturesEnabled,
} from '../lib/native-bridge-state'

type BridgeUiState = 'ok' | 'degraded' | 'unavailable' | null

export function NativeBridgeBanner() {
  const [state, setState] = useState<BridgeUiState>(null)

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
      if (handshake.ok && !handshake.degraded) {
        setState('ok')
        return
      }
      // 技术细节留给控制台与壳日志，不渲染给用户。
      console.warn('[desktop-bridge] 能力降级', {
        reason: handshake.reason,
        nativeVersion: handshake.nativeVersion,
        missing: handshake.missing,
        detail: handshake.detail,
      })
      setState(handshake.ok ? 'degraded' : 'unavailable')
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (state === 'degraded') {
      toast.warning('桌面端部分功能正在准备中，更新完成后自动可用。', {
        description: '其余功能不受影响，可以正常使用。',
      })
    } else if (state === 'unavailable') {
      toast.error('桌面端功能暂时不可用，请重启桌面端后再试。')
    }
  }, [state])

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
