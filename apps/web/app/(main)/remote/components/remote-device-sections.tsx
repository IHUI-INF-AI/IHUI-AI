// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { Input } from '@ihui/ui-react'
import { MonitorSmartphone, Power } from 'lucide-react'
import { AiAssistButton } from '@/components/ai/ai-assist'
import type { KnownDevice, OnlineDevice, Phase } from '../remote-shared'
import type { SetStateLike } from '../use-remote-control-handler'

export interface RemoteDeviceSectionsProps {
  showDevicePicker: boolean
  devices: OnlineDevice[]
  devicesKnown: boolean
  devicesError: boolean
  offlineKnown: KnownDevice[]
  phase: Phase
  pairCode: string
  setPairCode: SetStateLike<string>
  connect: (targetDeviceId?: string) => Promise<void>
  connectWithCode: (raw: string) => void
  wakeDevice: (k: KnownDevice) => Promise<void>
  wakeMsg: string
  wakingId: string
  tr: (key: string, values?: Record<string, string | number>) => string
}

export function RemoteDeviceSections(props: RemoteDeviceSectionsProps) {
  const {
    showDevicePicker,
    devices,
    devicesKnown,
    devicesError,
    offlineKnown,
    phase,
    pairCode,
    setPairCode,
    connect,
    connectWithCode,
    wakeDevice,
    wakeMsg,
    wakingId,
    tr,
  } = props
  return (
    <>
        {showDevicePicker && (
          <div className="flex flex-col gap-2 rounded-lg p-3">
            <span className="text-body font-medium">{tr('sameAccountDevices')}</span>
            <div className="flex flex-wrap gap-2">
              {devices.map((d) => (
                <button
                  key={d.deviceId}
                  type="button"
                  onClick={() => void connect(d.deviceId)}
                  className="font-[weight:inherit] flex min-w-[220px] items-center gap-3 rounded-md border border-line-container-strong p-3 text-left text-body transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-black/5 dark:bg-white/10">
                    <MonitorSmartphone className="h-5 w-5" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span
                        className={
                          'inline-block h-2 w-2 rounded-full ' +
                          (d.viewers > 0 ? 'bg-amber-500' : 'bg-emerald-500')
                        }
                      />
                      <span className="truncate">{d.name}</span>
                    </span>
                    <span className="font-[weight:inherit] truncate text-label text-black/60 dark:text-white/60">
                      {d.platform} · {d.width && d.height ? `${d.width}×${d.height} · ` : ''}
                      {d.viewers > 0 ? tr('beingControlled') : tr('idleAvailable')}
                      {d.connectedAt
                        ? ` · ${tr('onlineMinutes', { minutes: Math.max(1, Math.round((Date.now() - d.connectedAt) / 60000)) })}`
                        : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 远程开机：记过 MAC 又不在线的设备，借同网段在线设备发魔术包唤醒 */}
        {offlineKnown.length > 0 && (phase === 'idle' || phase === 'error') && (
          <div className="flex flex-col gap-2 rounded-lg p-3">
            <span className="text-body font-medium">{tr('offlineDevicesTitle')}</span>
            <div className="flex flex-wrap gap-2">
              {offlineKnown.map((k) => (
                <div
                  key={k.deviceId}
                  className="flex min-w-[220px] items-center gap-3 rounded-md p-3"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-black/5 dark:bg-white/10">
                    <Power className="h-5 w-5" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-medium">{k.name}</span>
                    <span className="font-[weight:inherit] truncate text-label text-black/60 dark:text-white/60">
                      MAC {k.mac}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void wakeDevice(k)}
                    disabled={wakingId === k.deviceId}
                    className="ml-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line-container-strong px-3 hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
                  >
                    <Power className="h-4 w-4" />
                    {wakingId === k.deviceId ? tr('waking') : tr('powerOn')}
                  </button>
                </div>
              ))}
            </div>
            {wakeMsg && (
              <span className="font-[weight:inherit] text-label text-black/60 dark:text-white/60">
                {wakeMsg}
              </span>
            )}
            <span className="font-[weight:inherit] text-label text-black/50 dark:text-white/50">
              {tr('wakeNeedsLan')}
            </span>
          </div>
        )}

        {!showDevicePicker && devicesKnown && (phase === 'idle' || phase === 'error') && (
          <div className="font-[weight:inherit] rounded-lg px-3 py-2 text-body text-black/60 dark:text-white/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {devicesError
                  ? tr('devicesListStale')
                  : tr('noDevicesHint')}
              </span>
              <AiAssistButton
                ctx={{
                  channel: 'list',
                  errorCode: devicesError ? 'remote.devices_unavailable' : 'remote.no_devices',
                }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span>{tr('pairCodeHint')}</span>
              <Input
                value={pairCode}
                onChange={(e) => setPairCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') connectWithCode(pairCode)
                }}
                placeholder={tr('pairCodePlaceholder')}
                maxLength={10}
                // 2026-12-09 李总真机验收缺陷：手机输入法见到「8 位」就切成数字键盘，
                // 而连接码是字母+数字（如 E82R8EVG），字母键被藏起来 ⇒ 码根本打不全。
                // 显式声明文本键盘 + 字符自动大写，输入法才给字母。
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="h-8 w-36 rounded-md border border-line-container bg-transparent px-2 font-mono tracking-widest"
              />
              <button
                type="button"
                onClick={() => connectWithCode(pairCode)}
                disabled={!/^[A-Z0-9]{6,10}$/.test(pairCode.trim().toUpperCase())}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-container-strong px-3 hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
              >
                {tr('connectWithCode')}
              </button>
            </div>
          </div>
        )}    </>
  )
}
