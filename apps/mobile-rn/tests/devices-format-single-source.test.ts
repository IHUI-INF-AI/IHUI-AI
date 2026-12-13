// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { formatMmSs } from '@ihui/shared/utils/format'
import { DEVICE_TASK_STATUS_KEY } from '@ihui/rn-app/features/devices/device-task-status'

const ROOT = path.resolve(__dirname, '..')
// 两个落点各取具名常量(noUncheckedIndexedAccess 下 SCREENS[0] 是 `string | undefined`,
// 直接喂给 readFileSync 会被 typecheck 判红)。
const SHARED_DEVICES = path.resolve(ROOT, '../../packages/app/src/features/devices/DevicesScreen.tsx')
const SHELL_DEVICES = path.resolve(ROOT, 'src/screens/DevicesScreen.tsx')
const SCREENS = [SHARED_DEVICES, SHELL_DEVICES]

describe('formatMmSs', () => {
  it('常规读秒不补分钟位零、秒位补零', () => {
    expect(formatMmSs(0)).toBe('0:00')
    expect(formatMmSs(5)).toBe('0:05')
    expect(formatMmSs(65)).toBe('1:05')
    expect(formatMmSs(600)).toBe('10:00')
  })

  it('超过一小时不折回,分钟位照常进位', () => {
    expect(formatMmSs(3725)).toBe('62:05')
  })

  it('非法值(负数 / NaN)钳到 0:00,不把负号印到界面', () => {
    expect(formatMmSs(-1)).toBe('0:00')
    expect(formatMmSs(Number.NaN)).toBe('0:00')
    expect(formatMmSs(Number.POSITIVE_INFINITY)).toBe('0:00')
  })

  it('小数向下取整(倒计时只少不多)', () => {
    expect(formatMmSs(59.9)).toBe('0:59')
  })
})

describe('DEVICE_TASK_STATUS_KEY', () => {
  it('六种任务状态全覆盖,值落在 devices.status.* 词条上', () => {
    expect(DEVICE_TASK_STATUS_KEY).toEqual({
      queued: 'devices.statusQueued',
      claimed: 'devices.statusClaimed',
      running: 'devices.statusRunning',
      completed: 'devices.statusCompleted',
      failed: 'devices.statusFailed',
      expired: 'devices.statusExpired',
    })
  })

  it('值都以 devices.status 前缀起头(两屏共用同一套词条命名空间)', () => {
    for (const key of Object.values(DEVICE_TASK_STATUS_KEY)) {
      expect(key.startsWith('devices.status')).toBe(true)
    }
  })
})

describe('两版 DevicesScreen 不得再各养一份', () => {
  it.each(SCREENS)('%s 不自定义 mmss / TASK_STATUS_KEY / fmt 别名', (file) => {
    const src = fs.readFileSync(file, 'utf8')
    expect(src).not.toContain('function mmss(')
    expect(src).not.toContain('const TASK_STATUS_KEY')
    expect(src).not.toMatch(/const fmt = \(iso/)
  })

  // 2026-12-13 端内屏已收成"宿主壳 + 共享屏"(@ihui/rn-app/features/devices/DevicesScreen),
  // 渲染/取数/配对码全在共享屏 ⇒ "反向消费"断言不能再挂在壳上,否则删掉的 916 行实现
  // 反倒被当成必须存在的证据。分层钉:共享屏消费共享实现,壳只做宿主注入。
  it('共享屏消费共享实现,端内壳只做宿主注入', () => {
    const shared = fs.readFileSync(SHARED_DEVICES, 'utf8')
    expect(shared).toContain('formatMmSs(')
    expect(shared).toContain('DEVICE_TASK_STATUS_KEY')
    const shell = fs.readFileSync(SHELL_DEVICES, 'utf8')
    expect(shell, '端内壳没委托共享屏').toContain(
      "from '@ihui/rn-app/features/devices/DevicesScreen'",
    )
    expect(shell, '端内壳又在自己实现格式化').not.toContain('formatMmSs(')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
