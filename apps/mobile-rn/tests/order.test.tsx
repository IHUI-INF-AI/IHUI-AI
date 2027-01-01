// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * OrderScreen 订单状态流转测试
 *
 * 覆盖:
 * - 7 种订单状态渲染(pending/paid/cancelled/refunding/refunded/completed/failed)
 * - 多订单列表渲染
 * - 金额格式化
 * - 错误状态 + 空列表
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'

const { apiMocks, toastMock } = vi.hoisted(() => ({
  apiMocks: {
    fetchApi: vi.fn(),
  },
  toastMock: vi.fn(),
}))

vi.mock('@ihui/shared/utils/host-toast', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, showHostToast: toastMock }
})

vi.mock('@ihui/api-client', () => ({
  fetchApi: apiMocks.fetchApi,
  getOrders: (...args: unknown[]) => apiMocks.fetchApi(...args),
  getDailyCreditsUsage: vi.fn(async () => ({ success: false, data: null })),
}))

vi.mock('../src/i18n', () => {
  const t = (key: string) =>
    key === 'order.empty' ? '暂无订单信息' : key === 'order.loadFailed' ? '加载订单失败' : key
  return { useI18n: () => ({ t }) }
})

vi.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: vi.fn(), goBack: vi.fn() }),
}))

vi.mock('@ihui/ui-native', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    // 2026-12-15:徽标单源(badgeBox/badgeTextStyle + 三档几何)同属 ui-native 公共出口。
    // 整包 mock 后缺一枚,徽标一渲染就抛「No "badgeBox" export」。
    badgeBox: {
      alignSelf: 'flex-start',
      paddingHorizontal: 10,
      paddingVertical: 2,
      borderRadius: 6,
    },
    badgeTextStyle: { fontSize: 12, fontWeight: '600' },
    // 共享浮条外壳样式：整包 mock 需给符号，测试不判几何。
    floatingBarShell: () => ({}),
    floatingBarFace: () => ({}),
    floatingBarThicknessBase: () => ({}),
    BADGE_PADDING_X: 10,
    BADGE_PADDING_Y: 2,
    BADGE_RADIUS: 6,
    Checkbox: () => null,
    Radio: () => null,
    // 2026-12-14:buttonAppearance/buttonForeground 是按钮单一档新增的纯函数出口。
    // 整包 mock 后必须给符号,否则 StyleSheet 里一展开就抛
    // 「No "buttonAppearance" export is defined on the "@ihui/ui-native" mock」。
    buttonAppearance: () => ({
      minHeight: 36,
      borderRadius: 6,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    }),
    buttonForeground: () => '#000',
    // 2026-12-15:cardSurface/cardSurfaceRaised 是卡片表面收编后的唯一出口
    // (288 文件卡面改走它)。整包 mock 后缺符号,屏内 StyleSheet 一展开就抛。
    cardSurface: (tk?: { surface?: { card?: string } }) => ({
      backgroundColor: tk?.surface?.card ?? '#ffffff',
      borderRadius: 8,
    }),
    cardSurfaceRaised: (tk?: { surface?: { card?: string } }) => ({
      backgroundColor: tk?.surface?.card ?? '#ffffff',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#e5e7eb',
    }),
    // 2026-12-14:玻璃弹层三件套(弹层遮罩浓度唯一源 modalScrim + Provider/Surface)。
    // 同属 ui-native 公共出口,整包 mock 后缺一枚就在挂载期抛。
    ModalHost: ({ children }: { children?: unknown }) => children,
    ModalPanel: ({ children }: { children?: unknown }) => children,
    modalScrim: () => 'rgba(0,0,0,0.3)',
    // 2026-12-14:按钮基座与同窗弹层宿主同属 ui-native 公共出口。
    // Button 替身保留 children(套件靠文字找按钮)与 onPress(点击要能触发业务),
    // 渲染成带 onClick 的元素;写成 () => null 会把按钮文字一起吞掉。
    Button: (props: { children?: unknown; onPress?: () => void; disabled?: boolean }) =>
      createElement(
        'div',
        { onClick: props.disabled ? undefined : props.onPress },
        props.children as never,
      ),
    SameWindowModalHost: () => null,
    // R18 外链单源:openExternal 是纯函数(真实现可留),setOpenExternalFailureHandler
    // 由 AppConfirmHost 挂载期调用 —— 整包 mock 后必须给符号,否则提示栈一挂就崩。
    openExternal: async () => true,
    setOpenExternalFailureHandler: () => {},
    setOpenAppSettingsFailureHandler: () => {},

    // AppModal:端内 components/common/AppModal.tsx 是 ui-native 的纯 re-export,
    // 整包 mock 后必须在这里补一个能挂载 children 的替身,否则弹层一开就崩
    AppModal: (props: { visible?: boolean; children?: unknown }) =>
      props.visible === false ? null : props.children,
    // 新出口替身(R8 Refreshable / R9 AppImage / R10 KeyboardAware / R11 log):
    // 真实组件依赖原生模块,测试里只需符号存在且 children 能透传
    Refreshable: () => null,
    AppImage: () => null,
    KeyboardAware: (p: { children?: unknown }) => p.children,
    log: { debug() {}, info() {}, warn() {}, error() {} },
    setLogLevel() {},
    Card: (props: { children?: ReactNode }) =>
      createElement(
        'div',
        null,
        typeof props.children === 'function'
          ? (props.children as unknown as (s: { pressed: boolean }) => ReactNode)({
              pressed: false,
            })
          : props.children,
      ),
    // Tappable 由 packages/ui-native/src/index.ts:36 导出,OrderScreen 的依赖链用到它。
    // mock 只给 Card 会让该引用在运行时抛 'No Tappable export is defined'。
    Tappable: (props: { children?: ReactNode; onPress?: () => void }) =>
      createElement(
        'div',
        { onClick: props.onPress },
        typeof props.children === 'function'
          ? (props.children as unknown as (s: { pressed: boolean }) => ReactNode)({
              pressed: false,
            })
          : props.children,
      ),
    // 加载态单源;订单屏的判据在数据与结算链,不在转圈外观
    Loading: () => null,
    // 骨架屏呼吸动效读系统减弱动态效果偏好
    useReduceMotionEnabled: () => false,
  }
})

import { OrderScreen } from '../src/screens/OrderScreen'

const mockOrder = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'ord-001',
  orderNo: 'ORD-001',
  targetTitle: '测试课程',
  payAmount: 199.0,
  status: 'pending',
  createdAt: '2025-01-01T10:00:00Z',
  ...overrides,
})

const statuses: Array<[string, string]> = [
  ['pending', 'order.status.pending'],
  ['paid', 'order.status.paid'],
  ['cancelled', 'order.status.cancelled'],
  ['refunding', 'order.status.refunding'],
  ['refunded', 'order.status.refunded'],
  ['completed', 'order.status.completed'],
  ['failed', 'order.status.failed'],
]

describe('OrderScreen 订单状态流转', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  statuses.forEach(([status, expectedKey]) => {
    it(`状态 ${status} 渲染正确状态标签`, async () => {
      apiMocks.fetchApi.mockResolvedValue({
        success: true,
        data: { list: [mockOrder({ status })] },
      })
      const { getByText } = render(<OrderScreen />)

      await waitFor(() => expect(getByText('测试课程')).toBeTruthy())
      expect(getByText(expectedKey)).toBeTruthy()
    })
  })

  it('多订单列表渲染', async () => {
    apiMocks.fetchApi.mockResolvedValue({
      success: true,
      data: {
        list: [
          mockOrder({ id: 'o1', orderNo: 'ORD-1', targetTitle: '课程A' }),
          mockOrder({ id: 'o2', orderNo: 'ORD-2', targetTitle: '课程B' }),
          mockOrder({ id: 'o3', orderNo: 'ORD-3', targetTitle: '课程C' }),
        ],
      },
    })
    const { getByText } = render(<OrderScreen />)

    await waitFor(() => expect(getByText('课程A')).toBeTruthy())
    expect(getByText('课程B')).toBeTruthy()
    expect(getByText('课程C')).toBeTruthy()
    expect(getByText(/ORD-1/)).toBeTruthy()
    expect(getByText(/ORD-2/)).toBeTruthy()
    expect(getByText(/ORD-3/)).toBeTruthy()
  })

  it('金额格式化:两位小数', async () => {
    apiMocks.fetchApi.mockResolvedValue({
      success: true,
      data: { list: [mockOrder({ payAmount: 1234.5 })] },
    })
    const { getByText } = render(<OrderScreen />)

    await waitFor(() => expect(getByText(/1234\.50/)).toBeTruthy())
  })

  it('金额为 null 时显示 — 占位符', async () => {
    apiMocks.fetchApi.mockResolvedValue({
      success: true,
      data: { list: [mockOrder({ payAmount: null })] },
    })
    const { getByText } = render(<OrderScreen />)

    await waitFor(() => expect(getByText('测试课程')).toBeTruthy())
    expect(getByText(/—/)).toBeTruthy()
  })

  it('加载失败:显示错误信息', async () => {
    apiMocks.fetchApi.mockResolvedValue({
      success: false,
      error: '服务器错误',
    })
    render(<OrderScreen />)

    // wrapper 层 catch 分支总是把 order.loadFailed 交给顶部 ErrorToast
    await waitFor(() => expect(toastMock).toHaveBeenCalledWith('加载订单失败', { kind: 'error' }))
  })

  it('加载失败无 error 字段:使用默认消息', async () => {
    apiMocks.fetchApi.mockResolvedValue({ success: false })
    render(<OrderScreen />)

    await waitFor(() => expect(toastMock).toHaveBeenCalledWith('加载订单失败', { kind: 'error' }))
  })

  it('空列表:显示空状态', async () => {
    apiMocks.fetchApi.mockResolvedValue({
      success: true,
      data: { list: [] },
    })
    const { getByText } = render(<OrderScreen />)

    // i18n zh-CN:order.empty→暂无订单信息
    await waitFor(() => expect(getByText('暂无订单信息')).toBeTruthy())
  })

  it('refunded 状态金额显示正确', async () => {
    apiMocks.fetchApi.mockResolvedValue({
      success: true,
      data: { list: [mockOrder({ status: 'refunded', payAmount: 100 })] },
    })
    const { getByText } = render(<OrderScreen />)

    await waitFor(() => expect(getByText('测试课程')).toBeTruthy())
    expect(getByText(/100\.00/)).toBeTruthy()
  })

  it('非 refunded 状态金额显示正确', async () => {
    apiMocks.fetchApi.mockResolvedValue({
      success: true,
      data: { list: [mockOrder({ status: 'pending', payAmount: 100 })] },
    })
    const { getByText } = render(<OrderScreen />)

    await waitFor(() => expect(getByText('测试课程')).toBeTruthy())
    expect(getByText(/100\.00/)).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
