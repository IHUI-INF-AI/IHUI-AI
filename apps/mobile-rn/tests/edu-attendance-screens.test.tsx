// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 考勤三屏(mobile-rn 端)行为用例。立因:该三屏此前零用例,RN 侧「只能看不能操作」从未被钉住。
 *
 * 钉的五格:
 *  ① 挂载只发一次取列表,且路径 + 查询参数逐字正确(含「业务日按 UTC+8 切」那一格);
 *  ② 签到/签退/自签/扫码各打各的端点,失败把后端 message 原样上屏(appAlert),不静默;
 *  ③ 学生本人页只取自己的考勤:即使调用方塞进 studentId 也不得当查询依据、客户端不送身份
 *     (AGENTS §5「认证不等于授权」);
 *  ④ 写操作成功后重新取列表,不做本地乐观更新(以服务端回读为准);
 *  ⑤ 2026-11 契约收口:写接口 payload **不含 status**(状态由服务端按该班规则现算)、
 *     代签只发当日业务日(跨日行当场拒发,不发注定 400 的请求)、
 *     早退(early)自此真会由服务端产出 ⇒ 色档/文案五档齐备且四屏同源。
 *
 * 机制照抄本仓既有 RN 用例(tests/security-ip-panel.test.tsx 与 tests/session-expiry-navigation.test.ts):
 * 局部 vi.mock 替掉宿主(RN/图标/相机/共享控制台屏/底部弹层),取词走**真词包** ⇒ 断言的是文案本身。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
// @typescript-eslint/consistent-type-imports 禁止内联 import() 类型 ⇒ 顶层 type 别名
import type * as I18nModule from '../src/i18n'
import { translate } from '@ihui/i18n/loader'
import { messages } from '../src/i18n'

type ApiResult =
  { success: true; data: unknown } | { success: false; error: string; status?: number }
type AlertButton = { text?: string; onPress?: () => void; style?: string }
type LocalRowView = { id: string; cells: Record<string, string>; badgeTone?: string }

const ok = (data: unknown): ApiResult => ({ success: true, data })
const fail = (error: string, status?: number): ApiResult => ({ success: false, error, status })
/**
 * 「当日业务日」用**独立算法**量:直接问 Intl 要 Asia/Shanghai 的年月日,
 * 不抄屏内那句 `Date.now()+8*3600_000`(抄同一把尺子就量不出它弯了,AGENTS §22c)。
 */
const shanghaiDay = (at: Date): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at)
const todayShanghai = (): string => shanghaiDay(new Date())
/** 上一个业务日:跨日行用例的输入(必须与当日不同,且逐字是 YYYY-MM-DD) */
const yesterdayShanghai = (): string => shanghaiDay(new Date(Date.now() - 24 * 3600_000))

function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void } {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

/**
 * 共享端点替身:调用点已改走 @ihui/api-client 的领域函数 ⇒ 断言读各函数的入参,
 * 不再拼 URL(方法/路径已在共享层钉死,端侧可见的只有「打了哪个端点、带了什么参数」)。
 */
const api = vi.hoisted(() => {
  const impl = async (_a?: unknown, _b?: unknown): Promise<unknown> => ({
    success: true as const,
    data: { list: [] },
  })
  return {
    eduAttendanceList: vi.fn(impl),
    eduAttendanceStats: vi.fn(impl),
    eduAttendanceCheckIn: vi.fn(impl),
    eduAttendanceCheckOut: vi.fn(impl),
    eduAttendanceBatchCheckIn: vi.fn(impl),
    eduMyAttendance: vi.fn(impl),
    eduAttendanceSelfCheckIn: vi.fn(impl),
    eduParentChildAttendance: vi.fn(impl),
    eduClassList: vi.fn(impl),
    eduAttendanceQrcode: vi.fn(impl),
    eduAttendanceQrcodeCheckIn: vi.fn(impl),
    eduAttendanceRule: vi.fn(impl),
    eduAttendanceRuleRotateQrSecret: vi.fn(impl),
    eduAttendanceRuleSave: vi.fn(impl),
  }
})

/** 替身捕获面:断言只读这些记录,不读组件内部状态。 */
const h = vi.hoisted(() => ({
  alerts: [] as Array<{
    title: string
    message?: string
    buttons?: Array<Record<string, unknown>>
  }>,
  tables: [] as Array<Record<string, unknown>>,
  camera: undefined as Record<string, unknown> | undefined,
  navigations: [] as string[],
  goBackCalls: 0,
  permission: { granted: true, status: 'granted', canAskAgain: true } as Record<string, unknown>,
  authUser: { user: { id: 'stu-own' } as { id: string } | null },
  authed: true,
}))

vi.mock('@ihui/api-client', () => api)

// ---- 宿主替身 -----------------------------------------------------------------
vi.mock('react-native', () => {
  const mk = (tag: string) => {
    function HostElement(props: {
      children?: ReactNode
      onPress?: () => void
      [k: string]: unknown
    }) {
      const { style, onPress, children, ...rest } = props
      const flat = (v: unknown): unknown =>
        Array.isArray(v) ? Object.assign({}, ...v.filter(Boolean).map(flat)) : v
      return createElement(tag, { ...rest, onClick: onPress, style: flat(style) }, children)
    }
    return HostElement
  }
  return {
    Platform: {
      OS: 'ios',
      Version: 17,
      select: <T,>(o: Record<string, T>) => o.ios ?? o.native ?? o.default,
    },
    Appearance: { getColorScheme: () => 'light', addChangeListener: () => ({ remove() {} }) },
    useColorScheme: () => 'light',
    // use-dialog-height 走 useWindowDimensions;替身缺这一项会让整屏挂载即抛。
    useWindowDimensions: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }),
    View: mk('div'),
    Text: mk('span'),
    Pressable: mk('button'),
    TouchableOpacity: mk('button'),
    ActivityIndicator: () => createElement('div', null, 'loading'),
    ScrollView: mk('div'),
    Modal: (props: { visible?: boolean; children?: unknown }) =>
      props.visible === false ? null : createElement('div', null, props.children as never),
    Linking: { openSettings: vi.fn(async () => undefined) },
    StyleSheet: {
      create: <T extends object>(s: T) => s,
      flatten: (s: unknown) => s,
      absoluteFill: {},
    },
  }
})

vi.mock('lucide-react-native', () => ({
  QrCode: () => createElement('i', { 'data-icon': 'qr' }),
  ScanLine: () => createElement('i', { 'data-icon': 'scan' }),
  ChevronLeft: () => createElement('i', { 'data-icon': 'chevron' }),
  RefreshCw: () => createElement('i', { 'data-icon': 'refresh' }),
  BarChart3: () => createElement('i', { 'data-icon': 'bar-chart' }),
  // @ihui/rn-app 替身转发真 SettingsScreen,模块求值即取这五个图标
  Check: () => createElement('i', { 'data-icon': 'check' }),
  ChevronRight: () => createElement('i', { 'data-icon': 'chevron-right' }),
  Moon: () => createElement('i', { 'data-icon': 'moon' }),
  Sun: () => createElement('i', { 'data-icon': 'sun' }),
  // 2026-12-15:ScreenStates 空态/错误态默认图标改真图标库(Inbox/TriangleAlert),
  // 整包 mock 缺一枚就在渲染期抛「No export is defined」——补进同一张名单。
  Inbox: () => createElement('i', { 'data-icon': 'inbox' }),
  TriangleAlert: () => createElement('i', { 'data-icon': 'triangle-alert' }),
}))

vi.mock('react-native-qrcode-svg', () => ({
  default: (props: { value?: string }) =>
    createElement('div', { 'data-testid': 'qr-code', 'data-value': props.value ?? '' }),
}))

vi.mock('expo-camera', () => ({
  CameraView: (props: Record<string, unknown>) => {
    h.camera = props
    return createElement('div', { 'data-testid': 'camera' })
  },
  useCameraPermissions: () => [h.permission, vi.fn(async () => h.permission)],
}))

vi.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: (name: string) => h.navigations.push(name),
    goBack: () => {
      h.goBackCalls += 1
    },
    addListener: () => () => undefined,
  }),
  // 孩子考勤屏按 route.params.childId 取数 ⇒ 替身给出稳定的那一个
  useRoute: () => ({ params: { childId: 'child-1' } }),
}))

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
  // 2026-12-14:按钮基座与同窗弹层宿主同属 ui-native 公共出口。
  // Button 替身保留 children(套件靠文字找按钮)与 onPress(点击要能触发业务),
  // 渲染成带 onClick 的元素;写成 () => null 会把按钮文字一起吞掉。
  Button: (props: { children?: unknown; onPress?: () => void; disabled?: boolean }) =>
    createElement(
      'div',
      { onClick: props.disabled ? undefined : props.onPress },
      props.children as never,
    ),
  Input: (props: Record<string, unknown>) => {
    const { onChangeText, ...rest } = props
    void onChangeText
    return createElement('input', rest)
  },
  Switch: (props: { checked?: boolean; onCheckedChange?: (v: boolean) => void }) =>
    createElement('button', {
      role: 'switch',
      'aria-checked': props.checked,
      onClick: () => props.onCheckedChange?.(!props.checked),
    }),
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
  Tappable: (props: { children?: ReactNode; onPress?: () => void; [k: string]: unknown }) => {
    const { children, onPress, style, ...rest } = props
    // style 可能是 RN 的数组形态;react-dom 只认扁平对象,直接下发会抛「set on proxy」
    const flat = (v: unknown): unknown =>
      Array.isArray(v) ? Object.assign({}, ...v.filter(Boolean).map(flat)) : v
    return createElement(
      'button',
      { ...rest, onClick: onPress, style: flat(style) },
      typeof children === 'function'
        ? (children as unknown as (s: { pressed: boolean }) => ReactNode)({ pressed: false })
        : children,
    )
  },
  // 加载态单源(@ihui/ui-native 的 Loading);本套件判的是取数时机,不判转圈外观
  Loading: () => null,
}))

/**
 * 通用控制台列表屏(真身在 packages/app,渲染面由它自己的套件负责)。
 * 这里只捕获 props + 行点击出口 ⇒ 判的是「考勤屏把哪些数据/回调交给了它」。
 */
vi.mock('@ihui/rn-app', () => ({
  // 2026-12-14:分类菜单唯一组件。替身必须把 items 的 label 全渲染出来且可点 ——
  // 真组件收起态只回显当前值、面板展开才列全,套件正是点「一年级·1 班」这一项来选出码班;
  // 写成 () => null 会把选项一起吞掉(实测 3 例红在 getByText 找不到班级)。
  CategoryMenu: (props: {
    items: ReadonlyArray<{ id: string; label: string }>
    onSelect: (id: string) => void
  }) =>
    createElement(
      'div',
      null,
      props.items.map((item) =>
        createElement('div', { key: item.id, onClick: () => props.onSelect(item.id) }, item.label),
      ),
    ),
  BackChevron: () => null,
  PageShell: Object.assign(
    ({ children, header }: { children?: ReactNode; header?: ReactNode }) =>
      createElement('div', null, header, children),
    {
      Header: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
    },
  ),
  PageHeader: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
  PageHeaderTitle: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
  ErrorState: ({ message }: { message?: string }) => createElement('div', null, message ?? null),
  getTokens: () => ({
    surface: { bg: '#ffffff', card: '#fafafa' },
    brand: { cta: '#000000', ctaForeground: '#ffffff' },
    // 出码屏选中态胶囊的描边走 brandAccent.deep(2026-09-26 规矩:本项目没有纯黑描边),
    // token mock 必须带上,否则 createQrStyles 在 mount 期就 TypeError。
    brandAccent: { deep: '#4a7a96' },
    text: { primary: '#111111', secondary: '#666666' },
    border: { light: '#eeeeee' },
    // 2026-12-14 描边角色收口:动作区/出码屏改取 line.container(容器描边不得取墨档),
    // mock 少这一档会在 createAttendanceActionStyles 的 StyleSheet.create 顶层就崩。
    stroke: { default: 'rgba(0,0,0,0.10)' },
    line: {
      divider: 'rgba(0,0,0,0.06)',
      container: 'rgba(0,0,0,0.10)',
      containerStrong: 'rgba(0,0,0,0.18)',
      inverse: 'rgba(255,255,255,0.20)',
      focus: '#000000',
      selected: '#4a7a96',
      danger: '#dc2626',
    },
    error: { text: '#cc0000', onBg: '#cc0000' },
    gray: { black: '#000000' },
  }),
  // 2026-12-15:出码屏从 barrel 具名取 EmptyState(第五个名字),内联工厂不经过别名替身,
  // 少这枚整屏 render 就抛 "No EmptyState export is defined on the mock"。
  EmptyState: ({ title }: { title?: string }) =>
    createElement('div', { 'data-testid': 'empty-state' }, title ?? ''),
  ConsoleTableScreen: (props: Record<string, unknown>) => {
    h.tables.push(props)
    const rows = (props.rows as LocalRowView[] | undefined) ?? []
    const onRowPress = props.onRowPress as ((row: LocalRowView) => void) | undefined
    const onRefresh = props.onRefresh as (() => void) | undefined
    const error = props.error as string | null | undefined
    return createElement(
      'div',
      { 'data-testid': 'console-table' },
      createElement('span', null, String(props.title ?? '')),
      error ? createElement('span', { 'data-testid': 'table-error' }, error) : null,
      props.loading ? createElement('span', { 'data-testid': 'table-loading' }, 'loading') : null,
      rows.map((row) =>
        createElement(
          'button',
          { key: row.id, onClick: () => onRowPress?.(row), 'data-row': row.id },
          Object.entries(row.cells).map(([k, v]) =>
            createElement('span', { key: `${row.id}-${k}`, 'data-cell': k }, v),
          ),
        ),
      ),
      createElement(
        'button',
        { onClick: () => onRefresh?.(), 'data-testid': 'console-refresh' },
        'refresh',
      ),
    )
  },
}))

/** 底部弹层:appAlert 是本端唯一「上屏」通道 ⇒ 必须捕获参数,不真渲染。 */
vi.mock('../src/components/BottomPops', () => ({
  appAlert: (title: string, message?: string, buttons?: AlertButton[]) => {
    h.alerts.push({
      title,
      message,
      buttons: buttons as Array<Record<string, unknown>> | undefined,
    })
  },
}))

vi.mock('../src/context/ThemeContext', () => ({
  useTheme: () => ({ resolvedTheme: 'light' as const }),
}))

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: h.authUser.user }),
}))

// 扫码屏的登录态走 store selector 形态 ⇒ 替身保持「选择器真跑」语义
vi.mock('../src/stores/auth-store', () => ({
  selectIsAuthenticated: (s: { authenticated: boolean }) => s.authenticated,
  useAuthStore: (selector: (s: { authenticated: boolean }) => boolean) =>
    selector({ authenticated: h.authed }),
}))

// 真词包取词;t 必须引用稳定(屏内 load=useCallback([t]),每渲染换新对象会重复取列表 ⇒ 假失败)
vi.mock('../src/i18n', async (importOriginal) => {
  const mod = (await importOriginal()) as typeof I18nModule
  const { translate: tr } = await import('@ihui/i18n/loader')
  const zh = mod.messages['zh-CN']
  const t = (key: string, params?: Record<string, string | number>) =>
    tr(zh, key, { params, locale: 'zh-CN' })
  const value = { locale: 'zh-CN' as const, setLocale: async () => undefined, t }
  return { ...mod, useI18n: () => value }
})

import EduAttendanceScreen from '../src/screens/EduAttendanceScreen'
import EduMyAttendanceScreen from '../src/screens/EduMyAttendanceScreen'
import EduChildAttendanceScreen from '../src/screens/EduChildAttendanceScreen'
import {
  EduAttendanceQrScreen,
  EduAttendanceScanScreen,
} from '../src/screens/EduAttendanceQrScreen'
// 统计参数口径一律取源出口,测试不复算(§22c 禁止第二份判据)
import { attendanceStatsParams } from '../src/components/edu-attendance-stats'

const zhKey = (path: string, params?: Record<string, string | number>): string => {
  const v = translate(messages['zh-CN'], path, { params, locale: 'zh-CN' })
  expect(v, `词包缺 ${path}`).not.toBe(path)
  return v
}

/** 列表取数次数(教师屏只有一枚列表端点) */
const listCalls = (): number => api.eduAttendanceList.mock.calls.length
/** 统计区取数次数:与列表严格分开数 */
const statsCalls = (): number => api.eduAttendanceStats.mock.calls.length
/** 全部端点替身的调用总次数:钉「没多发请求」用这一个读数 */
const allCalls = (): number => Object.values(api).reduce((n, fn) => n + fn.mock.calls.length, 0)
/**
 * 挂载期取数面的等价强度断言。旧形态是「总共只发 1 次」——统计区上线后那个 1 已是假前提,
 * 收窄成三条同强度:列表恰好 1 次 ∧ 统计恰好 1 次 ∧ 其余端点一次都没打。禁止改成 toBeGreaterThan。
 */
const assertMountFetches = (label: string): void => {
  expect(listCalls(), `${label}:列表取数不是恰好一次`).toBe(1)
  expect(statsCalls(), `${label}:统计取数不是恰好一次`).toBe(1)
  const others = Object.entries(api)
    .filter(([name]) => name !== 'eduAttendanceList' && name !== 'eduAttendanceStats')
    .flatMap(([name, fn]) => fn.mock.calls.map(() => name))
  expect(others, `${label}:多打了第三种端点`).toEqual([])
}
const lastAlert = (): { title: string; message?: string; buttons?: AlertButton[] } => {
  const a = h.alerts.at(-1)
  if (!a) throw new Error('没有任何 appAlert 上屏 ⇒ 尺子失效')
  return a as { title: string; message?: string; buttons?: AlertButton[] }
}
const pressButton = (text: string): void => {
  const btn = lastAlert().buttons?.find((b) => b.text === text)
  if (!btn) throw new Error(`弹层里没有「${text}」按钮:${JSON.stringify(lastAlert().buttons)}`)
  btn.onPress?.()
}
/** 排空一拍微任务 + effect:任何因依赖不稳定而多发的取列表都会在这一拍里现形 */
const settle = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
  await new Promise<void>((r) => queueMicrotask(r))
}
const resetCapture = (): void => {
  h.alerts.length = 0
  h.tables.length = 0
  h.camera = undefined
  h.navigations.length = 0
  h.goBackCalls = 0
  h.authed = true
  h.permission = { granted: true, status: 'granted', canAskAgain: true }
  h.authUser.user = { id: 'stu-own' }
  for (const fn of Object.values(api)) {
    fn.mockReset()
    fn.mockImplementation(async () => ok({ list: [] }))
  }
}

/**
 * 教师列表行的默认形态:date = **当前上海业务日**(新契约下代签只认当日),
 * 需要「跨日行」的用例自己覆盖 date ⇒ 每枚行按调用时刻现算,不共用模块加载时的旧读数。
 */
const teacherRow = (over: Record<string, unknown> = {}) => ({
  id: 'rec-1',
  studentId: 'stu-1',
  classId: 'cls-1',
  date: todayShanghai(),
  checkInTime: null,
  checkOutTime: null,
  status: 'absent',
  remark: null,
  ...over,
})
const latestRows = (): LocalRowView[] => (h.tables.at(-1)?.rows as LocalRowView[] | undefined) ?? []
/** 某端点首次请求的入参(取不到即尺子失效,不用空对象冒充"没带参数") */
const firstArg = (fn: { mock: { calls: Array<Array<unknown>> } }): Record<string, unknown> => {
  const arg = fn.mock.calls[0]?.[0]
  if (!arg || typeof arg !== 'object') throw new Error('端点首次调用没带参数 ⇒ 尺子失效')
  return arg as Record<string, unknown>
}

describe('考勤屏 · 教师侧 EduAttendanceScreen', () => {
  beforeEach(() => {
    cleanup()
    resetCapture()
  })

  it('① 挂载只发一次取列表,date 参数逐字正确(UTC+8 业务日)', async () => {
    api.eduAttendanceList.mockImplementation(async () => ok({ list: [teacherRow()] }))
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(screen.getByText('stu-1')).toBeTruthy())
    expect(api.eduAttendanceList.mock.calls[0]?.[0]).toEqual({ date: todayShanghai() })
    expect(api.eduAttendanceList.mock.calls[0], '取列表不该带第二参数(方法/请求体)').toHaveLength(1)
    await settle()
    assertMountFetches('挂载期')
    // 统计区必须按「当日 + 首行班级」取数(口径来自源出口,测试不复算日期窗口)
    expect(api.eduAttendanceStats.mock.calls[0]?.[0], '统计取数的参数与源出口算出的不一致').toEqual(
      attendanceStatsParams({ date: todayShanghai(), classId: 'cls-1' }),
    )
    expect(screen.getByText(zhKey('eduAttendance.status.absent'))).toBeTruthy()
    // 阳性对照:同一把尺子在真有条目时确实读到了行(上一条不是恒真)
    expect(latestRows()[0]?.cells['student']).toBe('stu-1')
  })

  it('⑥ 统计区挂掉不带走列表区:失败当场回显且列表照常可操作(正反成对)', async () => {
    api.eduAttendanceStats.mockImplementation(async () => fail('boom'))
    api.eduAttendanceList.mockImplementation(async () => ok({ list: [teacherRow()] }))
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(screen.getByText('stu-1')).toBeTruthy())
    await waitFor(() =>
      expect(screen.getByText(new RegExp(zhKey('eduAttendance.loadStatsFailed')))).toBeTruthy(),
    )
    // 列表区仍可操作:整班点名入口还在(统计区失败把整屏打挂会在这里翻红)
    expect(screen.getByText(zhKey('eduAttendance.batchTitle'))).toBeTruthy()

    // 正向对照:同一把尺子在统计成功时必须读不到那条回显 ⇒ 上一条不是恒真
    cleanup()
    resetCapture()
    api.eduAttendanceList.mockImplementation(async () => ok({ list: [teacherRow()] }))
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(listCalls()).toBe(1))
    await settle()
    expect(screen.queryByText(new RegExp(zhKey('eduAttendance.loadStatsFailed')))).toBeNull()
  })

  it('②④⑤ 行操作「签到」= 打 check-in 端点,payload 取自服务端行且不含 status;成功后重取列表', async () => {
    api.eduAttendanceList.mockImplementation(async () => ok({ list: [teacherRow()] }))
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(screen.getByText('stu-1')).toBeTruthy())
    fireEvent.click(screen.getByText('stu-1'))
    expect(lastAlert().message, '行操作应先弹「选择操作」').toBe(
      zhKey('eduAttendance.chooseAction'),
    )
    pressButton(zhKey('eduAttendance.checkIn'))
    await waitFor(() =>
      expect(api.eduAttendanceCheckIn.mock.calls.length, '没发出 check-in 请求').toBe(1),
    )
    expect(firstArg(api.eduAttendanceCheckIn)).toEqual({
      studentId: 'stu-1',
      classId: 'cls-1',
      date: todayShanghai(),
    })
    expect(
      Object.keys(firstArg(api.eduAttendanceCheckIn)),
      '状态由服务端按该班规则现算 ⇒ 代签 payload 不得再自报 status',
    ).not.toContain('status')
    expect(lastAlert().message).toBe(zhKey('eduAttendance.actionDone'))
    await waitFor(() => expect(listCalls(), '签到成功后没回读列表').toBe(2))
    expect(api.eduAttendanceCheckOut.mock.calls, '签到不该顺带发签退').toHaveLength(0)
  })

  it('②⑤ 签退 = 打 check-out 端点(date 是记录定位键、payload 不含 status);被服务端拒时后端 message 上屏且不重取列表', async () => {
    const reason = '该学生今天还没有签到记录'
    api.eduAttendanceList.mockImplementation(async () => ok({ list: [teacherRow()] }))
    api.eduAttendanceCheckOut.mockImplementation(async () => fail(reason, 400))
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(screen.getByText('stu-1')).toBeTruthy())
    fireEvent.click(screen.getByText('stu-1'))
    pressButton(zhKey('eduAttendance.checkOut'))
    await waitFor(() => expect(api.eduAttendanceCheckOut.mock.calls.length).toBe(1))
    expect(firstArg(api.eduAttendanceCheckOut)).toEqual({
      studentId: 'stu-1',
      classId: 'cls-1',
      date: todayShanghai(),
    })
    expect(
      Object.keys(firstArg(api.eduAttendanceCheckOut)),
      '签退后状态由服务端重判 ⇒ 端上不得自报 status',
    ).not.toContain('status')
    expect(lastAlert().message, '失败必须把后端 message 原样上屏').toContain(reason)
    expect(lastAlert().message).toContain(zhKey('eduAttendance.actionFailed'))
    expect(listCalls(), '失败不得顺手重取列表冒充刷新').toBe(1)
    // 界面仍是服务端上一次回读的值(没被本地改成「已签退」)
    expect(latestRows()[0]?.cells['status']).toBe(zhKey('eduAttendance.status.absent'))
  })

  it('⑤ 跨日行:代签当场点名并拒发 check-in,同一行的签退照发且带行自己的 date', async () => {
    const stale = yesterdayShanghai()
    api.eduAttendanceList.mockImplementation(async () =>
      ok({ list: [teacherRow({ date: stale })] }),
    )
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(screen.getByText('stu-1')).toBeTruthy())
    fireEvent.click(screen.getByText('stu-1'))
    pressButton(zhKey('eduAttendance.checkIn'))
    expect(lastAlert().message).toBe(zhKey('eduAttendance.onlyTodayCheckIn'))
    expect(
      api.eduAttendanceCheckIn.mock.calls,
      '非当日行却发出了代签请求(新契约下必 400)',
    ).toHaveLength(0)
    expect(listCalls()).toBe(1)
    // 阳性对照:同一实例上「签退」这一腿没被同一条护栏误伤 ⇒ 上一条的 0 不是恒真
    fireEvent.click(screen.getByText('stu-1'))
    pressButton(zhKey('eduAttendance.checkOut'))
    await waitFor(() => expect(api.eduAttendanceCheckOut.mock.calls.length).toBe(1))
    expect(firstArg(api.eduAttendanceCheckOut)).toEqual({
      studentId: 'stu-1',
      classId: 'cls-1',
      date: stale,
    })
  })

  it('⑤ 早退(early)有独立文案与色档:服务端签退重判自此真会产出它', async () => {
    const order = ['present', 'late', 'early', 'absent', 'leave'] as const
    // 期望档位在测试里逐条写死(不 import 屏内映射,否则改成什么它都跟着绿)
    const tones: Record<(typeof order)[number], string> = {
      present: 'ok',
      late: 'warn',
      early: 'warn',
      absent: 'danger',
      leave: 'muted',
    }
    api.eduAttendanceList.mockImplementation(async () =>
      ok({
        list: order.map((s, i) => teacherRow({ id: `rec-${i}`, studentId: `stu-${i}`, status: s })),
      }),
    )
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(screen.getByText('stu-2')).toBeTruthy())
    const byId = new Map(latestRows().map((r) => [r.id, r]))
    for (const [i, s] of order.entries()) {
      const row = byId.get(`rec-${i}`)
      if (!row) throw new Error(`第 ${i} 行没被渲染 ⇒ 尺子失效`)
      expect(row.cells['status'], `${s} 未取到词表文案(落回原始协议码)`).toBe(
        zhKey(`eduAttendance.status.${s}`),
      )
      expect(row.badgeTone, `${s} 的色档不是登记的那一档`).toBe(tones[s])
    }
    // 阳性对照:早退与"未知状态"必须不同名(缺词表时它会退化成 'early' 原文)
    expect(zhKey('eduAttendance.status.early')).not.toBe('early')
  })

  it('② 缺 classId 的行:当场点名缺班级并拒发请求(副作用没发生)', async () => {
    api.eduAttendanceList.mockImplementation(async () =>
      ok({ list: [teacherRow({ classId: null })] }),
    )
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(screen.getByText('stu-1')).toBeTruthy())
    fireEvent.click(screen.getByText('stu-1'))
    pressButton(zhKey('eduAttendance.checkIn'))
    expect(lastAlert().message).toBe(zhKey('eduAttendance.needClassId'))
    expect(api.eduAttendanceCheckIn.mock.calls, '缺班级却发出了代签请求').toHaveLength(0)
    expect(listCalls()).toBe(1)
  })

  it('②④⑤ 整班点名成功后重新取列表,回读到达前界面仍是旧值(无乐观更新)', async () => {
    const second = deferred<unknown>()
    let hits = 0
    api.eduAttendanceBatchCheckIn.mockImplementation(async () =>
      ok({ created: 1, skipped: 0, missedIds: [] }),
    )
    api.eduAttendanceList.mockImplementation(async () => {
      hits += 1
      return hits === 1 ? ok({ list: [teacherRow()] }) : second.promise
    })
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(screen.getByText('stu-1')).toBeTruthy())
    fireEvent.click(screen.getByText(zhKey('eduAttendance.batchTitle')))
    pressButton('cls-1')
    await waitFor(() => expect(api.eduAttendanceBatchCheckIn.mock.calls.length).toBe(1))
    expect(firstArg(api.eduAttendanceBatchCheckIn)).toEqual({
      classId: 'cls-1',
      date: todayShanghai(),
    })
    expect(
      Object.keys(firstArg(api.eduAttendanceBatchCheckIn)),
      '点名状态由服务端现算 ⇒ payload 不得带 status',
    ).not.toContain('status')
    await waitFor(() => expect(listCalls(), '点名后没重新取列表').toBe(2))
    // 第二次取列表尚未回读 ⇒ 界面必须仍是旧状态(本地乐观改状态会在这里翻红)
    expect(latestRows()[0]?.cells['status']).toBe(zhKey('eduAttendance.status.absent'))
    expect(lastAlert().message).toBe(
      zhKey('eduAttendance.batchResult', { created: 1, skipped: 0, missed: 0 }),
    )
    second.resolve(ok({ list: [teacherRow({ status: 'present' })] }))
    await waitFor(() =>
      expect(latestRows()[0]?.cells['status']).toBe(zhKey('eduAttendance.status.present')),
    )
    expect(listCalls()).toBe(2)
  })

  it('④ 无可选班级时拒发点名请求并当场点名(而不是发一个空 classId)', async () => {
    api.eduAttendanceList.mockImplementation(async () => ok({ list: [] }))
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(listCalls()).toBe(1))
    fireEvent.click(screen.getByText(zhKey('eduAttendance.batchTitle')))
    expect(lastAlert().message).toBe(zhKey('eduAttendance.noClass'))
    expect(api.eduAttendanceBatchCheckIn.mock.calls).toHaveLength(0)
  })

  it('① 二维码入口只做导航,挂载不因它多发请求', async () => {
    api.eduAttendanceList.mockImplementation(async () => ok({ list: [] }))
    render(createElement(EduAttendanceScreen))
    await waitFor(() => expect(listCalls()).toBe(1))
    await settle()
    const mountTotal = allCalls()
    assertMountFetches('挂载期')
    fireEvent.click(screen.getByText(zhKey('eduAttendance.qrEntry')))
    expect(h.navigations).toEqual(['EduAttendanceQr'])
    // 牙不弱化:入口不得新增任何一次请求(基线由上一条断言钉成 列表1+统计1)
    expect(allCalls(), '点二维码入口多发了请求').toBe(mountTotal)
  })
})

describe('考勤屏 · 学生本人 EduMyAttendanceScreen', () => {
  beforeEach(() => {
    cleanup()
    resetCapture()
  })

  it('①③ 挂载只发一次 attendance/me;调用方塞进来的 studentId 既不当依据也不上送', async () => {
    api.eduMyAttendance.mockImplementation(async () =>
      ok({ list: [{ ...teacherRow(), studentId: 'stu-own', status: 'present' }] }),
    )
    // 以「调用方能传参」的形态渲染:组件本身不收 props,任何被用掉的 studentId 都会出现在请求里
    const Loose = EduMyAttendanceScreen as unknown as (p: { studentId?: string }) => ReactNode
    render(createElement(Loose, { studentId: 'other-stu-999' }))
    await waitFor(() => expect(api.eduMyAttendance.mock.calls.length).toBe(1))
    expect(api.eduMyAttendance.mock.calls[0]?.[0]).toEqual({ date: todayShanghai() })
    await settle()
    expect(allCalls(), '挂载期多发了一次取列表').toBe(1)
    const wire = JSON.stringify([
      api.eduMyAttendance.mock.calls,
      api.eduAttendanceSelfCheckIn.mock.calls,
    ])
    expect(wire, '客户端把 studentId 当查询依据 ⇒ 越权面').not.toContain('studentId')
    expect(wire).not.toContain('other-stu-999')
    expect(wire, '身份不得由客户端自报').not.toContain('stu-own')
    // 阳性对照:本人页确实拿到并渲染了服务端回读的行(上一条的 0 不是恒真)
    // 2026-11-04(CI run 41701328443):fetch 替身是 async 的,settle() 只排空三拍
    // 微任务;机器负载高时 setRecords→重渲染可能落在第四拍之后,当场断言就拿到空表。
    // 这里等的是"渲染出这一行"这个观测结果(RTL 的标准异步断言),不是给产品加等待。
    await waitFor(() =>
      expect(latestRows()[0]?.cells['status']).toBe(zhKey('eduAttendance.status.present')),
    )
  })

  it('②④⑤ 自签 = 打 self-check-in 端点,入参只有当日 date(无 status);成功后回读列表', async () => {
    api.eduMyAttendance.mockImplementation(async () => ok({ list: [] }))
    api.eduAttendanceSelfCheckIn.mockImplementation(async () =>
      ok({ classId: 'cls-1', status: 'late' }),
    )
    render(createElement(EduMyAttendanceScreen))
    await waitFor(() => expect(api.eduMyAttendance.mock.calls.length).toBe(1))
    fireEvent.click(screen.getByText(zhKey('eduMyAttendance.selfCheckIn')))
    await waitFor(() => expect(api.eduAttendanceSelfCheckIn.mock.calls.length).toBe(1))
    expect(firstArg(api.eduAttendanceSelfCheckIn)).toEqual({ date: todayShanghai() })
    expect(
      Object.keys(firstArg(api.eduAttendanceSelfCheckIn)),
      '自签状态由服务端现算 ⇒ payload 不得带 status',
    ).not.toContain('status')
    expect(lastAlert().message).toContain(zhKey('eduAttendance.actionDone'))
    expect(lastAlert().message).toContain(zhKey('eduAttendance.status.late'))
    await waitFor(() =>
      expect(api.eduMyAttendance.mock.calls.length, '自签成功后必须回读列表').toBe(2),
    )
  })

  it('⑤ 本人页渲染早退档:与教师屏同一色档、同一词表(不各写一份映射)', async () => {
    api.eduMyAttendance.mockImplementation(async () =>
      ok({ list: [{ ...teacherRow(), studentId: 'stu-own', status: 'early' }] }),
    )
    render(createElement(EduMyAttendanceScreen))
    await waitFor(() => expect(api.eduMyAttendance.mock.calls.length).toBe(1))
    expect(latestRows()[0]?.cells['status']).toBe(zhKey('eduAttendance.status.early'))
    expect(latestRows()[0]?.badgeTone, '早退落到默认档 = 与未知状态同色').toBe('warn')
  })

  it('③ 未登录:一次请求都不发,点自签也不发(而不是拿空身份去试)', async () => {
    h.authUser.user = null
    render(createElement(EduMyAttendanceScreen))
    await waitFor(() => expect(screen.getByText(zhKey('eduMyAttendance.notLoggedIn'))).toBeTruthy())
    expect(allCalls(), '未登录仍发了取列表请求').toBe(0)
    fireEvent.click(screen.getByText(zhKey('eduMyAttendance.selfCheckIn')))
    expect(api.eduAttendanceSelfCheckIn.mock.calls).toHaveLength(0)
    expect(lastAlert().message).toBe(zhKey('eduMyAttendance.notLoggedIn'))
  })

  it('② 学籍取不到(409)时后端 reason 上屏,不静默、不假装成功', async () => {
    const reason = '未找到你在该班的在册学籍'
    api.eduMyAttendance.mockImplementation(async () => ok({ list: [] }))
    api.eduAttendanceSelfCheckIn.mockImplementation(async () => fail(reason, 409))
    render(createElement(EduMyAttendanceScreen))
    await waitFor(() => expect(api.eduMyAttendance.mock.calls.length).toBe(1))
    fireEvent.click(screen.getByText(zhKey('eduMyAttendance.selfCheckIn')))
    await waitFor(() => expect(lastAlert().message).toContain(reason))
    expect(lastAlert().message).toContain(zhKey('eduAttendance.actionFailed'))
    expect(api.eduMyAttendance.mock.calls.length, '失败不得伪装成刷新').toBe(1)
    // 行内容仍是服务端回读的空列表(没被本地塞进一条「已签到」)
    expect(latestRows()).toHaveLength(0)
  })
})

describe('考勤屏 · 家长侧 EduChildAttendanceScreen', () => {
  beforeEach(() => {
    cleanup()
    resetCapture()
  })

  it('①⑤ 取数只按 route 上的 childId;早退档与教师屏同一色档同一词表(四屏同源)', async () => {
    api.eduParentChildAttendance.mockImplementation(async () =>
      ok({
        list: [
          {
            id: 'rec-1',
            date: '2020-01-02T00:00:00.000Z',
            status: 'early',
            checkInTime: '2020-01-02T01:30:00.000Z',
            checkOutTime: '2020-01-02T06:00:00.000Z',
          },
        ],
      }),
    )
    render(createElement(EduChildAttendanceScreen))
    await waitFor(() => expect(api.eduParentChildAttendance.mock.calls.length).toBe(1))
    expect(api.eduParentChildAttendance.mock.calls[0]).toEqual(['child-1'])
    await settle()
    expect(allCalls(), '挂载期多发了一次请求').toBe(1)
    expect(latestRows()[0]?.cells['date']).toBe('2020-01-02')
    expect(latestRows()[0]?.cells['status']).toBe(zhKey('eduAttendance.status.early'))
    expect(latestRows()[0]?.badgeTone, '早退落到默认档 = 与未知状态同色').toBe('warn')
    expect(latestRows()[0]?.cells['checkOut']).toBe('06:00')
  })
})

describe('考勤屏 · 扫码(EduAttendanceQrScreen / EduAttendanceScanScreen)', () => {
  beforeEach(() => {
    cleanup()
    resetCapture()
  })

  it('① 出码屏挂载只取一次班级清单,未选班绝不预取出码', async () => {
    const payload = JSON.stringify({ type: 'edu-attendance-checkin', token: 'tk-1' })
    api.eduClassList.mockImplementation(async () =>
      ok({ list: [{ id: 'cls-1', name: '一年级', grade: '1 班' }] }),
    )
    api.eduAttendanceQrcode.mockImplementation(async () =>
      ok({
        payload,
        classId: 'cls-1',
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        ttlMs: 60_000,
      }),
    )
    render(createElement(EduAttendanceQrScreen))
    await waitFor(() => expect(api.eduClassList.mock.calls.length).toBe(1))
    await settle()
    expect(allCalls(), '挂载期多发了一次请求').toBe(1)
    expect(api.eduAttendanceQrcode.mock.calls, '没选班就发了出码请求').toHaveLength(0)
    fireEvent.click(screen.getByText('一年级·1 班'))
    await waitFor(() => expect(api.eduAttendanceQrcode.mock.calls.length).toBe(1))
    expect(api.eduAttendanceQrcode.mock.calls[0]?.[0]).toEqual({ classId: 'cls-1' })
    expect(screen.getByTestId('qr-code').getAttribute('data-value')).toBe(payload)
  })

  it('② 出码被拒(400)时后端 message + 下一步原样上屏', async () => {
    const reason = '该班未配置启用中的考勤规则或未设置扫码密钥(qrSecret)'
    api.eduClassList.mockImplementation(async () => ok({ list: [{ id: 'cls-1', name: '一年级' }] }))
    api.eduAttendanceQrcode.mockImplementation(async () => fail(reason, 400))
    render(createElement(EduAttendanceQrScreen))
    await waitFor(() => expect(api.eduClassList.mock.calls.length).toBe(1))
    fireEvent.click(screen.getByText('一年级'))
    await waitFor(() => expect(screen.getByText(reason)).toBeTruthy())
    expect(screen.getByText(zhKey('eduAttendanceQr.nextStepHint'))).toBeTruthy()
    expect(screen.queryByTestId('qr-code'), '出码失败却画出了二维码').toBeNull()
  })

  it('①② 扫码屏:非本系统码零上送;有效码只提交 {token},失败 message 上屏', async () => {
    // 失败档:有效码也必须把后端 message 上屏,且不退屏冒充成功
    api.eduAttendanceQrcodeCheckIn.mockImplementation(async () => fail('二维码已过期', 410))
    render(createElement(EduAttendanceScanScreen))
    await waitFor(() => expect(screen.getByTestId('camera')).toBeTruthy())
    const scan1 = h.camera?.onBarcodeScanned as ((d: { data: string }) => void) | undefined
    if (!scan1) throw new Error('相机层没接上 onBarcodeScanned ⇒ 尺子失效')
    scan1({ data: JSON.stringify({ type: 'other-system', token: 'x' }) })
    expect(lastAlert().message).toBe(zhKey('eduAttendanceQr.scanInvalidCode'))
    expect(
      api.eduAttendanceQrcodeCheckIn.mock.calls,
      '非签到码却被上送 ⇒ 前端替后端做了判定',
    ).toHaveLength(0)
    expect(h.goBackCalls).toBe(0)
    // 阳性对照:同一实例点掉提示后,有效码必须真的提交 ⇒ 上一条的 0 不是恒真
    pressButton(zhKey('common.confirm'))
    api.eduAttendanceQrcodeCheckIn.mockImplementation(async () =>
      ok({ classId: 'cls-1', status: 'present' }),
    )
    scan1({ data: JSON.stringify({ type: 'edu-attendance-checkin', token: 'tk-9' }) })
    await waitFor(() => expect(api.eduAttendanceQrcodeCheckIn.mock.calls.length).toBe(1))
    expect(firstArg(api.eduAttendanceQrcodeCheckIn)).toEqual({ token: 'tk-9' })
    expect(lastAlert().message).toBe(zhKey('eduAttendanceQr.scanDone'))
    expect(h.goBackCalls, '扫码成功后应回上一屏(列表刷新交给 focus 腿)').toBe(1)
    // 后端拒签:换一屏实例重扫,失败 message 必须响
    cleanup()
    h.alerts.length = 0
    h.goBackCalls = 0
    api.eduAttendanceQrcodeCheckIn.mockReset()
    api.eduAttendanceQrcodeCheckIn.mockImplementation(async () => fail('二维码已过期', 410))
    render(createElement(EduAttendanceScanScreen))
    await waitFor(() => expect(h.camera?.onBarcodeScanned).toBeTypeOf('function'))
    ;(h.camera?.onBarcodeScanned as (d: { data: string }) => void)({
      data: JSON.stringify({ type: 'edu-attendance-checkin', token: 'tk-8' }),
    })
    await waitFor(() => expect(lastAlert().message).toContain('二维码已过期'))
    expect(lastAlert().message).toContain(zhKey('eduAttendanceQr.scanFailed'))
    expect(h.goBackCalls, '失败不得当成成功退出相机').toBe(0)
  })

  it('① 扫码屏未登录时不开相机、不发任何请求', async () => {
    h.authed = false
    render(createElement(EduAttendanceScanScreen))
    await waitFor(() => expect(screen.getByText(zhKey('eduAttendanceQr.needLogin'))).toBeTruthy())
    expect(allCalls()).toBe(0)
    expect(screen.queryByTestId('camera')).toBeNull()
  })
})

describe('考勤屏 · 导航登记', () => {
  it('四屏在 RootNavigator 各登记一次(名字与组件逐字对得上)', () => {
    // 路径推导照抄既有机制(session-expiry-navigation / agent-collect-thumbs-paths):
    // 由本文件位置推导,不硬编码绝对路径、不信 cwd
    const src = readFileSync(
      resolve(
        dirname(fileURLToPath(import.meta.url)),
        '..',
        'src',
        'navigation',
        'RootNavigator.tsx',
      ),
      'utf8',
    )
    for (const [name, comp] of [
      ['EduAttendance', 'EduAttendanceScreen'],
      ['EduMyAttendance', 'EduMyAttendanceScreen'],
      ['EduAttendanceQr', 'EduAttendanceQrScreen'],
      ['EduAttendanceScan', 'EduAttendanceScanScreen'],
    ]) {
      const hits = src.match(
        new RegExp(`<RootStack\\.Screen name="${name}" component={${comp}} />`, 'g'),
      )
      expect(hits ?? [], `${name} 应恰好登记一次`).toHaveLength(1)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
