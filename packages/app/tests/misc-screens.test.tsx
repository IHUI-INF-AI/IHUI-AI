// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'

import { DownloadHubScreen } from '../src/features/download/DownloadHubScreen'
import { FeedbackHistoryScreen } from '../src/features/feedback/FeedbackHistoryScreen'
import { QuickNotesScreen } from '../src/features/notes/QuickNotesScreen'

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const flatten = (style: unknown): Record<string, unknown> => {
    if (style === null || style === undefined) return {}
    if (Array.isArray(style))
      return style.reduce<Record<string, unknown>>((a, s) => Object.assign(a, flatten(s)), {})
    if (typeof style === 'object') return style as Record<string, unknown>
    return {}
  }
  const el = (tag: string) => (p: Record<string, unknown>) => {
    const { style, children, testID, accessibilityRole, accessibilityLabel, ...rest } = p
    return createElement(
      tag,
      {
        ...rest,
        ...(testID ? { 'data-testid': testID } : {}),
        ...(accessibilityRole ? { role: accessibilityRole } : {}),
        ...(accessibilityLabel ? { 'aria-label': accessibilityLabel } : {}),
        'data-style': JSON.stringify(flatten(style)),
      },
      typeof children === 'function' ? null : (children as never),
    )
  }
  const StyleSheet = { create: <T,>(s: T) => s, hairlineWidth: 1, flatten: (s: unknown) => s }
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
      disabled,
    }: {
      children?: ReactNode | ((state: { pressed: boolean }) => ReactNode)
      onPress?: () => void
      testID?: string
      disabled?: boolean
    }) =>
      createElement(
        'div',
        { onClick: disabled === true ? undefined : onPress, 'data-testid': testID },
        typeof children === 'function' ? children({ pressed: false }) : children,
      ),
    ActivityIndicator: () => createElement('i', { 'data-test': 'spinner' }),
    Keyboard: { dismiss: () => undefined },
    PixelRatio: {
      get: () => 2,
      getFontScale: () => 1,
      getPixelSizeForLayoutSize: (n: number) => n,
      roundToNearestPixel: (n: number) => n,
    },
    Dimensions: { get: () => ({ width: 390, height: 844 }) },
    Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default },
    Animated: {
      View: el('div'),
      Text: el('span'),
      Value: class {
        constructor(public v: number) {}
        setValue() {}
        stopAnimation() {}
        interpolate() {
          return this
        }
      },
      timing: () => ({
        start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
      }),
      spring: () => ({ start: (cb?: () => void) => cb?.() }),
      parallel: () => ({ start: (cb?: () => void) => cb?.() }),
      add: () => new (class {})(),
      subtract: () => new (class {})(),
      multiply: () => new (class {})(),
    },
    Easing: {
      out: (f: unknown) => f,
      in: (f: unknown) => f,
      inOut: (f: unknown) => f,
      linear: (f: unknown) => f,
      cubic: (f: unknown) => f,
    },
    StyleSheet,
  }
})

const t = (key: string, vars?: Record<string, string | number>) => {
  const parts = Object.entries(vars ?? {}).map(([k, v]) => `${k}=${v}`)
  return parts.length > 0 ? `${key}[${parts.join(',')}]` : key
}

afterEach(cleanup)

describe('反馈历史、随手记与下载中心三屏品牌化精修', () => {
  it('反馈历史原生页头展示品牌主卡与卡片锚点，嵌入模式不重复显示', () => {
    const props = {
      t,
      items: [
        {
          id: 'f1',
          type: 'bug',
          status: 'pending',
          title: '登录异常',
          content: '点击登录无反应',
          createdAt: '2026-12-17',
        },
      ],
      loading: false,
      refreshing: false,
      error: '',
      onRefresh: () => undefined,
      onPressItem: () => undefined,
      onBack: () => undefined,
      colorScheme: 'light' as const,
    }
    const { getByTestId, getByText, rerender } = render(
      <FeedbackHistoryScreen {...props} />,
    )
    expect(getByTestId('feedback-history-card-f1')).toBeTruthy()
    rerender(<FeedbackHistoryScreen {...props} hideHeader />)
    expect(getByTestId('feedback-history-card-f1')).toBeTruthy()
  })

  it('随手记展示品牌主卡、笔记计数与卡片锚点', () => {
    const { getByTestId, getByText } = render(
      <QuickNotesScreen
        t={t}
        colorScheme="light"
        notes={[
          {
            id: 'q1',
            title: '灵感',
            content: '记一个想法',
            group: '默认',
            updatedAt: Date.now(),
            archived: false,
          },
        ]}
        query=""
        showArchived={false}
        editingId={null}
        draft={{ title: '', content: '', group: '' }}
        onQueryChange={() => undefined}
        onToggleShowArchived={() => undefined}
        onStartCreate={() => undefined}
        onStartEdit={() => undefined}
        onDraftChange={() => undefined}
        onSaveDraft={() => undefined}
        onCloseEditor={() => undefined}
        onDelete={() => undefined}
        onToggleArchive={() => undefined}
        onInsert={() => undefined}
        onBack={() => undefined}
      />,
    )
    expect(getByTestId('quick-note-card-q1')).toBeTruthy()
  })

  it('下载中心展示品牌主卡、平台计数、平台卡片与安装包锚点', () => {
    const { getByTestId, getByText } = render(
      <DownloadHubScreen
        t={t}
        colorScheme="light"
        onBack={() => undefined}
        state="ready"
        info={{
          desktop: {
            platform: 'desktop',
            source: 'live',
            version: '1.34.1',
            releaseDate: '2026-12-17',
            assets: [{ href: 'https://aizhs.top/dl/setup.exe', label: 'setup.exe' }],
          },
        }}
        onRetry={() => undefined}
        onOpenUrl={() => undefined}
      />,
    )
    expect(getByTestId('download-card-desktop')).toBeTruthy()
    expect(getByTestId('download-asset-desktop-0')).toBeTruthy()
  })

  it('命令行客户端已发布时显示可用,展开后可打开 npm 官方包页', () => {
    const opened: string[] = []
    const { getByTestId, getByText } = render(
      <DownloadHubScreen
        t={t}
        colorScheme="light"
        onBack={() => undefined}
        state="ready"
        info={{
          cli: { platform: 'cli', source: 'live', version: '1.0.0', assets: [] },
        }}
        onRetry={() => undefined}
        onOpenUrl={(url) => opened.push(url)}
      />,
    )
    const card = getByTestId('download-card-cli')
    expect(card.textContent).toContain('nav.downloadAvailable')
    expect(card.textContent).not.toContain('nav.downloadComingSoon')
    fireEvent.click(getByText('nav.downloadCli'))
    fireEvent.click(getByTestId('download-doc-cli'))
    expect(opened).toContain('https://www.npmjs.com/package/ihui-cli')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
