// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { CheckInScreen } from '../src/features/check-in/CheckInScreen'
import { PointsScreen } from '../src/features/points/PointsScreen'
import { TaskCenterScreen } from '../src/features/task-center/TaskCenterScreen'
import type { TaskCenterItem } from '../src/types'

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const el =
    (tag: string) =>
    ({
      children,
      testID,
      accessibilityRole,
      accessibilityLabel,
    }: {
      children?: ReactNode
      testID?: string
      accessibilityRole?: string
      accessibilityLabel?: string
    }) =>
      createElement(
        tag,
        {
          'data-testid': testID,
          role: accessibilityRole,
          'aria-label': accessibilityLabel,
        },
        children,
      )
  const StyleSheet = { create: <T,>(s: T) => s, hairlineWidth: 1 }
  return {
    ...actual,
    useColorScheme: () => 'light',
    View: el('div'),
    Text: el('span'),
    ScrollView: el('div'),
    TouchableOpacity: ({
      children,
      disabled,
      onPress,
    }: {
      children?: ReactNode
      disabled?: boolean
      onPress?: () => void
    }) => createElement('button', { disabled: disabled === true, onClick: onPress }, children),
    TextInput: el('input'),
    Image: ({ source }: { source?: { uri?: string } }) =>
      createElement('img', { src: source?.uri }),
    RefreshControl: () => null,
    Pressable: ({ children, onPress }: { children?: ReactNode; onPress?: () => void }) =>
      createElement('div', { onClick: onPress }, children),
    ActivityIndicator: () => createElement('i', { 'data-test': 'spinner' }),
    PixelRatio: {
      get: () => 2,
      getFontScale: () => 2,
      getPixelSizeForLayoutSize: (n: number) => n,
      roundToNearestPixel: (n: number) => n,
    },
    Dimensions: { get: () => ({ width: 390, height: 844 }) },
    Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default },
    Animated: {
      View: el('div'),
      Value: class {
        constructor(public v: number) {}
        setValue() {}
        interpolate() {
          return this
        }
      },
      timing: () => ({ start: (cb?: () => void) => cb?.() }),
    },
    Easing: { out: (f: unknown) => f, inOut: (f: unknown) => f, linear: (f: unknown) => f },
    StyleSheet,
  }
})

const t = (key: string, vars?: Record<string, string | number>) => {
  const parts = Object.entries(vars ?? {}).map(([k, v]) => `${k}=${v}`)
  return parts.length > 0 ? `${key}[${parts.join(',')}]` : key
}

afterEach(cleanup)

describe('成长激励页品牌化精修', () => {
  it('积分中心用 BrandHero 展示可用积分,等级卡提供进度反馈,区段头带品牌强调条', () => {
    const { getByTestId, getAllByTestId, getByText } = render(
      <PointsScreen
        t={t}
        account={{
          points: 120,
          totalEarned: 500,
          totalSpent: 380,
          level: 3,
          experience: 240,
          dailyCredit: { granted: 20, remaining: 5, date: '2026-12-17' },
        }}
        level={{
          current: { level: 3, name: '白银会员', minExperience: 100 },
          next: { level: 4, name: '黄金会员', minExperience: 500 },
          experience: 240,
          progress: 0.35,
        }}
        today={{
          signedIn: false,
          consecutiveDays: 2,
          todayReward: 100,
          cycleDay: 3,
          cycleLength: 7,
          cycleRewards: [100, 100, 120, 150, 180, 220, 300],
        }}
        loading={false}
        failed={false}
        signing={false}
        txs={[]}
        txTotal={0}
        txLoading={false}
        txFailed={false}
        onRetryOverview={() => undefined}
        onRetryTxs={() => undefined}
        onLoadMoreTxs={() => undefined}
        onSignIn={() => undefined}
        history={{ items: [], total: 0, loading: false, failed: false }}
        onOpenTasks={() => undefined}
        onOpenRules={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )

    expect(getByTestId('points-hero')).toBeTruthy()
    expect(getByText('IHUI POINTS')).toBeTruthy()
    expect(getByText('125')).toBeTruthy()
    expect(getByTestId('points-level-progress')).toBeTruthy()
    expect(getByText('35%')).toBeTruthy()
    expect(getByTestId('points-signin-cycle')).toBeTruthy()
    expect(getByTestId('points-signin-cycle-day-7')).toBeTruthy()
    expect(getByText('+300')).toBeTruthy()
    expect(getAllByTestId('section-header-accent').length).toBeGreaterThanOrEqual(2)
  })

  it('签到页用 BrandHero 展示连续签到天数,月度/累计退居次级指标', () => {
    const { getByTestId, getByText, getAllByText } = render(
      <CheckInScreen
        t={t}
        info={{
          todaySigned: false,
          streak: 5,
          totalDays: 12,
          monthlyDays: 4,
          todayReward: 100,
          calendar: [{ date: '2026-12-17', signed: false, reward: 10 }],
          cycleDay: 1,
          cycleLength: 7,
          cycleRewards: [100, 100, 120, 150, 180, 220, 300],
        }}
        loading={false}
        refreshing={false}
        signing={false}
        error=""
        onSign={() => undefined}
        onRefresh={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )

    expect(getByTestId('checkin-hero')).toBeTruthy()
    expect(getByText('IHUI CHECK-IN')).toBeTruthy()
    expect(getByTestId('checkin-hero').textContent).toContain('5')
    expect(getAllByText('4').length).toBeGreaterThan(0)
    expect(getByText('12')).toBeTruthy()
    expect(getByTestId('checkin-cycle')).toBeTruthy()
    expect(getByTestId('checkin-cycle-day-7')).toBeTruthy()
    expect(getByText('+300')).toBeTruthy()
    expect(getByTestId('section-header-accent')).toBeTruthy()
  })

  it('任务中心用 BrandHero 展示周期完成进度,任务卡保留奖励与进度条', () => {
    const tasks: TaskCenterItem[] = [
      {
        id: 't1',
        type: 'daily',
        title: '完成一次对话',
        description: '与 AI 总管完成一次对话',
        progress: 1,
        target: 1,
        reward: 10,
        completed: true,
        claimed: false,
      },
      {
        id: 't2',
        type: 'daily',
        title: '签到并领取奖励',
        description: '每日签到获得积分',
        progress: 0,
        target: 1,
        reward: 5,
        completed: false,
        claimed: false,
      },
    ]
    const { getByTestId, getByText } = render(
      <TaskCenterScreen
        t={t}
        tasks={tasks}
        activeTab="daily"
        loading={false}
        refreshing={false}
        error=""
        claimingId={null}
        onTabChange={() => undefined}
        onRefresh={() => undefined}
        onRetry={() => undefined}
        onClaim={() => undefined}
        onAction={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )

    expect(getByTestId('task-center-hero')).toBeTruthy()
    expect(getByText('IHUI TASKS')).toBeTruthy()
    expect(getByText('1/2')).toBeTruthy()
    expect(getByTestId('task-card-t1')).toBeTruthy()
    expect(getByTestId('task-card-t2')).toBeTruthy()
    expect(getByTestId('task-progress-t1')).toBeTruthy()
    expect(getByTestId('task-center-tab-switch')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
