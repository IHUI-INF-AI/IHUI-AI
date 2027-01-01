// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  createContext,
  useContext,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react'
import { TextInput, type StyleProp, type TextStyle } from 'react-native'
import { STROKE_WIDTH, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { INPUT_HEIGHT_PX, INPUT_PADDING_X_PX, INPUT_RADIUS_TIER } from '@ihui/shared/ui/input-spec'
import { MASTER_COMPOSER_SPEC } from '@ihui/shared/ui/master-composer-spec'
import { getTokens, type AppThemeMode } from '../theme/tokens'

/**
 * 带聚焦描边的输入框 —— RN/共享屏的唯一实现。
 *
 * 立因:原生 TextInput 默认**没有任何聚焦视觉反馈**,而 web 端自 2026 起一直是
 * `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`(墨档:亮纯黑/暗纯白)。登录页当时是就地手写的一份
 * `FocusInput`,其余 60+ 个输入框连聚焦态都没有 —— 于是同一个动作在三个端上
 * 表现成三种样子,而用户报的是"所有输入框的激活态描边没了"。
 *
 * 为什么住在 packages/app 而不是各端各写:聚焦墨档取值必须只有一个出处
 * (AGENTS §3 共享层优先 / §4 跨端像素级同值)。各端各写一份 `useState(focused)`,
 * 对账门只能证明"两端都有聚焦",证不了"两端取同一档"。
 *
 * 三档取色与 web 逐字同形,不是近似:
 *  - 常态:1px `line.container` 描边 + control 圆角 + 内边距,聚焦只换描边颜色、几何不变
 * (web 的 `border border-line-container` → `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus` 也是换色不换宽);
 *    调用方自带描边/内边距时排在后面,直接覆盖这一档,不会被本组件改写。
 *  - 聚焦:`tokens.line.focus` 墨档(亮 #000000 / 暗 #FFFFFF,随主题反转)。
 *    这是 AGENTS §4"描边不得取墨档"的**唯一例外位**(聚焦态),守门 83 的 R8 按
 *    `focused ? …` 条件形态放行 —— 所以这里必须写成三元,不得改成 `&&` 短路
 *    (判据只认条件取值,写成 `focused && {…}` 会被算成绕门)。
 *  - `invalid`:错误态走 `line.danger`,静息与聚焦都保持危险色(语义优先于聚焦墨档)。
 *  - `focusedStyle`:调用方确有差异需求时最后覆盖,但**只准覆盖颜色、不得带几何键**
 *    (高度/描边宽度/内边距):固定高度下把描边 1px→2px 会压缩内容区,RN 把框内文字顶起
 *    约 3px —— 2026-10-20 登录框真机实测,聚焦档 `borderWidth` 由 1 改 2 时文字上移 3 设备像素。
 *
 * `colorScheme` 是**必填** prop 而非 `= 'light'` 默认值 —— 与 `BackChevron` 同一条规矩:
 * 守门 91 只把"带默认值的形参"认作静默脱主题开关,必填改由 `tsc` 在调用点强制,比门更严。
 */
export type TextFieldProps = Omit<
  ComponentPropsWithRef<typeof TextInput>,
  'style' | 'onFocus' | 'onBlur'
> & {
  colorScheme: AppThemeMode
  style?: StyleProp<TextStyle>
  /** 语义错误态：静息与聚焦描边都走 `line.danger`（错误优先于聚焦墨档） */
  invalid?: boolean
  /** 聚焦时追加的差异化样式,排在共享墨档之后(只准覆盖颜色,不得改几何 —— 见文件头) */
  focusedStyle?: StyleProp<TextStyle>
  /** 总管/会话组合输入壳内文字排版：由共享组件按 MASTER_COMPOSER_SPEC 统一承接，调用方不再外挂内边距/字号 */
  composer?: boolean
  /** 视觉隐藏的键盘接收器（验证码等场景）：内部统一绝对定位 + 透明 + 1×1，调用方不再手写隐藏输入框 */
  visuallyHidden?: boolean
  onFocus?: ComponentPropsWithRef<typeof TextInput>['onFocus']
  onBlur?: ComponentPropsWithRef<typeof TextInput>['onBlur']
}

/**
 * RN 端输入壳上下文（与 Web `packages/ui-react` 的 InputShellProvider 同形，单一真相源）：
 * 外层输入壳已独占唯一描边与聚焦辉光，壳内 TextField 自动切到无边框形态，结构上杜绝双圈。
 */
const InputShellContext = createContext(false)

export function InputShellProvider({ children }: { children: ReactNode }) {
  return <InputShellContext.Provider value={true}>{children}</InputShellContext.Provider>
}

export function useInInputShell(): boolean {
  return useContext(InputShellContext)
}

/** 常态描边占位:宽度恒定,颜色由主题按 stroke 角色给,聚焦只换颜色 ⇒ 零布局跳动。
 *  静息色 = `line.container`(输入框专用描边角色,rgba(0,0,0,.14) / 暗 rgba(255,255,255,.16));
 *  此前是 `transparent` ⇒ 全仓 209 处 TextField 在页面上没有任何可见轮廓(2026-11-26 逐页截图实测),
 *  调用方除非自己补底色,否则用户看不出哪里能输入。
 *
 *  2026-12-15 补齐:上面这句「静息色 = line.container」此前只是注释里的意图 —— `RESTING_BORDER`
 *  是模块级常量拿不到主题色,实现一直停在 `transparent`(真机 IP 白名单输入框就是一个看不见的框)。
 *  现在颜色改由渲染期补 `tk.line.container`,这里只留几何与 `transparent` 兜底。 */
const RESTING_BORDER: TextStyle = {
  borderWidth: STROKE_WIDTH.base,
  // 以下三档几何此前完全缺失(输入区文字贴边框、方角与全站 rounded-sm..2xl 体系不协调)。
  // 取值一律读 @ihui/shared/ui/input-spec —— 与 web 壳(ui-react)和 RN 规范壳(ui-native)
  // 同一份常量,不再由本组件另定一套(AGENTS §0.6 单一真相源)。
  // 纵向内边距按 spec 的口径「不下沉」:高度已由 INPUT_HEIGHT_PX 单点定档。
  minHeight: INPUT_HEIGHT_PX,
  // 横向内边距必须写成左右两个长属性:RN Web 里 `paddingHorizontal` 与调用方
  // 的 `paddingLeft` 同时存在时,CSS 类顺序会让简写压过后者(社区搜索框实测
  // paddingLeft 36 被 12 覆盖,放大镜压住占位文字)。拆成同名单属性后调用方
  // 的覆盖才稳定生效。
  paddingLeft: INPUT_PADDING_X_PX,
  paddingRight: INPUT_PADDING_X_PX,
  borderRadius: rnRadius[INPUT_RADIUS_TIER],
  borderColor: 'transparent',
  // RN Web 的 TextInput 在 :focus-visible 上自带浏览器 outline(默认 auto 深色),
  // 会与下面自绘的聚焦描边叠成第二圈 —— 全屏展开态里就是那圈被读成"黑色描边"的线。
  // 聚焦视觉由本组件的 borderColor 单独承担,浏览器那一环必须归零:
  // `auto` 档不认 width/color(实测仍按系统焦点环上色),style 必须显式 none。
  // RN 0.86 的类型只列 solid/dotted/dashed,而 RN Web 实际接受 none。
  outlineStyle: 'none' as unknown as TextStyle['outlineStyle'],
  outlineWidth: 0,
  outlineColor: 'transparent',
}

const COMPOSER_INPUT_TEXT_STYLE: TextStyle = {
  paddingLeft: MASTER_COMPOSER_SPEC.input.padLeft,
  paddingRight: MASTER_COMPOSER_SPEC.input.padRight,
  paddingTop: MASTER_COMPOSER_SPEC.input.padTop,
  paddingBottom: MASTER_COMPOSER_SPEC.input.padBottom,
  fontSize: MASTER_COMPOSER_SPEC.input.fontSize,
  lineHeight: MASTER_COMPOSER_SPEC.input.lineHeight,
  includeFontPadding: false,
}

const HIDDEN_RECEIVER_SIZE = 1
const HIDDEN_INPUT_RECEIVER_STYLE: TextStyle = {
  position: 'absolute',
  top: rnSpacing.none,
  left: rnSpacing.none,
  width: HIDDEN_RECEIVER_SIZE,
  height: HIDDEN_RECEIVER_SIZE,
  opacity: 0,
  minHeight: 0,
  paddingLeft: 0,
  paddingRight: 0,
  paddingTop: 0,
  paddingBottom: 0,
}

export function TextField({
  colorScheme,
  style,
  placeholderTextColor,
  invalid = false,
  focusedStyle,
  composer = false,
  visuallyHidden = false,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false)
  const inShell = useInInputShell()
  const tk = getTokens(colorScheme)
  /* input-exempt: TextField 组件本体,包装 TextInput 提供聚焦反馈与受控壳 */
  return (
    <TextInput
      {...rest}
      placeholderTextColor={placeholderTextColor ?? tk.text.secondary}
      style={[
        RESTING_BORDER,
        // 多行输入由本体统一给纵向内边距与顶对齐，调用方只保留 minHeight/maxHeight 等尺寸档。
        rest.multiline
          ? { paddingTop: rnSpacing.md, paddingBottom: rnSpacing.md, textAlignVertical: 'top' }
          : null,
        // 静止描边、输入底与正文排版走输入框专用角色;排在调用方 style 之前,调用方显式给色仍可覆盖。
        {
          borderColor: invalid ? tk.line.danger : tk.line.container,
          backgroundColor: tk.surface.inputBg,
          color: tk.text.primary,
          fontSize: rnType.body.size,
          lineHeight: rnType.body.lineHeight,
        },
        composer ? COMPOSER_INPUT_TEXT_STYLE : null,
        style,
        // 处于输入壳内时最后清零边框，外层壳独占唯一描边，阻止任何调用方样式把内圈描边带回来。
        inShell
          ? { borderWidth: 0, borderColor: 'transparent', backgroundColor: 'transparent' }
          : null,
        !inShell && focused && !invalid ? { borderColor: tk.line.focus } : null,
        !inShell && focused && invalid ? { borderColor: tk.line.danger } : null,
        !inShell && focused ? focusedStyle : null,
        visuallyHidden ? HIDDEN_INPUT_RECEIVER_STYLE : null,
      ]}
      onFocus={(e) => {
        setFocused(true)
        onFocus?.(e)
      }}
      onBlur={(e) => {
        setFocused(false)
        onBlur?.(e)
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
