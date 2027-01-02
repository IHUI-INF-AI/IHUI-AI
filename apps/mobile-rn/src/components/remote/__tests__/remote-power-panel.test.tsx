import type { ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TextInput } from 'react-native'
import type { RemotePowerDeviceView } from '@ihui/shared/constants/remote-power'

vi.mock('../../common/AppModal', () => ({
  AppModal: ({ children }: { children?: ReactNode }) => <>{children}</>,
}))

vi.mock('@ihui/rn-app', () => ({
  TextField: (props: Record<string, unknown>) => (
    <TextInput
      accessibilityLabel={props.accessibilityLabel as string}
      value={props.value as string}
      onChangeText={props.onChangeText as (value: string) => void}
      editable={props.editable as boolean}
      onFocus={() => undefined}
    />
  ),
}))

vi.mock('@ihui/ui-native', () => ({
  Button: ({
    children,
    onPress,
    disabled,
    accessibilityLabel,
  }: {
    children?: ReactNode
    onPress?: () => void
    disabled?: boolean
    accessibilityLabel?: string
  }) => (
    <button
      type="button"
      disabled={disabled}
      aria-label={accessibilityLabel}
      onClick={disabled ? undefined : onPress}
    >
      {children}
    </button>
  ),
}))

import { RemotePowerConfirmDialog, RemotePowerControls } from '../RemotePowerPanel'

function makeDevice(overrides: Partial<RemotePowerDeviceView> = {}): RemotePowerDeviceView {
  return {
    deviceId: 'dev-1',
    name: '办公室电脑',
    platform: 'windows',
    width: 1920,
    height: 1080,
    connectedAt: 1000,
    viewers: 0,
    mac: null,
    broadcast: null,
    online: true,
    powerState: 'online',
    powerCapabilities: {
      actions: ['lock', 'sleep', 'shutdown', 'reboot'],
      cancellable: true,
      sleepAvailable: true,
      hibernationEnabled: false,
      sessionState: 'logged_in',
      powerMode: 'simulate',
      wol: {
        supported: false,
        mac: null,
        broadcast: null,
        ipv4: null,
        adapter: null,
        relayEligible: false,
      },
      probedAt: 1000,
    },
    supportsWake: false,
    wakeRelayAvailable: false,
    wakeUnavailableReason: null,
    lastSeenAt: null,
    lastPowerAction: null,
    lastPowerErrorCode: null,
    lastPowerFinishedAt: null,
    activePowerRequest: null,
    ...overrides,
  }
}

describe('RemotePowerControls', () => {
  it('默认关闭能力时只提示未开启，不展示动作按钮', () => {
    render(
      <RemotePowerControls
        device={makeDevice({
          powerCapabilities: {
            actions: [],
            cancellable: false,
            sleepAvailable: true,
            hibernationEnabled: false,
            sessionState: 'logged_in',
            powerMode: 'off',
            wol: {
              supported: false,
              mac: null,
              broadcast: null,
              ipv4: null,
              adapter: null,
              relayEligible: false,
            },
            probedAt: 1000,
          },
        })}
        busy={false}
        cancelling={false}
        onAction={() => {}}
        onCancel={() => {}}
      />,
    )
    expect(screen.getByText('未开启远程电源能力')).toBeTruthy()
    expect(screen.queryByText('关机')).toBeNull()
  })

  it('在线设备展示动作按钮并上抛动作，倒计时中可取消', () => {
    const onAction = vi.fn()
    const onCancel = vi.fn()
    const active = {
      requestId: 'req-1',
      action: 'shutdown' as const,
      state: 'power_countdown' as const,
      delaySec: 15,
      expiresAt: Date.now() + 15000,
      issuedAt: Date.now(),
      cancellable: true,
    }
    const { rerender } = render(
      <RemotePowerControls
        device={makeDevice()}
        busy={false}
        cancelling={false}
        onAction={onAction}
        onCancel={onCancel}
      />,
    )
    fireEvent.click(screen.getByText('关机'))
    expect(onAction).toHaveBeenCalledWith('shutdown')

    rerender(
      <RemotePowerControls
        device={makeDevice({ activePowerRequest: active, powerState: 'power_countdown' })}
        busy={false}
        cancelling={false}
        onAction={onAction}
        onCancel={onCancel}
      />,
    )
    fireEvent.click(screen.getByText('取消操作'))
    expect(onCancel).toHaveBeenCalledWith('req-1')
  })
})

describe('RemotePowerConfirmDialog', () => {
  it('必须输入完整确认短语才可提交，非锁定动作默认延时 15 秒', () => {
    const onSubmit = vi.fn()
    render(
      <RemotePowerConfirmDialog
        visible
        deviceName="办公室电脑"
        deviceId="dev-1"
        action="shutdown"
        colorScheme="light"
        busy={false}
        errorMsg=""
        onClose={() => {}}
        onSubmit={onSubmit}
      />,
    )
    const confirm = screen.getByText('确认关机') as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('确认短语'), { target: { value: '确认关机' } })
    expect(confirm.disabled).toBe(false)
    fireEvent.click(confirm)
    expect(onSubmit).toHaveBeenCalledWith(15)
  })

  it('锁定动作不展示延时输入，输入短语后提交 0 秒', () => {
    const onSubmit = vi.fn()
    render(
      <RemotePowerConfirmDialog
        visible
        deviceName="办公室电脑"
        deviceId="dev-1"
        action="lock"
        colorScheme="light"
        busy={false}
        errorMsg=""
        onClose={() => {}}
        onSubmit={onSubmit}
      />,
    )
    expect(screen.queryByLabelText('延时秒数')).toBeNull()
    fireEvent.change(screen.getByLabelText('确认短语'), { target: { value: '确认锁定' } })
    fireEvent.click(screen.getByText('确认锁定'))
    expect(onSubmit).toHaveBeenCalledWith(0)
  })
})
