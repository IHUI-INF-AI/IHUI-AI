// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import { Input, Button } from '@ihui/ui-react'
import { Lock, MonitorSmartphone, Moon, Power, RefreshCw, RotateCcw, X, Zap } from 'lucide-react'
import {
  remotePowerConfirmPhrase,
  type RemotePowerAction,
  type RemotePowerDeviceView,
  type RemotePowerState,
} from '@ihui/shared/constants/remote-power'
import { AiAssistButton } from '@/components/ai/ai-assist'
import * as React from 'react'
import type { KnownDevice, OnlineDevice, Phase } from '../remote-shared'
import type { SetStateLike } from '../use-remote-control-handler'

interface RemoteDeviceSectionsProps {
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
  powerMsg: string
  powerBusyId: string
  cancellingId: string
  submitPower: (deviceId: string, action: RemotePowerAction, delaySec: number) => Promise<boolean>
  cancelPower: (deviceId: string, requestId: string) => Promise<void>
  tr: (key: string, values?: Record<string, string | number>) => string
}

const POWER_ACTION_KEYS: Record<RemotePowerAction, string> = {
  lock: 'powerActionLock',
  sleep: 'powerActionSleep',
  hibernate: 'powerActionHibernate',
  shutdown: 'powerActionShutdown',
  reboot: 'powerActionReboot',
}

const POWER_ACTION_DESC_KEYS: Record<RemotePowerAction, string> = {
  lock: 'powerDescLock',
  sleep: 'powerDescSleep',
  hibernate: 'powerDescHibernate',
  shutdown: 'powerDescShutdown',
  reboot: 'powerDescReboot',
}

const POWER_STATE_KEYS: Record<RemotePowerState, string> = {
  online: 'powerStateOnline',
  power_pending: 'powerStatePowerPending',
  power_countdown: 'powerStatePowerCountdown',
  shutting_down: 'powerStateShuttingDown',
  rebooting: 'powerStateRebooting',
  sleeping: 'powerStateSleeping',
  waking: 'powerStateWaking',
  offline: 'powerStateOffline',
  wake_failed: 'powerStateWakeFailed',
}

const POWER_ACTIONS: RemotePowerAction[] = ['lock', 'sleep', 'hibernate', 'shutdown', 'reboot']

function actionIcon(action: RemotePowerAction) {
  const cls = 'h-3.5 w-3.5'
  if (action === 'lock') return <Lock className={cls} />
  if (action === 'sleep' || action === 'hibernate') return <Moon className={cls} />
  if (action === 'reboot') return <RotateCcw className={cls} />
  return <Power className={cls} />
}

function formatLastSeen(value: number | null, tr: RemoteDeviceSectionsProps['tr']): string {
  if (!value) return tr('powerNeverSeen')
  try {
    return tr('powerLastSeen', { time: new Date(value).toLocaleString('zh-CN', { hour12: false }) })
  } catch {
    return tr('powerNeverSeen')
  }
}

function wakeBlockedReason(
  device: RemotePowerDeviceView,
  tr: RemoteDeviceSectionsProps['tr'],
): string {
  const caps = device.powerCapabilities
  if (!caps || caps.powerMode === 'off' || !caps.wol.supported) return tr('wakeUnsupported')
  if (!device.supportsWake || !device.mac) return tr('wakeNoMac')
  if (!device.wakeRelayAvailable) {
    return device.wakeUnavailableReason === 'no_relay' ? tr('wakeNoRelay') : tr('wakeUnavailable')
  }
  return ''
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
    powerMsg,
    powerBusyId,
    cancellingId,
    submitPower,
    cancelPower,
    tr,
  } = props

  const [confirm, setConfirm] = React.useState<{
    deviceId: string
    action: RemotePowerAction
  } | null>(null)
  const [phraseInput, setPhraseInput] = React.useState('')
  const [delayText, setDelayText] = React.useState('15')
  const [nowMs, setNowMs] = React.useState(() => Date.now())
  const hasActiveCountdown = devices.some((d) => Boolean(d.activePowerRequest))
  React.useEffect(() => {
    if (!hasActiveCountdown) return
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [hasActiveCountdown])

  const confirmDevice = confirm ? devices.find((d) => d.deviceId === confirm.deviceId) : undefined
  const confirmPhrase = confirm ? remotePowerConfirmPhrase(confirm.action) : ''
  const delayValue = Math.max(5, Math.min(120, Math.round(Number(delayText) || 15)))
  const phraseMatched = Boolean(confirm) && phraseInput.trim() === confirmPhrase

  const openConfirm = (deviceId: string, action: RemotePowerAction) => {
    setConfirm({ deviceId, action })
    setPhraseInput('')
    setDelayText(action === 'lock' ? '0' : '15')
  }
  const closeConfirm = () => {
    setConfirm(null)
    setPhraseInput('')
  }
  const onConfirmPower = async () => {
    if (!confirm || !phraseMatched || powerBusyId) return
    const ok = await submitPower(confirm.deviceId, confirm.action, delayValue)
    if (ok) closeConfirm()
  }

  return (
    <>
      {showDevicePicker && (
        <div className="flex flex-col gap-2 rounded-lg p-3">
          <span className="text-body font-medium">{tr('sameAccountDevices')}</span>
          <div className="flex flex-wrap gap-2">
            {devices.map((d) => {
              const actions =
                d.powerCapabilities?.actions?.filter((a) => POWER_ACTIONS.includes(a)) ?? []
              const active = d.activePowerRequest
              const remaining = active
                ? Math.max(0, Math.ceil((active.expiresAt - nowMs) / 1000))
                : 0
              const powerOff = !d.powerCapabilities || d.powerCapabilities.powerMode === 'off'
              const busy = powerBusyId === d.deviceId
              return (
                <div
                  key={d.deviceId}
                  className="flex min-w-[240px] flex-col gap-1 rounded-md border border-line-container-strong p-1.5"
                >
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => void connect(d.deviceId)}
                    className="font-[weight:inherit] flex w-full items-center gap-3 rounded-md p-2 text-left text-body transition-colors hover:bg-black/5 dark:hover:bg-white/5"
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
                  </Button>

                  <div className="flex flex-wrap items-center gap-1 px-1 pb-1">
                    {powerOff ? (
                      <span className="font-[weight:inherit] text-label text-black/55 dark:text-white/55">
                        {tr('powerUnavailable')}
                      </span>
                    ) : (
                      actions.map((action) => (
                        <Button
                          key={action}
                          size="sm"
                          variant="bare"
                          type="button"
                          disabled={busy || Boolean(active)}
                          onClick={() => openConfirm(d.deviceId, action)}
                          className="inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-0.5 text-label text-[length:inherit] hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
                        >
                          {actionIcon(action)}
                          {tr(POWER_ACTION_KEYS[action])}
                        </Button>
                      ))
                    )}
                    {d.powerState !== 'online' && (
                      <span className="font-[weight:inherit] text-label text-black/55 dark:text-white/55">
                        {tr(POWER_STATE_KEYS[d.powerState] || 'powerStateOnline')}
                      </span>
                    )}
                  </div>

                  {active && active.cancellable && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-black/5 px-2 py-1.5 text-label dark:bg-white/10">
                      <span className="font-[weight:inherit]">
                        {tr('powerCountdown', {
                          seconds: remaining,
                          action: tr(POWER_ACTION_KEYS[active.action]),
                        })}
                      </span>
                      <Button
                        size="sm"
                        variant="bare"
                        type="button"
                        disabled={cancellingId === active.requestId}
                        onClick={() => void cancelPower(d.deviceId, active.requestId)}
                        className="inline-flex items-center gap-1 rounded-md border border-line-container-strong px-2 py-0.5 text-label text-[length:inherit] hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
                      >
                        <X className="h-3.5 w-3.5" />
                        {cancellingId === active.requestId
                          ? tr('powerCancelling')
                          : tr('powerCancel')}
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {confirm && confirmDevice && (
            <div className="mt-1 flex flex-col gap-2 rounded-md border border-line-container-strong p-3">
              <span className="text-body font-medium">
                {tr('powerConfirmTitle', {
                  name: confirmDevice.name,
                  action: tr(POWER_ACTION_KEYS[confirm.action]),
                })}
              </span>
              <span className="font-[weight:inherit] text-label text-black/65 dark:text-white/65">
                {tr(POWER_ACTION_DESC_KEYS[confirm.action])}
              </span>
              {confirm.action !== 'lock' && (
                <label className="flex items-center gap-2 text-label">
                  <span className="font-[weight:inherit]">{tr('powerDelayLabel')}</span>
                  <Input
                    type="number"
                    min={5}
                    max={120}
                    value={delayText}
                    onChange={(e) => setDelayText(e.target.value)}
                    className="h-8 w-20 rounded-md border border-line-container bg-transparent px-2 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                  <span className="font-[weight:inherit] text-black/55 dark:text-white/55">
                    {tr('powerDelayHint')}
                  </span>
                </label>
              )}
              <label className="flex flex-col gap-1 text-label">
                <span className="font-[weight:inherit]">
                  {tr('powerPhraseHint', { phrase: confirmPhrase })}
                </span>
                <Input
                  value={phraseInput}
                  onChange={(e) => setPhraseInput(e.target.value)}
                  placeholder={confirmPhrase}
                  autoComplete="off"
                  className="h-8 w-44 rounded-md border border-line-container bg-transparent px-2 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="bare"
                  type="button"
                  disabled={!phraseMatched || Boolean(powerBusyId)}
                  onClick={() => void onConfirmPower()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line-container-strong px-3 py-1 text-label text-[length:inherit] hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
                >
                  <Zap className="h-3.5 w-3.5" />
                  {powerBusyId
                    ? tr('powerBusy')
                    : tr('powerConfirmButton', { action: tr(POWER_ACTION_KEYS[confirm.action]) })}
                </Button>
                <Button
                  size="sm"
                  variant="bare"
                  type="button"
                  disabled={Boolean(powerBusyId)}
                  onClick={closeConfirm}
                  className="inline-flex items-center gap-1 rounded-md px-3 py-1 text-label text-[length:inherit] hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
                >
                  {tr('powerConfirmCancel')}
                </Button>
              </div>
            </div>
          )}

          {powerMsg && (
            <span
              className="font-[weight:inherit] text-label text-black/65 dark:text-white/65"
              role="status"
            >
              {powerMsg}
            </span>
          )}
        </div>
      )}
      {/* 远程开机：服务端已知离线设备，由同局域网在线被控端代发魔术包。 */}
      {offlineKnown.length > 0 && (phase === 'idle' || phase === 'error') && (
        <div className="flex flex-col gap-2 rounded-lg p-3">
          <span className="text-body font-medium">{tr('offlineDevicesTitle')}</span>
          <div className="flex flex-wrap gap-2">
            {offlineKnown.map((k) => {
              const blocked = wakeBlockedReason(k, tr)
              const wakings = wakingId === k.deviceId
              return (
                <div key={k.deviceId} className="flex min-w-[240px] flex-col gap-1 rounded-md p-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-black/5 dark:bg-white/10">
                      <Power className="h-5 w-5" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate font-medium">{k.name}</span>
                      <span className="font-[weight:inherit] truncate text-label text-black/60 dark:text-white/60">
                        {k.mac ? `MAC ${k.mac}` : tr('wakeNoMacShort')} ·{' '}
                        {formatLastSeen(k.lastSeenAt, tr)}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="bare"
                      type="button"
                      onClick={() => void wakeDevice(k)}
                      disabled={Boolean(blocked) || wakings}
                      className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line-container-strong px-3 text-[length:inherit] hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
                    >
                      {wakings ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <Power className="h-4 w-4" />
                      )}
                      {wakings ? tr('waking') : tr('powerOn')}
                    </Button>
                  </div>
                  {blocked && (
                    <span className="font-[weight:inherit] pl-[calc(var(--spacing-5xl)_+_var(--spacing-xs))] text-label text-black/55 dark:text-white/55">
                      {blocked}
                    </span>
                  )}
                </div>
              )
            })}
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
            <span>{devicesError ? tr('devicesListStale') : tr('noDevicesHint')}</span>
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
              className="h-8 w-36 rounded-md border border-line-container bg-transparent px-2 font-mono tracking-widest focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            />
            <Button
              size="sm"
              variant="bare"
              type="button"
              onClick={() => connectWithCode(pairCode)}
              disabled={!/^[A-Z0-9]{6,10}$/.test(pairCode.trim().toUpperCase())}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-container-strong px-3 text-[length:inherit] hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
            >
              {tr('connectWithCode')}
            </Button>
          </div>
        </div>
      )}{' '}
    </>
  )
}
