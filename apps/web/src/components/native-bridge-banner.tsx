// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * L07 首屏提示条（2026-12-08 重做，面向最终用户）。
 *
 * 事故立因：旧版把 `native 1.28.5 / web 协议 1 / missing=remote_transport_*` 这类
 * 内部诊断直接 fixed 在 top:0、z-index 9999，既遮挡窗口按钮，又把命令名和协议号
 * 甩给普通用户；而它本该只回答一件事——「现在哪些功能能用、什么时候恢复」。
 *
 * 现在：只在 Tauri 运行时执行；技术细节只进 console（壳侧日志同源），界面只说人话。
 * 缺个别命令 = 降级（其余桌面能力照常），不再把整条桌面入口判死。
 */

import { useEffect, useState } from 'react'
import { isLocalWebDevOrigin, isTauriRuntime } from '../lib/api-base-url'
import { runNativeBridgeHandshake } from '../lib/native-bridge-handshake'
import {
  setNativeBridgeAvailability,
  setNativeBridgeFeaturesEnabled,
} from '../lib/native-bridge-state'

type BridgeUiState = 'ok' | 'degraded' | 'unavailable' | null

export function NativeBridgeBanner() {
  const [state, setState] = useState<BridgeUiState>(null)
  const [dismissed, setDismissed] = useState(false)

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

  if (state === null || state === 'ok' || dismissed) return null

  const message =
    state === 'degraded'
      ? '桌面端部分功能正在准备中，更新完成后自动可用。'
      : '桌面端功能暂时不可用，请重启桌面端后再试。'

  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        // 右侧留给原生窗控（最小化/最大化/关闭），历史事故：不避让会重叠。
        padding: '6px 136px 6px 12px',
        background: 'var(--color-muted, #f5f5f5)',
        color: 'var(--color-muted-foreground, #525252)',
        fontSize: 'var(--text-body-sm)',
        lineHeight: 1.4,
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>{message}</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        style={{
          flexShrink: 0,
          padding: '2px 8px',
          borderRadius: 6,
          border: 'none',
          background: 'transparent',
          color: 'inherit',
          cursor: 'pointer',
          font: 'inherit',
        }}
      >
        知道了
      </button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
