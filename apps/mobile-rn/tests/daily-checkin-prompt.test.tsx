// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const fetchApiMock = vi.fn()
const getItemMock = vi.fn()
const setItemMock = vi.fn()

vi.mock('@ihui/api-client', () => ({ fetchApi: (...args: unknown[]) => fetchApiMock(...args) }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (...args: unknown[]) => getItemMock(...args),
    setItem: (...args: unknown[]) => setItemMock(...args),
  },
}))
vi.mock('react-native', () => {
  const mk = (name: string) =>
    function MockComp(props: { children?: ReactNode; style?: unknown }) {
      const { style: _style, ...rest } = props
      return createElement(name, rest, props.children)
    }
  return {
    AppState: { addEventListener: () => ({ remove() {} }) },
    StyleSheet: { create: <T,>(value: T) => value },
    View: mk('div'),
    Text: mk('span'),
  }
})
vi.mock('lucide-react-native', () => ({
  CalendarCheck: () => null,
  Check: () => null,
  CheckCircle2: () => null,
  Clock: () => null,
  Flame: () => null,
  Gift: () => null,
}))
vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, token: 'token-1' }),
}))
vi.mock('../src/context/ThemeContext', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))
vi.mock('../src/i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, string | number>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}))
vi.mock('../src/theme/active-tokens', () => ({
  tokens: {
    brand: { DEFAULT: '#000000' },
    surface: { muted: '#EBEBEB' },
    success: { lighter: '#d1fae5', deepText: '#065F46' },
    warning: { DEFAULT: '#f59e0b', amberLight: '#fef3c7', amberText: '#92400e' },
    error: { text: '#ff3333' },
    text: { primary: '#0A0A0A', secondary: '#666666' },
  },
}))
vi.mock('../src/theme/modal-surface', () => ({
  modalScrim: () => 'rgba(0,0,0,0.4)',
  modalSurface: () => ({}),
}))
vi.mock('../src/navigation/navigation-ref', () => ({
  navigationRef: {
    isReady: () => true,
    getCurrentRoute: () => ({ name: 'Home' }),
    addListener: () => () => {},
  },
}))
vi.mock('../src/components/common/AppModal', () => ({
  AppModal: ({ visible, children }: { visible: boolean; children?: ReactNode }) =>
    visible ? createElement('div', null, children) : null,
}))
vi.mock('@ihui/rn-app', () => ({
  ErrorToast: () => null,
}))
vi.mock('@ihui/rn-app/features/check-in/CheckInCycleStrip', () => ({
  CheckInCycleStrip: ({ rewards, currentDay, signedIn }: { rewards: number[]; currentDay: number; signedIn: boolean }) =>
    createElement(
      'div',
      { 'data-testid': 'daily-checkin-cycle' },
      `day=${currentDay}|signed=${String(signedIn)}|${rewards.join(',')}`,
    ),
}))
vi.mock('@ihui/ui-native', () => ({
  Button: (props: {
    children?: ReactNode
    onPress?: () => void
    disabled?: boolean
    style?: unknown
    loading?: boolean
    variant?: string
    size?: string
  }) =>
    createElement(
      'button',
      { onClick: props.disabled ? undefined : props.onPress },
      props.children as never,
    ),
}))

import { DailyCheckInPrompt } from '../src/components/DailyCheckInPrompt'

const TODAY_UNSIGNED = {
  date: '2026-12-21',
  signedIn: false,
  consecutiveDays: 0,
  todayReward: 10,
}

const DAILY_CREDIT = {
  date: '2026-12-21',
  granted: 100,
  remaining: 100,
  expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
}

function mockOverview(today: unknown = TODAY_UNSIGNED) {
  fetchApiMock.mockImplementation((url: string) => {
    if (url === '/api/zhihui-value/checkin/today')
      return Promise.resolve({ success: true, data: today })
    if (url === '/api/zhihui-value/account') {
      return Promise.resolve({ success: true, data: { dailyCredit: DAILY_CREDIT } })
    }
    return Promise.resolve({ success: false, error: 'unexpected' })
  })
}

describe('DailyCheckInPrompt (mobile-rn)', () => {
  beforeEach(() => {
    fetchApiMock.mockReset()
    getItemMock.mockReset()
    setItemMock.mockReset()
    getItemMock.mockResolvedValue(null)
    setItemMock.mockResolvedValue(undefined)
    mockOverview()
  })

  afterEach(() => {
    cleanup()
  })

  it('当天未签到且未关闭时自动弹出，并展示奖励与赠送失效倒计时', async () => {
    render(createElement(DailyCheckInPrompt, {}))

    await waitFor(() => {
      expect(screen.getByText('dailyCheckin.title')).toBeTruthy()
    })
    expect(screen.getByText('+10')).toBeTruthy()
    expect(screen.getByText(/dailyCreditHint:/)).toBeTruthy()
    const expiry = screen.getByText(/dailyCreditHint:/).textContent ?? ''
    expect(expiry).toMatch(/"hours":\d+/)
    expect(expiry).toMatch(/"minutes":\d+/)
  })

  it('点稍后再说后按用户与业务日写入关闭标记并关闭弹窗', async () => {
    render(createElement(DailyCheckInPrompt, {}))

    const later = await screen.findByText('dailyCheckin.later')
    fireEvent.click(later)

    await waitFor(() => {
      expect(setItemMock).toHaveBeenCalledWith('ihui:daily-checkin-dismissed:u1:2026-12-21', '1')
      expect(screen.queryByText('dailyCheckin.title')).toBeNull()
    })
  })

  it('展示后端下发的 7 天奖励周期与当前档位', async () => {
    mockOverview({
      ...TODAY_UNSIGNED,
      todayReward: 120,
      cycleDay: 3,
      cycleLength: 7,
      cycleRewards: [100, 100, 120, 150, 180, 220, 300],
    })
    render(createElement(DailyCheckInPrompt, {}))

    await waitFor(() => {
      expect(screen.getByTestId('daily-checkin-cycle')).toBeTruthy()
    })
    expect(screen.getByTestId('daily-checkin-cycle').textContent).toContain(
      'day=3|signed=false|100,100,120,150,180,220,300',
    )
    expect(screen.getByText('+120')).toBeTruthy()
  })

  it('当天已有关闭标记时不重复弹出', async () => {
    getItemMock.mockResolvedValue('1')
    render(createElement(DailyCheckInPrompt, {}))

    await waitFor(() => {
      expect(fetchApiMock).toHaveBeenCalled()
    })
    expect(screen.queryByText('dailyCheckin.title')).toBeNull()
  })

  it('点击立即签到调用签到接口并展示成功态', async () => {
    fetchApiMock.mockImplementation((url: string, options?: { method?: string }) => {
      if (url === '/api/zhihui-value/checkin/today') {
        return Promise.resolve({ success: true, data: TODAY_UNSIGNED })
      }
      if (url === '/api/zhihui-value/account') {
        return Promise.resolve({ success: true, data: { dailyCredit: DAILY_CREDIT } })
      }
      if (url === '/api/zhihui-value/checkin' && options?.method === 'POST') {
        return Promise.resolve({
          success: true,
          data: { record: { rewardPoints: 10, consecutiveDays: 1 } },
        })
      }
      return Promise.resolve({ success: false, error: 'unexpected' })
    })
    render(createElement(DailyCheckInPrompt, {}))

    const submit = await screen.findByText('dailyCheckin.signInNow')
    fireEvent.click(submit)

    await waitFor(() => {
      expect(screen.getByText('dailyCheckin.successTitle')).toBeTruthy()
      expect(screen.getByText('+10')).toBeTruthy()
      expect(setItemMock).toHaveBeenCalledWith('ihui:daily-checkin-dismissed:u1:2026-12-21', '1')
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
