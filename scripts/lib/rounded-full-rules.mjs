// 容器圆角判据单一真相源：check-rounded-full.mjs（本地/全量）与
// check-rounded-full-range.mjs（推送接收端/对象空间/区间复验）共用，禁止第二份规则。
import { boxShape } from './box-geometry.mjs'
import { leadingIndent as indentOf } from './script-utils.mjs'

/** 违规模式 */
export const VIOLATION_PATTERNS = [
  { re: /rounded-full\b/, label: 'rounded-full' },
  { re: /rounded-pill\b/, label: 'rounded-pill' },
  { re: /border-radius\s*:\s*9999px/i, label: 'border-radius:9999px' },
  { re: /border-radius\s*:\s*50%/i, label: 'border-radius:50%' },
  // 2026-12-17 补:RN StyleSheet/camelCase 写法 —— 旧版正则只认带连字符的 CSS 形态,
  // 导致 Square 盒上的 `borderRadius: '50%'` / `'9999px'` 经 checkCap 正圆放行后再无第二条判据接住。
  { re: /\bborderRadius\s*:\s*['"]?9999px['"]?/i, label: 'borderRadius:9999px' },
  { re: /\bborderRadius\s*:\s*['"]?50%['"]?/i, label: 'borderRadius:50%' },
]

/**
 * 豁免判定 — 返回 true 表示该行可豁免(不算违规)。
 * 严格按 AGENTS.md 第 4 节"唯一豁免"清单 + Radix UI primitives 通用圆形控件特征。
 *
 * @param {string} line - 当前行内容
 * @param {string} [file] - 当前文件路径(用于上下文豁免)
 * @param {string[]} [allLines] - 文件全部行(用于前向注释豁免)
 * @param {number} [idx] - 当前行在 allLines 中的索引
 */
export function isExempt(line, file, allLines, idx) {
  const trimmed = line.trim()

  // 豁免 0: 纯注释行(// 或 /* 或 * 开头,提到 rounded-full 只是在说明规则)
  // 同步支持 JSX 块注释 {/* ... */}
  if (/^\s*(\/\/|\/\*|\*|\{)/.test(trimmed)) return true

  // 头像禁圆禁胶囊(2026-12-17 李总定档):头像本体/头像组件上的纯圆写法一律不豁免 ——
  // 必须排在几何硬规则与一切语义豁免之前,防止正方形头像盒被当"真圆装饰件"放行。
  // 只认真正的头像语义(独立 avatar 词/Avatar 组件/头像文件),不误伤 bg-master-avatar-accent 这类色名
  const avatarWord =
    /(?:^|[\s"'`(<])avatar(?![-\w])/i.test(trimmed) ||
    /<Avatar\b/.test(trimmed) ||
    /(?:^|\/)Avatar[^/]*\.(?:tsx|jsx)$/i.test(file || '')
  if (/\brounded-(?:full|pill)\b/.test(trimmed) && avatarWord) {
    return false
  }

  /**
   * **几何硬规则优先于任何豁免通道**(用户 2026-09-27 定档:本项目不允许出现胶囊型,
   * 且不允许有任何豁免)。元素的宽高都能从自身或紧邻上下文量出来、而两者不近似等值 ⇒
   * 这就是胶囊/横幅,任何标记、任何族豁免都不放行 —— 旧秩序里"写了带原因的标记就能免检"
   * 意味着一条胶囊可以永久留在码上,而那正是本门要根除的东西。
   * 量不到宽高时不猜(交给下面各条几何/语义判据),判据失效的方向是"少放一条豁免",
   * 不是"多放一条形状"。
   */
  if (file && allLines) {
    const hard = boxShape(allLines, idx)
    /**
     * 几何是**规则**,不是豁免:`rounded-full` 落在量得出"宽高近似等值"的盒子上,得到的就是正圆
     * (头像 / 装饰点 / 加载环 / 骨架圆),这属项目允许的形态;落在宽扁盒上就是胶囊,任何标记救不了;
     * 量不到形状时不猜,继续往下走语义判据(缩略图蒙版、Switch 拇指、Radio、animate-spin 环、
     * 显式 <=14px 装饰点),都对不上就是违规。
     */
    if (hard === 'square') {
      /**
       * 2026-12-17 李总定档:删除「正方盒自动算真圆装饰件」整条放行 —— 16–64px 的方形图标底板、
       * 头像占位盒、按钮、徽章容器在几何上都是正方盒,旧写法只要量出宽=高就一律放行,
       * 于是圆形头像/圆形图标框/圆形按钮全部绕过本门。正方盒现在继续走下方语义判据:
       * 只有 Switch/Radio/≤14px 装饰点/红点底/animate-spin 等非容器装饰件可豁免,其余一律判红。
       */
      const near = allLines.slice(Math.max(0, idx - 6), idx + 1).join('\n')
      const avatarTag = /<Avatar\b/.test(near) || /(?:^|\/)Avatar[^/]*\.(?:tsx|jsx)$/i.test(file || '')
      if (avatarTag) return false
    }
    if (hard === 'wide') return false
  }

  // 豁免 0b: 从被点行往上、到**该元素自身的起始行为止**,找带原因的豁免标记。
  //
  // 为什么固定 5 行不够(2026-09-27 实测):JSX 的属性区**不能放注释**,所以人唯一能写标记的位置
  // 是元素起始行之外的那一行 —— 而元素的属性块常常拉得很长。实测 `LoginPopUp.tsx`:`<Button`
  // 开在 141 行,被点的 `className="… rounded-full …"` 在 165 行(中间是一整段多行
  // onChooseAvatar 回调),差 24 行。于是"请你补豁免理由"这条出路**在语法上不存在**,
  // 而报告把这一族算成未清存量 —— 门给出的出路跑不通,是本仓记过多次的那一类(参照
  // 守门 102 的 `nav-chrome-exempt` 因"错误是页面配置 × 页面渲染的组合、不落在某一行上"
  // 而开文件级通道,同一族理由)。
  //
  // 窗口边界取自**元素起始行**而不是任意常数:再往上的注释与当前元素无关,放了也算豁免就成了
  // 一个标记救整棵子树。起始行的认法 = 往上第一行缩进严格小于被点行、且开着 JSX 标签;
  // 找不到就退回 5 行的旧窗口(不放大成无限回溯)。
  if (file && allLines) {
    const myIndent = indentOf(allLines[idx])
    let bound = 5
    for (let back = 1; idx - back >= 0 && back <= 30; back++) {
      const l = allLines[idx - back] || ''
      if (!l.trim()) continue
      if (indentOf(l) < myIndent && /<[A-Za-z][\w.]*/.test(l)) {
        bound = back + 1
        /**
         * 起始行**之上**连着写的注释行一并算进窗口:JSX 属性区不能放注释,人唯一能写标记的
         * 位置就是元素上面那一行(children 位的花括号注释同理)。只认起始行以内的话,这条出路
         * 在语法上仍然不存在 —— 那等于没有这条豁免。
         */
        for (let up = bound; idx - up >= 0 && up <= 30; up++) {
          const p = (allLines[idx - up] || '').trim()
          if (!p) continue
          if (!/^(\/\/|\/\*|\*|\{\/\*)/.test(p)) break
          bound = up + 1
        }
        break
      }
    }
    for (let back = 1; back <= bound && idx - back >= 0; back++) {
      const prev = (allLines[idx - back] || '').trim()
      // 仅看单行注释(//, /*, *, 或 JSX 块注释开头 {)
      if (!/^\s*(\/\/|\/\*|\*|\{)/.test(prev)) continue
      // 必须同时有"豁免说明标记" + "理由关键词"。`radius-exempt` 是守门 77 的真圆标记,
      // 一并认 —— 同一处几何豁免有两套词汇,就会一边认一边判红(两处算同一件事必漂移)。
      const hasExemptMarker =
        /豁免\s*\d+[a-z]?\s*[:：]/.test(prev) ||
        /\bexempt\b/i.test(prev) ||
        /@allow-rounded-full/.test(prev)
      // 理由判据 = **冒号后有实际内容**,不是命中一张关键词表:白名单必然腐烂 ——
      // 写了合规理由而词不在表里,标记就不生效(本次实测就栽在"拇指"没进表),而人会以为是自己的
      // 写法错了。守门 108 对豁免族的要求同样是"必须带原因",不是"必须用某个词"。
      const hasReason = /[:：]\s*\S{2,}/.test(prev)
      /**
       * **标记不再是出路(用户 2026-09-27 定档:本项目不允许出现胶囊型,也不允许有任何豁免)**。
       * 旧行为是"找到带原因的豁免标记 ⇒ 本行免检",那等于一条胶囊可以靠一行注释永久留在码上,
       * 而且写标记的人与读代码的人都以为"这里被审过了"。现在标记一律被忽略,继续往下按
       * **几何与语义**判(方形装饰件/加载环/缩略图蒙版等是真圆,不是豁免;宽高可量而不等值的
       * 一律是胶囊,上面已直接判死)。
       */
      void hasReason
      void hasExemptMarker
    }
  }

  // 2026-12-17 李总定档:已删除原「豁免 1(<img>/<Image>/AvatarImage 上的 rounded-full 头像图片本身)」
  // 与「豁免 1b(头像容器型圆角)」—— 头像不能是圆形/胶囊,不再豁免。

  // 豁免 2: Switch(Radix Switch Root/Thumb 特征)
  // Thumb 特征: block rounded-full bg-background shadow-lg ring-0 transition-transform
  if (/block\s+rounded-full\s+bg-background\s+shadow-lg/.test(trimmed)) return true
  if (/data-\[state=checked\]:translate-x/.test(trimmed)) return true
  if (/data-\[state=unchecked\]:translate-x/.test(trimmed)) return true
  if (/SwitchPrimitives\.Thumb/.test(trimmed)) return true
  if (/SwitchThumb\b/.test(trimmed)) return true
  // Root track 特征: inline-flex shrink-0 items-center rounded-full border-2 border-transparent
  if (/inline-flex\s+shrink-0\s+items-center\s+rounded-full\s+border-2\s+border-transparent/.test(trimmed)) return true

  // 豁免 3: Radio 圆形单选按钮(Radix RadioGroup Indicator 特征)
  // 模式: flex h-4 w-4 items-center justify-center rounded-full border border-input
  if (/flex\s+h-4\s+w-4\s+items-center\s+justify-center\s+rounded-full\s+border\s+border-input/.test(trimmed)) return true
  if (/RadioPrimitive/.test(trimmed)) return true
  if (/RadioGroupPrimitive/.test(trimmed)) return true
  if (/<input[^>]*type="radio"[^>]*\brounded-full\b/.test(trimmed)) return true

  // 2026-12-17 李总定档:已删除原「豁免 4(Avatar 组件内部 shape=circle 的 conditional)」。

  // 豁免 5: 极小尺寸纯装饰状态点(<= 14px: w/h/size-1..3.5 或 <=14px / <=28rpx 字面量)
  // 仅当:rounded-full + 小尺寸 + 不含大容器特征(flex-1, px-3+, py-3+, p-[3-9], p-\d{2}, text-base+)
  const tinyStepDims =
    (/\bw-(?:1(?:\.5)?|2(?:\.5)?|3(?:\.5)?)\b/.test(trimmed) &&
      /\bh-(?:1(?:\.5)?|2(?:\.5)?|3(?:\.5)?)\b/.test(trimmed)) ||
    /\bsize-(?:1(?:\.5)?|2(?:\.5)?|3(?:\.5)?)\b/.test(trimmed)
  const tinyArbDims =
    (/\bw-\[(?:[1-9]|1[0-4])px\]/.test(trimmed) && /\bh-\[(?:[1-9]|1[0-4])px\]/.test(trimmed)) ||
    (/\bw-\[(?:[1-9]|1\d|2[0-8])rpx\]/.test(trimmed) && /\bh-\[(?:[1-9]|1\d|2[0-8])rpx\]/.test(trimmed))
  const isTinyDotBox = tinyStepDims || tinyArbDims
  if (/\brounded-full\b/.test(trimmed)) {
    const noLargeContainer = !/\b(?:flex-1|px-[3-9]|px-\d{2}|py-[3-9]|py-\d{2}|p-[3-9]|p-\d{2}|text-base|text-lg|text-xl)\b/.test(trimmed)
    if (isTinyDotBox && noLargeContainer) return true
    // 极窄装饰条(2px,语音波形等)
    if (/\b(?:w|h)-0\.5\b/.test(trimmed)) return true
    // 竖向装饰指示器(分页指示器 active 胶囊):width <= 8px 且 height >= 12px
    // 例: PageIndicator active 态 h-4 w-1.5 (16x6)、h-5 w-2 (20x8)、h-6 w-2 (24x8,2026-08-13 v10)
    // 规则来源:用户 2026-07-20 v5 明确要求"竖向胶囊",不视作违规
    if (
      /\bw-(?:0\.5|1|1\.5|2)\b/.test(trimmed) &&
      /\bh-(?:3|3\.5|4|4\.5|5|6|7|8)\b/.test(trimmed) &&
      noLargeContainer
    ) {
      return true
    }
  }

  // 豁免 6: 未读红点底(bg-red-500/bg-destructive + <=14px 真点 + 非数字徽章)
  // 2026-12-17 收紧:带 px-/min-w-/text- 的是「数字徽章容器」,不是装饰点,不再豁免。
  if (/\bbg-(?:red-500|destructive)\b/.test(trimmed) && /\brounded-full\b/.test(trimmed)) {
    const looksLikeCountBadge = /\b(?:px-|min-w-|text-|leading-)/.test(trimmed)
    if (isTinyDotBox && !looksLikeCountBadge) return true
  }

  // 2026-12-17 李总定档:已删除原「豁免 6b: 通用小尺寸绝对定位装饰点(<=64px/rpx)」——
  // 该条把 48–64px 的悬浮圆按钮、定位圆头像、数字徽章一并算作装饰点,现只保留豁免 5 的 <=14px 真点。

  // 豁免 7: 装饰动画(spin 加载环 / ping·pulse 呼吸点)
  // 2026-12-17 收紧:只有 animate-spin(加载环)与 <=14px 真点可豁免;大尺寸 animate-ping/pulse 容器不再豁免。
  if (/\brounded-full\b/.test(trimmed)) {
    if (/\banimate-spin\b/.test(trimmed)) return true
    if (/\banimate-(?:bounce|ping|pulse)\b/.test(trimmed) && isTinyDotBox) return true
  }

  // 豁免 8: 进度环 / LoadingSpinner 的 border + animate-spin(纯装饰动画)
  if (/\banimate-spin\b/.test(trimmed) && /\bborder\b/.test(trimmed)) return true

  return false
}

/**
 * CSS/SCSS 上下文感知豁免 — 返回 true 表示该 50% 行可豁免。
 * 仅对 .css/.scss 文件生效,基于选择器名 + 块内属性判断。
 * 覆盖:<=14px/rpx 装饰点、装饰动画(pulse/spin/ping/bounce)、::before/::after 伪元素(<=20)。
 * 2026-12-17 李总定档:已删除「<=64rpx 一律放行」与「.dot/.badge 绝对定位一律放行」两条宽口径,
 * 圆形头像、图标框、数字徽章不再借尺寸或选择器名套豁免。
 */
export function isCssExempt(lines, idx, file) {
  if (!file.endsWith('.css') && !file.endsWith('.scss')) return false
  const cur = lines[idx].trim()
  if (!/border-radius\s*:\s*50%/i.test(cur)) return false

  // 定位当前块边界:向上找最近的 {,向下找匹配的 }
  let blockStart = -1
  let depth = 0
  for (let i = idx; i >= 0; i--) {
    const t = lines[i]
    if (t.includes('}')) depth++
    if (t.includes('{')) {
      depth--
      if (depth <= 0) { blockStart = i; break }
    }
  }
  if (blockStart === -1) return false
  let blockEnd = lines.length - 1
  depth = 1
  for (let i = blockStart + 1; i < lines.length; i++) {
    if (lines[i].includes('{')) depth++
    if (lines[i].includes('}')) {
      depth--
      if (depth === 0) { blockEnd = i; break }
    }
  }
  const selectorLine = (lines[blockStart] || '').trim()
  const blockText = lines.slice(blockStart, blockEnd + 1).join('\n')

  const wMatch = blockText.match(/width\s*:\s*(\d+(?:\.\d+)?)\s*(px|rpx)?/i)
  const hMatch = blockText.match(/height\s*:\s*(\d+(?:\.\d+)?)\s*(px|rpx)?/i)
  const w = wMatch ? parseFloat(wMatch[1]) : Infinity
  const h = hMatch ? parseFloat(hMatch[1]) : Infinity

  // 规则 1: 纯装饰小点(width AND height <= 14 px/rpx)
  if (w <= 14 && h <= 14) return true

  // 规则 2: 装饰动画(animate pulse/spin/ping/bounce)
  if (/animation\s*:[^;]*(?:pulse|spin|ping|bounce)/i.test(blockText)) return true

  // 规则 3: ::before / ::after 伪元素(小尺寸 <=20 或有装饰动画)
  if (/::(?:before|after)/.test(selectorLine)) {
    if (w <= 20 && h <= 20) return true
    if (/animation\s*:[^;]*(?:pulse|spin|ping|bounce)/i.test(blockText)) return true
  }

  // 2026-12-17 李总定档:已删除原「规则 4:头像图片选择器(.avatar 等)」—— 头像不能是圆形。
  // 2026-12-17 李总定档:已删除原「规则 5:.dot/.badge 等绝对定位选择器放行」与
  // 「规则 6:<=64rpx 任意盒放行」—— 圆头像/图标框/数字徽章不再借尺寸或选择器名套豁免。

  // 规则 4(对齐 JS 端豁免 2):Switch 滑块本身,仅限选择器明确的 switch-thumb 类
  if (/switch[-_]thumb\b/i.test(selectorLine)) return true

  return false
}
