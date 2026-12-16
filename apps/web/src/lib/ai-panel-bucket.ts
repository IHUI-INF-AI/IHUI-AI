// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 面板形态档(bucket)与浮窗几何 —— 唯一真相源(2026-11-11 立)。
 *
 * 背景(为什么必须有这个文件):面板此前有**三套**可见性真相源 ——
 *   ① zustand 布尔(open / floatMode / floatMinimized / floatCollapsed)
 *   ② 组件内 JS matchMedia(<640 / 640–1279)
 *   ③ globals.css 的 media query(640–1279 对停靠容器强制 display:none)
 * 三者只要有一处不同步,就出现「open=true 但整块不可见」的死态:
 * 640–1279px 下所有 openPanel 入口(历史点击 / 会话列表 / 用户行待决策)全是死点击,
 * 浮窗里点「停靠 / 关闭」面板彻底消失且没有 FAB 回来。
 *
 * 现行模型:由视口宽度推导**唯一**能力档,其余状态都是它的派生:
 *   sheet  (<640)   全屏抽屉(手机):不可停靠、不可拖拽、不占 flex 空间
 *   float  (640–1279) 浮动窗:停靠位在本档会压死内容区 ⇒ 本档**不存在停靠形态**
 *   docked (≥1280)  停靠位:唯一支持停靠 / 折叠工作区 / 工作面全屏 / 分屏的档
 * 硬不变量:非 closed ⇒ 必有可见表面(sheet/float 档关面板一律回 FAB,不得凭空消失)。
 *
 * 本文件只放**纯函数 + 视口订阅**,不引用 store(zustand 侧反向 import 本文件),
 * 因此可被单测直接覆盖,也不会形成循环依赖。
 */
import * as React from 'react'
import { DEFAULT_TRIGGER_RATIO } from '@ihui/shared/constants'

/** 形态断点(px)。改这里即改全部调用方;CSS 侧只保留一条同区间兜底规则(见 globals.css)。 */
export const AI_PANEL_BREAKPOINTS = {
  /** ≤ 639:手机 —— 全屏抽屉 */
  sheetMax: 639,
  /** 640–1279:平板 / 小窗口 —— 浮动窗(停靠位会压死内容区) */
  floatMax: 1279,
} as const

export type AiPanelBucket = 'sheet' | 'float' | 'docked'

/** 视口宽度 → 能力档。非法宽度按停靠档处理(SSR / 异常兜底,与历史首帧一致)。 */
export function getPanelBucket(viewportWidth: number): AiPanelBucket {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return 'docked'
  if (viewportWidth <= AI_PANEL_BREAKPOINTS.sheetMax) return 'sheet'
  if (viewportWidth <= AI_PANEL_BREAKPOINTS.floatMax) return 'float'
  return 'docked'
}

/** 浮窗默认尺寸(与停靠宽度解耦),四周最少留 8px。
 *  2026-11-30:宽度与最小档对齐 400(见下),避免"默认 360 却小于最小 400"这种自相矛盾档位。
 *  2026-12-10:400 只作兜底与 SSR 一致值,真实默认宽由 defaultFloatWidthFor(视口) 给。 */
export const AI_FLOAT_DEFAULT_WIDTH = 400
/** 默认宽度上限:与停靠态宽度同档(AI_PANEL_DEFAULT_WIDTH = 480) —— 浮窗↔停靠切换时宽度不跳变。 */
export const AI_FLOAT_MAX_DEFAULT_WIDTH = 480
/**
 * 当前视口下的默认宽度(2026-12-10,跟着默认高度 88% 一起定)。
 * 高度到 88% 后 400×880 是 1:2.2 的"瘦长条",读起来像侧边挂了个窄抽屉;
 * 按屏宽 45% 给宽并收在 [400, 480]:1200 → 480(1:1.83)、1000 → 450、900 → 405、800 → 400。
 * 上限取 480 而非更大,是因为再宽就吃掉工作内容区,用户想宽自己拉(自定义后锁绝对值)。
 */
export function defaultFloatWidthFor(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return AI_FLOAT_DEFAULT_WIDTH
  return Math.min(
    AI_FLOAT_MAX_DEFAULT_WIDTH,
    Math.max(AI_FLOAT_DEFAULT_WIDTH, Math.round(viewportWidth * 0.45)),
  )
}
/** 兜底高度:只在"拿不到视口高度"或"旧默认值迁移判定"时用。
 *  真正的默认高度自 2026-12-10 起按视口 88% 走 defaultFloatHeightFor(),不再固定 600。 */
export const AI_FLOAT_DEFAULT_HEIGHT = 600
export const AI_FLOAT_MARGIN = 8
/** 浮窗可缩放的最小尺寸(2026-11-15 立,2026-11-30 上调):
 *  320×280 那一档是照着"能跑起来"定的,但面板底栏是 8 个 icon-only 控件单行、
 *  头部还有标题+模型+工具三组,缩到 320 宽时三组互相压,出现"文字叠字、按钮打架"。
 *  2026-11-30 用户实报"悬浮态上下左右拉太窄,内容重叠错乱"后,把最小档对齐停靠位的
 *  AI_PANEL_MIN_WIDTH(400,见 stores/ai-panel.ts —— 那条 400 就是底栏 icon-only 全量可点
 *  的下限),高度提到 360 保证消息区至少还留 2~3 轮可见。最小档仍小于默认 360×600。
 *  2026-12-09 用户实报"360 这个高度就不合理"再上调到 520:360 减头部 56 与输入区约 141
 *  只剩 163px 消息区,连完整空态(≈323px)都放不下;520 留出 323px,刚好容下整张欢迎卡。 */
export const AI_FLOAT_MIN_WIDTH = 400
export const AI_FLOAT_MIN_HEIGHT = 520

/**
 * 当前视口下的最小高度(2026-12-09 二次调优)。
 * 520 是"完整欢迎空态(≈323px 消息区)"的理想档,但它在 1366×768 这类笔记本屏上占掉
 * 68% 屏高 —— 用户在文档/表格上想把浮窗缩到最小都做不到。这里按视口高度 72% 收口,
 * 下限 360:小屏可缩到 432/504,而空态本身有 ResizeObserver compact 档(见 EmptyState),
 * 缩到低档时自动隐去吉祥物与口号,不会出现"内容被裁"的老问题。
 */
export function getFloatMinHeight(viewportHeight: number): number {
  const ratioCap = Number.isFinite(viewportHeight) ? Math.round(viewportHeight * 0.72) : 0
  return Math.max(360, Math.min(AI_FLOAT_MIN_HEIGHT, ratioCap || AI_FLOAT_MIN_HEIGHT))
}

/** 默认高度占视口的比例(2026-12-10 用户两次定档:先「屏高 80%,600 太低了」,
 *  同日再定「88%」)。固定 600 在 1080 屏上只占 55%、1440 屏上只占 42%,一开面板像"半扇窗";
 *  88% 在 1000 高的屏上留 120px 上下文,既够用又还能看见背后那页在干什么。
 *  仍过三道收口:不小于当前视口的最小高度、不超 8px 上下边距、拿不到视口时退回固定 600。
 *  88% 与上下文压缩触发阈值同值同源,直接复用 DEFAULT_TRIGGER_RATIO,避免二次写死。 */
export const AI_FLOAT_DEFAULT_HEIGHT_RATIO = DEFAULT_TRIGGER_RATIO

/** 当前视口下的默认高度(与 getFloatSize 同一套收口,单独导出供 store 首帧与单测使用)。 */
export function defaultFloatHeightFor(viewportHeight: number): number {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) return AI_FLOAT_DEFAULT_HEIGHT
  const maxHeight = Math.max(0, viewportHeight - AI_FLOAT_MARGIN * 2)
  const want = Math.round(viewportHeight * AI_FLOAT_DEFAULT_HEIGHT_RATIO)
  return Math.min(maxHeight, Math.max(getFloatMinHeight(viewportHeight), want))
}

/**
 * 浮窗高到这个比例就自动收起(2026-12-10 用户定档:「高度达到一定高度后自动变成
 * 只显示输入框的收起态,有向上展开按钮再变回去」)。
 * 取 92%:默认 88% 不会被误触发(否则每次打开都成输入条),只有用户真的把面板往上
 * 拉到接近满高、几乎盖住整页时才自动收成输入条 —— 这是"再往上拉就是挡路"的临界点。
 */
export const AI_FLOAT_AUTO_COLLAPSE_RATIO = 0.92

/** 缩放结束时是否该自动收起:传最终像素高度与视口高度,拿不到视口一律不收(宁可不收)。 */
export function shouldAutoCollapseFloat(height: number, viewportHeight: number): boolean {
  if (!Number.isFinite(height) || height <= 0) return false
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) return false
  return height >= Math.round(viewportHeight * AI_FLOAT_AUTO_COLLAPSE_RATIO)
}
/** 松手吸边阈值:拖到距左右边距这么近时自动贴边(避免「差 3px 没贴住」的别扭观感) */
export const AI_FLOAT_SNAP_DISTANCE = 24

/**
 * 当前视口下的吸附带宽度(2026-12-10 三调):固定 24px 在 640 宽的小窗口上等于
 * 屏宽的 3.75%,手指/鼠标稍微一抖就吸住;宽屏上 24px 又偏窄,想贴边要多推几下。
 * 按屏宽 2% 取值并收在 [12,24]:1200 → 24,900 → 18,640 → 13。
 */
export function snapDistanceFor(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return AI_FLOAT_SNAP_DISTANCE
  return Math.max(12, Math.min(AI_FLOAT_SNAP_DISTANCE, Math.round(viewportWidth * 0.02)))
}
/** 桌面 FAB(最小化图标)直径,与组件里的 h-12 w-12 对齐;手机 56px 固定左下不参与拖拽 */
export const AI_FAB_SIZE = 48

export interface AiFloatSize {
  width: number
  height: number
}

export interface AiFloatRect extends AiFloatSize {
  x: number
  y: number
}

/**
 * 浮窗尺寸:优先用户缩放后的尺寸(2026-11-15 八向拉伸),再按视口收口。
 * - 未传 preferred = 按视口给默认:宽 = 屏宽 45% 收在 [400,480]、高 = 屏高 88%(2026-12-10);
 * - 任何视口都不越界(窄屏收窄,矮屏收矮);视口比最小档还小时以视口为准。
 */
export function getFloatSize(
  viewportWidth: number,
  viewportHeight: number,
  preferred?: AiFloatSize | null,
): AiFloatSize {
  const maxWidth = Math.max(0, viewportWidth - AI_FLOAT_MARGIN * 2)
  const maxHeight = Math.max(0, viewportHeight - AI_FLOAT_MARGIN * 2)
  const wantWidth =
    preferred && Number.isFinite(preferred.width) && preferred.width > 0
      ? preferred.width
      : defaultFloatWidthFor(viewportWidth)
  const wantHeight =
    preferred && Number.isFinite(preferred.height) && preferred.height > 0
      ? preferred.height
      : defaultFloatHeightFor(viewportHeight)
  return {
    width: Math.min(maxWidth, Math.max(AI_FLOAT_MIN_WIDTH, wantWidth)),
    height: Math.min(maxHeight, Math.max(getFloatMinHeight(viewportHeight), wantHeight)),
  }
}

/**
 * 浮窗可停放的横向区间(2026-12-10):左界 = 工作内容区左缘(不压导航栏),
 * 右界 = 工作内容区右缘(不压在右侧工具列/滚动条上),缺省都是 8px 视口边距。
 * 区间被窄屏挤到反向时取 left,保证返回值始终合法。
 */
export function getFloatXRange(
  viewportWidth: number,
  viewportHeight: number,
  preferred?: AiFloatSize | null,
  leftBound: number = AI_FLOAT_MARGIN,
  rightBound?: number | null,
): { left: number; right: number } {
  const { width } = getFloatSize(viewportWidth, viewportHeight, preferred)
  const rightEdge =
    typeof rightBound === 'number' && Number.isFinite(rightBound)
      ? rightBound
      : viewportWidth - AI_FLOAT_MARGIN
  const left = Math.max(
    AI_FLOAT_MARGIN,
    Math.min(leftBound, viewportWidth - width - AI_FLOAT_MARGIN),
  )
  const right = Math.max(left, rightEdge - width)
  return { left, right }
}

/**
 * 把浮窗左上角收进合法区间。
 * 历史缺陷:水平钳制误用了**停靠**宽度(480),垂直只留 120px ⇒ 拖到下沿时大半个面板出界。
 * 这里统一按浮窗自身尺寸 + 边距收口,resize 时同样走本函数。
 * preferred:当前缩放尺寸,缺省按默认尺寸收口。
 * leftBound(2026-12-10):左缘不能压住左侧导航栏 —— 传工作内容区的左边界(默认仍是 8px 视口边距)。
 * rightBound(2026-12-10):右缘不压实右侧内容边界(缺省仍是视口右边距)。
 */
export function clampFloatPosition(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  preferred?: AiFloatSize | null,
  leftBound: number = AI_FLOAT_MARGIN,
  rightBound?: number | null,
): { x: number; y: number } {
  const { height } = getFloatSize(viewportWidth, viewportHeight, preferred)
  const { left, right } = getFloatXRange(
    viewportWidth,
    viewportHeight,
    preferred,
    leftBound,
    rightBound,
  )
  const maxY = Math.max(AI_FLOAT_MARGIN, viewportHeight - height - AI_FLOAT_MARGIN)
  return {
    x: Math.min(Math.max(left, x), right),
    y: Math.min(Math.max(AI_FLOAT_MARGIN, y), maxY),
  }
}

/**
 * 拖动中的「吸附预告」判定(2026-12-10,纯几何):
 * - top:指针进到视口最上 12px,或已在 24px 内且确实在往上推(≥12px)—— 松手即最大化;
 *   只按窗口 y 判会误伤:窗口上沿本来就被钳在 8px,贴顶后横拖会被当成"想最大化";
 * - left/right:窗口已贴到左/右 24px 吸附带(松手会吸住);
 * - null:不动。
 */
export type FloatSnapEdge = 'left' | 'right' | 'top' | null

export function classifyFloatSnap(params: {
  x: number
  width: number
  viewportWidth: number
  pointerY: number
  dy: number
  /** 左缘下限(工作内容区左界);缺省 8px 视口边距 */
  leftBound?: number
  /** 右缘上限(工作内容区右界);缺省视口右边距 */
  rightBound?: number | null
  /** 吸附带宽度;缺省按屏宽自适应(见 snapDistanceFor) */
  threshold?: number
}): FloatSnapEdge {
  const { x, width, viewportWidth, pointerY, dy } = params
  const snap = params.threshold ?? snapDistanceFor(viewportWidth)
  if (pointerY <= 12 || (pointerY <= 24 && dy <= -12)) return 'top'
  const leftBound = Math.max(AI_FLOAT_MARGIN, params.leftBound ?? AI_FLOAT_MARGIN)
  const rightEdge =
    typeof params.rightBound === 'number' && Number.isFinite(params.rightBound)
      ? params.rightBound
      : viewportWidth - AI_FLOAT_MARGIN
  if (x <= leftBound + snap) return 'left'
  if (x + width >= rightEdge - snap) return 'right'
  return null
}

/**
 * 拖拽收尾的「吸边」:松手时若已进到左右边距的阈值内,直接贴边。
 * - 先钳制再吸附,保证返回值一定合法(不会把面板吸出视口);
 * - 只在阈值内动手 —— 用户刻意停在中间的布局不受影响;
 * - 窄视口下 left/right 会重合(面板几乎占满),此时吸附等价于钳制,不会抖动。
 */
export function snapFloatPosition(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  preferred?: AiFloatSize | null,
  threshold: number = AI_FLOAT_SNAP_DISTANCE,
  leftBound: number = AI_FLOAT_MARGIN,
  rightBound?: number | null,
): { x: number; y: number } {
  const clamped = clampFloatPosition(
    x,
    y,
    viewportWidth,
    viewportHeight,
    preferred,
    leftBound,
    rightBound,
  )
  const { left, right } = getFloatXRange(
    viewportWidth,
    viewportHeight,
    preferred,
    leftBound,
    rightBound,
  )
  if (right - left <= threshold * 2) return clamped
  if (clamped.x <= left + threshold) return { x: left, y: clamped.y }
  if (clamped.x >= right - threshold) return { x: right, y: clamped.y }
  return clamped
}

/**
 * 吸附边的「跨刷新记忆」(2026-12-10):用户把面板吸到右缘后,记住的是"贴哪条边",
 * 而不是那一串像素 x —— 否则换个窗口宽度/分辨率回来,面板会停在半空。
 * 判据用 1px 容差吸收整数取整误差;两侧带重合(left/right 无法区分)时返回 null,不记忆。
 */
export type FloatStickyEdge = 'left' | 'right' | null

export function stickyEdgeOfFloat(
  x: number,
  viewportWidth: number,
  viewportHeight: number,
  preferred?: AiFloatSize | null,
  leftBound: number = AI_FLOAT_MARGIN,
  rightBound?: number | null,
): FloatStickyEdge {
  const { left, right } = getFloatXRange(
    viewportWidth,
    viewportHeight,
    preferred,
    leftBound,
    rightBound,
  )
  if (right <= left) return null
  if (x <= left + 1) return 'left'
  if (x >= right - 1) return 'right'
  return null
}

/** 按记住的吸附边算出当前视口下的合法 x(左边贴工作内容区左缘 / 右边贴工作内容区右缘) */
export function floatXForStickyEdge(
  edge: 'left' | 'right',
  viewportWidth: number,
  viewportHeight: number,
  preferred?: AiFloatSize | null,
  leftBound: number = AI_FLOAT_MARGIN,
  rightBound?: number | null,
): number {
  const { left, right } = getFloatXRange(
    viewportWidth,
    viewportHeight,
    preferred,
    leftBound,
    rightBound,
  )
  return edge === 'left' ? left : right
}

/**
 * 八向缩放的纯几何(2026-11-15):把「按住了哪条边/哪个角 + 指针位移」换算成新矩形。
 * - 拖左边/上边时同步平移 x/y,固定的是**对侧边**,不是左上角(否则会「拉左边、右边也跑」);
 * - 宽高先按 minimum / 视口上限收口,再用固定边反推移动边,保证任何方向都不越界;
 * - 输出取整数,避免拖拽累积子像素产生 1px 抖动。
 */
export type FloatResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

export function resizeFloatRect(
  rect: AiFloatRect,
  edge: FloatResizeEdge,
  dx: number,
  dy: number,
  viewportWidth: number,
  viewportHeight: number,
): AiFloatRect {
  const right = rect.x + rect.width
  const bottom = rect.y + rect.height
  const maxWidth = Math.max(0, viewportWidth - AI_FLOAT_MARGIN * 2)
  const maxHeight = Math.max(0, viewportHeight - AI_FLOAT_MARGIN * 2)
  const minWidth = Math.min(AI_FLOAT_MIN_WIDTH, maxWidth)
  const minHeight = Math.min(getFloatMinHeight(viewportHeight), maxHeight)

  let width = rect.width
  let height = rect.height
  if (edge.includes('e')) width = rect.width + dx
  if (edge.includes('w')) width = rect.width - dx
  if (edge.includes('s')) height = rect.height + dy
  if (edge.includes('n')) height = rect.height - dy

  width = Math.round(Math.min(maxWidth, Math.max(minWidth, width)))
  height = Math.round(Math.min(maxHeight, Math.max(minHeight, height)))

  let x = rect.x
  let y = rect.y
  if (edge.includes('w')) {
    width = Math.max(1, Math.min(width, Math.round(right - AI_FLOAT_MARGIN)))
    x = Math.round(right) - width
  } else if (edge.includes('e')) {
    width = Math.max(1, Math.min(width, Math.round(viewportWidth - AI_FLOAT_MARGIN - x)))
  }
  if (edge.includes('n')) {
    height = Math.max(1, Math.min(height, Math.round(bottom - AI_FLOAT_MARGIN)))
    y = Math.round(bottom) - height
  } else if (edge.includes('s')) {
    height = Math.max(1, Math.min(height, Math.round(viewportHeight - AI_FLOAT_MARGIN - y)))
  }
  return { x, y, width, height }
}

/**
 * 解析当前浮窗矩形。
 * - position.x / y 为负 = 未初始化(store 的 FLOAT_DEFAULT_POSITION),回落到锚点:
 *   锚点是工作区左下角,height 向上展开 ⇒ 视觉上「从底部向上弹出」。
 * - 无论哪种来源,出口都经过 clampFloatPosition,因此不存在越界坐标。
 * - preferred 为用户缩放后的尺寸;缺省按默认 360×600,保证未缩放时行为不变。
 */
export function resolveFloatRect(
  position: { x: number; y: number },
  anchor: { left: number; bottom: number },
  viewportWidth: number,
  viewportHeight: number,
  preferred?: AiFloatSize | null,
  leftBound: number = AI_FLOAT_MARGIN,
  rightBound?: number | null,
): AiFloatRect {
  const { width, height } = getFloatSize(viewportWidth, viewportHeight, preferred)
  const rawX = position.x < 0 ? anchor.left : position.x
  const rawY = position.y < 0 ? anchor.bottom - height : position.y
  const { x, y } = clampFloatPosition(
    rawX,
    rawY,
    viewportWidth,
    viewportHeight,
    { width, height },
    leftBound,
    rightBound,
  )
  return { x, y, width, height }
}

/**
 * 把 FAB(最小化图标)收进视口。
 * 不能复用 clampFloatPosition:那是 360×600 浮窗的边界,会把 48px 小圆钮锁在
 * 左侧 360px 带内 —— 用户拖到右半屏会「拖不动」。这里只按 FAB 自身尺寸收口。
 * leftBound/rightBound(2026-12-10):小圆钮同样不该压在左侧导航栏上,也不该压右侧内容边界。
 */
export function clampFabPosition(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  size: number = AI_FAB_SIZE,
  leftBound: number = AI_FLOAT_MARGIN,
  rightBound?: number | null,
): { x: number; y: number } {
  const rightEdge =
    typeof rightBound === 'number' && Number.isFinite(rightBound)
      ? rightBound
      : viewportWidth - AI_FLOAT_MARGIN
  const left = Math.max(
    AI_FLOAT_MARGIN,
    Math.min(leftBound, viewportWidth - size - AI_FLOAT_MARGIN),
  )
  const right = Math.max(left, rightEdge - size)
  const maxY = Math.max(AI_FLOAT_MARGIN, viewportHeight - size - AI_FLOAT_MARGIN)
  return {
    x: Math.min(Math.max(left, x), right),
    y: Math.min(Math.max(AI_FLOAT_MARGIN, y), maxY),
  }
}

/** FAB 松手吸边:与浮窗同一阈值与观感,左右边界按 FAB 自身尺寸算(不会吸出视口)。 */
export function snapFabPosition(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  size: number = AI_FAB_SIZE,
  threshold: number = AI_FLOAT_SNAP_DISTANCE,
  leftBound: number = AI_FLOAT_MARGIN,
  rightBound?: number | null,
): { x: number; y: number } {
  const clamped = clampFabPosition(x, y, viewportWidth, viewportHeight, size, leftBound, rightBound)
  const rightEdge =
    typeof rightBound === 'number' && Number.isFinite(rightBound)
      ? rightBound
      : viewportWidth - AI_FLOAT_MARGIN
  const left = Math.max(
    AI_FLOAT_MARGIN,
    Math.min(leftBound, viewportWidth - size - AI_FLOAT_MARGIN),
  )
  const right = Math.max(left, rightEdge - size)
  if (right - left <= threshold * 2) return clamped
  if (clamped.x <= left + threshold) return { x: left, y: clamped.y }
  if (clamped.x >= right - threshold) return { x: right, y: clamped.y }
  return clamped
}

/** SSR / 首帧兜底视口:钉在停靠档(与历史服务端渲染结果逐字一致,避免 hydration mismatch)。 */
const SERVER_VIEWPORT: AiFloatSize = {
  width: AI_PANEL_BREAKPOINTS.floatMax + 1,
  height: 800,
}

const listeners = new Set<() => void>()
let viewportNotifyRaf = 0

function notifyViewportChange() {
  // 2026-12-17 对标 Chrome（拖窗口合帧）：原生 resize 在拖边时可连发多次，
  // 每发一次都同步通知全部 useViewportSize 订阅者会白跑多轮 React 渲染。
  // rAF 合帧后每帧最多通知一次；同尺寸的后续通知仍由 useSyncExternalStore 的 key 比较挡住。
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    for (const listener of listeners) listener()
    return
  }
  if (viewportNotifyRaf !== 0) return
  viewportNotifyRaf = window.requestAnimationFrame(() => {
    viewportNotifyRaf = 0
    for (const listener of listeners) listener()
  })
}

function subscribeViewport(onChange: () => void): () => void {
  listeners.add(onChange)
  if (listeners.size === 1 && typeof window !== 'undefined') {
    window.addEventListener('resize', notifyViewportChange)
    window.addEventListener('orientationchange', notifyViewportChange)
  }
  return () => {
    listeners.delete(onChange)
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('resize', notifyViewportChange)
      window.removeEventListener('orientationchange', notifyViewportChange)
      if (viewportNotifyRaf !== 0 && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(viewportNotifyRaf)
        viewportNotifyRaf = 0
      }
    }
  }
}

/** 快照用字符串(useSyncExternalStore 要求快照可比较,对象每次新引用会无限重渲染)。 */
function readViewportKey(): string {
  if (typeof window === 'undefined') return `${SERVER_VIEWPORT.width}x${SERVER_VIEWPORT.height}`
  return `${window.innerWidth}x${window.innerHeight}`
}

function readServerViewportKey(): string {
  return `${SERVER_VIEWPORT.width}x${SERVER_VIEWPORT.height}`
}

/**
 * 同步读取视口宽度(非 React 环境:store 的 action 里调用)。
 * 服务端返回停靠档宽度 —— 调用方拿到的 bucket 与服务端渲染一致。
 */
export function readViewportWidth(): number {
  return typeof window === 'undefined' ? SERVER_VIEWPORT.width : window.innerWidth
}

/** 同步读取视口尺寸(store 收口浮窗缩放尺寸用);服务端回落到同一份兜底视口。 */
export function readViewportSize(): AiFloatSize {
  return typeof window === 'undefined'
    ? { ...SERVER_VIEWPORT }
    : { width: window.innerWidth, height: window.innerHeight }
}

/** 视口尺寸订阅:resize / orientationchange 触发重渲染,bucket 与浮窗几何都从这里派生。 */
export function useViewportSize(): AiFloatSize {
  const key = React.useSyncExternalStore(subscribeViewport, readViewportKey, readServerViewportKey)
  return React.useMemo(() => {
    const [widthPart, heightPart] = key.split('x')
    const width = Number(widthPart)
    const height = Number(heightPart)
    return {
      width: Number.isFinite(width) && width > 0 ? width : SERVER_VIEWPORT.width,
      height: Number.isFinite(height) && height > 0 ? height : SERVER_VIEWPORT.height,
    }
  }, [key])
}

/** 当前能力档(唯一派生点,组件内不要再自己写 matchMedia)。 */
export function usePanelBucket(): AiPanelBucket {
  return getPanelBucket(useViewportSize().width)
}

/* ────────────────────────────────────────────────────────────────────────────
 * 形态档迁移计划(2026-11-11 二次收口)
 *
 * 此前这段判定写在 ai-side-panel 的 effect 里,两个缺陷都出在「哪些字段该跟着档位走」:
 *  ① 回到 docked 档只复位 floatMode / floatCollapsed,漏了 floatMinimized ——
 *     在浮窗档收成 FAB 后把窗口拉宽,面板虽恢复成停靠列,但 store 里残留 minimized=true;
 *     用户下一次在桌面手动切「浮窗」,面板会直接掉成 FAB(点了像没反应)。
 *  ② 工作区折叠 / 工作面全屏只在「离开 docked 档」时复位。但在 docked 档手动切浮窗
 *     (bucket 不变、floatMode 变 true)时,工作区仍是隐藏的 ⇒ 浮窗悬在一片空白上,
 *     而且此时没有任何停靠列可以承载内容。判据应该是「当前是不是浮窗形态」,不是档位。
 *
 * 抽成纯函数后:组件只负责把计划写回 store,这段决策可被单测直接覆盖。
 * ──────────────────────────────────────────────────────────────────────────── */

/** 迁移计划读取的 store 瞬时字段(只读快照)。 */
export interface AiPanelFormSnapshot {
  floatMode: boolean
  floatMinimized: boolean
  floatCollapsed: boolean
  workAreaCollapsed: boolean
  workAreaFullscreen: boolean
}

/** 迁移计划:null = 该字段保持不动;autoFloated = 迁移后的「被动浮窗」记账值。 */
export interface AiPanelFormMigrationPlan {
  floatMode: boolean | null
  floatMinimized: boolean | null
  floatCollapsed: boolean | null
  resetWorkAreaCollapsed: boolean
  resetWorkAreaFullscreen: boolean
  autoFloated: boolean
}

/**
 * 由「目标档位 + 当前 store 快照 + 是否被动浮窗」推导需要写回的状态。
 * @param autoFloated 该浮窗是本档位逼出来的(而非用户手动点的)—— 只有这种才会在回到 docked 时被收回
 */
export function planFormMigration(
  bucket: AiPanelBucket,
  state: AiPanelFormSnapshot,
  autoFloated: boolean,
): AiPanelFormMigrationPlan {
  /** 非停靠档:停靠位不存在,store 偏好必须落成浮窗,否则 open=true 时渲染死态 */
  const forcedFloat = bucket !== 'docked' && !state.floatMode
  /** 回到停靠档:只收回被动浮窗;用户手动点的浮窗保留 */
  const restoreDocked = bucket === 'docked' && state.floatMode && autoFloated

  const floatMode = forcedFloat ? true : restoreDocked ? false : null
  const effectiveFloat = floatMode ?? (bucket === 'docked' ? state.floatMode : true)

  return {
    floatMode,
    // 回到停靠档:清掉浮窗期遗留的最小化(否则下次手动切浮窗会直接掉成 FAB)
    floatMinimized: bucket === 'docked' && state.floatMinimized ? false : null,
    // 浮窗形态的折叠条(只剩输入框)在手机档会变成透明全屏遮罩;跨档时一律复位
    floatCollapsed:
      floatMode !== null || (bucket === 'sheet' && state.floatCollapsed) ? false : null,
    // 两个开关只在「停靠形态」有意义:浮窗不占 flex 位,工作区仍 hidden 会整页变空
    resetWorkAreaCollapsed: effectiveFloat && state.workAreaCollapsed,
    resetWorkAreaFullscreen: effectiveFloat && state.workAreaFullscreen,
    autoFloated: forcedFloat ? true : bucket === 'docked' ? false : autoFloated,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
