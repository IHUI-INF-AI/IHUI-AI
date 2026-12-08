// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnSpacing } from '@ihui/design-tokens'
import {
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { ChevronRight } from 'lucide-react-native'
import {
  SECTION_HEADER_ARROW_MARGIN_LEFT_PX as GAP,
  SECTION_HEADER_MORE_FONT_PX as LABEL_FONT_SIZE,
} from '@ihui/shared/ui/section-header-spec'
import { getTokens, type AppThemeMode } from '../theme/tokens'

/**
 * 区块头「更多」入口 —— RN 端唯一实现。
 *
 * 为什么箭头不能用 `›` / `>` 字符(实测,非推断):flex 行 `align-items:center` 居中的是
 * **行盒**,而每个字形相对自己行盒中心的位置 d = (ascent − descent)/2 + 墨迹中心,
 * **与 line-height 无关、与字号无关**,只由字体度量决定。用应用实际字体 HarmonyOS Sans SC
 * 量出来:12px 的「更」d = −1.0px(墨迹偏上),而 `›` 在 14/16/18/20px 档 d = +1.0~+1.5px
 * (墨迹偏下)—— 一上一下是**相加**不是相消,所以旧写法各档错位 2.0~2.5px,端内那句
 * `marginBottom: -2` 正是在补这个数。lucide `ChevronRight` 是 24 单位网格固定几何、
 * 墨迹天然居于外框中心(d = 0),换掉载体即把"相加"消成"抵消"。
 *
 * 剩余 ~1px 是中文墨迹本身相对行盒中心的固有偏心,不属本组件的病:web 端由
 * `globals.css` 的全局 `--text-vcenter-offset` 补偿规则处理(要求文字包 `<span>`,
 * 见 `apps/web/src/components/common/view-more-link.tsx`);RN 端不得再用 translateY
 * 手调 —— 那会重新变回 `marginBottom:-2` 那一类按肉眼凑的补丁,且换机型即失效。
 *
 * 为什么 `style` 只能是数组、不能用 `style={({pressed}) => …}`(2026-09-26 真机事故):
 * `react-native-css-interop/dist/runtime/components.js:7` 给 `Pressable` 注册了
 * `cssInterop(Pressable, {className:"style"})`,而 `runtime/wrap-jsx.js` 是**无条件**替换
 * (与用没用 className 无关)。`native-interop.js` 收集内联档时对函数形态执行
 * `assignToTarget(props, { ...declaration }, …)`,而 `{ ...函数 }` === `{}`
 * (name/length 不可枚举)⇒ `props.style` 被写成 `{}` 并在 `render-component.js:76`
 * 覆盖掉原函数 ⇒ 容器**整份** style 消失(实测:按钮 28dp = 文字 16 + 箭头 12,
 * padding 与 gap 全不见,即默认 column + stretch 的竖排)。数组/对象形态不受影响,
 * 因为 collectInlineRules 会递归数组并按序并入自有对象。
 * 按压反馈因此改走 Pressable 的 children 渲染函数:不新增布局节点,几何不变。
 */

/**
 * 与 web 端 `text-xs` + `ChevronRight h-3 w-3` 同档;**与标签字号同档**也是设计约束(两者同比):
 * 故直接取共享 spec 的 `SECTION_HEADER_MORE_FONT_PX`(别名 LABEL_FONT_SIZE),端内不再各写一个 12。
 */
const ICON_SIZE = LABEL_FONT_SIZE
/**
 * 与 RN `Text.maxFontSizeMultiplier` 同义的上限。
 *
 * 2026-11-30(Q2-A3 200% 字号):上限从 1.4 提到 2.0。旧上限会让手动缩放通道在系统
 * 字号 200% 时只放大 1.4 倍,等于把“已接入无障碍”的 26 处内容文字又截断一次。
 * 2.0 只封顶超大字号(>200%)防极端撑破,不再牺牲 WCAG 要求的 200%。
 */
const MAX_FONT_MULTIPLIER = 2

/** 纯取值:把系统倍率夹在 [1, MAX_FONT_MULTIPLIER];非法值退回 1。测试直接量这条。 */
export function fontMultiplierFor(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1
  return Math.min(Math.max(raw, 1), MAX_FONT_MULTIPLIER)
}

/**
 * 标签与箭头必须**同比长大**。迁移前箭头写着 `allowFontScaling={false}` 而标签允许缩放,
 * 于是用户在系统里调大字号后,文字变大、箭头不动 —— 换掉字形载体并不消除这一半病因,
 * 固定 12dp 的 SVG 同样会跑偏,所以倍率必须同时喂给 `maxFontSizeMultiplier` 与图标尺寸。
 */
/**
 * 系统字号倍率的**唯一取值口**,纯函数(不持状态/不订阅/无副作用)。
 *
 * 为什么单列一个不带 `use` 前缀的出口(2026-11-01):`react-hooks/rules-of-hooks` 只会看名字,
 * 带 `use` 前缀的函数一旦被普通函数调用,调用点就会被判成"条件/非组件里调 hook"——实测
 * `hooks/scaled-text.ts` 的 `scaleText()`(纯样式换算,常落在 `.map()` 的渲染回调里)因此被判红。
 * 真正的 hook 语义在这里并不存在:`PixelRatio.getFontScale()` 是一次同步读值,刷新靠父层重渲染。
 * 所以把**取值**下沉成本函数,`useFontMultiplier()` 留作既有调用面与替身(mocks 按名导出)的别名。
 */
export function fontMultiplier(): number {
  return fontMultiplierFor(PixelRatio.getFontScale())
}

/** 历史调用名(组件内读值)。语义与 `fontMultiplier()` 逐字相同,保留以不破既有调用面与替身。 */
export function useFontMultiplier(): number {
  return fontMultiplier()
}

export interface MoreLinkProps {
  /** 已取词的入口文案(由调用方注入,组件不内置语种) */
  label: string
  onPress?: () => void
  /** 已解析主题;共享层组件必须由调用方显式传入,缺省默认 light */
  colorScheme?: AppThemeMode
  /** 无障碍标签,缺省用 label */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

export function MoreLink({
  label,
  onPress,
  colorScheme = 'light',
  accessibilityLabel,
  style,
  testID,
}: MoreLinkProps) {
  const tk = getTokens(colorScheme)
  const color = tk.text.secondary
  const multiplier = useFontMultiplier()

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={4}
      testID={testID}
      style={[styles.hit, style]}
    >
      {({ pressed }) => (
        <>
          <Text
            style={[styles.label, { color }, pressed ? styles.pressed : null]}
            numberOfLines={1}
            maxFontSizeMultiplier={multiplier}
          >
            {label}
          </Text>
          <ChevronRight
            size={Math.round(ICON_SIZE * multiplier)}
            color={color}
            style={pressed ? styles.pressed : undefined}
          />
        </>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  hit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingVertical: rnSpacing.xs,
    paddingHorizontal: rnSpacing['2xs'],
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    fontSize: LABEL_FONT_SIZE,
    /**
     * Android 默认把 fm.top / fm.bottom 的**字体最大留白**(对带中文的字体是不对称的)
     * 算进行盒,文字框因此比上面量到的 ascent+descent 更高,图标就成了"盒对齐、字不对齐"。
     * 关掉后 Android 的行盒 == ascent+descent,即本文件推导所用的那一套盒模型。
     * 端内既有 8 处同样写法(BottomActionBar / NavBar / HomeScreen / SquareScreen 等),非本票新造。
     */
    includeFontPadding: false,
  },
})

export default MoreLink
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
