// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type * as React from 'react'
import type { MonitorInfo, Phase, QualityKey, RemoteStats, TouchMode } from '../remote-shared'
import type { TransferProgress } from './remote-session-panel'

export type DockTab = 'control' | 'view' | 'tools' | 'link'

export interface RemoteFloatingPanelProps {
  visible: boolean
  panelOpen: boolean
  onPanelOpenChange: (open: boolean) => void
  phase: Phase
  link: 'relay' | 'trying' | 'p2p'
  stats: RemoteStats
  touchMode: TouchMode
  onTouchModeChange: (mode: TouchMode) => void
  zoom: number
  onZoomChange: (zoom: number) => void
  onResetView: () => void
  keyboardOpen: boolean
  onToggleKeyboard: () => void
  fullscreen: boolean
  onToggleFullscreen: () => void
  onSendCombo: (code: string) => void
  onSendKey: (code: string) => void
  cssRotate: boolean
  onToggleRotate: () => void
  privacyOn: boolean
  onTogglePrivacy: () => void
  quality: QualityKey
  onApplyQuality: (key: QualityKey) => void
  clipboardOn: boolean
  onToggleClipboard: () => void
  audioOn: boolean
  onToggleAudio: () => void
  padPanel: boolean
  onTogglePad: () => void
  termOpen: boolean
  onToggleTerm: () => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  miniOn: boolean
  onToggleMini: () => void
  downloadPath: string
  onDownloadPathChange: (value: string) => void
  onDownloadFile: () => void
  monitors: MonitorInfo[]
  monitor: number
  onApplyMonitor: (index: number) => void
  transfer: TransferProgress | null
  latency: number | null
  onPushClipboard: () => void
  onDisconnect: () => void
  /** 退出整个远控页面（移动端 WebView 走原生返回桥，普通浏览器退回上一页）；菜单常驻入口「退出远控」 */
  onExitRemote: () => void
}

export type MobileTabProps = RemoteFloatingPanelProps & { flashHint: (text: string) => void }
