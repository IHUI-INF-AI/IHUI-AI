// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门禁:Web 端按钮只许走统一基座(`@ihui/ui-react` 的 `<Button>` / `buttonVariants`)。
 *
 * 为什么要有这条门(2026-12-11 现读):
 *   `apps/web` 里 `<Button>` 3595 处(导入 1235 个文件,几乎全走 `@ihui/ui-react`),
 *   同时并存 **1922 处裸 `<button>`(770 个文件),其中 0 处接过 `buttonVariants` 基座**,
 *   1344 处自带「内边距 + 圆角 + 底色/描边 + 高度」四件套 —— 等于各自手搓了一套按钮。
 *   两套并存 ⇒ 圆角/间距/悬停/禁用/聚焦环必然逐页漂移,这就是"按钮乱七八糟"的机制根因。
 *   在此之前没有任何门拦过裸 `<button>`,所以新页面想怎么写就怎么写。
 *
 * 判据(逐文件,花括号感知解析完整开标签):
 *   裸 `<button` 且
 *     ① 标签内没有 `buttonVariants(` / `buttonVariants`(未接统一基座)
 *     ② className 文本命中「按钮外观四件套」里 ≥3 类
 *        - pad     `px-*` / `py-*` / `p-*`
 *        - radius  `rounded` / `rounded-{xs..2xl|full|none}`
 *        - surface `bg-*` / `border` / `border-*`
 *        - size    `h-*` / `py-*` / `min-h-*`
 *     ⇒ 违规(自搓按钮外观)
 *
 *   合法放行:<Button>(组件本身)、纯结构性无 className、只挂 1-2 类(<Button> 承载不了的位置)、
 *   行内 `button-exempt: <原因>`(逐行生效,必须写原因;与 AGENTS §7 豁免口径一致)。
 *   注意:图标按钮(`grid h-8 w-8 rounded-md hover:bg-*`)会命中 3 类而判红 —— 这是**故意**的:
 *   统一出路是 `<Button size="icon" variant="ghost">`,不是每处自己写 `h-8 w-8`。
 *
 * 判定档位(AGENTS §5 / §12e「恒红门禁令」):
 *   存量 1344 处不是本次提交造成的,所以缺省按「逐文件对锚点面的差值棘轮」判:
 *   锚点 = 被审面的父面(HEAD → `HEAD^`;`--staged` → `HEAD`;`--worktree` → `HEAD`)。
 *   只有「现读数 > 该文件锚点读数」才算新增 ⇒ exit 1;存量只报数,不阻塞提交链。
 *   要看距零存量还有多远走 `--full`(存量即红,人工清账用,不进提交链)。
 *
 * 用法:`node scripts/check-web-button-single-source.mjs`(判 HEAD,棘轮);
 *   `--staged`(提交门,棘轮);`--worktree`(人工排查/迁移期,棘轮);`--full`(全量档);
 *   `--list`(逐条明细);`--json`(全量逐条 JSON,清账盘点用);`--self-test`(固定正反样本)。
 *
 * 三组判定:`WEB_BUTTON_SINGLE_SOURCE`(裸 button 自搓外观)/ `FOCUS_BARE_OUTLINE`(焦点环被 twMerge 吞)
 * / `TAPTARGET_AS_BUTTON`(TapTarget 实为按钮形态,143 处存量棘轮)。三组都按文件对锚点棘轮。
 *   取不到被审面或锚点面 ⇒ exit 2(未判定,不记绿也不冒红)。
 */
import { resolve } from 'node:path'
import { hasFlag } from './lib/cli-args.mjs'
import { pathToFileURL } from 'node:url'
import { catBatch, listFaceFiles, readWorktreeFile, selectFace, Undetermined, faceTextMap } from './lib/face-reader.mjs'
import { maskComments } from './lib/code-mask.mjs'
import { compareWithAnchor, countByFile } from './lib/ratchet-by-file.mjs'
import { localDayKey } from './lib/today.mjs'
import { faceSpecOf as specOf } from './lib/face-rel-paths.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const TARGETS = ['apps/web/app', 'apps/web/src', 'apps/extension', 'packages/ui-react/src']
/**
 * 形状维度扩到基座包(2026-12-13)。
 *
 * 此前的取舍是「只扩焦点维度、不扩形状维度」,理由是「基座包本该自己定义外观」。
 * 现读把这条理由证伪了一半:它只对**族根文件**成立(button、icon-button、tap-target、
 * close-button、selectable-card、selectable-chip、tabs —— 那些文件的裸 button 就是按钮本体),
 * 对**复合组件**不成立。实测基座包 48 处可判裸 button 里 13 处命中「≥3 类外观」,
 * 其中 work-panel 的三处标签钮(rounded-md + px-2 + py-1 + 激活态底)与 apps/web
 * 里已收编的是同一形态 —— 基座包自己先乱,下游每一处引用都跟着乱。
 *
 * 因此:形状维度一并扩到基座包,族根文件走 SELF_FILES 白名单。
 */
// 焦点维度已并入 TARGETS(基座包现在两维都判),此表保留为空以防重复扫描。
const FOCUS_EXTRA_TARGETS = []
/**
 * 族根文件白名单:这些文件的裸 <button> 是按钮本体,外观由它们定义,
 * 不得反过来用 Button/IconButton(会自我递归)。只免「自搓」判据,
 * 焦点判据照跑(scanBareOutline 走独立通道)。
 */
const SELF_FILES = [
  'packages/ui-react/src/components/button.tsx',
  'packages/ui-react/src/components/icon-button.tsx',
  'packages/ui-react/src/components/tap-target.tsx',
  'packages/ui-react/src/components/close-button.tsx',
  'packages/ui-react/src/components/selectable-card.tsx',
  'packages/ui-react/src/components/selectable-chip.tsx',
  'packages/ui-react/src/components/tabs.tsx',
]
const SELF_FILE_RE = new RegExp(
  `^(?:${SELF_FILES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`,
)
const FILE_RE = /\.tsx$/
// 测试/快照/工作台生成器语料不算 UI 源码面;`gen-app` 是可视化搭建器的宿主壳,同样有独立约定。
const EXCLUDE_RE =
  /(\.test\.|__tests__[/\\]|[/\\]tests?[/\\]|node_modules|[/\\]dist[/\\]|\.stories\.)/
const SHAPE_RULES = {
  pad: /\bpx-\d|\bpy-\d|\bp-\d|\bpx-\[/,
  radius: /\brounded(?:-|")?|\brounded-(?:xs|sm|md|lg|xl|2xl|3xl|full|none)\b/,
  surface: /\bbg-|\bborder\b|\bborder-/,
  size: /\bh-\d|\bpy-\d|\bmin-h-|\bh-\[/,
}
const BASE_EVIDENCE = /\bbuttonVariants\b/

/**
 * 语义控件豁免(2026-12-12,判据修正)。
 *
 * `role="switch"` / `role="menuitem"` / `role="tab"` / `role="option"` 等的裸 `<button>`
 * 是 WAI-ARIA 语义控件,**不是"按钮"**。换成 `<Button>`(它渲染 button 且不带这些 role)
 * 会破坏语义 —— 读屏器不再报"开关/菜单项",菜单的上下键导航也会失效。
 *
 * 判据本意是治"自搓一套按钮外观",不能把语义控件的正确写法也算成缺陷。
 * 这是**正确性**要求,不是为消红放宽:被豁免的每一处换成 <Button> 都是错的。
 * `role="button"` 不在此列 —— 那本来就是个按钮,该走基座。
 *
 * 量数(2026-12-12 现读):apps/web 源码里这类裸 <button> 约 103 处
 * (add-menu-popover 30 / sub-agent-task-tree 12 / TagsView 9 / permission-mode-popover 7 /
 *  tool-approval-dialog 7 / message-input 6 ...),此前全被算成"自搓按钮"。
 */
const SEMANTIC_ROLE_RE =
  /\brole\s*=\s*["'](?:switch|tab|menuitem|menuitemcheckbox|menuitemradio|option|radio|checkbox|separator|slider|treeitem|combobox)["']/
const EXEMPT_RE = /button-exempt:\s*(\S[^\n]*)?/
/**
 * 整文件豁免(2026-12-12 立,同日被并发 merge 覆盖过一版,已重建)。
 *
 * 行内 `button-exempt:` 是**逐行生效**的(只认命中行与上一行),所以写在文件头的行内标记对
 * 远处的按钮根本不生效 —— remote 那两个文件 69 处就这样一直挂在存量里、从没被真正豁免。
 * 这条补的是文件级:`button-exempt-file: <原因> @<YYYY-MM-DD>`。
 *
 * 三个约束,少一个就退化成永久逃生舱(AGENTS §7 豁免必须验过才免且会到期):
 *   ① 必须写原因(≥8 字),空理由只按 `none` 处理;
 *   ② 必须写 `@期限`;**没写期限一律不算豁免**,不给人留"忘了写期限就永久生效"的口子;
 *   ③ 期限按本地日期比,过了当天即 `expired`,文件回到普通判定。
 * 返回三态:`none`(不豁免) / `active`(未到期,整文件放行) / `expired`(已到期,按普通文件判)。
 */
const FILE_EXEMPT_RE = /button-exempt-file:/

function fileExemptState(text) {
  const head = text.slice(0, 4000) // 只认文件头,免得把正文里的说明当成豁免
  const m = FILE_EXEMPT_RE.exec(head)
  if (!m) return 'none'
  // 正文取标记之后的一段(注释块常常是多行:第 1 行写原因,最后一行写 @期限),
  // 只截 `[^\n]*` 会把期限漏在块尾、误判成"没写期限"⇒ 永远不豁免 —— 首版就是栽在这。
  // 但也不能把标记后面的**代码**算进原因里:否则「只写了 @期限、没写原因」会被代码撑够字数、
  // 逃过"必须写原因"这条(自测里就抓到过)。所以只取紧邻的连续注释行。
  const tail = text.slice(m.index, m.index + 1200)
  const blockLines = []
  let first = true
  for (const line of tail.split('\n')) {
    const s = line.trim()
    // 第一行从标记本体开始(不含行首的 `// `),必须无条件收下
    if (first || s === '' || s.startsWith('//') || s.startsWith('*') || s.startsWith('/*')) {
      blockLines.push(line)
      first = false
    } else break
  }
  const body = blockLines.join('\n')
  const due = /@(\d{4})-(\d{2})-(\d{2})/.exec(body)
  // 算原因长度前先把标记名本身摘掉 —— 否则「只写了 @期限」会被 `button-exempt-file:` 这 18 个
  // 字符撑够字数、蒙混成"写了原因"(自测里正是这么抓到的)。
  const reason = body
    .replace(/button-exempt-file:/, '')
    .replace(/@\d{4}-\d{2}-\d{2}/, '')
    .replace(/[\s/·—-]+/g, '')
  if (!due || reason.length < 8) return 'none'
  const dueDay = `${due[1]}-${due[2]}-${due[3]}`
  return dueDay >= localDayKey() ? 'active' : 'expired'
}
// 裸 `focus-visible:outline`(后不跟 `-`):经 cn() 被 tailwind-merge 吞掉,环永远画不出来。
// 现读全仓 382 行 / 291 文件是这个写法(多为 input/textarea 的纯字符串 className,不经 cn 侥幸能用)。
// 新写法只许 `outline-solid` / `outline-none` 等带 style 词的形态,或直接用 FOCUS_RING_CLASS / TapTarget。
const BARE_OUTLINE_RE = /\bfocus-visible:outline(?!-)/

/** 锚点面(被审面的父面),与门 332 同一口径。 */
const ANCHOR_REV = { head: 'HEAD^', staged: 'HEAD', worktree: 'HEAD' }
const FIX_HINT =
  '改用 `@ihui/ui-react` 的 <Button>(或 className={cn(buttonVariants({ variant, size }))});' +
  ' 图标按钮用 <Button size="icon" variant="ghost">;确有结构性理由的行内写 `button-exempt: <原因>`。'

/**
 * 定向提示(2026-12-13 立):基座包里的裸 <button> 只有两种正当身份,
 * 但门无法自动分辨"SELF_FILES 该加一条"与"这里该改走 Button",所以必须由人明确选择。
 *
 * 为什么不做自动发现放过:自动识别的特征(className 透传 / cva)在业务组件里也常见,
 * 一旦自动放过就是 fail-open —— 违反 §10「失效方向必须是多要一次定向说明,绝不能是多放一次跳门」。
 * 所以本门保持 fail-closed(不登记就红),只把红字从"你违规了"改成"你可以做什么"。
 */
const FAMILY_ROOT_HINT =
  '基座包里的裸 <button> 有两种正当身份,请明确选一种:' +
  '① 族根本体(按钮外观由这个文件定义)→ 同批把该路径加入本脚本 SELF_FILES;' +
  '② 复合组件里的一套自搓外观 → 改走 <Button> / <TapTarget>。本门不自动放过。'

/** 从 `<button` 起始位置取完整开标签(花括号/引号感知;返回原文区间与是否自闭合)。 */
function tagEnd(s, start) {
  let i = start + 1
  let quote = null
  while (i < s.length) {
    const ch = s[i]
    if (quote) {
      if (ch === quote) quote = null
      i += 1
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      i += 1
      continue
    }
    if (ch === '{') {
      let depth = 0
      while (i < s.length) {
        if (s[i] === '{') depth += 1
        else if (s[i] === '}') {
          depth -= 1
          if (depth === 0) {
            i += 1
            break
          }
        }
        i += 1
      }
      continue
    }
    if (ch === '>') return { end: i, selfClosing: s[i - 1] === '/' }
    i += 1
  }
  return null
}

/** 标签内的 className 文本(字符串字面量与花括号表达式两种情况)。 */
function classTextOf(tag) {
  const out = []
  const re = /className\s*=\s*/g
  let m
  while ((m = re.exec(tag))) {
    let i = m.index + m[0].length
    const ch = tag[i]
    if (ch === '"' || ch === "'") {
      const q = ch
      i += 1
      const start = i
      while (i < tag.length && tag[i] !== q) i += 1
      out.push(tag.slice(start, i))
      continue
    }
    if (ch === '{') {
      let depth = 0
      const start = i + 1
      while (i < tag.length) {
        if (tag[i] === '{') depth += 1
        else if (tag[i] === '}') {
          depth -= 1
          if (depth === 0) break
        }
        i += 1
      }
      out.push(tag.slice(start, i))
    }
  }
  return out.join(' ')
}

function lineAt(text, idx) {
  let line = 1
  for (let i = 0; i < idx && i < text.length; i += 1) if (text[i] === '\n') line += 1
  return line
}

/** 判一个文件;sink 由调用方给,被审面与锚点面共用这一份(禁止两处各写一遍)。 */
function scanTsx(rel, text, sink) {
  // 族根文件:裸 <button> 就是按钮本体,外观由它们定义(见 SELF_FILES 头注)
  if (SELF_FILE_RE.test(rel)) return
  const rawLines = text.split('\n')
  const masked = maskComments(text)
  if (masked.split('\n').length !== rawLines.length) throw new Error(`mask line drift ${rel}`)
  const re = /<button\b/g
  let m
  while ((m = re.exec(masked))) {
    const t = tagEnd(masked, m.index)
    if (!t) continue
    const tag = masked.slice(m.index, t.end + 1)
    if (BASE_EVIDENCE.test(tag)) continue
    // 语义控件(switch/menuitem/tab/…)不算"自搓按钮",理由见 SEMANTIC_ROLE_RE 头注
    if (SEMANTIC_ROLE_RE.test(tag)) continue
    const cls = classTextOf(tag)
    const hit = Object.values(SHAPE_RULES).filter((r) => r.test(cls)).length
    if (hit < 3) continue
    const line = lineAt(masked, m.index)
    if (EXEMPT_RE.test(rawLines[line - 1] ?? '') || EXEMPT_RE.test(rawLines[line - 2] ?? ''))
      continue
    sink.push({
      file: rel,
      line,
      kind: 'rawButton',
      value: cls.trim().slice(0, 120),
      // 基座包内被判红时附定向提示:这里要么是族根本体(登记 SELF_FILES),要么该改走 Button。
      hint: rel.startsWith('packages/ui-react/src/') ? FAMILY_ROOT_HINT : null,
    })
  }
  // 动态 DOM 按钮同样必须走共享 Button 基座(buttonVariants)或等价共享样式入口;
  // Web/共享基座不得再手抄一套按钮外观类名。扩展 content script 的注入样式由静态控件门覆盖。
  if (rel.startsWith('apps/web/') || rel.startsWith('packages/ui-react/')) {
    const dynRe = /\bdocument\.createElement\(\s*['"]button['"]\s*\)/g
    while ((m = dynRe.exec(masked))) {
      if (/\bbuttonVariants\s*\(/.test(masked)) continue
      const line = lineAt(masked, m.index)
      if (EXEMPT_RE.test(rawLines[line - 1] ?? '') || EXEMPT_RE.test(rawLines[line - 2] ?? ''))
        continue
      sink.push({
        file: rel,
        line,
        kind: 'dynamicRawButton',
        value: 'document.createElement(\'button\') 缺少 buttonVariants 共享基座',
        hint: '动态创建的按钮请用 cn(buttonVariants({ variant: \'bare\', size: \'auto\' }), ...) 获取共享基座类名',
      })
    }
  }
}

/**
 * TapTarget 冒充按钮(2026-12-12 新增第三组)。
 *
 * TapTarget 的契约是「不注入尺寸/颜色/圆角,className 原样透传 ⇒ 视觉零变化」,
 * 它存在的理由是**容器型可点区**(整块卡片 / 整行 / 拍照上传区)—— 那些地方包不出按钮基座。
 * 但实测 667 处里有 662 处自带外观(99.3%),其中 **143 处是按钮形态**(21.4%):
 * 行内布局 + 横内边距 + 圆角 + 实底或描边,且不是卡片(p-3 以上 / text-left / w-full)
 * 也不是固定尺寸图标方块。样本:
 *   `inline-flex items-center rounded-md px-2 py-1 text-label ... border border-border
 *    bg-background hover:bg-accent`  ⇒ 这就是 Button variant="outline"
 *   `inline-flex items-center gap-1 rounded-md px-2 py-1 ... text-muted-foreground
 *    hover:bg-accent hover:text-accent-foreground`  ⇒ 这就是 Button variant="ghost"
 *
 * 为什么不并进「裸 button」判据:TapTarget 不是 <button>,素材面与豁免口径都不同;
 * 而且这一维的处置方向是「迁到 Button」而不是「套用基座外观」。单列一组才能分别定档位。
 *
 * 存量按文件对 HEAD 棘轮只报数(AGENTS §12e):143 处逐处迁是观感风险,不是收益;
 * 这一组的作用是**拦住新增** —— 不补这一维,新代码会继续从这里造第二套按钮。
 */
const TAP_SHAPE = {
  inline: /\b(?:inline-flex|items-center)\b/,
  padX: /\bpx-\d/,
  round: /\brounded(?:-|\b)/,
  surface: /\bbg-[a-z]|\bborder(?:-[a-z]|\b)/,
}
// 卡片特征:大内边距 / 左对齐多行 / 整宽 —— 命中任一即不算按钮形态
const TAP_CARD_LIKE = /\b(?:p-[3-9]|p-1\d|text-left|w-full)\b/

function scanTaptarget(rel, text, sink) {
  const rawLines = text.split('\n')
  const masked = maskComments(text)
  const re = /<TapTarget\b/g
  let m
  while ((m = re.exec(masked))) {
    const t = tagEnd(masked, m.index)
    if (!t) continue
    const tag = masked.slice(m.index, t.end + 1)
    const cls = classTextOf(tag)
    if (!TAP_SHAPE.inline.test(cls)) continue
    if (!TAP_SHAPE.padX.test(cls)) continue
    if (!TAP_SHAPE.round.test(cls)) continue
    if (!TAP_SHAPE.surface.test(cls)) continue
    if (TAP_CARD_LIKE.test(cls)) continue
    // 固定尺寸图标方块(h-8 w-8 且无 px)属图标按钮,不在此组
    if (/\bh-\d+\s+w-\d+\b/.test(cls)) continue
    const line = lineAt(masked, m.index)
    if (EXEMPT_RE.test(rawLines[line - 1] ?? '') || EXEMPT_RE.test(rawLines[line - 2] ?? ''))
      continue
    sink.push({ file: rel, line, kind: 'tapTargetAsButton', value: cls.trim().slice(0, 120) })
  }
}

/**
 * <IconButton> 消费面判据(2026-12-13 新增第四组)。
 *
 * 2026-12-13 起全项目图标按钮只有一条写法:`<Button size="icon-*" variant="icon-muted">`。
 * `IconButton` 组件本身已收编成 Button 的薄壳(直接接收规范四档 xs/sm/lg/xl),保留它只为「换名入口」;web 端 73 处消费者已全部迁走,实测消费量 0。
 * 本组存在的意义是**拦住回潮**:有人凭旧记忆写 `<IconButton>` 时当场报红并给出正解,
 * 而不是又攒出第三套外观再回头拆(那一轮拆解动过 44 个文件)。
 *
 * 射程 = TARGETS(web app/src + ui-react/src),排除定义文件 icon-button.tsx 自身;
 * 注释里的写法不算(走 maskComments)。
 */
const ICON_BUTTON_CONSUMER_RE = /<IconButton\b/g
const ICON_BUTTON_DEF_FILE = /(^|\/)components\/icon-button\.tsx$/

function scanIconButtonConsumer(rel, text, sink) {
  if (ICON_BUTTON_DEF_FILE.test(rel)) return
  const masked = maskComments(text)
  ICON_BUTTON_CONSUMER_RE.lastIndex = 0
  let m
  while ((m = ICON_BUTTON_CONSUMER_RE.exec(masked))) {
    sink.push({
      file: rel,
      line: lineAt(masked, m.index),
      kind: 'iconButtonConsumer',
      value: masked.slice(m.index, Math.min(m.index + 44, masked.length)).split('\n')[0].trim(),
    })
  }
}

/**
 * 裸 `focus-visible:outline` 扫描(与按钮判据同一份取材面;逐行定位,豁免标记同口径)。
 * 为什么单独成组:这些行多数是 input/textarea 等聚焦控件;但同一串写法一旦进了
 * cn(),tailwind-merge 会把它吞掉 —— 新增写法必须用 `outline-solid`。
 *
 * ⚠️ 2026-12-12 收窄(实测驱动,不是口味):`tailwind-merge` 只作用于**经过它**的字符串,
 * 也就是落在 `cn()/clsx()/twMerge()/cx()/classNames()` 实参里的那一类。直接写在
 * `className="…"` 字面量上的裸 `focus-visible:outline` 根本不经过 twMerge,浏览器照常画环,
 * 是**正常工作**的写法。此前的判据按行文本一刀切,把 271 处里的 144 处字面量也算成缺陷 ——
 * 那等于逼人改一段没坏的代码,纯风险无收益(AGENTS §0「重交付结果」的反面)。
 * 实测证据:`twMerge('focus-visible:outline focus-visible:outline-2 …')` 输出确实少了一项。
 * 现判据:命中位置落在 wrapper 调用的圆括号内 ⇒ 判缺陷;落在 `className="…"` 字面量 ⇒ 放行;
 * 其余(动态拼接、变量传参等静态读不准的)⇒ 仍按缺陷计,宁可多问一次(AGENTS §10 失效方向)。
 */
const WRAPPER_CALL_RE = /\b(cn|clsx|twMerge|cx|classNames)\s*\(/g

/** 命中行之前是否有一个尚未闭合的 wrapper 调用 —— 等价于"这段文本会被 tailwind-merge 处理" */
function insideWrapperCall(textBefore) {
  WRAPPER_CALL_RE.lastIndex = 0
  let lastParen = -1
  let m
  while ((m = WRAPPER_CALL_RE.exec(textBefore))) lastParen = m.index + m[0].length - 1
  if (lastParen < 0) return false
  let depth = 0
  for (let k = lastParen; k < textBefore.length; k += 1) {
    const ch = textBefore[k]
    if (ch === '(') depth += 1
    else if (ch === ')') {
      depth -= 1
      if (depth === 0) return false
    }
  }
  return depth > 0
}

/** 命中行是不是一条纯 JSX className 字面量(不经任何函数) */
function isLiteralClassName(line) {
  return /className\s*=\s*["'][^"']*focus-visible:outline/.test(line)
}

/**
 * 找命中行所属的 JSX 开标签名(往前最多扫 30 行,取最近一个开标签)。
 * 关键区分:原生标签(`<button>`/`<input>`)的 className 直通 DOM,twMerge 不参与;
 * 而**大驼峰组件**(`<Button>`)内部几乎都写 `cn(variants, className)`,传进去的 className
 * 一定会过 twMerge —— 同样是 `className="…"` 字面量,前者安全、后者会被吞。
 * 实测证据:`@ihui/ui-react` 的 Button 就是 `cn(buttonVariants(...), className)`。
 */
function ownerTagName(lines, lineIndex) {
  for (let i = lineIndex; i >= Math.max(0, lineIndex - 30); i -= 1) {
    const m = /<([A-Za-z][\w.]*)/.exec(lines[i])
    if (m) return m[1]
  }
  return ''
}

/**
 * 变量字面量逃逸:命中行在一个 `const X = '…裸 outline…'` 里,而 X 又在别处落进
 * `cn(X, …)` 的实参 —— 这种写法静态看命中行"不在 wrapper 内",实际一样会被吞。
 * 实测样本:`a2a/page.tsx` 的 `textareaClassName` 只在一处经 `cn(textareaClassName, …)` 使用,
 * 那一处焦点环此前就没画出来。所以必须做一层变量追踪,否则这 6 处永远停在 SUSPECT 池里。
 */
const WRAPPER_NAMES = ['cn', 'clsx', 'twMerge', 'cx', 'classNames']

/** 全文件范围内,name 是否出现在某个 wrapper 调用的圆括号实参里 */
function wrapperArgsHave(text, name) {
  const re = new RegExp(`\\b(${WRAPPER_NAMES.join('|')})\\s*\\(`, 'g')
  let m
  while ((m = re.exec(text))) {
    const start = m.index + m[0].length - 1
    let depth = 0
    for (let k = start; k < text.length; k += 1) {
      if (text[k] === '(') depth += 1
      else if (text[k] === ')') {
        depth -= 1
        if (depth === 0) {
          if (new RegExp(`\\b${name}\\b`).test(text.slice(start + 1, k))) return true
          break
        }
      }
    }
  }
  return false
}

/** 命中行往上 4 行内最近的 const/let 变量名(没有则空串) */
function owningVarName(lines, lineIndex) {
  for (let k = lineIndex; k >= Math.max(0, lineIndex - 4); k -= 1) {
    const cm = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=/.exec(lines[k])
    if (cm) return cm[1]
  }
  return ''
}

/** 本仓已知内部走 `cn(variants({…, className}))` 的组件 —— 判据单一源,两处共用 */
const KNOWN_CN_COMPONENT_RE = /^(Button|TapTarget|IconButton)$/

/**
 * 常量是否被**已知 cn 组件**以 `className={CONST}` 接收(2026-12-12 补)。
 * `wrapperArgsHave` 只看 `cn(CONST)`,看不到 `<Button className={CONST}>` —— 而后者一样过 twMerge,
 * 裸 `outline` 一样被 `outline-solid` 吞掉。实测漏检:`markdown-table-toolbar.tsx` 的
 * `ICON_BUTTON_BASE`、`MermaidDiagram.tsx` 的 `zoomToolBtnClass` 两处本地副本都在 suspect 池里
 * 躺了很久,账面一直显示"裸 outline 存量 0"。只认「标签名在白名单内 ∧ className 直接就是该常量」,
 * 不做传递推断,避免误红(AGENTS §10)。
 */
function cnComponentReceives(text, name) {
  const re = /<(Button|TapTarget|IconButton)\b/g
  let m
  while ((m = re.exec(text))) {
    const seg = text.slice(m.index, m.index + 400)
    const end = seg.indexOf('>')
    const open = end >= 0 ? seg.slice(0, end) : seg
    if (new RegExp(`className\\s*=\\s*\\{\\s*${name}\\s*\\}`).test(open)) return true
  }
  return false
}

function scanBareOutline(rel, text, sink, suspectSink) {
  const rawLines = text.split('\n')
  const masked = maskComments(text)
  const lines = masked.split('\n')
  const offsets = [0]
  for (let i = 0; i < lines.length - 1; i += 1) offsets.push(offsets[i] + lines[i].length + 1)
  for (let i = 0; i < lines.length; i += 1) {
    if (!BARE_OUTLINE_RE.test(lines[i])) continue
    if (EXEMPT_RE.test(rawLines[i] ?? '') || EXEMPT_RE.test(rawLines[i - 1] ?? '')) continue
    const owner = ownerTagName(lines, i)
    // 只有**本仓已知内部走 cn(variants, className)** 的组件,才能断定传进去的 className 会过 twMerge。
    // 其它大驼峰组件(表格行、卡片壳等)静态看不出它内部是否用 cn —— 判红就是逼人改一段可能没坏的代码,
    // 归入 suspect 让人复核(AGENTS §10 失效方向:宁可多问一次,不可多放一次误红)。
    const KNOWN_CN_COMPONENT = /^(Button|TapTarget|IconButton)$/
    if (isLiteralClassName(lines[i]) && !KNOWN_CN_COMPONENT.test(owner)) {
      if (/^[A-Z]/.test(owner)) {
        suspectSink?.push({
          file: rel,
          line: i + 1,
          kind: 'bareOutlineSuspect',
          value: lines[i].trim().slice(0, 120),
        })
      }
      continue // 原生标签或未知组件字面量:不判红
    }
    if (isLiteralClassName(lines[i]) && KNOWN_CN_COMPONENT.test(owner)) {
      // 已知组件会把 className 交给 cn()/twMerge ⇒ 裸 outline 被吞
      sink.push({
        file: rel,
        line: i + 1,
        kind: 'bareOutline',
        value: lines[i].trim().slice(0, 120),
      })
      continue
    }
    const before = masked.slice(0, offsets[i] + lines[i].search(BARE_OUTLINE_RE))
    if (!insideWrapperCall(before)) {
      // 变量字面量逃逸:命中行本身不在 wrapper 内,但变量在别处落进了 cn()
      const varName = owningVarName(lines, i)
      if (varName && wrapperArgsHave(masked, varName)) {
        sink.push({
          file: rel,
          line: i + 1,
          kind: 'bareOutline',
          value: `${lines[i].trim().slice(0, 100)} [变量 ${varName} 经 cn() 使用]`,
        })
        continue
      }
      // 同一变量的第二种合流方式:被已知 cn 组件以 `className={CONST}` 接收(不经显式 cn 调用)
      if (varName && cnComponentReceives(masked, varName)) {
        sink.push({
          file: rel,
          line: i + 1,
          kind: 'bareOutline',
          value: `${lines[i].trim().slice(0, 100)} [变量 ${varName} 传给已知 cn 组件的 className]`,
        })
        continue
      }
      // 静态读不准:不判红也不装作无事,单列成清单靠诉人工复核
      suspectSink?.push({
        file: rel,
        line: i + 1,
        kind: 'bareOutlineSuspect',
        value: lines[i].trim().slice(0, 120),
      })
      continue
    }
    sink.push({ file: rel, line: i + 1, kind: 'bareOutline', value: lines[i].trim().slice(0, 120) })
  }
}

/**
 * 第 4 层:导出常量的跨文件逃逸。
 * `owningVarName` 只在一个文件正文里追变量,看不到「A 文件 define、B 文件 cn() 使用」——
 * 而 B 文件那一处一样会过 twMerge、焦点环一样被吞。
 * 实测样本:`message-item-parts` 的 ACTION_BTN_CLASS 被 `message-feedback-actions` 的
 * `cn(ACTION_BTN_CLASS, …)` 使用;`lib/composer-menu-row` 的 COMPOSER_MENU_ROW_CLASS 被
 * `tools-panel-toggle` 的 `cn(COMPOSER_MENU_ROW_CLASS, …)` 使用 —— 两处此前都静默丢环。
 * 顺应"豁免必须验过"的口径,这一层只在**能静态证明合流**时判红(常量名落在 wrapper 圆括号内),
 * 组件 props 直传(如 `<SelectTrigger className={X}>`)仍留 SUSPECT,不逼人改没坏的东西。
 */
const EXPORT_CONST_DEF_RE =
  /(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=\s*([\s\S]{0,600}?)(?=\n(?:export\s+)?(?:const|function|interface|type|import|\/\/|\/\*)|\s*$)/g

/** 收集一份文本里"带裸 outline 的常量"定义 */
function constDefsIn(masked) {
  const out = []
  EXPORT_CONST_DEF_RE.lastIndex = 0
  let m
  while ((m = EXPORT_CONST_DEF_RE.exec(masked))) {
    if (!BARE_OUTLINE_RE.test(m[2])) continue
    out.push({ name: m[1], line: masked.slice(0, m.index).split('\n').length })
  }
  return out
}

/** name 出现在 wrapper 圆括号实参内的每一处(1-based 行号 + 原文片段) */
function wrapperArgHits(masked, name) {
  const lines = masked.split('\n')
  const offsets = [0]
  for (let i = 0; i < lines.length - 1; i += 1) offsets.push(offsets[i] + lines[i].length + 1)
  const re = new RegExp(`\\b${name}\\b`)
  const hits = []
  for (let i = 0; i < lines.length; i += 1) {
    const at = lines[i].search(re)
    if (at < 0) continue
    const t = lines[i].trim()
    if (
      t.startsWith('import') ||
      /^}\s*from\b/.test(t) ||
      t.startsWith('*') ||
      t.startsWith('//') ||
      new RegExp(`(?:export\\s+)?const\\s+${name}\\s*=`).test(t)
    ) {
      continue
    }
    if (insideWrapperCall(masked.slice(0, offsets[i] + at))) {
      hits.push({ line: i + 1, text: lines[i].trim().slice(0, 120) })
    }
  }
  return hits
}

/** 对一组 [rel, text] 跑第 4 层,返回引用行级别的 red 条目 */
function scanCrossFileConstOutline(entries) {
  const bodies = []
  const defsAll = []
  const seenDef = new Set()
  for (const [rel, text] of entries) {
    // rescue/ 是生产外来改动的历史快照(AGENTS §14),不是当次源码面:
    // 里面的同名文件写的是旧写法,拿它当常量源会报出"定义在 rescue/…"的假红。
    // 同族门已登记过同一条排除(check-radius-single-source 判据 C)。
    if (rel.startsWith('rescue/')) continue
    if (!text) continue
    const masked = maskComments(text)
    bodies.push({ rel, masked })
    for (const d of constDefsIn(masked)) {
      const key = `${rel}:${d.name}:${d.line}`
      if (seenDef.has(key)) continue
      seenDef.add(key)
      defsAll.push({ rel, ...d })
    }
  }
  const out = []
  const seenHit = new Set()
  for (const d of defsAll) {
    for (const other of bodies) {
      if (other.rel === d.rel) continue // 定义文件内部由 owningVarName 那一层负责,不双报
      for (const h of wrapperArgHits(other.masked, d.name)) {
        const key = `${other.rel}:${h.line}:${d.name}`
        if (seenHit.has(key)) continue
        seenHit.add(key)
        out.push({
          file: other.rel,
          line: h.line,
          kind: 'bareOutline',
          value: `${h.text} [常量 ${d.name} 定义在 ${d.rel}:${d.line}]`,
        })
      }
    }
  }
  return out
}

function selfTest() {
  const cases = [
    {
      name: '自搓四件套 ⇒ 红',
      text: 'const A = () => <button className="px-3 py-2 rounded-md bg-primary text-sm">保存</button>',
      want: 1,
    },
    {
      name: '接了 buttonVariants ⇒ 放行',
      text: 'const A = () => <button className={cn(buttonVariants({ variant: "ghost" }))} />',
      want: 0,
    },
    {
      name: '语义控件 role="switch" ⇒ 放行(换成 <Button> 会破坏开关语义)',
      text: 'const A = () => <button type="button" role="switch" aria-checked={on} className="px-1 py-1 rounded-full bg-primary" />',
      want: 0,
    },
    {
      name: '语义控件 role="menuitem" ⇒ 放行(菜单上下键导航)',
      text: 'const A = () => <button role="menuitem" className="flex w-full items-center rounded-md px-2 py-1" />',
      want: 0,
    },
    {
      name: '无 className ⇒ 放行',
      text: 'const A = () => <button type="button" onClick={f}>x</button>',
      want: 0,
    },
    {
      name: '只挂两类 ⇒ 放行(组件承载不了的细粒度)',
      text: 'const A = () => <button className="rounded-md bg-transparent">x</button>',
      want: 0,
    },
    {
      name: '跨行标签完整识别',
      text: 'const A = () => (\n  <button\n    type="button"\n    className="flex h-9 items-center rounded-lg border px-4"\n  >\n    x\n  </button>\n)',
      want: 1,
    },
    {
      name: '行内豁免 ⇒ 放行',
      text: 'const A = () => (\n  // button-exempt: 画布内浮动工具条,须按画布坐标定位\n  <button className="px-2 py-1 rounded bg-card border" />\n)',
      want: 0,
    },
    {
      name: 'Button 组件不算裸 button',
      text: 'const A = () => <Button className="px-3 rounded bg-primary" />',
      want: 0,
    },
    {
      name: '注释里的 button 不判',
      text: '// <button className="px-3 py-2 rounded bg-primary" />\nconst a = 1',
      want: 0,
    },
    {
      name: '模板拼接 className 也识别',
      text: 'const A = () => <button className={`h-8 rounded-full border ${active ? "bg-x" : ""} px-2`} />',
      want: 1,
    },
    {
      name: '图标按钮(grid 尺寸 + 圆角 + hover 底) ⇒ 红(改 Button size=icon)',
      text: 'const A = () => <button className="grid h-8 w-8 place-items-center rounded-md hover:bg-muted" />',
      want: 1,
    },
    {
      name: '只有 px/h 两类 ⇒ 放行',
      text: 'const A = () => <button className="h-8 px-2">x</button>',
      want: 0,
    },
    {
      name: '按钮里嵌 span 不误伤',
      text: 'const A = () => <Button><span className="truncate">x</span></Button>',
      want: 0,
    },
  ]
  // 裸 outline 判据的正反样本(2026-12-11 立:twMerge 会吞掉裸 outline)
  let bad = 0
  const outlineCases = [
    {
      name: '裸 focus-visible:outline 经 cn() ⇒ 红(会被 twMerge 吞)',
      text: "className={cn('focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus')}",
      want: 1,
    },
    {
      name: '裸 focus-visible:outline 写在 <Button> 字面量 ⇒ 红(Button 内部走 cn)',
      text: '<Button className="focus-visible:outline focus-visible:outline-2">保存</Button>',
      want: 1,
    },
    {
      name: '裸 focus-visible:outline 写在原生 <button> 字面量 ⇒ 放行(不经 twMerge,环照画)',
      text: '<button className="focus-visible:outline focus-visible:outline-2">保存</button>',
      want: 0,
    },
    {
      name: 'outline-solid ⇒ 放行',
      text: 'className="focus-visible:outline-solid focus-visible:outline-2"',
      want: 0,
    },
    {
      name: 'outline-none(明确意图) ⇒ 放行',
      text: 'className="focus-visible:outline-none"',
      want: 0,
    },
    {
      name: '注释里的裸写法不判',
      text: '// focus-visible:outline focus-visible:outline-2\nconst a = 1',
      want: 0,
    },
    {
      name: '变量字面量经 cn() 使用 ⇒ 红(变量追踪)',
      text: [
        "const inputCls = 'flex rounded-md focus-visible:outline focus-visible:outline-2'",
        'const A = () => <div className={cn(inputCls, "font-mono")} />',
      ].join('\n'),
      want: 1,
    },
    {
      name: '变量字面量只传给原生标签 ⇒ 放行',
      text: [
        "const inputCls = 'flex rounded-md focus-visible:outline focus-visible:outline-2'",
        'const A = () => <textarea className={inputCls} />',
      ].join('\n'),
      want: 0,
    },
    {
      name: '变量字面量传给 Button 的 className ⇒ 判红(基座必走 cn)',
      text: [
        "const inputCls = 'flex rounded-md focus-visible:outline focus-visible:outline-2'",
        'const A = () => <Button className={inputCls} />',
      ].join('\n'),
      want: 1,
    },
    {
      name: '变量字面量传给 TapTarget 的 className ⇒ 判红',
      text: [
        "const inputCls = 'flex rounded-md focus-visible:outline focus-visible:outline-2'",
        'const A = () => <TapTarget className={inputCls} />',
      ].join('\n'),
      want: 1,
    },
    {
      name: '变量字面量传给原生 button ⇒ 仍放行(不经 cn,焦点环实际有效)',
      text: [
        "const inputCls = 'flex rounded-md focus-visible:outline focus-visible:outline-2'",
        'const A = () => <button className={inputCls} />',
      ].join('\n'),
      want: 0,
    },
  ]
  for (const c of outlineCases) {
    const sink = []
    scanBareOutline('self-test.tsx', c.text, sink)
    if (sink.length !== c.want) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want=${c.want} got=${sink.length} ${JSON.stringify(sink)}`,
      )
    }
  }
  // 文件级豁免的三态(2026-12-12 立):期限写在注释块最后一行也必须认出来 —— 首版只截
  // 标记所在的单行,`@期限` 落在块尾就漏读、整文件永远不豁免,remote 那 69 处因此白挂了两轮。
  const fileExemptCases = [
    {
      name: '文件级豁免:原因+块尾期限 ⇒ active',
      text: '// button-exempt-file: 沉浸黑底视觉域,迁入 Button 会丢字重继承与浮层定位。\n//   复核期限 @2999-12-31\nconst a = 1',
      want: 'active',
    },
    {
      name: '文件级豁免:没有 @期限 ⇒ none(不给永久逃生舱)',
      text: '// button-exempt-file: 沉浸黑底视觉域,迁入 Button 会丢字重继承与浮层定位。\nconst a = 1',
      want: 'none',
    },
    {
      name: '文件级豁免:期限已过 ⇒ expired',
      text: '// button-exempt-file: 沉浸黑底视觉域,迁入 Button 会丢字重继承与浮层定位。@2020-01-01\nconst a = 1',
      want: 'expired',
    },
    {
      name: '文件级豁免:没写原因 ⇒ none',
      text: '// button-exempt-file: @2999-12-31\nconst a = 1',
      want: 'none',
    },
  ]
  for (const c of fileExemptCases) {
    const got = fileExemptState(c.text)
    if (got !== c.want) {
      bad += 1
      console.error(`SELF_TEST=FAIL case=${c.name} want=${c.want} got=${got}`)
    }
  }
  for (const c of cases) {
    const sink = []
    scanTsx('self-test.tsx', c.text, sink)
    if (sink.length !== c.want) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want=${c.want} got=${sink.length} ${JSON.stringify(sink)}`,
      )
    }
  }
  // TapTarget 冒充按钮的正反样本(2026-12-12 立第三组判定时同批补)。
  // 判据要区分"按钮形态"与"容器形态":前者该迁 <Button>,后者正是 TapTarget 存在的理由。
  // 固定尺寸图标方块(h-6 w-6)刻意不在本组射程 —— 它该走 Button size="icon",属另一档,否则两组互相盖。
  const tapCases = [
    {
      name: 'TapTarget 写成描边按钮(outline 形态) ⇒ 红',
      text: '<TapTarget className="inline-flex items-center rounded-md px-2 py-1 border border-border bg-background hover:bg-accent">x</TapTarget>',
      want: 1,
    },
    {
      name: 'TapTarget 写成 ghost 按钮(无底无框、只有 hover 底) ⇒ 红',
      text: '<TapTarget className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:bg-accent">x</TapTarget>',
      want: 1,
    },
    {
      name: '卡片形态(w-full + p-4 + text-left) ⇒ 放行(这正是 TapTarget 的用途)',
      text: '<TapTarget className="w-full rounded-md border bg-card p-4 text-left">x</TapTarget>',
      want: 0,
    },
    {
      name: '整块上传区(p-8 + 虚线框 + w-full) ⇒ 放行',
      text: '<TapTarget className="flex h-56 w-full flex-col rounded-md border border-dashed p-8">x</TapTarget>',
      want: 0,
    },
    {
      name: '固定尺寸图标方块(h-6 w-6) ⇒ 本组放行(该走 Button size=icon)',
      text: '<TapTarget className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-muted">x</TapTarget>',
      want: 0,
    },
    {
      name: '只有布局类(无底/无描边/无 px) ⇒ 放行',
      text: '<TapTarget className="flex items-center gap-2">x</TapTarget>',
      want: 0,
    },
    {
      name: '行内豁免 ⇒ 放行',
      text: '// button-exempt: 画布浮层工具条,须按画布坐标定位\n<TapTarget className="inline-flex px-2 py-1 rounded-md border bg-card">x</TapTarget>',
      want: 0,
    },
  ]
  for (const c of tapCases) {
    const sink = []
    scanTaptarget('self-test.tsx', c.text, sink)
    if (sink.length !== c.want) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want=${c.want} got=${sink.length} ${JSON.stringify(sink)}`,
      )
    }
  }
  // IconButton 消费面(2026-12-13 立第四组):web 端迁完后零容忍,回潮即红。
  // 判据要能区分「消费」与「定义文件自身」—— 后者是薄壳本体,永不判红。
  const iconCases = [
    {
      name: '<IconButton> 消费 ⇒ 红(改 Button size="icon-*")',
      text: '<IconButton onClick={f} aria-label="x">\n  <Copy />\n</IconButton>',
      want: 1,
    },
    {
      name: '<Button size="icon"> ⇒ 放行',
      text: '<Button size="icon" variant="icon-muted" aria-label="x">\n  <Copy />\n</Button>',
      want: 0,
    },
    {
      name: '注释里的 <IconButton> 不判',
      text: '// 历史上此处是 <IconButton size="compact">…</IconButton>\nconst a = 1',
      want: 0,
    },
    {
      name: 'IconButton 定义文件自身不判(薄壳本体)',
      file: 'packages/ui-react/src/components/icon-button.tsx',
      text: '<Button size={SIZE_TO_BUTTON_SIZE[size]}>{children}</Button>',
      want: 0,
    },
  ]
  for (const c of iconCases) {
    const sink = []
    scanIconButtonConsumer(c.file ?? 'self-test.tsx', c.text, sink)
    if (sink.length !== c.want) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want=${c.want} got=${sink.length} ${JSON.stringify(sink)}`,
      )
    }
  }
  const ratchet = [
    {
      name: '棘轮:逐文件持平不判新增',
      now: ['a.tsx', 'a.tsx'],
      base: ['a.tsx', 'a.tsx'],
      added: 0,
      stock: 2,
    },
    { name: '棘轮:存量减少不判新增', now: ['a.tsx'], base: ['a.tsx', 'a.tsx'], added: 0, stock: 1 },
    {
      name: '棘轮:文件内增加判差值',
      now: ['a.tsx', 'a.tsx', 'a.tsx'],
      base: ['a.tsx'],
      added: 2,
      stock: 1,
    },
    { name: '棘轮:锚点没有该文件则全算新增', now: ['b.tsx'], base: [], added: 1, stock: 0 },
    {
      name: '棘轮:跨文件互不抵扣',
      now: ['a.tsx', 'b.tsx'],
      base: ['a.tsx', 'a.tsx'],
      added: 1,
      stock: 1,
    },
  ]
  for (const c of ratchet) {
    const r = compareWithAnchor(
      c.now.map((file) => ({ file })),
      c.base.map((file) => ({ file })),
    )
    if (r.added !== c.added || r.stock !== c.stock) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want added=${c.added}/stock=${c.stock} got added=${r.added}/stock=${r.stock}`,
      )
    }
  }
  const crossCases = [
    {
      name: '第4层:导出常量在另一文件 cn() 里 ⇒ 红 1 处(报引用行)',
      entries: [
        [
          'lib/row.ts',
          "export const ROW_CLASS =\n  'flex items-center focus-visible:outline focus-visible:outline-2'\n",
        ],
        [
          'comp/toggle.tsx',
          "export function T() {\n  return <button className={cn(ROW_CLASS, 'px-2')}>x</button>\n}\n",
        ],
      ],
      want: 1,
      wantFile: 'comp/toggle.tsx',
    },
    {
      name: '第4层:导出常量只在原生标签直传 ⇒ 不起红(不经 wrapper)',
      entries: [
        [
          'lib/row.ts',
          "export const ROW_CLASS =\n  'flex focus-visible:outline focus-visible:outline-2'\n",
        ],
        [
          'comp/toggle.tsx',
          'export function T() {\n  return <button className={ROW_CLASS}>x</button>\n}\n',
        ],
      ],
      want: 0,
    },
    {
      name: '第4层:同文件定义 + 同文件 cn() ⇒ 交给变量追踪那一层,不双报',
      entries: [
        [
          'lib/row.ts',
          "export const ROW_CLASS =\n  'flex focus-visible:outline focus-visible:outline-2'\nexport const OTHER = cn(ROW_CLASS, 'x')\n",
        ],
      ],
      want: 0,
    },
  ]
  /**
   * SELF_FILES 腐烂探针(2026-12-13 立)。
   *
   * 白名单本质是一组"免判"授权,按 §7「豁免验过才免且会到期」,授权必须有真相源兜着。
   * 文件被删/改名而条目还挂着时,下一个人照表找不到族根本体、却以为门在保护它 ——
   * 白名单就成了"遗忘清单"。这条探针让腐烂在自检这一刻暴露,而不是等到某次误判才发现。
   *
   * 只判"文件在不在",不判"还是不是族根":后者要读组件语义,机器判准会得出第二套解读;
   * 而"白名单里某文件已不再是族根"的唯一后果是该文件被少判 —— 属人审范畴,已在头注写明登记义务。
   */
  for (const p of SELF_FILES) {
    if (readWorktreeFile(ROOT, p) === null) {
      bad += 1
      console.error(`SELF_TEST=FAIL case=SELF_FILES 无孤儿 want=文件存在 got=读不到 ${p}`)
    }
  }

  /**
   * 定向提示探针(2026-12-13 立,正反成对)。
   *
   * 起因:仓库当前全量档 0 违规 ⇒ `hint` 分支在真仓里永远走不到,加了代码却没有装车证明。
   * 所以用同一颗自搓样本分别喂两个路径,成对断言:
   *   基座包路径 ⇒ 必须带 hint(告诉人"登记 SELF_FILES"还是"改走 Button")
   *   apps/web 路径 ⇒ 必须不带(提示只对基座包有意义,web 面加提示是噪音)
   * 任一方向不成立即红 —— 只判"有提示"会让 hint 被无条件塞进所有 violation 也过。
   */
  for (const [probeRel, wantHint, label] of [
    ['packages/ui-react/src/components/probe-root.tsx', true, '基座包判红必须带定向提示'],
    ['apps/web/src/components/probe-page.tsx', false, 'web 面判红不应带基座包提示'],
  ]) {
    const probeSink = []
    scanTsx(
      probeRel,
      'const A = () => <button className="px-2 py-1 rounded-md bg-primary text-sm">保存</button>',
      probeSink,
    )
    const got = probeSink.length === 1 && Boolean(probeSink[0].hint) === wantHint
    if (!got) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${label} want hint=${wantHint} got=${JSON.stringify(probeSink)}`,
      )
    }
  }

  for (const c of crossCases) {
    const got = scanCrossFileConstOutline(c.entries)
    const ok = got.length === c.want && (!c.wantFile || got.every((g) => g.file === c.wantFile))
    if (!ok) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want=${c.want} got=${got.length} ${JSON.stringify(got)}`,
      )
    }
  }
  if (bad) process.exit(1)
  console.log(
    `SELF_TEST=PASS (${cases.length + outlineCases.length + fileExemptCases.length + tapCases.length + iconCases.length + ratchet.length + crossCases.length + SELF_FILES.length + 2} cases;含 SELF_FILES 孤儿探针 ${SELF_FILES.length} 条 + 定向提示正反探针 2 条)`,
  )
  process.exit(0)
}



function main() {
  const picked = selectFace({
    staged: hasFlag('--staged'),
    worktree: hasFlag('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED ${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  const fullMode = hasFlag('--full')
  const listMode = hasFlag('--list')
  // `--json`:全量逐条明细以 `__JSON__` 前缀单独一行输出(供清账盘点脚本解析)。
  // 不参与判定、不影响退出码 —— 只为「剩余存量到底是什么形态」给一个人可审计的出口。
  const jsonMode = hasFlag('--json')

  let list
  try {
    list = listFaceFiles(ROOT, face, { paths: TARGETS })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(
        `WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED 枚举被审面失败(face=${face}):${e.message}`,
      )
      process.exit(2)
    }
    throw e
  }
  const files = list.filter((p) => FILE_RE.test(p) && !EXCLUDE_RE.test(p))
  if (files.length === 0) {
    console.error(
      `WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED 枚举到 0 个候选文件(face=${face}),判死不记绿`,
    )
    process.exit(2)
  }

  const texts = faceTextMap(face, files)
  const judged = []
  const outlined = []
  const outlineSuspects = []
  const tapAsButton = []
  const iconButtonUses = []
  const unjudged = []
  for (const rel of files) {
    const text = texts.get(specOf(face, rel))
    if (text === null || text === undefined) {
      unjudged.push(rel)
      continue
    }
    if (fileExemptState(text) === 'active') continue // 整文件豁免(必须带 @期限,过期自动失效)
    scanTsx(rel, text, judged)
    scanBareOutline(rel, text, outlined, outlineSuspects)
    scanTaptarget(rel, text, tapAsButton)
    scanIconButtonConsumer(rel, text, iconButtonUses)
  }

  // 焦点判据的额外射程:共享 UI 包(已在 TARGETS 内,这里只剩空表)。
  // **空射程不得等于全仓**:listFaceFiles 收到空 paths 会退化成 `git ls-files`(全仓),
  // 实测把 15109 个 ts/tsx(含 rescue/ 历史快照)全卷进来。故必须显式守卫。
  let focusExtraFiles = []
  if (FOCUS_EXTRA_TARGETS.length > 0) {
    try {
      focusExtraFiles = listFaceFiles(ROOT, face, { paths: FOCUS_EXTRA_TARGETS }).filter(
        (p) => FILE_RE.test(p) && !EXCLUDE_RE.test(p),
      )
    } catch (e) {
      if (e instanceof Undetermined) {
        console.error(`FOCUS_BARE_OUTLINE=UNDETERMINED 额外射程枚举失败(face=${face}):${e.message}`)
        process.exit(2)
      }
      throw e
    }
  }
  if (focusExtraFiles.length > 0) {
    const extraTexts = faceTextMap(face, focusExtraFiles)
    for (const rel of focusExtraFiles) {
      const text = extraTexts.get(specOf(face, rel))
      if (text === null || text === undefined) {
        unjudged.push(rel)
        continue
      }
      if (fileExemptState(text) === 'active') continue
      scanBareOutline(rel, text, outlined, outlineSuspects)
    }
  }

  // 第 4 层:导出常量的跨文件逃逸(定义在一处、cn() 用在另一处)。
  // 取材面比焦点判据宽一档:常量常住在 .ts(如 lib/composer-menu-row.ts),而焦点判据只扫 .tsx
  // —— 只按 .tsx 取材会整族漏掉(实测:COMPOSER_MENU_ROW_CLASS 因此一直没被看见)。
  {
    const entries = []
    const srcAll = list.filter((p) => /\.(tsx?|mts)$/.test(p) && !EXCLUDE_RE.test(p))
    try {
      const srcTexts = faceTextMap(face, srcAll)
      for (const rel of srcAll) entries.push([rel, srcTexts.get(specOf(face, rel))])
      // 同上:空射程不得退化成全仓枚举(见 focusExtraFiles 处的守卫注释)
      const extraAll =
        FOCUS_EXTRA_TARGETS.length > 0
          ? listFaceFiles(ROOT, face, { paths: FOCUS_EXTRA_TARGETS }).filter(
              (p) => /\.(tsx?|mts)$/.test(p) && !EXCLUDE_RE.test(p),
            )
          : []
      if (extraAll.length > 0) {
        const extraAllTexts = faceTextMap(face, extraAll)
        for (const rel of extraAll) entries.push([rel, extraAllTexts.get(specOf(face, rel))])
      }
    } catch (e) {
      if (e instanceof Undetermined) {
        console.error(
          `FOCUS_BARE_OUTLINE=UNDETERMINED 第 4 层(常量跨文件)取材失败(face=${face}):${e.message}`,
        )
        process.exit(2)
      }
      throw e
    }
    for (const v of scanCrossFileConstOutline(entries)) outlined.push(v)
  }
  if (unjudged.length > 0) {
    console.error(
      `WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED (${unjudged.length} files unreadable, face=${face})`,
    )
    for (const p of unjudged.slice(0, 20)) console.error(`  ${p}`)
    process.exit(2)
  }

  if (fullMode) {
    // 2026-12-13 改:PASS 的早退条件必须把 tapAsButton 一起算进来。
    // 原写法只看 judged/outlined —— 自搓按钮一清零就直接 exit 0,后面
    // TAPTARGET_AS_BUTTON 那一段(当时 90 处「TapTarget 实为按钮形态」)整段被跳过,
    // 屏幕上只剩一行 PASS。这不是通过,是没判(AGENTS §0.3「没判绝不写成判过」)。
    if (!judged.length && !outlined.length && !tapAsButton.length && !iconButtonUses.length) {
      console.log(
        `WEB_BUTTON_SINGLE_SOURCE=PASS (全量档:0 自搓按钮 / 0 裸 outline / 0 TapTarget 误用 / 0 IconButton 消费, face=${face})`,
      )
      process.exit(0)
    }
    if (iconButtonUses.length) {
      console.error(
        `ICON_BUTTON_CONSUMER=FAIL (全量档:${iconButtonUses.length} 处 <IconButton> —— 全项目图标按钮唯一写法是 <Button size="icon-*" variant="icon-muted">,IconButton 仅作薄壳别名不再被消费, face=${face})`,
      )
      if (listMode)
        for (const v of iconButtonUses) console.error(`  ${v.file}:${v.line}  ${v.value}`)
      console.error(
        '  正解:xs(28px)→ size="icon-xs" / sm(32px)→ size="icon" / lg(36px)→ size="icon-lg" / xl(40px)→ size="icon-xl",一律加 variant="icon-muted";图标尺寸要偏离档位默认时用 [&_svg]:size-* 补偿。',
      )
    }
    if (judged.length) {
      console.error(
        `WEB_BUTTON_SINGLE_SOURCE=FAIL (全量档:${judged.length} 处自搓按钮, face=${face})`,
      )
      if (listMode)
        for (const v of judged) {
          console.error(`  ${v.file}:${v.line}  ${v.value}`)
          if (v.hint) console.error(`     ↳ ${v.hint}`)
        }
      console.error(FIX_HINT)
    }
    if (outlined.length) {
      console.error(
        `FOCUS_BARE_OUTLINE=FAIL (全量档:${outlined.length} 处裸 focus-visible:outline 落在 cn()/clsx() 实参里 —— 会被 twMerge 吞,改成 focus-visible:outline-solid 或直接用 FOCUS_RING_CLASS/TapTarget, face=${face})`,
      )
      if (listMode) for (const v of outlined) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    }
    if (tapAsButton.length) {
      console.error(
        `TAPTARGET_AS_BUTTON=FAIL (全量档:${tapAsButton.length} 处 TapTarget 实为按钮形态, face=${face})`,
      )
      if (listMode) for (const v of tapAsButton) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    }
    if (outlineSuspects.length) {
      console.error(
        `FOCUS_BARE_OUTLINE_SUSPECT=INFO (${outlineSuspects.length} 处裸 outline 静态读不准是否经 twMerge —— 不计入红,列清单靠人工复核;若确在 cn() 内改用 outline-solid, face=${face})`,
      )
      if (listMode)
        for (const v of outlineSuspects) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    }
    if (!judged.length && !outlined.length && !tapAsButton.length && !iconButtonUses.length)
      process.exit(0)
    process.exit(1)
  }

  // 棘轮:锚点 = 被审面的父面。取不到锚点面 ⇒ 未判定,绝不折成 0 基线。
  const anchorRev = ANCHOR_REV[face]
  const anchorFiles = [...new Set([...judged, ...outlined, ...tapAsButton].map((v) => v.file))]
  const anchorSink = []
  const anchorOutlineSink = []
  const anchorTapSink = []
  if (anchorFiles.length > 0) {
    let anchorTexts
    try {
      anchorTexts = catBatch(
        ROOT,
        anchorFiles.map((p) => `${anchorRev}:${p}`),
      )
    } catch (e) {
      if (e instanceof Undetermined) {
        console.error(
          `WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED 锚点面(${anchorRev})取不到:${e.message}`,
        )
        process.exit(2)
      }
      throw e
    }
    for (const rel of anchorFiles) {
      const text = anchorTexts.get(`${anchorRev}:${rel}`)
      // 锚点面没有该文件 ⇒ 基线 0(新文件,违规全算新增);null 只代表「该面没有此路径」。
      if (text === null || text === undefined) continue
      scanTsx(rel, text, anchorSink)
      scanBareOutline(rel, text, anchorOutlineSink)
      scanTaptarget(rel, text, anchorTapSink)
    }
  }

  const { increased, added, stock } = compareWithAnchor(judged, anchorSink)
  const oc = compareWithAnchor(outlined, anchorOutlineSink)
  const outlineFail = oc.added > 0
  const tc = compareWithAnchor(tapAsButton, anchorTapSink)
  const tapFail = tc.added > 0
  // IconButton 消费是零容忍(2026-12-13 起 web 端实测 0):不比锚点 —— 存量归零后任何出现即回潮。
  const iconFail = iconButtonUses.length > 0
  if (added === 0 && !outlineFail && !tapFail && !iconFail) {
    const top = [...countByFile(judged)].sort((a, b) => b[1] - a[1]).slice(0, 8)
    console.log(
      `WEB_BUTTON_SINGLE_SOURCE=PASS (新增 0 处;存量 ${stock} 处按文件对 ${anchorRev} 棘轮只报数,不阻塞;face=${face})`,
    )
    console.log(
      `FOCUS_BARE_OUTLINE=PASS (新增 0 处;存量 ${oc.stock} 处按文件对 ${anchorRev} 棘轮只报数;face=${face})`,
    )
    console.log(
      `TAPTARGET_AS_BUTTON=PASS (新增 0 处;存量 ${tc.stock} 处按文件对 ${anchorRev} 棘轮只报数;face=${face})`,
    )
    console.log(`ICON_BUTTON_CONSUMER=PASS (0 处;face=${face})`)
    if (jsonMode) console.log(`__JSON__${JSON.stringify(judged)}`)
    if (stock > 0) {
      console.log('  存量前 8 个文件(`--full` 看全量、`--list` 看明细):')
      for (const [file, n] of top) console.log(`  存量 ${file} ${n} 处`)
    }
    process.exit(0)
  }
  if (added > 0) {
    console.error(
      `WEB_BUTTON_SINGLE_SOURCE=FAIL (新增 ${added} 处,锚点 ${anchorRev};另有存量 ${stock} 处只报数;face=${face})`,
    )
    for (const r of increased) {
      console.error(`  ${r.file} 现 ${r.now} 处 / 锚点 ${r.anchor} 处 ⇒ 新增 ${r.added}`)
    }
    if (listMode)
      for (const v of judged) {
        console.error(`  ${v.file}:${v.line}  ${v.value}`)
        if (v.hint) console.error(`     ↳ ${v.hint}`)
      }
    console.error(FIX_HINT)
  } else {
    console.log(
      `WEB_BUTTON_SINGLE_SOURCE=PASS (新增 0 处;存量 ${stock} 处按文件对 ${anchorRev} 棘轮只报数;face=${face})`,
    )
  }
  if (tapFail) {
    console.error(
      `TAPTARGET_AS_BUTTON=FAIL (新增 ${tc.added} 处,锚点 ${anchorRev};另有存量 ${tc.stock} 处只报数;face=${face})`,
    )
    for (const r of tc.increased) {
      console.error(`  ${r.file} 现 ${r.now} 处 / 锚点 ${r.anchor} 处 ⇒ 新增 ${r.added}`)
    }
    if (listMode) for (const v of tapAsButton) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    console.error(
      '按钮形态的可点层改用 <Button variant="ghost|outline|secondary">;只有容器型(整块卡片/整行/上传区)才用 TapTarget。',
    )
  }
  if (outlineFail) {
    console.error(
      `FOCUS_BARE_OUTLINE=FAIL (新增 ${oc.added} 处,锚点 ${anchorRev};另有存量 ${oc.stock} 处只报数;face=${face})`,
    )
    for (const r of oc.increased) {
      console.error(`  ${r.file} 现 ${r.now} 处 / 锚点 ${r.anchor} 处 ⇒ 新增 ${r.added}`)
    }
    if (listMode) for (const v of outlined) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    console.error(
      '改用 focus-visible:outline-solid,或直接引 FOCUS_RING_CLASS / <TapTarget>(裸 outline 会被 tailwind-merge 吞掉)。',
    )
  }
  if (iconFail) {
    console.error(
      `ICON_BUTTON_CONSUMER=FAIL (${iconButtonUses.length} 处 <IconButton>,零容忍 —— web 端实测 0 后任何出现即回潮;face=${face})`,
    )
    for (const v of iconButtonUses) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    console.error(
      '  正解:xs(28px)→ size="icon-xs" / sm(32px)→ size="icon" / lg(36px)→ size="icon-lg" / xl(40px)→ size="icon-xl",一律加 variant="icon-muted";图标尺寸要偏离档位默认时用 [&_svg]:size-* 补偿。',
    )
  }
  process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--self-test')) selfTest()
  main()
}
