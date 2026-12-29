// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button, Loading } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'
import type { HostStatus, OnlineDevice, Phase } from '../remote-shared'
import type { SetStateLike } from '../use-remote-control-handler'

interface RemoteHostStandbyPanelProps {
  hostState: 'off' | 'connecting' | 'online'
  hostInfo: HostStatus | null
  hostOnline: (silent?: boolean) => Promise<void>
  hostOffline: () => Promise<void>
  tr: (key: string, values?: Record<string, string | number>) => string
}

export function RemoteHostStandbyPanel(props: RemoteHostStandbyPanelProps) {
  const { hostState, hostInfo, hostOnline, hostOffline, tr } = props
  return (
    <>
      <div className="font-[weight:inherit] flex flex-wrap items-center gap-3 rounded-xl px-3 py-2 text-body">
        <span className="font-medium">{tr('hostStandby')}</span>
        {hostState === 'off' && (
          <Button
            size="sm"
            variant="bare"
            type="button"
            onClick={() => void hostOnline()}
            className="inline-flex items-center gap-1.5 rounded-md border border-line-container-strong px-3 text-[length:inherit] hover:bg-black/5 dark:hover:bg-white/5"
          >
            {tr('goOnline')}
          </Button>
        )}
        {hostState === 'connecting' && (
          <span className="inline-flex items-center gap-1.5 text-black/60 dark:text-white/60">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {tr('goingOnline')}
          </span>
        )}
        {hostState === 'online' && (
          <>
            <Button
              variant="outline"
              type="button"
              onClick={hostOffline}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-container-strong px-3 hover:bg-black/5 dark:hover:bg-white/5"
              size="sm"
            >
              {tr('goOffline')}
            </Button>
            <span className="text-emerald-600 dark:text-emerald-400">{tr('connectedStatus')}</span>
            {hostInfo && (
              <span className="tabular-nums text-black/60 dark:text-white/60">
                {hostInfo.sessionActive ? tr('streamingStatus') : tr('standbyStatus')} ·{' '}
                {tr('framesSent', {
                  frames: hostInfo.framesSent,
                  mb: (hostInfo.bytesSent / 1024 / 1024).toFixed(2),
                })}
              </span>
            )}
          </>
        )}
        {hostInfo?.lastError && (
          <span className="text-amber-600 dark:text-amber-300">{hostInfo.lastError}</span>
        )}
      </div>
    </>
  )
}

interface RemoteMessageBannerProps {
  message: string
  phase: Phase
  connect: (targetDeviceId?: string) => Promise<void>
  setDevices: SetStateLike<OnlineDevice[]>
  setDevicesKnown: SetStateLike<boolean>
  tr: (key: string, values?: Record<string, string | number>) => string
  /** 手机横屏沉浸态：提示悬浮在画面上方，不占布局、不挤动画面 */
  floating?: boolean
}

export function RemoteMessageBanner(props: RemoteMessageBannerProps) {
  const { message, phase, connect, setDevices, setDevicesKnown, tr, floating } = props
  // 无消息时不渲染空容器：空 div 仍带 bg-amber-50 + py-2，横屏沉浸模式下会在
  // 画面顶部露出一条空白黄色横条并把视频整体往下挤。
  if (!message && phase !== 'error') return null
  const messageNode = message ? (
    floating && phase !== 'error' ? (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none absolute left-1/2 top-3 z-[75] max-w-[min(78vw,calc(100%-1rem))] -translate-x-1/2 truncate rounded-xl bg-[#171b24] px-3.5 py-1.5 text-center text-label font-medium text-white shadow-elevation-xl ring-1 ring-line-inverse dark:ring-line-container-strong"
      >
        {message}
      </div>
    ) : (
      <div className="font-[weight:inherit] rounded-md bg-amber-50 px-3 py-2 text-body text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
        {message}
      </div>
    )
  ) : null
  // 沉浸态只有悬浮提示，不生成占位容器，画面保持铺满
  if (floating && phase !== 'error') return messageNode
  return (
    <div className="space-y-2">
      {messageNode}
      {phase === 'error' && (
        <AiDiagnosisCard
          ctx={{ channel: 'generic', errorCode: 'remote.connect_failed', errorText: message }}
          plan={{
            id: 'remote-reconnect',
            title: tr('reconnectDeviceTitle'),
            steps: [
              {
                id: 'refresh-devices',
                label: tr('refreshDevicesLabel'),
                kind: 'read',
                run: async () => {
                  const res = await fetchApi<OnlineDevice[]>('/remote/devices')
                  if (!res.success) throw new Error(res.error || tr('refreshDevicesFail'))
                  setDevices(Array.isArray(res.data) ? res.data : [])
                  setDevicesKnown(true)
                },
              },
              { id: 'reconnect', label: tr('reconnectLabel'), kind: 'write', run: () => connect() },
            ],
          }}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
