// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { ActivityScreen } from '../src/features/activity/ActivityScreen'
import { MessageCenterScreen } from '../src/features/message-center/MessageCenterScreen'
import { RankingScreen } from '../src/features/ranking/RankingScreen'
import type { ActivityItem, MessageCenterItem, RankingItem } from '../src/types'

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
        typeof children === 'function' ? null : children,
      )
  const StyleSheet = { create: <T,>(s: T) => s, hairlineWidth: 1 }
  const FlatList = <T,>({
    data = [],
    renderItem,
    ListEmptyComponent,
  }: {
    data?: T[]
    renderItem?: (info: { item: T; index: number }) => ReactNode
    ListEmptyComponent?: ReactNode
  }) =>
    createElement(
      'div',
      null,
      data.length === 0
        ? (ListEmptyComponent ?? null)
        : data.map((item, index) =>
            createElement(
              'div',
              { key: (item as { id?: string }).id ?? index },
              renderItem?.({ item, index }),
            ),
          ),
    )
  return {
    ...actual,
    useColorScheme: () => 'light',
    View: el('div'),
    Text: el('span'),
    ScrollView: el('div'),
    FlatList,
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
    Pressable: ({
      children,
      onPress,
      testID,
    }: {
      children?: ReactNode
      onPress?: () => void
      testID?: string
    }) =>
      createElement(
        'div',
        { onClick: onPress, 'data-testid': testID },
        typeof children === 'function' ? null : children,
      ),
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

const RANKING_TOP3: RankingItem[] = [
  { id: 'u1', rank: 1, nickname: '甲', avatar: null, points: 900 },
  { id: 'u2', rank: 2, nickname: '乙', avatar: null, points: 800 },
  { id: 'u3', rank: 3, nickname: '丙', avatar: null, points: 700 },
]

const RANKING_REST: RankingItem[] = [
  {
    id: 'me',
    rank: 4,
    nickname: '我自己',
    avatar: null,
    points: 520,
    studyHours: 3,
    isMe: true,
  },
]

const ACTIVITIES: ActivityItem[] = [
  {
    id: 'a1',
    title: '进行中的活动',
    description: '活动说明',
    status: 'ongoing',
    startTime: '2026-12-17',
    endTime: '2026-12-31',
    participants: 18,
    joined: false,
  },
  {
    id: 'a2',
    title: '即将开始的活动',
    description: '活动说明',
    status: 'upcoming',
    startTime: '2027-01-01',
    endTime: '2027-01-10',
    joined: false,
  },
]

const MESSAGE_ITEMS: MessageCenterItem[] = [
  {
    id: 'm1',
    title: '系统通知',
    content: '消息内容',
    createdAt: '2026-12-17T00:00:00.000Z',
    read: false,
    type: 'system',
  },
]

afterEach(cleanup)

describe('社区互动三屏品牌化精修', () => {
  it('排行榜在存在当前用户时展示我的排名 BrandHero 主卡与榜单卡片', () => {
    const { getByTestId, getByText, getAllByText } = render(
      <RankingScreen
        t={t}
        top3={RANKING_TOP3}
        rest={RANKING_REST}
        range="weekly"
        onSelectRange={() => undefined}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
        showRanges={false}
      />,
    )

    expect(getByTestId('ranking-my-rank')).toBeTruthy()
    expect(getByText('IHUI RANKING')).toBeTruthy()
    expect(getAllByText('4').length).toBeGreaterThan(0)
    expect(getByText('520 ranking.pointsUnit')).toBeTruthy()
    expect(getByText('ranking.myRank')).toBeTruthy()
    expect(getByTestId('ranking-podium-1')).toBeTruthy()
    expect(getByTestId('ranking-row-4')).toBeTruthy()
  })

  it('活动中心按状态使用可读徽章并展示结构化时间/人数与参与操作', () => {
    const onJoin = vi.fn()
    const { getByTestId, getByText } = render(
      <ActivityScreen
        t={t}
        items={ACTIVITIES}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onBack={() => undefined}
        onItemPress={() => undefined}
        onJoin={onJoin}
        joiningId={null}
        colorScheme="light"
      />,
    )

    expect(getByTestId('activity-card-a1')).toBeTruthy()
    expect(getByTestId('activity-card-a2')).toBeTruthy()
    expect(getByTestId('activity-status-a1')).toBeTruthy()
    expect(getByTestId('activity-status-a2')).toBeTruthy()
    expect(getByText('activity.status_ongoing')).toBeTruthy()
    expect(getByText('activity.status_upcoming')).toBeTruthy()
    expect(getByText('activity.participants: 18')).toBeTruthy()
    expect(getByTestId('activity-join-a1')).toBeTruthy()
  })

  it('消息中心会话区使用强调区段头与会话卡片壳,消息卡片保持可渲染', () => {
    const { getByTestId, getByText } = render(
      <MessageCenterScreen
        t={t}
        items={MESSAGE_ITEMS}
        activeTab="system"
        onSelectTab={() => undefined}
        loading={false}
        error=""
        onPressItem={() => undefined}
        conversations={[
          {
            id: 'c1',
            name: '张三',
            lastMessage: '你好',
            time: '10:00',
            unread: 2,
            avatar: null,
            pinned: false,
          },
        ]}
        onPressConversation={() => undefined}
        onTogglePin={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
        onToast={(msg: string) => {
          void msg
        }}
      />,
    )

    expect(getByTestId('section-header-accent')).toBeTruthy()
    expect(getByText('messageCenter.conversations')).toBeTruthy()
    expect(getByTestId('conversation-c1')).toBeTruthy()
    expect(getByText('张三')).toBeTruthy()
    expect(getByText('系统通知')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
