// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnSpacing } from '@ihui/design-tokens'

/**
 * 页头标题列的最小左右避让(px)。
 *
 * 历史写法是把 `left/right` 都写死 64。调用方在右侧放一枚「图标 + 四字」的按钮时
 * 实测约占 118dp(360dp 宽屏),越过 64 这条线就与居中标题贴上
 * (真机实报「标题与快速配置按钮只剩 3px」)。现在 64 只是**下限**,
 * 真实避让按左右两侧动作在标题行里的实测占位分别算(见 resolveHeaderSideInsets)。
 */
export const HEADER_SIDE_INSET_PX = rnSpacing['6xl']

/** 标题列的左右避让,单位 dp。 */
export interface HeaderSideInsets {
  left: number
  right: number
}

/** 一个动作在标题行内容区里的横向占位(px):左缘 x 与自身宽度。 */
export interface HeaderActionBox {
  x: number
  width: number
}

/** 计算左右避让需要的那几个量。 */
export interface HeaderSideGeometry {
  /** 标题行内容区宽度(px);0 表示这一帧还没量到。 */
  rowWidth: number
  /** 左侧动作(返回键等);null 表示没有或还没量到。 */
  leading: HeaderActionBox | null
  /** 右侧动作组(胶囊、图标按钮等);null 表示没有或还没量到。 */
  trailing: HeaderActionBox | null
}

function finite(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : Number.NaN
}

/**
 * 把一个动作的布局换算成"它占掉了内容区右边缘起多少"。
 *
 * 为什么不能用 `width` 直接当避让:
 * 2026-12-16 真机实测(360dp 屏、标题行内容区 328dp):
 *  `trailing` 里的胶囊自身宽 100dp,但它距内容区右缘还有 17dp(外层间距/内衬),
 *  按 100+12=112dp 避让,标题右缘落在 231dp,胶囊左缘在 227dp —— **压了 4dp**。
 * 也就是说"动作有多宽"和"动作把标题挤到哪"是两件事,只有后者能用。
 * 这里改取动作的**左缘坐标**反推右避让:右避让 = 内容区宽 - 动作左缘 x + 一档间距,
 * 外层间距、内衬、margin 全部自动算进去,不再依赖对某个 View 宽度的假设。
 */
function rightInsetFrom(box: HeaderActionBox, rowWidth: number): number {
  const x = finite(box.x)
  const width = finite(box.width)
  if (Number.isNaN(x) || Number.isNaN(width) || width <= 0) return Number.NaN
  if (!Number.isFinite(rowWidth) || rowWidth <= 0 || x < 0) return Number.NaN
  return Math.ceil(rowWidth - x + rnSpacing.md)
}

/** 左侧动作按自身左缘 + 宽度算占据量(前导动作一般贴内容区左缘,x≈0)。 */
function leftInsetFrom(box: HeaderActionBox): number {
  const x = finite(box.x)
  const width = finite(box.width)
  if (Number.isNaN(x) || Number.isNaN(width) || width <= 0) return Number.NaN
  return Math.ceil(Math.max(0, x) + width + rnSpacing.md)
}

/**
 * 由标题行的实测几何算出标题列的左右避让。
 *
 * 核心约束(2026-12-17 李总真机再报「总管文字没居中」):标题列必须相对页头几何中心居中,
 * 左右避让必须取同一个值,否则标题中点在「左右槽之间」,偏移量 =(左避让 − 右避让)/2
 * (总管页右侧带状态文字 + 两个图标时实测左偏 43dp)。
 *
 * 两侧都宽到连一档最小标题宽度都留不出来时,才退回按侧避让:宁可标题略偏,
 * 也不把它压成 0 宽或被省略号截没。正常页面(包括右侧只有纯图标按钮的页头)
 * 取两侧避让的较大值作为对称避让,标题始终留在屏幕正中。
 *
 * 未量到(首帧未布局、或该侧本来就没有动作)的一侧退回下限,避免跳位。
 */
const MIN_CENTERED_TITLE_WIDTH_PX = rnSpacing['6xl']

export function resolveHeaderSideInsets(geometry: HeaderSideGeometry): HeaderSideInsets {
  const leftRaw = geometry.leading ? leftInsetFrom(geometry.leading) : Number.NaN
  const rightRaw = geometry.trailing
    ? rightInsetFrom(geometry.trailing, geometry.rowWidth)
    : Number.NaN
  const left = Math.max(HEADER_SIDE_INSET_PX, Number.isNaN(leftRaw) ? 0 : leftRaw)
  const right = Math.max(HEADER_SIDE_INSET_PX, Number.isNaN(rightRaw) ? 0 : rightRaw)
  const rowWidth = finite(geometry.rowWidth)
  if (!Number.isNaN(rowWidth) && rowWidth > 0) {
    const symmetric = Math.max(left, right)
    if (rowWidth - symmetric * 2 >= MIN_CENTERED_TITLE_WIDTH_PX) {
      return { left: symmetric, right: symmetric }
    }
  }
  return { left, right }
}
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
