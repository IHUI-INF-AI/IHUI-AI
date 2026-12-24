// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * react-native mock for vitest/jsdom environment
 *
 * 防止 vitest 预打包时解析 react-native/index.js 中的 Flow type 语法失败。
 * 各测试文件自定义 vi.mock('react-native', ...) 时覆盖此 mock。
 * 未自定义 mock 的测试文件（如 token.test.ts、secure-store.test.ts）使用此 mock。
 */
import { createElement, type ReactNode } from 'react'

const isAnimValue = (v: unknown): v is { __getValue: () => number } =>
  !!v && typeof v === 'object' && '__getValue' in (v as Record<string, unknown>)

const sanitizeStyleObject = (style: object): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(style)) {
    // transform 的值是 Animated.Value 数组,DOM 侧无可断言意义,直接丢;
    // opacity 等标量位置上的 Animated.Value 要先求值成数字,否则 React DOM 抛
    // "The `style` prop expects a mapping from style properties to values"。
    if (k === 'transform') continue
    out[k] = isAnimValue(v) ? Number(v.__getValue()) : v
  }
  return out
}

const flattenStyle = (style: unknown): unknown => {
  // RN 的 Pressable 允许 `style={({pressed}) => [...]}`;DOM 拿到函数会直接抛
  // "expects a mapping … not a string"(typeof function !== object)。
  if (typeof style === 'function')
    return flattenStyle((style as (s: { pressed: boolean }) => unknown)({ pressed: false }))
  if (Array.isArray(style)) return Object.assign({}, ...style.filter(Boolean).map(flattenStyle))
  if (style && typeof style === 'object') return sanitizeStyleObject(style)
  return style
}

/**
 * RN 的 Pressable 还支持 **children 渲染函数**(`{({pressed}) => …}`)。替身此前把它原样
 * 交给 React ⇒ "Functions are not valid as a React child",标签根本不渲染
 * (MoreLink 把按压态从 style 移到 children 后,my-agents 两条用例当场即红)。
 * 与 flattenStyle 同一条规矩:共享替身必须覆盖真身的 API 面,不得退回各套件各自 vi.mock。
 */
const resolveChildren = (children: ReactNode): ReactNode =>
  typeof children === 'function'
    ? (children as unknown as (s: { pressed: boolean }) => ReactNode)({ pressed: false })
    : children

type Measurable = HTMLElement & {
  measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void
}

const mk = (tag: string) =>
  function MockComp(props: { children?: ReactNode; ref?: unknown; [k: string]: unknown }) {
    const {
      style,
      onPress,
      onStartShouldSetResponder,
      onResponderRelease: _onResponderRelease,
      onChangeText,
      onSubmitEditing,
      onLongPress,
      accessibilityLabel,
      accessibilityRole,
      accessibilityState,
      source,
      ref,
      ...rest
    } = props
    /**
     * React 19 把 ref 当普通 prop 传给函数组件,而这里此前直接把它连同 `style` 一起
     * spread 到 DOM 上 —— 结果 ref 被静默丢弃,`triggerRef.current` 恒为 null,
     * 任何依赖 `measureInWindow` 锚定的组件(CategoryMenu)在测试里"点了没反应",
     * 且不报错。这里补上真实测量(取 jsdom 的 getBoundingClientRect)。
     */
    const setRef = (node: HTMLElement | null) => {
      if (node && typeof (node as Measurable).measureInWindow !== 'function') {
        ;(node as Measurable).measureInWindow = (cb) => {
          const r = node.getBoundingClientRect()
          cb(r.x, r.y, r.width, r.height)
        }
      }
      if (typeof ref === 'function') ref(node)
      else if (ref && typeof ref === 'object') (ref as { current: unknown }).current = node
    }
    /**
     * RN TextInput 的受控入口是 onChangeText + onSubmitEditing(回车),DOM 侧对应
     * onChange / Enter 键;accessibilityLabel 对应 web aria-label(RTL getByLabelText 只认它)。
     * 不映射则这些属性只作为未知属性被 React DOM 丢弃 —— 受控输入在测试里"打不了字、
     * 提交不了",无障碍文案也检索不到(SearchOverlay 弹层三者皆用)。同 flattenStyle 一条规矩:
     * 共享替身必须覆盖真身 API 面,不在各套件各自 vi.mock。
     */
    const extra: Record<string, unknown> = {}
    if (typeof onChangeText === 'function')
      extra.onChange = (e: { target: { value: string } }) => {
        ;(onChangeText as (v: string) => void)(e.target.value)
      }
    if (typeof onSubmitEditing === 'function')
      extra.onKeyDown = (e: { key: string }) => {
        if (e.key === 'Enter') (onSubmitEditing as () => void)()
      }
    if (typeof accessibilityLabel === 'string') extra['aria-label'] = accessibilityLabel
    /**
     * RN 的 accessibilityRole 在 DOM 侧对应 role(2026-12-11 补,R16 开关单源带出来的缺口):
     * 自绘开关(@ihui/ui-native 的 Switch)不渲染 input[type=checkbox],而是
     * `Pressable accessibilityRole="switch"` + `accessibilityState={{checked}}`;
     * 不映射 role,「四枚开关真上屏」这类 a11y 判据只能查到一个没有语义的 <button>,
     * 断出来的是"替身没这个字段",不是组件错。真身 react-native-web 也是这么映射的。
     */
    if (typeof accessibilityRole === 'string') extra.role = accessibilityRole
    /**
     * RN 的 accessibilityState 在 DOM 侧对应 aria-selected / aria-disabled(2026-12-09 补):
     * 页签、分类项这类「选中即状态」的控件,a11y 断言只能查 aria-*,不映射则
     * getAttribute('aria-selected') 恒为 null —— 断出来的是"替身没这个字段",不是组件错。
     */
    if (accessibilityState && typeof accessibilityState === 'object') {
      const st = accessibilityState as {
        selected?: boolean
        disabled?: boolean
        checked?: boolean
        expanded?: boolean
      }
      if (typeof st.selected === 'boolean') extra['aria-selected'] = String(st.selected)
      if (typeof st.disabled === 'boolean') extra['aria-disabled'] = String(st.disabled)
      if (typeof st.checked === 'boolean') extra['aria-checked'] = String(st.checked)
      // expanded 对应 aria-expanded:分类菜单的收起触发器靠它表达开合,不映射就查不到"面板开没开"
      if (typeof st.expanded === 'boolean') extra['aria-expanded'] = String(st.expanded)
    }
    /**
     * RN 的 testID 在 DOM 侧对应 data-testid(RTL 的 queryByTestId 默认只认它)。
     * 不映射则 testID 只是一个未知属性被 React DOM 丢掉 —— 任何"按 testID 锚点"
     * 的接线判据(如 ChatMessageItem 错误卡 message-error-* 三枚)在测试里永远查不到元素。
     */
    if (typeof props.testID === 'string') extra['data-testid'] = props.testID
    /**
     * RN Image 的远程图以 `source={{ uri }}` 传入;DOM 的 img 只认 src。
     * 不映射的话测试里拿到的永远是 `<img source="[object Object]">`,url 断言全落空。
     */
    if (tag === 'img' && source && typeof source === 'object') {
      const uri = (source as { uri?: unknown }).uri
      if (typeof uri === 'string') extra.src = uri
    } else if (tag === 'img' && typeof source === 'string') {
      extra.src = source
    }
    /**
     * RN 的 onLongPress 在 DOM 侧最近的对应事件是 contextMenu(桌面右键 / 移动长按)。
     * 不映射则"长按二维码保存到相册"这一类判据在测试里根本点不着 —— 而"这枚二维码真的能长按"
     * 正是必须量到、不能只写在注释里的能力(RecruitmentScreen / HomeScreen 社群码),
     * 与上面 onChangeText / accessibilityLabel 同一条规矩:共享替身覆盖真身 API 面,不在各套件各自补。
     */
    if (typeof onLongPress === 'function')
      extra.onContextMenu = (e: { preventDefault: () => void }) => {
        e.preventDefault()
        ;(onLongPress as () => void)()
      }
    /**
     * RN responder 语义:内容区用 `onStartShouldSetResponder={() => true}` 抢下触摸,
     * 再在 `onResponderRelease` 里 stopPropagation,把点击留在面板内、不传给背后的遮罩
     * (Sheet 第 137-140 行就是这个写法)。替身此前完全忽略这两个出口 ⇒ jsdom 里点击
     * 一路冒泡到遮罩 Pressable,「点关闭按钮」既走 headerAction 的 onClose、又走
     * Sheet 的 onOpenChange(false) ⇒ onClose 被记两次,把"唯一关闭链"判成红的。
     * 这里把 responder 的第一语义(吞掉冒泡)映射到 DOM:声明了抢触摸就把 click 截住。
     */
    const swallowBubble = typeof onStartShouldSetResponder === 'function'
    const clickHandler = swallowBubble
      ? (e: { stopPropagation: () => void }) => {
          e.stopPropagation()
          if (typeof onPress === 'function') (onPress as (ev: unknown) => void)(e)
        }
      : onPress
    return createElement(
      tag,
      { ...rest, ...extra, ref: setRef, onClick: clickHandler, style: flattenStyle(style) },
      resolveChildren(props.children),
    )
  }

export const Platform = {
  OS: 'web' as const,
  // RN 的 Platform.select:按当前 OS 取档,缺失时回落 default/native。
  // 用例侧只需"能取到值"(ToolCallCard 依赖它选样式),不模拟双平台差异。
  select: <T>(spec: Record<string, T>): T => (spec.web ?? spec.native ?? spec.default) as T,
}

// 共享替身必须覆盖真身用到的 RN API:MoreLink 经 PixelRatio 换算 hairline/字号,替身缺这个出口时
// 表现是"渲染即抛 No PixelRatio export",而它影响的不止一枚测试(端内 6 个文件从 @ihui/rn-app 引
// MoreLink)。按真实 RN API 面补全,而不是在各套件里各自 vi.mock。
export const PixelRatio = {
  get: () => 1,
  getFontScale: () => 1,
  getPixelSizeForLayoutSize: (size: number) => size,
  roundToNearestPixel: (size: number) => size,
}
/**
 * 设备指纹采集器读 `I18nManager.getConstants().localeIdentifier` 作为语言段(它比 `Intl` 更接近
 * RN 真机上实际生效的那份 locale;而 `I18nManager.localeIdentifier` 这个直写属性在 RN 的 .d.ts
 * 里根本不存在,写它编译不过)。同上一条规矩:ESM 下 import 一个替身没有的出口不是拿到 undefined,
 * 而是 **整个模块加载失败** ⇒ 凡真身用到的 API 一律在这里补齐,不在各套件里各自 vi.mock。
 */
/**
 * 应用内更新的浏览器降级出口(2026-11-04):src/lib/apk-update.ts 在"这台设备装不了 APK
 * (没有原生意图模块)"时调 `Linking.openURL(下载直链)`,由系统浏览器接管下载与安装。
 * 同上两条规矩:替身缺这个出口不是拿到 undefined,而是真身模块加载即失败 ⇒ 在这里补齐,
 * 由各套件自行替换 `openURL` 来断言"到底开没开浏览器、开的是哪个地址"。
 */
export const Linking = {
  openURL: async (_url: string): Promise<void> => {},
  canOpenURL: async (_url: string): Promise<boolean> => true,
  getInitialURL: async (): Promise<string | null> => null,
  addEventListener: () => ({ remove: () => {} }),
}
export const I18nManager = {
  localeIdentifier: 'en-US',
  isRTL: false,
  doLeftAndRightSwapInRTL: true,
  allowRTL: (_allow: boolean) => {},
  forceRTL: (_force: boolean) => {},
  swapLeftAndRightInRTL: (_flip: boolean) => {},
  getConstants: () => ({ isRTL: false, doLeftAndRightSwapInRTL: true, localeIdentifier: 'en-US' }),
}
/**
 * src/theme/active-tokens.ts 在**模块求值时**调 Appearance.getColorScheme(),
 * 并在 release 下靠 DevSettings 之外的路径落盘。stub 缺这两个导出时,
 * 任何 transitively import 主题层的测试文件都会以 "No 'Appearance' export is
 * defined on the 'react-native' mock" 整文件加载失败(2026-09-23 实测 5 个文件)。
 */
export const windowColorSchemeCalls: Array<'light' | 'dark' | 'unspecified'> = []
export function __resetWindowColorSchemeCalls(): void {
  windowColorSchemeCalls.length = 0
}
export const Appearance = {
  getColorScheme: () => 'light' as 'light' | 'dark' | null,
  setColorScheme: (scheme: 'light' | 'dark' | 'unspecified') => {
    windowColorSchemeCalls.push(scheme)
  },
  addChangeListener: (_cb: (s: { colorScheme: 'light' | 'dark' | null }) => void) => ({
    remove() {},
  }),
}
export const DevSettings = {
  reload: (_reason?: string) => {},
}
export const View = mk('div')
export const Text = mk('span')
export const Pressable = mk('button')
export const TouchableOpacity = mk('button')
/**
 * ScrollView 不能是裸 `mk('div')`:它与普通 View 在 DOM 上完全同形,于是分类下拉面板
 * 「改成 ScrollView 才不会被 maxHeight+overflow:hidden 静默裁切」这条修复在测试里
 * 无从取证(换回 View 也全绿)。打一个 data 标记,让回归锁能选中真正承担滚动的容器。
 */
const ScrollViewBase = mk('div')
export function ScrollView(props: { children?: ReactNode; [k: string]: unknown }) {
  return createElement(ScrollViewBase, { ...props, 'data-rn-scrollview': 'true' })
}
/**
 * FlatList 必须是"真渲染"的 stub:`mk('div')` 直接吐掉 data/renderItem,任何把内容
 * 放进列表的组件在测试里都渲染成空壳 —— 断言照常通过,覆盖率为 0(假绿)。
 * 分类条 CategoryMenu 换成 FlatList 横向条后,order.test 15 例断言不到 tab 文案,
 * 就是这条被暴露出来,而不是那条断言写错了。
 *
 * ListEmptyComponent(2026-10-29 补齐):真 RN 在 data 为空时渲这一位,而屏上三兄弟状态
 * (骨架屏 / 加载失败+重试 / 空态)全走它上屏(CartScreen.tsx / TopicDetailScreen.tsx 的
 * ListEmptyComponent=)。此前它随 rest 落到 DOM 上成 `listemptycomponent="[object Object]"`,
 * 一条也渲不出 ⇒ cart/topic-detail 两套件各自 importOriginal 补了一份(§22c 反模式)。
 * 与 flattenStyle 同一条规矩:共享替身必须覆盖真身 API 面,不得退回各套件各自 vi.mock。
 * 容器挂 `data-role="flatlist"`(同 ScrollView 的 data-rn-scrollview 标记法),用例按列表区取文本。
 */
export function FlatList(props: {
  data?: readonly unknown[]
  renderItem?: (info: { item: unknown; index: number }) => ReactNode
  keyExtractor?: (item: unknown, index: number) => string
  ListEmptyComponent?: unknown
  ListHeaderComponent?: unknown
  ListFooterComponent?: unknown
  style?: unknown
  onPress?: unknown
  [k: string]: unknown
}) {
  const {
    data,
    renderItem,
    keyExtractor,
    ListEmptyComponent,
    ListHeaderComponent,
    ListFooterComponent,
    style,
    onPress,
    children,
    ...rest
  } = props
  const rows = (data ?? []).map((item, index) =>
    createElement(
      'div',
      { key: keyExtractor ? keyExtractor(item, index) : index },
      renderItem ? renderItem({ item, index }) : null,
    ),
  )
  const empty =
    typeof ListEmptyComponent === 'function'
      ? createElement(ListEmptyComponent as () => ReactNode)
      : (ListEmptyComponent as ReactNode | undefined)
  const header =
    typeof ListHeaderComponent === 'function'
      ? createElement(ListHeaderComponent as () => ReactNode)
      : (ListHeaderComponent as ReactNode | undefined)
  const footer =
    typeof ListFooterComponent === 'function'
      ? createElement(ListFooterComponent as () => ReactNode)
      : (ListFooterComponent as ReactNode | undefined)
  return createElement(
    'div',
    { ...rest, 'data-role': 'flatlist', onClick: onPress, style: flattenStyle(style) },
    header,
    rows.length ? rows : (empty ?? (children as ReactNode | undefined) ?? null),
    footer,
  )
}
export const TextInput = mk('input')
export const Image = mk('img')
export const ActivityIndicator = () => createElement('div', null, 'loading')
export const RefreshControl = () => null
/**
 * RN 的键盘避让容器。替身此前**没有这一枚**,而 BottomPops(全端底部弹层的唯一承载件)
 * 补上键盘避让后直接 import 它 ⇒ 替身给回 undefined,凡渲染弹层的套件当场
 * "Element type is invalid" 整片崩。与 flattenStyle / resolveChildren 同一条规矩:
 * 共享替身必须覆盖真身的 API 面,不得退回各套件各自 vi.mock。
 * jsdom 没有原生键盘,故 behavior 只当布局占位透传,不模拟遮挡。
 */
export const KeyboardAvoidingView = (props: {
  children?: ReactNode
  style?: unknown
  [k: string]: unknown
}) =>
  createElement(
    'div',
    { 'data-role': 'keyboard-avoiding', style: flattenStyle(props.style) },
    resolveChildren(props.children),
  )
/**
 * jsdom 没有原生键盘事件源。InputDock 只订阅 keyboardDidShow/Hide 来切换底部
 * 安全区,替身必须给出同形 API(addListener 返回可 remove 的订阅),
 * 否则凡渲染对话输入卡的套件会以 "Cannot read properties of undefined" 崩。
 */
export const Keyboard = {
  addListener: () => ({ remove: () => {} }),
  removeAllListeners: () => {},
  dismiss: () => {},
}
export const Modal = (props: { visible?: boolean; children?: ReactNode }) =>
  props?.visible ? createElement('div', null, props.children) : null
export const Switch = (props: { value?: boolean; onValueChange?: (v: boolean) => void }) =>
  createElement('input', { type: 'checkbox', checked: !!props.value, readOnly: true })
export const useColorScheme = () => 'light'
export const StyleSheet = {
  create: (s: Record<string, unknown>) => {
    // 对齐 RN StyleSheet.create 返回冻结对象的行为，但用 String 包装数值 key，
    // 避免 React DOM setValueForStyle 对属性名 '0' 调用 Proxy set trap 时报
    // 'trap returned falsish' 错误（冻结对象 + 数值索引在 jsdom 下会 crash）。
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(s)) {
      out[String(k)] = v
    }
    return out
  },
  // 真身 API 面补齐:hairlineWidth 是分隔线/描边常用档(SearchOverlay divider 即用它),
  // absoluteFillObject 是全屏遮罩常用底(弹层 backdrop 即展开它)。缺了前者 height 变 NaN,
  // 缺了后者遮罩样式表静默丢铺满四边 —— 都不报错但断言失真。
  hairlineWidth: 1,
  absoluteFillObject: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  // 真身 API 面补齐(2026-11-10,遮罩接线集成测试暴露):StyleSheet.absoluteFill 是
  // 注册表版 absoluteFillObject,替身缺它时 `style={StyleSheet.absoluteFill}` 拿到
  // undefined ⇒ 铺满四边在测试里静默丢失(不报错、断言失真),与上两条同一条规矩。
  absoluteFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
} as const
export const Dimensions = { get: () => ({ width: 375, height: 812 }) }
/**
 * CategoryMenu 用 useWindowDimensions 做面板定位、用 BackHandler 接 Android 返回键。
 * 这两个导出缺失时,组件一挂载就 TypeError —— 于是"下拉窗"这一形态在全仓零测试覆盖
 * (不是没人想测,是桩不支持)。补上它才谈得上有证据。
 */
export const useWindowDimensions = () => ({ width: 375, height: 812, scale: 1, fontScale: 1 })
export const BackHandler = {
  addEventListener: (_event: string, _cb: () => boolean) => ({ remove() {} }),
  removeEventListener: (_event: string, _cb: () => boolean) => {},
  exitApp: () => {},
}
/**
 * AppState(2026-10-27 立):语音笔记面板用 `AppState.addEventListener('change')` 监听
 * App 退到后台(后台回收 ⇒ 录音被系统打断 ⇒ 收成 interrupted 终态)。
 * 桩要**可派发**:只给个空 addEventListener 的话,组件在测试里挂载即崩(AppState undefined),
 * 而"退后台"这条路径永远无法被用例触发 —— 等于把该形态锁在零覆盖区。
 * `__emit` 是替身专用出口(真身 AppState 上没有它)。
 */
type AppStateListener = (state: string) => void
const appStateListeners = new Set<AppStateListener>()
export const AppState = {
  currentState: 'active',
  addEventListener: (_event: string, cb: AppStateListener) => {
    appStateListeners.add(cb)
    return {
      remove: () => {
        appStateListeners.delete(cb)
      },
    }
  },
  removeEventListener: (_event: string, cb: AppStateListener) => {
    appStateListeners.delete(cb)
  },
  /** 替身专用:派发一次 AppState 变更 */
  __emit: (state: string) => {
    AppState.currentState = state
    for (const cb of [...appStateListeners]) cb(state)
  },
  __reset: () => {
    appStateListeners.clear()
    AppState.currentState = 'active'
  },
}
/**
 * loop/sequence(2026-10-29 补齐):ScreenStates.tsx 的 Shimmer 渲染期就调
 * Animated.loop(Animated.sequence([...])) ⇒ 替身缺这两出口时骨架屏一上屏当场抛
 * 「Animated.sequence is not a function」,于是 cart/topic-detail 各自 importOriginal
 * 补了一份局部桩(§22c 反模式)。真 RN 语义:返回可 `start(cb)` 的句子,回调收到
 * `{finished:true}`(保证 useEffect 清理路径可达),且可 `.stop()`。
 */
type AnimSentence = {
  start: (cb?: (r: { finished: boolean }) => void) => AnimSentence
  stop: () => void
}
const mkAnimSentence = (children: readonly { start?: (cb?: unknown) => void }[]): AnimSentence => {
  const sentence: AnimSentence = {
    start: (cb) => {
      for (const a of children) a?.start?.()
      cb?.({ finished: true })
      return sentence
    },
    stop: () => {},
  }
  return sentence
}
/** Animated 组合节点(multiply/add/subtract/divide)的最小可用形态。 */
const animNode = () => ({
  __getValue: () => 0,
  interpolate: () => animNode(),
})

export const Animated = {
  View: mk('div'),
  Text: mk('span'),
  // Animated.Image 是 RN 真实出口(AnimatedExports 用 getter 提供 Image/Text/ScrollView/View),
  // 但替身 2026-12-11 前只有 View/Text ⇒ TabBar 的图标槽(非矢量分支)渲染期拿到 undefined,
  // React 抛 "Element type is invalid ... Check the render method of TabBarIcon",
  // agent-screen / plaza-screen 每个用例都红。缺件补在替身层,不逐套件局部 vi.mock。
  Image: mk('img'),
  ScrollView: mk('div'),
  createAnimatedComponent: (comp: unknown) => comp,
  // CompositeAnimation 真语义 = start(cb) / stop() / reset();
  // 此前只给 start ⇒ 任何在 useEffect 清理里 `anim.stop()` 的动效组件(FadeSlideIn 第 56 行)
  // 一卸载就抛 "anim.stop is not a function",把整批用例的清理路径拖红。
  timing: () => ({ start: () => {}, stop: () => {}, reset: () => {} }),
  spring: () => ({ start: () => {}, stop: () => {}, reset: () => {} }),
  sequence: (anims: readonly { start?: (cb?: unknown) => void }[]) => mkAnimSentence(anims ?? []),
  loop: (anim: { start?: (cb?: unknown) => void }) => mkAnimSentence([anim]),
  // 开合动画走 Animated.parallel([...]) —— 缺它同样必崩
  parallel: (anims: readonly { start: () => void }[]) => ({
    start: (cb?: unknown) => {
      anims.forEach((a) => a.start())
      if (typeof cb === 'function') (cb as () => void)()
    },
    stop: () => {},
    reset: () => {},
  }),
  // Animated.multiply / add / subtract / divide 是 RN 真实出口(AnimatedNode 组合子),
  // 替身此前一个都没有 ⇒ BottomPops 收编后的滑入插值在渲染期抛
  // "Animated.multiply is not a function"(message-center-conversation-actions 实测)。
  // 与 Image / parallel 同一条规矩:缺件补在替身层,不逐套件局部 vi.mock。
  multiply: () => animNode(),
  add: () => animNode(),
  subtract: () => animNode(),
  divide: () => animNode(),
  Value: class {
    // 不能写 private:导出的匿名类带私有成员会触发 TS4094(声明无法 emit)
    current: number
    constructor(initial: number) {
      this.current = initial
    }
    setValue(next: number) {
      this.current = next
    }
    // FloatBox(G-958 用例渲染链上)在 visible→false 的 effect 里调 stopAnimation 打断动画;
    // 替身缺它会让套件挂在收集后的首个渲染上(环境缺件,不是被测缺陷)。
    stopAnimation(callback?: (value: number) => void) {
      if (typeof callback === 'function') callback(this.current)
    }
    __getValue() {
      return this.current
    }
    interpolate() {
      return { __getValue: () => 0 }
    }
  },
}

// BottomPops(共享确认弹层,已进 App 根树)挂载即 PanResponder.create(下拉关闭手势);
// 开合动画取 Easing.inOut(Easing.ease)。AppConfirmHost 进树后任何渲染 App 的测试都会触达。
export const PanResponder = {
  create: () => ({ panHandlers: {} }),
}
export const Easing = {
  linear: 'linear',
  ease: 'ease',
  in: (easing: unknown) => easing,
  out: (easing: unknown) => easing,
  inOut: (easing: unknown) => easing,
}

/** 减少动态效果设置:RollingBalanceText 等动效组件读它决定是否跳过动画。 */
export const AccessibilityInfo = {
  isReduceMotionEnabled: () => Promise.resolve(false),
  addEventListener: () => ({ remove: () => {} }),
}

const ReactNative = {
  Platform,
  Appearance,
  DevSettings,
  View,
  Text,
  Pressable,
  TouchableOpacity,
  ScrollView,
  FlatList,
  TextInput,
  Image,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Switch,
  useColorScheme,
  useWindowDimensions,
  StyleSheet,
  Dimensions,
  I18nManager,
  Animated,
  BackHandler,
  AppState,
  PanResponder,
  Easing,
  AccessibilityInfo,
  Linking,
}

export default ReactNative
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
