// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MODEL_PLAZA_ALL_PROVIDERS } from '@ihui/types'

import { AgentMarketScreen } from '../src/features/agent-market/AgentMarketScreen'
import { ModelPlazaScreen } from '../src/features/model-plaza/ModelPlazaScreen'
import { ToolsScreen } from '../src/features/tools/ToolsScreen'

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('../src/components/category/CategoryMenu', () => ({
  CategoryMenu: (p: {
    items: { id: string; label: string }[]
    selectedId: string | null
    onSelect: (id: string) => void
    testID?: string
  }) =>
    createElement(
      'div',
      { 'data-testid': p.testID, 'data-selected': p.selectedId },
      p.items.map((i) =>
        createElement(
          'button',
          { key: i.id, 'data-chip': i.id, onClick: () => p.onSelect(i.id) },
          i.label,
        ),
      ),
    ),
}))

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
    ItemSeparatorComponent,
  }: {
    data?: T[]
    renderItem?: (info: { item: T; index: number }) => ReactNode
    ListEmptyComponent?: ReactNode
    ItemSeparatorComponent?: () => ReactNode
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
              ItemSeparatorComponent ? ItemSeparatorComponent() : null,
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
      spring: () => ({ start: (cb?: () => void) => cb?.() }),
    },
    Easing: { out: (f: unknown) => f, inOut: (f: unknown) => f, linear: (f: unknown) => f },
    StyleSheet,
  }
})

const t = (key: string, vars?: Record<string, string | number>) => {
  const parts = Object.entries(vars ?? {}).map(([k, v]) => `${k}=${v}`)
  return parts.length > 0 ? `${key}[${parts.join(',')}]` : key
}

const TOOLS = [
  {
    id: 'ai-1',
    name: 'AI 对话',
    description: '智能助手对话工具',
    url: 'https://example.com/ai',
    category: 'ai' as const,
  },
  {
    id: 'dev-1',
    name: 'JSON 格式化',
    description: '开发调试辅助工具',
    url: 'https://example.com/dev',
    category: 'dev' as const,
  },
]

afterEach(cleanup)

describe('发现与工具三屏品牌化精修', () => {
  it('智能体市场用 BrandHero 展示库存主指标,列表区段带品牌竖条与结构化卡片', () => {
    const { getByTestId, getByText, getAllByTestId } = render(
      <AgentMarketScreen
        t={t}
        items={[
          {
            id: 'agent-1',
            name: '研究助手',
            description: '检索资料并整理结论',
            category: '研究',
            rating: 4.8,
            uses: 120,
            isFree: true,
          },
          {
            id: 'agent-2',
            name: '代码审查',
            description: '发现潜在缺陷',
            rating: null,
            uses: 36,
            isFree: false,
          },
        ]}
        keyword=""
        loading={false}
        error=""
        onKeywordChange={() => undefined}
        onSearch={() => undefined}
        onPressItem={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )

    expect(getByTestId('agent-market-hero')).toBeTruthy()
    expect(getByText('IHUI AGENT MARKET')).toBeTruthy()
    expect(getByText('2')).toBeTruthy()
    expect(getByText('agentMarket.heroCountLabel')).toBeTruthy()
    expect(getByTestId('agent-market-list-header')).toBeTruthy()
    expect(getAllByTestId('section-header-accent').length).toBeGreaterThan(0)
    expect(getByTestId('agent-market-card-agent-1')).toBeTruthy()
    expect(getByTestId('agent-market-card-agent-2')).toBeTruthy()
    expect(getByText('研究')).toBeTruthy()
    expect(getByText('agentMarket.free')).toBeTruthy()
    expect(getByText('agentMarket.paid')).toBeTruthy()
  })

  it('模型广场厂商摘要带品牌竖条,厂商胶囊与模型卡提供稳定锚点', () => {
    const { getByTestId, getAllByText } = render(
      <ModelPlazaScreen
        t={t}
        providerId={MODEL_PLAZA_ALL_PROVIDERS}
        typeFilter="all"
        providers={[
          { id: 'openai', name: 'OpenAI', total: 2, desc: '国际原厂' },
          { id: 'anthropic', name: 'Anthropic', total: 1, desc: '国际原厂' },
        ]}
        items={[
          {
            id: 'gpt-4o',
            providerId: 'openai',
            name: 'GPT-4o',
            type: 'text',
            inputPrice: 5,
            outputPrice: 15,
            desc: '通用多模态模型',
            tags: ['128K上下文'],
            payMode: 'paid',
          },
          {
            id: 'dall-e',
            providerId: 'openai',
            name: 'DALL·E',
            type: 'image',
            inputPrice: null,
            outputPrice: null,
            desc: '图像生成',
            tags: [],
            payMode: 'free',
          },
        ]}
        loading={false}
        refreshing={false}
        error=""
        onSelectProvider={() => undefined}
        onSelectType={() => undefined}
        onRefresh={() => undefined}
        onPressCompare={() => undefined}
        onPressItem={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )

    expect(getByTestId('model-plaza-summary')).toBeTruthy()
    expect(getByTestId('model-plaza-provider-filter')).toBeTruthy()
    expect(getByTestId('model-plaza-provider-filter').getAttribute('data-selected')).toBe(
      MODEL_PLAZA_ALL_PROVIDERS,
    )
    expect(getByTestId('model-plaza-card-gpt-4o')).toBeTruthy()
    expect(getByTestId('model-plaza-card-dall-e')).toBeTruthy()
    expect(getAllByText('OpenAI').length).toBeGreaterThan(0)
    expect(getAllByText('modelPlaza.allTotal[count=2]').length).toBeGreaterThan(0)
  })

  it('工具中心移动端展示 BrandHero 与三分类品牌区段,Web 隐藏页头路径不出现品牌主卡', () => {
    const first = render(
      <ToolsScreen
        t={t}
        colorScheme="light"
        onBack={() => undefined}
        tools={TOOLS}
        onOpenTool={() => undefined}
      />,
    )
    expect(first.getByTestId('tools-hero')).toBeTruthy()
    expect(first.getByText('IHUI TOOLS')).toBeTruthy()
    expect(first.getByTestId('tools-section-ai')).toBeTruthy()
    expect(first.getByTestId('tools-section-dev')).toBeTruthy()
    expect(first.getByTestId('tools-section-efficiency')).toBeTruthy()
    expect(first.getByTestId('tool-card-ai-1')).toBeTruthy()
    expect(first.getAllByTestId('section-header-accent').length).toBe(3)
    first.unmount()

    const web = render(
      <ToolsScreen
        t={t}
        colorScheme="light"
        onBack={() => undefined}
        tools={TOOLS}
        onOpenTool={() => undefined}
        hideHeader
        hideBackground
      />,
    )
    expect(web.queryByTestId('tools-hero')).toBeNull()
    expect(web.getByTestId('tool-card-dev-1')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
