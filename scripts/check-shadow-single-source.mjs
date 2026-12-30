#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-shadow-single-source.mjs — 投影(阴影)唯一数值源守门
 *
 * 唯一数值源:`packages/design-tokens/src/elevation.ts`
 *   · ELEVATION_STEPS  → RN 四元组(shadowColor/Offset/Opacity/Radius + elevation)
 *   · ELEVATION_CSS    → CSS box-shadow 字符串
 *   · ELEVATION_CSS_VAR→ web/小程序引用形式 `var(--shadow-elevation-*)`
 * 派生态:`packages/design-tokens/src/styles/tokens.css` 的受管块(scripts/sync-css-tokens.mjs 生成)
 * 与小程序的 `apps/miniapp-taro/src/app.css` / 扩展的派生块。派生态禁止手改。
 *
 * 判据(按行 / 规则块抽取 box-shadow 值):
 *   1. 违规:值中出现 `rgba(` / `rgb(` / `#` / 具体 px 模糊半径,且不属于下面四类豁免。
 *   2. 豁免(**必须在同一规则/对象上带中文豁免注释**,关键词「豁免」或「效果」):
 *      · @keyframes 内的发光/脉冲;
 *      · `inset` 内阴影;
 *      · 焦点环 `0 0 0 <n>px` / 无模糊硬阴影(模糊半径为 0);
 *      · 颜色部分已用 `var(--color-*)` / `color-mix(` 的效果光。
 *   3. RN:出现 `shadowOpacity` / `shadowRadius` 的样式对象,若不是 `...ELEVATION_STEPS.` 展开
 *      且无豁免注释 ⇒ 违规;安卓 `elevation: <数字>` 必须写成 `ELEVATION_STEPS.<step>.elevation`,
 *      效果性特例要在同一对象上方写「豁免类别:…」。
 *   4. 反向断言(2026-11-11 收口):`--shadow-premium*` / `--global-box-shadow` /
 *      Tailwind 默认档 `--shadow-{2xs,xs,sm,md,lg,xl,2xl}` 在 tokens.css **与小程序派生的
 *      app.css** 里一个定义都不准留(不是"必须是 var() 别名",是整族删除);
 *      全仓不得重新定义 `--lift-shadow`。
 *   5. 类名:全仓只准 `shadow-elevation-*`。Tailwind 默认档类名 `shadow-{2xs,xs,sm,md,lg,xl,2xl}`
 *      与裸 `shadow` 一律违规(裸 shadow 只在 className/cn(/clsx(/@apply 行上判),改法见 fix 字段。
 *      任意值 `shadow-[...]` 的逃生口也判:值必须是纯 `var(--shadow-elevation-*)`,否则命中行
 *      上方 5 行内须有「豁免类别:…」中文注释。
 *      这一族是投影的唯一尺子,浮起门(287)不再重复判 shadow。
 *   6. 投影不得被同层裁剪(2026-12-31 立,李总定规「投影应该可以超出容器」):
 *      承载投影的同一元素/样式对象不得同时写 `overflow-hidden` / `overflow: hidden`;
 *      需要圆角裁剪内容时拆两层——外层只负责尺寸、圆角、边框与投影(不裁剪),内层写
 *      `overflow-hidden` 裁内容并继承圆角。Web 判据覆盖 className/class/style 属性(含
 *      cn() 跨行表达式)与 CSS 规则块;存量按 scripts/data/shadow-clip-baseline.json
 *      只减不增,新增同型违规直接判红。
 *
 * 取材面(照 AGENTS §0.4,统一走 scripts/lib/face-reader.mjs):
 *   默认 = 盘上现读(worktree)。样式门判的是"当前源码",工作树里正是待提交的那份内容;
 *   `--staged` 判索引面,`--head` 判 HEAD 面。取不到面 ⇒ exit 2,绝不回落另一面。
 *
 * 用法:
 *   node scripts/check-shadow-single-source.mjs            # 盘上现读(默认,等价 --check)
 *   node scripts/check-shadow-single-source.mjs --staged   # 索引面
 *   node scripts/check-shadow-single-source.mjs --head     # HEAD 面
 *   node scripts/check-shadow-single-source.mjs --json     # 机器可读
 * 注册:package.json `check:shadow-single-source`;聚合入口 `pnpm check:all`
 *   (scripts/all-checks-runner.mjs,与 check:cross-end-tokens 同一条)与
 *   scripts/run-8end-consistency-cert.mjs(CI 认证维度)。
 */

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { COLORS as C } from './lib/logger.mjs'
import { isExcludedDirName, withExcludes } from './lib/exclude-dirs.mjs'
import { Undetermined, assertRepoRoot, selectFace } from './lib/face-reader.mjs'
import { readSources, sourceCandidates } from './lib/face-scan.mjs'
import { maskComments } from './lib/code-mask.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/** 源码扩展名白名单:只判样式/组件源码,不判文档与压缩产物。 */
const CODE_EXT_RE = /\.(css|scss|sass|less|ts|tsx|js|jsx|mjs|cjs|vue)$/i
/** 产物/快照类文件名后缀(生成的档表不算手写散写)。 */
const GENERATED_RE = /\.(generated|gen)\.[^./]+$|\.snap$/i

const SCAN_PATHSPECS = ['apps', 'packages']
/** 预筛:git grep 走 POSIX ERE(不支持前瞻),故用最宽的子串 `shadow`,
 *  真判据(档名/裸类名/四元组/别名族)全部在 judgeFile / judgeTokensCss 内。 */
const PREFILTER_RE = 'shadow|ELEVATION_STEPS'

const SKIP_DIRS = withExcludes([
  'tests',
  '__tests__',
  'e2e',
  'public',
  'snapshots',
  '__snapshots__',
  'storybook-static',
])

const TOKENS_CSS = 'packages/design-tokens/src/styles/tokens.css'
/** 小程序派生 CSS:同样不得回填第二族命名(--shadow-sm 等别名 2026-11-11 已出账)。 */
const MINIAPP_CSS = 'apps/miniapp-taro/src/app.css'

/** 中文豁免注释关键词(必须同规则/同对象上)。 */
const EXEMPT_COMMENT_RE = /豁免|效果/

/** RN 三包源码前缀:投影消费点登记制只在这三包生效(Web/小程序各有自己的消费面)。 */
const RN_SOURCE_PREFIXES = ['apps/mobile-rn/src/', 'packages/app/src/', 'packages/ui-native/src/']

/** Web 端源码前缀:投影宿主不得与 overflow-hidden 同层。 */
const WEB_SOURCE_PREFIXES = ['apps/web/', 'packages/ui-react/', 'packages/shared/']
/** Web 端存量违规基线(只减不增;新增同型违规直接判红)。 */
const WEB_CLIP_BASELINE = 'scripts/data/shadow-clip-baseline.json'
const WEB_CLIP_SHADOW_RE = /(?<![\w-])shadow-elevation-(?:sm|md|lg|xl)\b/
const WEB_CLIP_OVERFLOW_RE = /(?<![\w-])overflow-hidden\b/

/**
 * RN 端允许消费投影常量的**非模态悬浮构件**台账(2026-12-18 定档)。
 * 静息卡片/页面容器一律零投影;新增悬浮构件投影必须先在这里登记,否则守门判红。
 */
const RN_FLOATING_SHADOW_FILES = Object.freeze({
  'apps/mobile-rn/src/components/DevErrorToast.tsx': '开发者错误浮条(Toast)',
  'apps/mobile-rn/src/components/GlobalFloatBox.tsx': '全局非阻塞轻提示(Toast)',
  'apps/mobile-rn/src/components/NotificationPanel.tsx': '通知悬浮面板',
  'apps/mobile-rn/src/screens/ChatScreen.tsx': '聊天问题停靠条(悬浮在对话之上)',
  'packages/app/src/features/chat/ChatFlowCanvas.tsx': '对话流画布搜索定位浮条(悬浮在节点画布上方)',
  'packages/ui-native/src/sheet.tsx': '顶部搜索与浮空 Sheet 面板(非模态浮层)',
  'apps/mobile-rn/src/theme/bar-surface.ts': '顶栏/底栏悬浮 chrome 表面',
  'packages/app/src/features/aigc-list/AigcListScreen.tsx': '列表页悬浮新建按钮',
  'packages/app/src/features/distribution/DistributionScreen.tsx': '分销页悬浮客服/操作按钮',
  'packages/app/src/features/login/LoginScreen.tsx': '登录账号历史下拉浮层',
  'packages/app/src/features/study-index/StudyIndexScreen.tsx': '学习页悬浮按钮',
  'packages/ui-native/src/tooltip.tsx': '悬浮提示(Tooltip)',
})

/**
 * 显式豁免台账。每条:文件 + 行 + 类别 + 理由。
 * `line: 1` 表示**整文件**登记(只给唯一源本体/适配层用)。
 * 这些是**确认合理**的残留(非层级投影),不是"待修债务";新增条目必须写明理由。
 */
const ALLOWLIST = Object.freeze([
  // ─── 唯一源本体 / 适配层(整文件) ─────────────────────────────
  {
    file: 'packages/design-tokens/src/elevation.ts',
    line: 1,
    category: 'single-source',
    reason: '唯一数值源本体:ELEVATION_STEPS 四元组就是被派生的那一份,自身不适用"必须展开"判据',
  },
  {
    file: 'apps/miniapp-taro/src/rn-compat/style.ts',
    line: 1,
    category: 'adapter',
    reason: '小程序 RN 兼容层:把 CSS box-shadow 解析成 RN 四元组的转换器实现,不是消费点',
  },
  {
    file: 'apps/desktop/src-tauri/offline/source/shell.css',
    line: 1,
    category: 'generated-snapshot',
    reason:
      '桌面离线页 CSS 快照:build-offline-page.mjs 抓取主站当时加载的全部已编译 CSS,内含 Tailwind 工具类字面投影;手改会被下次重建覆盖,消费点判据应在源样式而非快照',
  },
  // ─── 效果光 / 内阴影(带中文豁免注释,但颜色为定档字面量,不在四类自动豁免内) ───
  {
    file: 'apps/web/app/globals.css',
    // 行号随文件演化会漂(2026-11-12 删 update 卡片发光族 -83 行后由 1221 落到 1147)。
    // 判据按 file+line 精确匹配 ⇒ 挪动插删行后必须同步;改这里前先确认该行仍是下面理由描述的那一条。
    line: 1147,
    category: 'focus-glow',
    reason: 'AI 输入框 focus-within 的科技紫双层辉光:令牌无可用紫色,2026-11-11 用户定档单点字面量',
  },
  {
    file: 'apps/web/src/components/ai/overflow-shadow.tsx',
    line: 116,
    category: 'inset-glow',
    reason: '横向溢出线索的 inset 实体边(AGENTS §4):暗示可滚动,不参与 elevation 档',
  },
  {
    file: 'apps/web/src/components/ai/overflow-shadow.tsx',
    line: 125,
    category: 'inset-glow',
    reason: '横向溢出线索的 inset 实体边(AGENTS §4):暗示可滚动,不参与 elevation 档',
  },
  // ─── 容器/控件固有投影(非业务卡片) ───────────────────────────
  {
    file: 'apps/mobile-rn/src/lib/web-shell.web.ts',
    line: 32,
    category: 'shell-chrome',
    reason: 'RN Web 手机壳 #root 的屏幕外扩投影:是 web 预览容器的外壳描边,RN 真机不消费 CSS elevation',
  },
  {
    file: 'packages/ui-native/src/switch.tsx',
    line: 93,
    category: 'hard-shadow',
    reason: 'Switch 拨杆硬边阴影(shadowRadius 0):控件本身的立体描边,不是卡片层级投影',
  },
  {
    file: 'packages/ui-native/src/switch.tsx',
    line: 94,
    category: 'hard-shadow',
    reason: 'Switch 拨杆硬边阴影(shadowRadius 0):控件本身的立体描边,不是卡片层级投影',
  },
  {
    file: 'apps/desktop/src-tauri/resources/ihui-agent-tools.js',
    line: 2215,
    valueIncludes: '0 0 0 2px rgba(255,255,255,0.92)',
    category: 'effect-light',
    reason: '屏幕标注高亮框白边+外发光效果光,强调当前标注框,不是层级投影',
  },
  {
    file: 'apps/desktop/src-tauri/resources/ihui-agent-tools.js',
    line: 2221,
    valueIncludes: '0 2px 8px rgba(0,0,0,0.35)',
    category: 'effect-light',
    reason: '屏幕标注标签阴影效果光,贴合高亮框的浮标,不是层级投影',
  },
])

/** 逐 token 取长度(排除 var()/color 函数内部),返回数值序列。 */
const LENGTH_RE = /-?\d*\.?\d+(px|rpx|rem|em)?/g

function stripFunctions(value) {
  let out = value
  // 去掉 var(...) / rgba(...) / rgb(...) / hsl(...) / color-mix(...) 等括号内容,避免把色值里的数字读成模糊半径
  for (let i = 0; i < 6; i += 1) {
    const next = out.replace(/\b[a-zA-Z-]+\([^()]*\)/g, ' ')
    if (next === out) break
    out = next
  }
  return out
}

/** 抽取 box-shadow 值的几何档:offset-x / offset-y / blur / spread。 */
function geometryOf(value) {
  const bare = stripFunctions(String(value))
  const lengths = []
  LENGTH_RE.lastIndex = 0
  for (const m of bare.matchAll(LENGTH_RE)) {
    const n = Number.parseFloat(m[0])
    if (Number.isFinite(n)) lengths.push({ n, unit: m[1] || '', raw: m[0] })
  }
  return {
    blur: lengths.length >= 3 ? lengths[2].n : 0,
    hasBlurLength: lengths.length >= 3,
  }
}

/** 值里是否含字面色值。 */
const LITERAL_COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/

/** 值是否为"纯 var(--shadow-elevation-*) 消费"(单源形态)。 */
function isTokenOnly(value) {
  const v = String(value).trim()
  if (!v) return false
  const stripped = v
    .replace(/var\(--shadow-elevation-[a-z]+\)/g, '')
    .replace(/\b(none|inherit|initial|unset|revert)\b/g, '')
    .replace(/[\s,]/g, '')
  return stripped.length === 0 && /var\(--shadow-elevation-/.test(v)
}

/** @keyframes 块的行区间(含起止行)。 */
function keyframesRanges(text) {
  const ranges = []
  const re = /@keyframes\s+[\w-]+\s*\{/g
  for (const m of text.matchAll(re)) {
    let depth = 0
    let end = -1
    for (let i = m.index + m[0].length - 1; i < text.length; i += 1) {
      const ch = text[i]
      if (ch === '{') depth += 1
      else if (ch === '}') {
        depth -= 1
        if (depth === 0) {
          end = i
          break
        }
      }
    }
    if (end < 0) end = text.length - 1
    ranges.push({
      start: text.slice(0, m.index).split('\n').length,
      end: text.slice(0, end).split('\n').length,
    })
  }
  return ranges
}

const inRanges = (line, ranges) => ranges.some((r) => line >= r.start && line <= r.end)

/** 取命中行前 n 行 + 本行的原文(用于识别中文豁免注释)。 */
function contextAround(lines, line, before = 5) {
  const from = Math.max(0, line - 1 - before)
  return lines.slice(from, line).join('\n')
}

/**
 * CSS 的豁免注释通常写在**规则上方**(可能隔 1~6 行),
 * 因此从命中声明回溯到所在规则块的 `{`,再连同其上方 6 行一起作为上下文。
 */
function cssContext(masked, lines, index, line) {
  const open = masked.lastIndexOf('{', index)
  if (open < 0) return contextAround(lines, line)
  const ruleLine = masked.slice(0, open).split('\n').length
  const from = Math.max(0, ruleLine - 1 - 6)
  return lines.slice(from, line).join('\n')
}

/**
 * 是否属于需要检查「投影宿主不得同层裁剪」的 Web 源码。
 * @param {string} rel 仓库相对路径
 */
function isWebClipScope(rel) {
  if (!WEB_SOURCE_PREFIXES.some((p) => rel.startsWith(p))) return false
  if (!CODE_EXT_RE.test(rel)) return false
  if (/\.(test|spec)\.[cm]?[jt]sx?$/i.test(rel)) return false
  return true
}

/**
 * 提取 JSX/TSX 中指定属性的表达式文本(支持引号、模板字符串与 `{...}` 平衡大括号)。
 * 只做结构扫描,不依赖换行;返回 start/end 下标用于按行定位与去重。
 * @param {string} masked 已去注释源码
 * @param {string} attrName 属性名(className / class / style)
 */
function attributeExpressionRanges(masked, attrName) {
  const out = []
  const re = new RegExp(`(?<![\\w-])${attrName}\\s*=\\s*`, 'g')
  for (const m of masked.matchAll(re)) {
    const i = m.index + m[0].length
    const ch = masked[i]
    if (ch === '"' || ch === "'") {
      const end = masked.indexOf(ch, i + 1)
      if (end < 0) continue
      out.push({ start: m.index, end, text: masked.slice(i + 1, end) })
      re.lastIndex = end + 1
    } else if (ch === '`') {
      const end = masked.indexOf('`', i + 1)
      if (end < 0) continue
      out.push({ start: m.index, end, text: masked.slice(i + 1, end) })
      re.lastIndex = end + 1
    } else if (ch === '{') {
      let depth = 0
      let end = -1
      for (let j = i; j < masked.length; j++) {
        if (masked[j] === '{') depth += 1
        else if (masked[j] === '}') {
          depth -= 1
          if (depth === 0) {
            end = j
            break
          }
        }
      }
      if (end < 0) continue
      out.push({ start: m.index, end, text: masked.slice(i + 1, end) })
      re.lastIndex = end + 1
    }
  }
  return out
}

/**
 * Web 投影宿主同层裁剪判据:同一元素(className/class/style 表达式)或同一 CSS 规则块里
 * 同时出现投影与裁剪 ⇒ 投影会在容器边界被硬切。
 * @returns {Array} 与 judgeFile 同形的违规项数组
 */
function judgeWebClipViolations(rel, masked) {
  if (!isWebClipScope(rel)) return []
  const out = []
  const seenLines = new Set()

  const reportLine = (line, value) => {
    if (seenLines.has(line)) return
    seenLines.add(line)
    out.push({
      file: rel,
      line,
      kind: 'web-clip',
      value: String(value).replace(/\s+/g, ' ').trim().slice(0, 160),
      reason: '投影与 overflow-hidden 写在同一元素/同一层 ⇒ 外散阴影被容器边界硬裁',
      fix: '拆两层:外层只承担圆角/边框/投影且不写 overflow-hidden,内层用 overflow-hidden(圆角继承外层)裁剪内容',
    })
  }

  if (/\.(tsx|jsx|ts|js|mjs|cjs|vue)$/i.test(rel)) {
    const attrRanges = []
    for (const attr of ['className', 'class', 'style']) {
      for (const expr of attributeExpressionRanges(masked, attr)) {
        attrRanges.push(expr)
        const isClassAttr = attr !== 'style'
        const hit = isClassAttr
          ? WEB_CLIP_SHADOW_RE.test(expr.text) && WEB_CLIP_OVERFLOW_RE.test(expr.text)
          : /overflow\s*:\s*['"]hidden['"]/.test(expr.text) &&
            /(?:boxShadow|box-shadow)\s*:\s*[^}]*shadow-elevation-/.test(expr.text)
        if (!hit) continue
        const line = masked.slice(0, expr.start).split('\n').length
        reportLine(line, expr.text)
      }
    }
    // 变量/常量里的静态类名(不在 className 属性中):同行同时命中两条也判红。
    const attrLineRanges = attrRanges.map((r) => ({
      start: masked.slice(0, r.start).split('\n').length,
      end: masked.slice(0, r.end).split('\n').length,
    }))
    const srcLines = masked.split('\n')
    for (let i = 0; i < srcLines.length; i++) {
      const lineNo = i + 1
      if (attrLineRanges.some((r) => lineNo >= r.start && lineNo <= r.end)) continue
      const text = srcLines[i]
      if (WEB_CLIP_SHADOW_RE.test(text) && WEB_CLIP_OVERFLOW_RE.test(text)) {
        reportLine(lineNo, text)
      }
    }
  }

  if (/\.(css|scss|sass|less)$/i.test(rel)) {
    const seenBlocks = new Set()
    const ovRe = /overflow\s*:\s*hidden\b/g
    for (const m of masked.matchAll(ovRe)) {
      const block = innermostBraceBlock(masked, m.index)
      if (!block || seenBlocks.has(block.start)) continue
      const hasShadow =
        /box-shadow\s*:[^;}]*shadow-elevation-/.test(block.text) ||
        /@apply\b[^;}]*shadow-elevation-(?:sm|md|lg|xl)\b/.test(block.text)
      if (!hasShadow) continue
      seenBlocks.add(block.start)
      const line = masked.slice(0, m.index).split('\n').length
      reportLine(line, block.text)
    }
    for (const m of masked.matchAll(/@apply\b[^;{}]*/g)) {
      if (WEB_CLIP_SHADOW_RE.test(m[0]) && WEB_CLIP_OVERFLOW_RE.test(m[0])) {
        const line = masked.slice(0, m.index).split('\n').length
        reportLine(line, m[0])
      }
    }
  }

  return out
}

/**
 * 单文件判据(纯函数)。
 * @param {string} rel 相对路径
 * @param {string} text 原文(与 maskComments 等长)
 * @returns {{violations:Array, hits:number}}
 */
function judgeFile(rel, text) {
  const masked = maskComments(text)
  const lines = text.split('\n')
  const kf = keyframesRanges(masked)
  const violations = []
  let hits = 0

  const judgeValue = (line, rawValue, kind, ctxText) => {
    const value = rawValue.replace(/\s+/g, ' ').trim()
    if (!value) return
    if (/^(none|inherit|initial|unset|revert)$/i.test(value)) return
    if (isTokenOnly(value)) return
    hits += 1

    const isInset = /\binset\b/.test(value)
    const literalColor = LITERAL_COLOR_RE.test(value)
    const colorTokenized = /var\(--color-[a-z0-9-]+\)|color-mix\(/i.test(value)
    const { blur } = geometryOf(value)
    const blurLiteral = blur > 0
    if (!literalColor && !blurLiteral) return // 无色值且零模糊:不是投影数值散写

    const inKeyframes = kind === 'css' && inRanges(line, kf)
    const kfRange = inKeyframes ? kf.find((r) => line >= r.start && line <= r.end) : null
    // @keyframes 的豁免注释写在 @keyframes 上方,而命中点可能在内层 50%/100% 步骤里,
    // 故此时从 @keyframes 起始行上方 8 行起算上下文。
    const ctx = kfRange
      ? lines.slice(Math.max(0, kfRange.start - 1 - 8), line).join('\n')
      : ctxText || contextAround(lines, line)
    const commented = EXEMPT_COMMENT_RE.test(ctx)

    let category = null
    if (commented && inKeyframes) category = 'keyframes'
    else if (commented && isInset) category = 'inset'
    else if (commented && blur === 0) category = 'hard-shadow'
    else if (commented && colorTokenized) category = 'effect-light'

    if (category) return

    const reasons = []
    if (blurLiteral) reasons.push(`含具体模糊半径 ${blur}px`)
    if (literalColor) reasons.push('含字面色值')
    if (inKeyframes) reasons.push('@keyframes 内但缺中文豁免注释')
    violations.push({
      file: rel,
      line,
      kind,
      value: value.slice(0, 120),
      reason: reasons.join(' + ') || '未归类',
      fix: '改用 var(--shadow-elevation-*) / ELEVATION_STEPS.*;效果光请在同一规则上加「豁免类别:…」中文注释',
    })
  }

  // ── CSS / SCSS:box-shadow: <value>; ──
  const cssRe = /box-shadow\s*:\s*([^;{}]*)/g
  for (const m of masked.matchAll(cssRe)) {
    const line = masked.slice(0, m.index).split('\n').length
    judgeValue(line, m[1], 'css', cssContext(masked, lines, m.index, line))
  }

  // ── JS/TS:boxShadow: '...' / boxShadow: <expr> / el.style.boxShadow = '...' ──
  const jsRe = /boxShadow\s*:\s*(['"`])([^'"`]*)\1|boxShadow\s*:\s*([^,\n}]+)/g
  for (const m of masked.matchAll(jsRe)) {
    const line = masked.slice(0, m.index).split('\n').length
    const value = m[2] !== undefined ? m[2] : m[3]
    judgeValue(line, value, 'js')
  }
  const jsAssignRe = /boxShadow\s*=\s*(['"`])([^'"`]*)\1/g
  for (const m of masked.matchAll(jsAssignRe)) {
    const line = masked.slice(0, m.index).split('\n').length
    judgeValue(line, m[2], 'js')
  }

  // ── RN:shadowOpacity / shadowRadius 必须来自 ...ELEVATION_STEPS. ──
  const rnRe = /\bshadow(?:Opacity|Radius)\s*:/g
  for (const m of masked.matchAll(rnRe)) {
    const line = masked.slice(0, m.index).split('\n').length
    hits += 1
    // 向上找最近的 `{`,取该对象字面量窗口判是否展开唯一源
    const before = masked.slice(Math.max(0, m.index - 1200), m.index)
    const open = before.lastIndexOf('{')
    const window = open >= 0 ? before.slice(open) + masked.slice(m.index, m.index + 200) : masked.slice(m.index, m.index + 200)
    const spread = /\.\.\.\s*ELEVATION_STEPS\s*\./.test(window) || /\.\.\.\s*ELEVATION_STEPS\s*\[/.test(window)
    const ctx = contextAround(lines, line)
    const commented = EXEMPT_COMMENT_RE.test(ctx)
    if (spread || commented) continue
    violations.push({
      file: rel,
      line,
      kind: 'rn',
      value: (lines[line - 1] || '').trim().slice(0, 120),
      reason: 'RN shadowOpacity/shadowRadius 未展开唯一源 ELEVATION_STEPS',
      fix: '改为 { ...ELEVATION_STEPS.md },不要再写死四元组',
    })
  }

  // ── RN:安卓 elevation 数字必须来自 ELEVATION_STEPS.*.elevation(或带豁免注释) ──
  const rnElevRe = /\belevation:\s*(\d+)\b/g
  for (const m of masked.matchAll(rnElevRe)) {
    const line = masked.slice(0, m.index).split('\n').length
    hits += 1
    if (EXEMPT_COMMENT_RE.test(contextAround(lines, line))) continue
    violations.push({
      file: rel,
      line,
      kind: 'rn',
      value: `elevation: ${m[1]}`,
      reason: '安卓高程写死数字,未走 ELEVATION_STEPS 档位',
      fix: '改为 ELEVATION_STEPS.<step>.elevation;特殊用途请在同一对象上加「豁免类别:…」中文注释',
    })
  }

  // ── 类名:统一只准 shadow-elevation-*(Tailwind 默认档名与裸 shadow 均已清零) ──
  const classRe = /(?<![\w.$-])shadow-(2xs|xs|sm|md|lg|xl|2xl)\b(?![\w-])/g
  for (const m of masked.matchAll(classRe)) {
    const line = masked.slice(0, m.index).split('\n').length
    hits += 1
    violations.push({
      file: rel,
      line,
      kind: 'class',
      value: m[0],
      reason: 'Tailwind 默认阴影档名不在唯一源命名空间内',
      fix: '按档位换 shadow-elevation-{sm,md,lg,xl};不要再用 shadow-sm/md/lg/xl',
    })
  }
  // 裸 shadow:只在 className / cn( / clsx( / @apply 行上判,避免误伤 'shadow' 枚举与注释
  const bareRe = /(?<![\w.$/-])shadow(?![\w[(-])(?=[ "\'`;])/g
  for (const m of masked.matchAll(bareRe)) {
    const line = masked.slice(0, m.index).split('\n').length
    const textLine = lines[line - 1] || ''
    if (!/className|cn\(|clsx\(|@apply/.test(textLine)) continue
    hits += 1
    violations.push({
      file: rel,
      line,
      kind: 'class',
      value: 'shadow',
      reason: '裸 shadow 走 Tailwind 默认档,不属唯一源',
      fix: '改为 shadow-elevation-md(卡片档),按语义选 sm/md/lg/xl',
    })
  }

  // 任意值投影 shadow-[...]:Tailwind 的逃生口,值必须只消费 var(--shadow-elevation-*);
  // 效果光 / 零模糊硬边 / 方向性边缘影必须在命中行上方 5 行内带「豁免/效果」中文注释。
  const arbRe = /(?<![\w.$/-])(?:[a-zA-Z-]+:)*shadow-\[([^\]]+)\]/g
  for (const m of masked.matchAll(arbRe)) {
    const line = masked.slice(0, m.index).split('\n').length
    const value = m[1].replace(/_/g, ' ')
    if (isTokenOnly(value)) continue
    hits += 1
    const ctx = lines.slice(Math.max(0, line - 1 - 4), line).join('\n')
    if (EXEMPT_COMMENT_RE.test(ctx)) continue
    const { blur } = geometryOf(value)
    const blurb =
      blur === 0
        ? '零模糊硬边'
        : /var\(--color-[a-z0-9-]+\)|color-mix\(/i.test(value)
          ? '取色令牌的效果光'
          : '含具体模糊半径'
    violations.push({
      file: rel,
      line,
      kind: 'arbitrary',
      value: value.slice(0, 120),
      reason: `任意值投影绕过唯一档位表(${blurb})`,
      fix: '改用 shadow-elevation-*;确属效果光/硬边/方向性边缘影的,在命中行上方 5 行内写「豁免类别:…」中文注释',
    })
  }

  // ── RN:投影消费点只允许登记在册的非模态悬浮构件(静息卡片/页面容器一律零投影) ──
  if (RN_SOURCE_PREFIXES.some((p) => rel.startsWith(p))) {
    const rnScopeRe = /\bELEVATION_STEPS\b|(?<![\w-])shadow-elevation-[\w-]+/
    const scopeHit = rnScopeRe.exec(masked)
    if (scopeHit && !Object.prototype.hasOwnProperty.call(RN_FLOATING_SHADOW_FILES, rel)) {
      hits += 1
      const line = masked.slice(0, scopeHit.index).split('\n').length
      violations.push({
        file: rel,
        line,
        kind: 'rn-shadow-scope',
        value: scopeHit[0],
        reason: '静息卡片/页面容器不得使用投影;RN 投影只允许登记在册的非模态悬浮构件',
        fix: '删掉投影,卡片改用 cardSurface / cardSurfaceRaised;确属 Toast/悬浮按钮/悬浮提示/下拉等非模态浮件,先到 RN_FLOATING_SHADOW_FILES 登记理由',
      })
    }
  }

  // ── Web:投影宿主不得与 overflow-hidden 同层(含 className/cn()/CSS 规则块) ──
  const webClipViolations = judgeWebClipViolations(rel, masked)
  for (const v of webClipViolations) {
    hits += 1
    violations.push(v)
  }

  // ── RN:投影层不得与 overflow:'hidden' 同层(否则外散阴影被自身圆角/裁剪硬切) ──
  const overflowHiddenRe = /overflow\s*:\s*['"]hidden['"]/g
  const rnShadowRefRe = /\.\.\.\s*ELEVATION_STEPS\s*\.|\bshadow(?:Opacity|Radius|Offset)\s*:/
  const seenBlocks = new Set()
  for (const m of masked.matchAll(overflowHiddenRe)) {
    const block = innermostBraceBlock(masked, m.index)
    if (!block || seenBlocks.has(block.start)) continue
    if (!rnShadowRefRe.test(block.text)) continue
    seenBlocks.add(block.start)
    hits += 1
    const line = masked.slice(0, m.index).split('\n').length
    if (EXEMPT_COMMENT_RE.test(contextAround(lines, line))) continue
    violations.push({
      file: rel,
      line,
      kind: 'rn-clip',
      value: 'overflow: hidden + 投影同层',
      reason: '投影与 overflow:hidden 写在同一个样式对象 ⇒ 外散阴影被自身边界硬裁',
      fix: '拆两层:外层只承担投影不带 overflow,内层用 overflow:hidden 做圆角裁剪;遮罩弹层改为实底 + 1px 描边 + 遮罩',
    })
  }

  // ── RN:卡片表面(cardSurface / cardSurfaceRaised)不得再叠投影 ──
  const cardSurfaceRe = /\bcardSurface(?:Raised)?\s*\(/g
  const seenCardBlocks = new Set()
  for (const m of masked.matchAll(cardSurfaceRe)) {
    const block = innermostBraceBlock(masked, m.index)
    if (!block || seenCardBlocks.has(block.start)) continue
    if (!rnShadowRefRe.test(block.text)) continue
    seenCardBlocks.add(block.start)
    hits += 1
    const line = masked.slice(0, m.index).split('\n').length
    if (EXEMPT_COMMENT_RE.test(contextAround(lines, line))) continue
    violations.push({
      file: rel,
      line,
      kind: 'rn-card-shadow',
      value: 'cardSurface + 投影同层',
      reason: '静息卡片表面已定档零投影,cardSurface/cardSurfaceRaised 不得再叠 ELEVATION_STEPS / shadow 四元组',
      fix: '删掉投影;需要与背景分离改用 cardSurfaceRaised 的 1px 中性描边,只有非模态浮件才单独写投影',
    })
  }

  return { violations, hits }
}

/** 找到包含 index 的最内层 { ... } 块(已去注释源码,用于判断「同一对象」里的组合写法)。 */
function innermostBraceBlock(masked, index) {
  let depth = 0
  let open = -1
  for (let i = index - 1; i >= 0; i--) {
    const ch = masked[i]
    if (ch === '}') depth += 1
    else if (ch === '{') {
      if (depth === 0) {
        open = i
        break
      }
      depth -= 1
    }
  }
  if (open < 0) return null
  depth = 0
  for (let i = open; i < masked.length; i++) {
    const ch = masked[i]
    if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) return { start: open, end: i, text: masked.slice(open, i + 1) }
    }
  }
  return null
}

/** 全仓不得重新定义 --lift-shadow(浮起阴影已并入 elevation 阶梯)。 */
function findLiftShadowRedefinition(rel, text) {
  const masked = maskComments(text)
  const out = []
  const re = /--lift-shadow[\w-]*\s*:/g
  for (const m of masked.matchAll(re)) {
    out.push({
      file: rel,
      line: masked.slice(0, m.index).split('\n').length,
      kind: 'reverse',
      value: m[0].trim(),
      reason: '--lift-shadow 已并入 --shadow-elevation-*(不得重新定义第二套阴影数值)',
      fix: '删掉该定义,消费方改用 var(--shadow-elevation-lg) / .ui-lift',
    })
  }
  return out
}

/** 反向断言:--shadow-premium* / --global-box-shadow / Tailwind 默认档
 *  (--shadow-2xs|xs|sm|md|lg|xl|2xl)在 tokens.css 与小程序派生的 app.css 里
 *  **一个都不准再定义**(2026-11-11 起只保留 --shadow-elevation-* 一个族)。 */
function judgeTokensCss(rel, text) {
  const masked = maskComments(text)
  const out = []
  const re =
    /(--shadow-premium[\w-]*|--global-box-shadow|--shadow-(?:2xs|xs|sm|md|lg|xl|2xl))\s*:/g
  for (const m of masked.matchAll(re)) {
    const line = masked.slice(0, m.index).split('\n').length
    out.push({
      file: rel,
      line,
      kind: 'reverse',
      value: m[1],
      reason: '该阴影族已删除,投影只保留 --shadow-elevation-* 一个命名空间',
      fix: '删掉定义,消费方改用 var(--shadow-elevation-*);改值只能改 packages/design-tokens/src/elevation.ts',
    })
  }
  return out
}

function readFaceTexts(top, face) {
  const candidates = sourceCandidates(top, face, {
    prefilterRe: PREFILTER_RE,
    pathspecs: SCAN_PATHSPECS,
    skipSegmentTest: (seg) => SKIP_DIRS.has(seg) || isExcludedDirName(seg),
  }).filter((rel) => CODE_EXT_RE.test(rel) && !GENERATED_RE.test(rel))

  // tokens.css / 小程序 app.css 的反向断言是确定性的,必须始终在场(即使预筛没命中)。
  let files = candidates
  for (const must of [TOKENS_CSS, MINIAPP_CSS]) {
    if (!files.includes(must)) files = [...files, must]
  }
  const { texts, skippedMissing } = readSources(top, face, files)
  return { texts, skippedMissing, files: files.filter((f) => texts.has(f)) }
}

/** 读取 Web 投影同层裁剪存量基线(按取材面读取:staged 取索引面,head 取 HEAD,worktree 取盘上)。 */
function readShadowClipBaseline(top, face) {
  let raw = ''
  try {
    if (face === 'worktree') {
      raw = readFileSync(join(top, WEB_CLIP_BASELINE), 'utf8')
    } else {
      const ref = face === 'head' ? `HEAD:${WEB_CLIP_BASELINE}` : `:${WEB_CLIP_BASELINE}`
      raw = execFileSync('git', ['show', ref], {
        cwd: top,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
    }
  } catch {
    return { files: {} }
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(`${WEB_CLIP_BASELINE} 不是合法 JSON,无法判定 Web 投影裁剪基线`)
  }
  const files = {}
  for (const [f, n] of Object.entries(parsed?.files ?? {})) {
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) files[f] = Math.floor(n)
  }
  return { files }
}

async function run({ staged = false, head = false, worktree = false, json = false } = {}) {
  const top = assertRepoRoot(ROOT, '投影唯一源守门')
  // 2026-12-18 修:此前 def 恒为 worktree,`--head` 传进来后 worktree 旗为 false 会落回缺省
  // worktree 面(文档承诺判 HEAD 面却静默判了盘上现读,判面与声明不符)。这里按 head 旗切换缺省面。
  const picked = selectFace({ staged, worktree: worktree || (!staged && !head), def: head ? 'head' : 'worktree' })
  if (picked.error) {
    console.log(`${C.yellow}⚠️  未判定:${picked.error}${C.reset}`)
    return 2
  }
  const face = picked.face
  const faceLabel = face === 'staged' ? '索引面' : face === 'head' ? 'HEAD 面' : '盘上现读(worktree)'

  const { texts, skippedMissing, files } = readFaceTexts(top, face)

  const violations = []
  let hitTotal = 0
  let exemptTotal = 0
  for (const rel of files) {
    const text = texts.get(rel)
    const judged = judgeFile(rel, text)
    hitTotal += judged.hits
    for (const v of judged.violations) violations.push(v)
    if (rel === TOKENS_CSS || rel === MINIAPP_CSS) violations.push(...judgeTokensCss(rel, text))
    violations.push(...findLiftShadowRedefinition(rel, text))
  }

  const allowed = new Set()
  const realViolations = []
  for (const v of violations) {
    const entry = ALLOWLIST.find(
      (a) =>
        a.file === v.file &&
        (a.valueIncludes
          ? String(v.value || '').includes(a.valueIncludes)
          : a.line === v.line || a.line === 1 || a.line === 0),
    )
    if (entry) {
      allowed.add(entry)
      exemptTotal += 1
      continue
    }
    realViolations.push(v)
  }
  realViolations.sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.line - b.line ||
      String(a.value).localeCompare(String(b.value)),
  )

  // Web 投影同层裁剪:存量按文件计数走基线(只减不增),基线之外的同型违规一律判红。
  const baseline = readShadowClipBaseline(top, face)
  const baselineRemaining = new Map(Object.entries(baseline.files))
  const baselineSeenFiles = new Set()
  let clipBaselineAllowed = 0
  const finalViolations = []
  for (const v of realViolations) {
    if (v.kind === 'web-clip') {
      baselineSeenFiles.add(v.file)
      const rem = baselineRemaining.get(v.file) ?? 0
      if (rem > 0) {
        baselineRemaining.set(v.file, rem - 1)
        clipBaselineAllowed += 1
        continue
      }
    }
    finalViolations.push(v)
  }
  const scannedSet = new Set(files)
  const clipBaselineStale = [...baselineRemaining.entries()]
    .filter(([f, n]) => n > 0 && scannedSet.has(f))
    .reduce((sum, [, n]) => sum + n, 0)

  if (json) {
    console.log(
      JSON.stringify(
        {
          face,
          scannedFiles: files.length,
          hits: hitTotal,
          allowlist: ALLOWLIST.length,
          allowedHits: exemptTotal,
          webClipBaselineAllowed: clipBaselineAllowed,
          webClipBaselineStale: clipBaselineStale,
          violations: finalViolations,
        },
        null,
        2,
      ),
    )
    return finalViolations.length === 0 ? 0 : 1
  }

  for (const v of finalViolations) {
    console.log(`${C.red}❌ ${v.file}:${v.line}${C.reset} [${v.kind}] ${v.reason}`)
    console.log(`   值:${v.value}`)
    console.log(`   修复:${v.fix}`)
  }
  if (skippedMissing.length > 0) {
    console.log(
      `${C.yellow}   · 盘上跳过缺失文件 ${skippedMissing.length} 个(机器态,不是业务结论)${C.reset}`,
    )
  }

  console.log(
    `投影唯一源守门:面=${faceLabel} | 扫描 ${files.length} 文件 | 阴影命中 ${hitTotal} 处 | ` +
      `allowlist ${ALLOWLIST.length} 条(本次命中豁免 ${exemptTotal} 处) | ` +
      `Web 裁剪基线豁免 ${clipBaselineAllowed} 处` +
      (clipBaselineStale > 0 ? `(基线可缩表 ${clipBaselineStale} 处)` : '') +
      ` | 违规 ${finalViolations.length} 处` +
      (finalViolations.length === 0 ? ' ⇒ 通过' : ' ⇒ 不通过'),
  )
  return finalViolations.length === 0 ? 0 : 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

/**
 * 自检(2026-11-12 补):本门此前没有自检档 ⇒ guardian `--self-test` 只能标"无自检档",
 * 等于没人证明这把尺子**有牙**。下面每组都是"正例必须绿 / 反例必须红",并对豁免类做
 * **变异验证**(删掉中文豁免注释后必须由绿转红)——只断言"写了注释就绿"而不验"没注释该红",
 * 判据可以被随手加注释满足,尺子就废了(2026-11-12 在号池守门上踩过同型坑)。
 */
function runSelfTest() {
  const count = (text) => judgeFile('__fixture__.tsx', text).violations.length
  const cases = [
    ['正例:CSS 结构投影消费唯一源', count('.a{box-shadow: var(--shadow-elevation-md);}') === 0],
    ['反例:具体模糊半径 + 字面色值必须判红', count('.a{box-shadow: 0 2px 8px rgba(0,0,0,.08);}') === 1],
    ['正例:类名用 shadow-elevation-lg', count('const a = "rounded-lg shadow-elevation-lg"') === 0],
    ['反例:Tailwind 默认档类名判红', count('const a = "rounded-lg shadow-lg"') === 1],
    ['反例:裸 shadow 走默认档判红', count('const a = className="p-2 shadow"') === 1],
    [
      '正例:取色令牌效果光 + 中文豁免注释 → 绿',
      count('/* 豁免类别:状态点辉光 */\n.a{box-shadow: 0 0 8px color-mix(in srgb, var(--color-info) 80%, transparent);}') === 0,
    ],
    [
      '变异:同一效果光删掉豁免注释必须转红(证明判据不是被注释以外的原因满足)',
      count('.a{box-shadow: 0 0 8px color-mix(in srgb, var(--color-info) 80%, transparent);}') === 1,
    ],
    [
      '正例:inset 内阴影 + 豁免注释 → 绿',
      count('/* 豁免类别:横向溢出提示的 inset 实体边 */\n.a{box-shadow: inset -12px 0 12px -12px rgba(0,0,0,.2);}') === 0,
    ],
    ['反例:inset 无注释判红', count('.a{box-shadow: inset -12px 0 12px -12px rgba(0,0,0,.2);}') === 1],
    ['正例:RN spread 唯一源', count('const s = { ...ELEVATION_STEPS.md }') === 0],
    // 2026-12-18 修:同一对象里 shadowOpacity 与 shadowRadius 两属性各命中一条(RN 判据按属性逐条判),
    // 原期望写 1 与实际判出 2 条不符 ⇒ 自检恒红。这里按真实判据对齐为 2 条。
    ['反例:RN 写死 shadowOpacity 判红', count('const s = { shadowOpacity: 0.12, shadowRadius: 8 }') === 2],
    ['正例:安卓高程引用档位', count('const s = { elevation: ELEVATION_STEPS.md.elevation }') === 0],
    ['反例:安卓高程写死数字判红', count('const s = { elevation: 3 }') === 1],
    ['反例:RN 投影与 overflow hidden 同对象判红', count("const s = { overflow: 'hidden', ...ELEVATION_STEPS.lg }") === 1],
    ['正例:投影外层不带 overflow hidden', count("const s = { ...ELEVATION_STEPS.lg }\nconst c = { overflow: 'hidden' }") === 0],
    [
      '反例:Web 投影与 overflow-hidden 同元素判红',
      judgeFile(
        'apps/web/src/components/canvas/__clip_fixture__.tsx',
        'export const A = () => <div className="overflow-hidden rounded-lg shadow-elevation-md" />',
      ).violations.filter((v) => v.kind === 'web-clip').length === 1,
    ],
    [
      '反例:Web cn() 跨行同元素裁剪判红',
      judgeFile(
        'apps/web/src/components/canvas/__clip_fixture__.tsx',
        "export const A = ({ open }: { open: boolean }) => <div className={cn(\n  'rounded-lg shadow-elevation-md',\n  open ? 'overflow-hidden' : '',\n)} />",
      ).violations.filter((v) => v.kind === 'web-clip').length === 1,
    ],
    [
      '正例:Web 投影外宿与裁剪内层拆两层 → 绿',
      judgeFile(
        'apps/web/src/components/canvas/__clip_fixture__.tsx',
        'export const A = () => <div className="rounded-lg shadow-elevation-md"><div className="overflow-hidden rounded-lg">x</div></div>',
      ).violations.filter((v) => v.kind === 'web-clip').length === 0,
    ],
    [
      '反例:Web CSS 同规则 overflow hidden + 投影判红',
      judgeFile(
        'apps/web/src/fixture.css',
        '.card{overflow:hidden;box-shadow:var(--shadow-elevation-md);}',
      ).violations.filter((v) => v.kind === 'web-clip').length === 1,
    ],
    ['反例:cardSurface 再叠投影判红', count('const s = { ...cardSurface(tk), ...ELEVATION_STEPS.md }') === 1],
    ['正例:cardSurface 只带内边距', count('const s = { ...cardSurface(tk), padding: 12 }') === 0],
    [
      '反例:RN 页面不是已登记浮件却消费投影判红',
      judgeFile('apps/mobile-rn/src/screens/SomeScreen.tsx', 'const s = { ...ELEVATION_STEPS.md }').violations.some((v) => v.kind === 'rn-shadow-scope'),
    ],
    [
      '正例:登记在册的非模态浮件消费投影放行',
      judgeFile('apps/mobile-rn/src/components/GlobalFloatBox.tsx', 'const s = { ...ELEVATION_STEPS.md }').violations.length === 0,
    ],
    ['正例:任意值只消费令牌', count('const a = "shadow-[var(--shadow-elevation-lg)]"') === 0],
    ['反例:任意值自造投影判红', count('const a = "shadow-[0_4px_24px_rgba(0,0,0,0.06)]"') === 1],
    ['正例:@keyframes 内发光 + 豁免注释 → 绿', count('/* 豁免类别:呼吸光晕关键帧 */\n@keyframes p{0%{box-shadow:0 0 0 0 rgba(16,185,129,.6);}100%{box-shadow:0 0 0 3px rgba(16,185,129,0);}}') === 0],
    // 2026-12-18 修:@keyframes 里 0% 与 100% 两帧各写一条 box-shadow ⇒ 判出 2 条(原期望写 1 与判据不符)。
    ['变异:@keyframes 内发光删注释必须转红', count('@keyframes p{0%{box-shadow:0 0 0 0 rgba(16,185,129,.6);}100%{box-shadow:0 0 0 3px rgba(16,185,129,0);}}') === 2],
    ['反例:已删阴影族别名重新定义判红', judgeTokensCss('__tokens__.css', ':root{--shadow-premium: 0 2px 8px rgba(0,0,0,.08);}').length === 1],
    ['反例:--lift-shadow 全仓不得重定义', findLiftShadowRedefinition('__x__.css', ':root{--lift-shadow: 0 4px 12px rgba(0,0,0,.1);}').length === 1],
  ]
  let bad = 0
  for (const [name, ok] of cases) {
    if (typeof ok !== 'boolean') {
      console.log(`❌ ${name} —— 条件不是布尔,断言从未求值`)
      bad += 1
      continue
    }
    if (!ok) bad += 1
    console.log(`${ok ? '✅' : '❌'} ${name}`)
  }
  console.log(`\n投影唯一源守门 self-test:${cases.length - bad}/${cases.length} 通过`)
  return bad === 0 ? 0 : 1
}

if (isDirectRun) {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    process.exit(runSelfTest())
  }
  run({
    staged: argv.includes('--staged'),
    head: argv.includes('--head'),
    worktree: argv.includes('--worktree'),
    json: argv.includes('--json'),
  })
    .then((code) => process.exit(code))
    .catch((e) => {
      const undetermined = e instanceof Undetermined
      console.log(
        `${undetermined ? C.yellow : C.red}${undetermined ? '⚠️  未判定(取材失败)' : '❌ 守门异常'}: ${e?.message ?? e}${C.reset}`,
      )
      process.exit(2)
    })
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
