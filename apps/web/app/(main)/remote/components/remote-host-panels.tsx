// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { Button, Loader2 } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'
import type { HostStatus, OnlineDevice, Phase } from '../remote-shared'
import type { SetStateLike } from '../use-remote-control-handler'

export interface RemoteHostStandbyPanelProps {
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
  <div className="font-[weight:inherit] flex flex-wrap items-center gap-3 rounded-lg px-3 py-2 text-body">
    <span className="font-medium">{tr('hostStandby')}</span>
    {hostState === 'off' && (
      <button
        type="button"
        onClick={() => void hostOnline()}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-container-strong px-3 hover:bg-black/5 dark:hover:bg-white/5"
      >
        {tr('goOnline')}
      </button>
    )}
    {hostState === 'connecting' && (
      <span className="inline-flex items-center gap-1.5 text-black/60 dark:text-white/60">
        <Loader2 className="h-4 w-4 animate-spin" />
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
            {hostInfo.sessionActive ? tr('streamingStatus') : tr('standbyStatus')} · {tr('framesSent', { frames: hostInfo.framesSent, mb: (hostInfo.bytesSent / 1024 / 1024).toFixed(2) })}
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

export interface RemoteMessageBannerProps {
  message: string
  phase: Phase
  connect: (targetDeviceId?: string) => Promise<void>
  setDevices: SetStateLike<OnlineDevice[]>
  setDevicesKnown: SetStateLike<boolean>
  tr: (key: string, values?: Record<string, string | number>) => string
}

export function RemoteMessageBanner(props: RemoteMessageBannerProps) {
  const { message, phase, connect, setDevices, setDevicesKnown, tr } = props
  return (
    <>
  <div className="space-y-2">
    <div className="font-[weight:inherit] rounded-md bg-amber-50 px-3 py-2 text-body text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
      {message}
    </div>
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
    </>
  )
}
