// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 钱包余额 + 提现流程测试
 *
 * 覆盖:
 * - WalletScreen: 余额查询(正常/加载中/错误/空)
 * - WithdrawScreen: 提现金额校验(无效/低于最小值/正常)
 * - 提现到账(成功 toast)
 * - 余额不足拦截(后端错误)
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, waitFor, fireEvent } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import type * as BottomPopsModule from '../src/components/BottomPops'

const { apiMocks, alertCallbacks, toastMock } = vi.hoisted(() => ({
  toastMock: vi.fn(),
  apiMocks: {
    getBalance: vi.fn(),
    // 智汇值统一账本：余额屏挂载后会拉统一流水，未知 mock 会抛错并污染流水态。
    getZhihuiValueTransactions: vi.fn(),
    // 壳内流水取数(T8):未登录(user 缺省)不会调用,但 ESM mock 必须补导出,否则 import 报缺失
    getMarginFlows: vi.fn(),
    fetchApi: vi.fn(),
  },
  alertCallbacks: [] as Array<() => void>,
}))

vi.mock('@ihui/shared/utils/host-toast', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, showHostToast: toastMock }
})

vi.mock('@ihui/api-client', () => ({
  getBalance: apiMocks.getBalance,
  getZhihuiValueTransactions: apiMocks.getZhihuiValueTransactions,
  zhihuiValueSourceLabel: (source: string) => source,
  getMarginFlows: apiMocks.getMarginFlows,
  fetchApi: apiMocks.fetchApi,
}))

/**
 * t 必须是**稳定引用**:真实 `useI18n` 里 t 走 `useCallback`、value 走 `useMemo`
 * (src/i18n/index.tsx:115/131)。此前替身写成 `useI18n: () => ({ t: (key) => key })`,
 * 每次 render 都新建一个 t ⇒ WalletScreen 的 `uniappT`(deps [t]) → `load`(deps [uniappT])
 * → `useEffect(() => void load(), [load])` 每轮都变 ⇒ render→effect→setState→render 死循环,
 * 堆每轮增长直到 4GB `Ineffective mark-compacts near heap limit`(worker 被 OOM 杀掉,
 * 本套件 12 条一条都没跑)。用 vi.hoisted 提前建一个稳定函数,与真实实现同形。
 */
const { stableT } = vi.hoisted(() => ({
  stableT: (key: string) => key,
}))

vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: () => ({ t: stableT }),
}))

vi.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: vi.fn(), goBack: vi.fn() }),
  // 余额屏经 useRefreshOnFocus 走 useScreenReappear;套件只验首屏加载,不模拟回屏重取。
  useFocusEffect: () => {},
}))

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ token: 'test-token' }),
}))

vi.mock('../src/lib/config', () => ({
  API_BASE_URL: 'http://localhost:8801',
  DIRECT_API_BASE_URL: 'http://localhost:8801',
}))

/**
 * 2026-10-29:本套件曾整块 vi.mock('react-native') 复刻一份替身(§22c 反模式)。
 * 逐项对账后其全部键(Animated/Easing/PixelRatio/Appearance/DevSettings/View/Text/
 * ScrollView/TouchableOpacity/Pressable/TextInput/RefreshControl/useColorScheme/
 * Dimensions/StyleSheet)在共享替身 tests/__mocks__/react-native.ts 均已有同形或更宽
 * 实现,且本链(BottomPops 经 importOriginal 真加载)还需要共享替身独有的 Modal/
 * PanResponder ⇒ 本地整块直接删除,回归共享替身,零增量。
 */

// 提现二次确认弹窗改走共享 appAlert(见 components/BottomPops);用 importOriginal 保底其余导出,
// 只把 appAlert 替成捕获函数:捕获「确认」(common.confirm)按钮的 onPress 存入 alertCallbacks,
// 测试中手动触发以走完提现链路。
vi.mock('../src/components/BottomPops', async (importOriginal) => {
  const mod = await importOriginal<typeof BottomPopsModule>()
  return {
    ...mod,
    appAlert: vi.fn(
      (_title: string, _msg: string, buttons?: { text: string; onPress?: () => void }[]) => {
        const confirm = buttons?.find((b) => b.text === 'common.confirm')
        if (confirm?.onPress) alertCallbacks.push(confirm.onPress)
      },
    ),
  }
})

vi.mock('@ihui/ui-native', () => ({
  // 2026-12-15:徽标单源(badgeBox/badgeTextStyle + 三档几何)同属 ui-native 公共出口。
  // 整包 mock 后缺一枚,徽标一渲染就抛「No "badgeBox" export」。
  badgeBox: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 6 },
  badgeTextStyle: { fontSize: 12, fontWeight: '600' },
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
  // 2026-12-14:同窗弹层宿主是 ui-native 公共出口;Button 本套件已自带替身(见下),不重复登记。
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
  // 常用出口替身(R1 Loading):旧 mock 只登记了当时用到的几个,组件一旦换出口就炸
  Loading: () => null,
  useReduceMotionEnabled: () => false,
  // 新出口替身(R8 Refreshable / R9 AppImage / R10 KeyboardAware / R11 log):
  // 真实组件依赖原生模块,测试里只需符号存在且 children 能透传
  Refreshable: () => null,
  AppImage: () => null,
  KeyboardAware: (p: { children?: unknown }) => p.children,
  log: { debug() {}, info() {}, warn() {}, error() {} },
  setLogLevel() {},
  Tappable: (props: { children?: ReactNode; onPress?: () => void; [k: string]: unknown }) =>
    createElement(
      'div',
      { onClick: props.onPress },
      typeof props.children === 'function'
        ? (props.children as unknown as (s: { pressed: boolean }) => ReactNode)({ pressed: false })
        : props.children,
    ),

  Button: (props: {
    children?: ReactNode
    onPress?: () => void
    loading?: boolean
    disabled?: boolean
  }) =>
    createElement(
      'button',
      { onClick: props.onPress, disabled: props.disabled || props.loading },
      props.children,
    ),
  Card: (props: { children?: ReactNode; style?: unknown }) =>
    createElement('div', null, props.children),
  Input: (props: {
    value?: string
    onChangeText?: (v: string) => void
    placeholder?: string
    [k: string]: unknown
  }) =>
    createElement('input', {
      value: props.value ?? '',
      onChange: (e: { target: { value: string } }) => props.onChangeText?.(e.target.value),
      placeholder: props.placeholder,
    }),
}))

import { WalletScreen } from '../src/screens/WalletScreen'
import { WithdrawScreen } from '../src/screens/WithdrawScreen'

// 余额单位是「分」(统一智汇值口径 1 智汇值 = 100 分):100050 分 → 1000.50 智汇值
const mockBalance = {
  balanceCents: 200000,
  dailyCents: 12300,
  reservedCents: 0,
  frozenCents: 5000,
  availableCents: 100050,
  totalEarnedCents: 500000,
  totalSpentCents: 200000,
  level: 1,
  experience: 0,
  commissionTotalCents: 88800,
  withdrawableCents: 66600,
  withdrawalPendingCents: 11100,
  withdrawnCents: 22200,
}

describe('WalletScreen 余额查询', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    alertCallbacks.length = 0
    apiMocks.getZhihuiValueTransactions.mockResolvedValue({
      success: true,
      data: { list: [], total: 0, page: 1, pageSize: 20 },
    })
  })

  it('正常加载:显示智汇值余额、冻结、累计获得/消耗', async () => {
    apiMocks.getBalance.mockResolvedValue({ success: true, data: mockBalance })
    const { getByText } = render(<WalletScreen />)

    await waitFor(() => {
      expect(apiMocks.getBalance).toHaveBeenCalledTimes(1)
    })
    // WalletScreen UNIAPP_TEXT 映射:wallet.balance→可用智汇值 / wallet.permanent→永久余额
    // / wallet.frozen→提现冻结 / wallet.overviewTitle→收益与提现
    await waitFor(() => expect(getByText('可用智汇值')).toBeTruthy())
    expect(getByText('IHUI 智汇值')).toBeTruthy()
    expect(getByText('提现冻结')).toBeTruthy()
    expect(getByText('永久余额')).toBeTruthy()
    expect(getByText('今日赠送')).toBeTruthy()
    expect(getByText('可提现')).toBeTruthy()
    expect(getByText('提现审核中')).toBeTruthy()
    expect(getByText('累计佣金')).toBeTruthy()
    expect(getByText('已提现')).toBeTruthy()
  })

  it('余额数值格式化:显示保留两位小数的智汇值', async () => {
    apiMocks.getBalance.mockResolvedValue({ success: true, data: mockBalance })
    const { getByText } = render(<WalletScreen />)

    await waitFor(() => expect(getByText('可用智汇值')).toBeTruthy())
    expect(getByText('1000.50 智汇值')).toBeTruthy()
    expect(getByText('2000.00 智汇值')).toBeTruthy()
  })

  it('加载失败:显示错误信息', async () => {
    apiMocks.getBalance.mockResolvedValue({ success: false, error: '余额查询失败' })
    const { getAllByText } = render(<WalletScreen />)

    // UNIAPP_TEXT 映射:wallet.loadFailed→加载失败
    await waitFor(() => {
      expect(getAllByText('加载失败').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('加载失败无 error 字段:使用默认消息', async () => {
    apiMocks.getBalance.mockResolvedValue({ success: false })
    const { getAllByText } = render(<WalletScreen />)

    await waitFor(() => {
      expect(getAllByText('加载失败').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('余额为 null 时显示 — 占位符', async () => {
    apiMocks.getBalance.mockResolvedValue({
      success: true,
      data: {
        balanceCents: null,
        dailyCents: null,
        reservedCents: 0,
        frozenCents: null,
        availableCents: null,
        totalEarnedCents: 0,
        totalSpentCents: 0,
        level: 0,
        experience: 0,
        commissionTotalCents: null,
        withdrawableCents: null,
        withdrawalPendingCents: null,
        withdrawnCents: null,
      },
    })
    const { getByText, getAllByText } = render(<WalletScreen />)

    await waitFor(() => expect(getByText('可用智汇值')).toBeTruthy())
    expect(getAllByText((content: string) => content.includes('—')).length).toBeGreaterThanOrEqual(
      1,
    )
  })
})

describe('WithdrawScreen 提现流程', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    alertCallbacks.length = 0
    // WithdrawScreen 挂载即拉余额 + 已绑定卡列表；未显式 mock 时给稳定的空成功响应。
    apiMocks.getBalance.mockResolvedValue({ success: true, data: mockBalance })
    apiMocks.fetchApi.mockResolvedValue({ success: true, data: [] })
  })

  it('金额无效(非数字):显示 amountInvalid', async () => {
    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)

    const input = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'abc' } })
    fireEvent.click(getByText('withdraw.submit'))

    await waitFor(() => expect(getByText('withdraw.amountInvalid')).toBeTruthy())
  })

  it('金额为 0:显示 amountInvalid', async () => {
    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)

    const input = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(input, { target: { value: '0' } })
    fireEvent.click(getByText('withdraw.submit'))

    await waitFor(() => expect(getByText('withdraw.amountInvalid')).toBeTruthy())
  })

  it('金额低于最低值:显示 minAmount', async () => {
    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)

    const input = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(input, { target: { value: '5' } })
    fireEvent.click(getByText('withdraw.submit'))

    await waitFor(() => expect(getByText('withdraw.minAmount')).toBeTruthy())
  })

  it('提现成功:显示成功 toast', async () => {
    apiMocks.fetchApi.mockResolvedValue({ success: true })

    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)

    const input = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(input, { target: { value: '100' } })
    fireEvent.change(getByPlaceholderText('请输入收款账户'), {
      target: { value: '4111111111111111' },
    })
    fireEvent.click(getByText('withdraw.submit'))
    await waitFor(() => expect(alertCallbacks.length).toBeGreaterThanOrEqual(1))
    alertCallbacks[alertCallbacks.length - 1]!()

    await waitFor(() => expect(getByText('withdraw.success')).toBeTruthy())
    const withdrawCall = apiMocks.fetchApi.mock.calls.find(([url]) =>
      String(url).includes('/zhihui-value/withdraw'),
    )
    expect(withdrawCall).toBeTruthy()
    const [url, init] = withdrawCall!
    expect(url).toContain('/zhihui-value/withdraw')
    expect(init.method).toBe('POST')
    const body = JSON.parse(init.body)
    // XUI-014:输入 100 元 ⇒ 后端分单位 10000 分(旧实现直接送 100,实提缩水 100 倍)
    expect(body.amount).toBe(10000)
    expect(body.accountType).toBe('bank')
    expect(body.account).toBe('4111111111111111')
  })

  it('XUI-014:余额按分→智汇值展示,提现金额按智汇值→分提交', async () => {
    // getBalance 的 withdrawableCents 单位是分(与 WalletScreen.mockBalance 同源)
    apiMocks.getBalance.mockResolvedValue({
      success: true,
      data: { ...mockBalance, availableCents: 100050, withdrawableCents: 100050 },
    })
    apiMocks.fetchApi.mockResolvedValue({ success: true })

    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)

    // 改前:直接把 100050 当智汇值显示成 "100050.00"
    await waitFor(() => expect(getByText('1000.50')).toBeTruthy())

    const input = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(input, { target: { value: '100' } })
    fireEvent.change(getByPlaceholderText('请输入收款账户'), {
      target: { value: '4111111111111111' },
    })
    fireEvent.click(getByText('withdraw.submit'))
    await waitFor(() => expect(alertCallbacks.length).toBeGreaterThanOrEqual(1))
    alertCallbacks[alertCallbacks.length - 1]!()

    await waitFor(() => expect(getByText('withdraw.success')).toBeTruthy())
    const [, init] = apiMocks.fetchApi.mock.calls.find(([url]) =>
      String(url).includes('/zhihui-value/withdraw'),
    )!
    expect(JSON.parse(init.body).amount).toBe(10000)
  })

  it('提现失败(HTTP 非 200):显示 failed', async () => {
    apiMocks.fetchApi.mockResolvedValue({ success: false })

    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)

    const input = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(input, { target: { value: '100' } })
    fireEvent.change(getByPlaceholderText('请输入收款账户'), {
      target: { value: '4111111111111111' },
    })
    fireEvent.click(getByText('withdraw.submit'))
    await waitFor(() => expect(alertCallbacks.length).toBeGreaterThanOrEqual(1))
    alertCallbacks[alertCallbacks.length - 1]!()

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith('withdraw.failed', { kind: 'error' }),
    )
  })

  it('提现失败(网络异常):显示 failed', async () => {
    apiMocks.fetchApi.mockRejectedValue(new Error('network'))

    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)

    const input = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(input, { target: { value: '100' } })
    fireEvent.change(getByPlaceholderText('请输入收款账户'), {
      target: { value: '4111111111111111' },
    })
    fireEvent.click(getByText('withdraw.submit'))
    await waitFor(() => expect(alertCallbacks.length).toBeGreaterThanOrEqual(1))
    alertCallbacks[alertCallbacks.length - 1]!()

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith('withdraw.failed', { kind: 'error' }),
    )
  })

  it('未选卡且未填账户:阻止提交并提示', async () => {
    apiMocks.fetchApi.mockResolvedValue({ success: true })

    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)

    const amountInput = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(amountInput, { target: { value: '50' } })
    fireEvent.click(getByText('withdraw.submit'))

    await waitFor(() => expect(getByText('withdraw.bankCardPlaceholder')).toBeTruthy())
    expect(alertCallbacks).toHaveLength(0)
    expect(
      apiMocks.fetchApi.mock.calls.filter(([url]) => String(url).includes('/zhihui-value/withdraw')),
    ).toHaveLength(0)
  })

  it('历史只读投影卡不进入提现选卡', async () => {
    apiMocks.fetchApi.mockImplementation((url: string) => {
      if (String(url).includes('/zhihui-value/bank-cards')) {
        return Promise.resolve({
          success: true,
          data: [
            {
              id: 'readonly-1',
              number: '**** **** **** 9999',
              holder: '历史持卡人',
              bankName: '历史银行',
              isDefault: true,
              readOnly: true,
            },
            {
              id: 'editable-1',
              number: '**** **** **** 1111',
              holder: '可编辑持卡人',
              bankName: '可编辑银行',
              isDefault: false,
              readOnly: false,
            },
          ],
        })
      }
      return Promise.resolve({ success: true })
    })

    const { getByText, queryByText } = render(<WithdrawScreen />)
    await waitFor(() => expect(getByText(/可编辑银行/)).toBeTruthy())
    // 历史提现投影只有掩码、没有可解密绑定 id，不能出现在选择列表。
    expect(queryByText(/历史银行/)).toBeNull()
  })

  it('已绑定默认卡:自动选中并只提交 bankCardId', async () => {
    apiMocks.fetchApi.mockImplementation((url: string) => {
      if (String(url).includes('/zhihui-value/bank-cards')) {
        return Promise.resolve({
          success: true,
          data: [
            {
              id: 'card-1',
              number: '**** **** **** 1111',
              holder: '张三',
              bankName: '测试银行',
              isDefault: true,
            },
          ],
        })
      }
      return Promise.resolve({ success: true })
    })

    const { getByPlaceholderText, getByText } = render(<WithdrawScreen />)
    await waitFor(() => expect(getByText(/测试银行/)).toBeTruthy())

    const amountInput = getByPlaceholderText('withdraw.amountPlaceholder') as HTMLInputElement
    fireEvent.change(amountInput, { target: { value: '50' } })
    fireEvent.click(getByText('withdraw.submit'))
    await waitFor(() => expect(alertCallbacks.length).toBeGreaterThanOrEqual(1))
    alertCallbacks[alertCallbacks.length - 1]!()

    await waitFor(() => expect(getByText('withdraw.success')).toBeTruthy())
    const [, init] = apiMocks.fetchApi.mock.calls.find(([url]) =>
      String(url).includes('/zhihui-value/withdraw'),
    )!
    const body = JSON.parse(init.body)
    expect(body).toMatchObject({ amount: 5000, accountType: 'bank', bankCardId: 'card-1' })
    expect(body.account).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
