#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * emoji 图标守门 — 防止新增「UI 图标位置使用 emoji/字符图标」违规。
 *
 * 依据 AGENTS.md 第 4 节"前端 UI 约束"与"图标统一用图标库(强制)":
 *   UI 图标一律用矢量图标库(web: lucide-react / RN: lucide-react-native /
 *   Taro: static/images/icons/*.svg 经 <Image> 渲染),禁止 emoji 充当图标。
 *   配置数组里的 icon: 'emoji' 须改为 icon: LucideIcon 组件引用。
 *
 * 检测三类违规(BLOCKING):
 *   1) 配置数组 icon 字段:icon: '🦄' / icon: "🌟" / icon: `🚀` → 违规
 *   2) 渲染级 emoji 图标:JSX 内 <Text>▶</Text> / <span>✅</span> /
 *      {liked ? '♥' : '♡'} 等直接渲染在 UI 图标位置的 emoji → 违规
 *   3) 文本位 emoji(2026-11-05 扩射程):标题 / 段落 / 表格 / 徽章里出现在
 *      JSX 文本节点上的裸 emoji —— 行内判据 2 只认"标签后紧跟 emoji",
 *      段落中段的 `支持 🌍 多语言` 与拆行后的 `✓ {text}` 整族都在它射程外。
 *      判法 = `code-mask.scanSpans` 现读字面量/注释跨度,跨度**外**还出现的 emoji
 *      只可能是 JSX 文本(真实产出)⇒ 命中;跨度内(代码示例/文案/i18n/注释)
 *      一律豁免,与既有豁免族一致,不新增第二套词法。
 *
 * 射程变更(2026-11-05,主席点名):
 *   旧版把 `app/(main)/docs` 与 `(marketing)` **整文件豁免** ⇒ docs 标题/段落/徽章里的
 *   emoji 回潮(实测 🌍📁👤💡✅🟡🔴)而门全绿。旧豁免的立因是"文档正文装饰性 emoji"
 *   与"<pre><code> 里的示例代码",两者现在都由**跨度级**豁免精确覆盖(模板串/注释跨度),
 *   不需要整文件放行。现读误报评估:全 UI 面 7159 个候选文件,跨度外裸 emoji 仅 9 处
 *   (全是真实可见文案位,零假阳),docs 子树 0 处 —— 故按"面保持全 UI、判据按跨度收硬"。
 *
 * 加固维度(G-880 判据③,2026-10-23,棘轮档):.svg/.css/.json 此前整片在射程外;
 *   现收 css `content:"🦄"`、json `"icon":"🦄"`、svg emoji 字形三型。
 *   全量档(HEAD)对加固维度**只报数不阻断**(§0.5/§12e,防并行漂移恒红),
 *   `--staged` 档只拦本次提交新增行。立项现读精确判据存量 = 0。
 *   文本位维度同样走棘轮(立项存量 9 处位于 apps/web|miniapp 的现存页面,非本票可改的
 *   业务面):全量面只报数,--staged 拦本次新增行。
 *
 * 豁免(不判违规):
 *   - 注释行(// /* * 及行内 // 之后)
 *   - i18n 文案参数:tt('key', '📺 我要开播') / t('key', {…}) 等函数参数内的 emoji
 *   - 评分星数据展示:'★'.repeat(n) / '★0'(评级渲染,非 UI 按钮图标)
 *   - 表情面板(用户输入表情选择,如 InputArea 的表情数组)
 *   - 代码示例/注释跨度内的 emoji(模板字符串与行/块注释跨度,由 scanSpans 单源判定;
 *     原"docs/营销页整文件豁免"已删除 —— 装饰性 emoji 不再豁免可见文案位)
 *
 * 用法:
 *   node scripts/check-no-emoji-icons.mjs --staged   (pre-commit, 新增违规则 exit 1)
 *   node scripts/check-no-emoji-icons.mjs             (全量扫描报告, 违规则 exit 1)
 *   node scripts/check-no-emoji-icons.mjs --worktree  (人工逃生舱: 判磁盘, 不作提交门禁)
 *
 * 判定面(AGENTS §0.4):全量档判 **HEAD blob**、`--staged` 判**索引 blob**、`--worktree` 仅人工逃生舱;
 * 清单与正文取自**同一个**被审面,取不到 ⇒ exit 2「未判定」(不冒红也不记绿),绝不回落另一个面。
 * 旧版扫的是磁盘全树(含未跟踪文件与并行会话的半编辑态) —— 提交门要判的是提交里的那一份,故改面。
 *
 * §22d:本文件既可 CLI 直跑,也可被镜像测试 import 取判据(`__test__`);模块顶层零副作用、零 exit。
 *
 * 跳过方法(紧急):HUSKY_SKIP_NO_EMOJI=1 git commit ...
 */
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isExcludedDirName } from './lib/exclude-dirs.mjs'
import { makeRegistrar } from './lib/selftest-registrant.mjs'
import { COLORS as C } from './lib/logger.mjs'
import { Undetermined, assertRepoRoot, listFaceFiles, selectFace } from './lib/face-reader.mjs'
import { addedLineNumbers, readSources } from './lib/face-scan.mjs'
import { scanSpans } from './lib/code-mask.mjs'
import { EMOJI_TEXT_STOCK } from './data/emoji-text-stock.mjs'

/**
 * ROOT 由脚本自身位置推导(AGENTS §15:共享工作区 cwd 不可靠,不得用 process.cwd() 定根)。
 * 旧写法 `process.cwd()` 在子目录 / `pnpm --filter` 里调用时会把"扫描了 0 个文件"读成通过。
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HELP_TEXT = `
check-no-emoji-icons.mjs — emoji 图标守门(UI 图标位置禁 emoji)

用法:
  node scripts/check-no-emoji-icons.mjs --staged   pre-commit 模式(新增违规则 exit 1)
  node scripts/check-no-emoji-icons.mjs             全量扫描(违规则 exit 1)
  node scripts/check-no-emoji-icons.mjs --worktree  人工逃生舱:判磁盘(不作提交门禁)
  node scripts/check-no-emoji-icons.mjs --help      显示本帮助

判定(BLOCKING):
  - icon: '🦄' 配置字段(AGENTS.md 点名的违规模式)
  - JSX 渲染级 emoji(<Text>▶</Text> / <span>✅</span> / {a ? '♥' : '♡'})
  - 整行裸 emoji(被拆行的 JSX 文本子节点)
  - 文本位 emoji(标题/段落/表格/徽章里的裸 emoji,棘轮档:全量只报数,新增拦)

加固维度(G-880 判据③,棘轮档 — 全量面只报数,--staged 拦本次新增):
  - .css  content: "🦄"(生成位=渲染位)
  - .json "icon": "🦄"(配置字段)
  - .svg  任意 emoji 字形(矢量图标文件里出现 emoji 字符)

豁免:
  - 注释行
  - i18n 参数(tt('k','📺 文案') / t('k', …))
  - 评分星('★'.repeat(n))
  - 表情面板(InputArea 表情数组的数据行)
  - 模板字符串/注释跨度内的 emoji(代码示例、markdown 导出、日志文本)
  - asset 行级注释(css /* */ 与续行、svg <!-- -->)
`

// 排除目录:共享 EXCLUDE_DIRS + 构建产物/测试
// 2026-09-15 补:.next-static / .next-e2e* 为 Next 构建产物目录(并行会话构建时生成),
/**
 * 扫描根目录:仅前端 UI 端(界面图标规范适用域)。
 * 排除:apps/api / apps/ai-service / apps/cli / sdks(后端数据、终端输出、服务端模板,
 * 无矢量图标库概念;landing.ts 为营销页 HTML 模板正文,豁免)。
 */
const UI_SCAN_ROOTS = [
  'apps/web',
  'apps/mobile-rn',
  'apps/miniapp-taro',
  'apps/extension',
  'apps/desktop',
  'packages/app',
  'packages/ui-react',
]

const SCAN_EXTS = ['.ts', '.tsx', '.js', '.jsx']

/**
 * 加固维度(G-880 判据③,2026-10-23 立):此前 emoji 只扫 .ts/.tsx/.js/.jsx,
 * .svg/.css/.json 整片在射程外 —— css 的 `content:"🦄"`(生成位=渲染位)、json 的
 * `"icon":"🦄"`(配置字段)、svg 里的 emoji 字形(字符当图标的最直接形态)全都看不见。
 * 接法 = **HEAD 存量棘轮**(§0.5/§12e):立项时现读精确判据存量为 0(6 处含 emoji 的
 * asset 行全是注释),但"量存量"与"门生效"之间并行会话仍可落入新违规,故全量档(HEAD)
 * 对 asset 维度**只报数不阻断**,`--staged` 档经 addedLineNumbers 天然只拦本次提交新增行。
 * 存量清零后升 blocking 由后续票决定 —— 判据本体在此。
 */
const ASSET_SCAN_EXTS = ['.svg', '.css', '.json']

// 渲染级 emoji 检测(显式 Unicode 区段,排除 © U+00A9 / ® U+00AE 等版权符号)
const EMOJI_RE =
  /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{25FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/u

/** 违规 1:icon: 'emoji' / icon: "emoji" / icon: `emoji`(配置数组字段) */
const ICON_FIELD_RE =
  /\bicon\s*:\s*['"`][\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{25FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/u

/**
 * 违规 2:渲染级 emoji 图标(JSX 渲染位)。
 * 覆盖:
 *   - JSX 标签直接渲染: <Text>▶</Text> / <span>✅</span>(标签后紧跟 emoji)
 *   - JSX 三元条件图标(花括号表达式): {liked ? '♥' : '♡'} / {showToken ? '🙈' : '👁'}
 *     (要求花括号包裹,避免误伤普通 JS 赋值 const x = a ? '✅' : '❌')
 * 不检测:模板字符串内 emoji(markdown 导出 / 日志文本,isExempt 中豁免)、
 *   对象属性值(text: '⏹' 等数据字段)、表格布尔标记(<td>{c.nullable ? '✓' : '—'}</td>)。
 */
const RENDER_EMOJI_RE =
  /<[a-zA-Z][^>]*>[\s]*[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{25FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{1F1E6}-\u{1F1FF}]|\{[^}]*?\?\s*['"`][\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{25FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/u

/**
 * 表情面板:文件名命中该式的,过去**整文件**豁免 ⇒ 同文件里把 emoji 摆在**按钮位**结构上看不见。
 * 实测站点(2026-09-29):`apps/miniapp-taro/src/components/InputArea.tsx` 的表情开关钮就是
 * `<Text …onClick={toggleEmoji}>😊</Text>` —— 面板数据合法(§4),按钮位违规,而旧豁免把两者一起放行,
 * 且 `--staged` / 全量两档都报绿。现豁免只认**数据行形状**,渲染位与 icon: 字段照判。
 */
const EMOJI_PICKER_FILE_RE = /InputArea\.(tsx|ts)$/

/**
 * 字符类只从上面那一份 EMOJI_RE 派生,不得再抄第四份 Unicode 区段表
 * (本文件原本已有三处按行为规格;两处算同一件事必漂移,见 AGENTS「两处算同一件事必漂移」条)。
 * 提取不到 ⇒ 本门对自己失明,当场大声退出 2,不静默降级成"什么都豁免不了"或"全放行"。
 *
 * 2026-10-23:检查从模块顶层移进 `main()` 的第一格 —— 顶层 `process.exit(2)` 会让**测试 import**
 * 这个模块时当场打死宿主(§22d 要防的正是这一型),而"判据起不来"与"有没有人 import"无关。
 * 派生失败时用空字符类兜住模块加载(空字符类在 JS 里合法,只是永不匹配),再由 `CHAR_CLASS_BROKEN`
 * 在 main 里如实折成 exit 2 —— 不静默、也不改判据。
 */
const CHAR_CLASS_ERROR =
  '❌ 无法从 EMOJI_RE 提取字符类(该区段表达式被改写过?)⇒ 面板数据判据无从成立,拒绝出具结论'
const EMOJI_CHAR_CLASS = /^\[(.*)\]$/u.exec(EMOJI_RE.source)?.[1] ?? ''
const CHAR_CLASS_BROKEN = EMOJI_CHAR_CLASS === ''
const QUOTE_CC = '[\'"`]'
/** 面板数组的一行一个元素:`'😀',` / `"😊",` / `` `👍` `` */
const PANEL_ELEMENT_RE = new RegExp(`^${QUOTE_CC}[${EMOJI_CHAR_CLASS}]+${QUOTE_CC},?$`, 'u')
/** 整行写成的数组字面量:`const EMOJI_LIST = ['😀','😁']` / `EMOJI_LIST: [...]`(声明关键字可有) */
const PANEL_ARRAY_RE = new RegExp(
  `^(?:const\\s+|let\\s+|var\\s+)?[\\w$]+\\s*[:=]\\s*\\[.*[${EMOJI_CHAR_CLASS}].*\\][,;]?$`,
  'u',
)

/**
 * 违规 3:整行就是一个裸 emoji(JSX 文本子节点被 prettier 拆到独立行)。
 * 立因:`RENDER_EMOJI_RE` 是**行内**判据(`<Tag>emoji`),而真实产出形态是
 * `<Text\n className=…\n>\n  😊\n</Text>` —— 开标签与 emoji 不同行,旧判据对它零命中,
 * 这就是上面那个按钮位能活到今天的第二个原因(第一个是整文件豁免)。
 * 假阳面已量过(HEAD 同面 6 命中:5 处真违规 + 1 处 `<kbd>` 键帽 ⌫ 由豁免 7 覆盖),无引号、无运算符
 * 的裸 emoji 行在 .ts/.tsx/.js/.jsx 里只能是 JSX 文本,不构成数据。
 */
const BARE_EMOJI_LINE_RE = new RegExp(`^[${EMOJI_CHAR_CLASS}]+$`, 'u')

/**
 * 加固维度判据(asset 文件)。字符类一律从 EMOJI_CHAR_CLASS 派生(单源,见上方登记),
 * 判据按扩展名分流、维度互不污染:json 只认 icon 字段、css 只认 content 生成声明、
 * svg 认任意 emoji 字形(矢量图标文件里出现 emoji 字符 = 拿字符当图标本体)。
 */
const JSON_ICON_FIELD_RE = new RegExp(`"icon"\\s*:\\s*['"\`][${EMOJI_CHAR_CLASS}]`, 'u')
const CSS_CONTENT_EMOJI_RE = new RegExp(`\\bcontent\\s*:[^;]*[${EMOJI_CHAR_CLASS}]`, 'iu')
const SVG_EMOJI_RE = new RegExp(`[${EMOJI_CHAR_CLASS}]`, 'u')
/** asset 行级注释豁免:css 块注释起/续行(`/*`、` * `)、js 式 `//`、svg 注释 `<!--`(实测 6 处存量全在这一族) */
const ASSET_COMMENT_RE = /^\s*(?:\/\/|\/\*|\*|<!--)/

/**
 * GATE_ID: TBD-emoji-text-copy(拟挂既有 emoji 门,暂不占号,待编号表分配)。
 * 文本位第二支(2026-11-05):普通字符串字面量里的**中文文案 + emoji**。
 * 立因:主席点名的射程是「源码里任何面向用户的中文字符串/JSX 文本节点」——
 *   JSX 文本节点已由 `text emoji (visible copy)` 覆盖,而 `return '✅ 会话执行完成'` /
 *   `{'Hi, 我是您的AI助手小方👋'}` 这类**字符串文案**两者都看不见。
 * 收窄(每一条都是实读存量后的判定,不是"怕误报"的空话):
 *   - 只认字面量里同时含 CJK 与 emoji(纯英文/符号串不判 —— 多为键名、日志码、示例);
 *   - 测试/夹具/故事/mock/生成物整文件不判(它们天然用 emoji 做断言样本);
 *   - i18n 参数由既有豁免 5 兜住(本支复用 isExempt,不另开第二套豁免);
 *   - 模板串(含插值)仍算"代码示例/导出文本"面,不在本支射程(如实登记为已知缺口)。
 */
const CJK_RE = /[\u4E00-\u9FFF]/
const NON_UI_STRING_FILE_RE =
  /(^|\/)(__tests__|__fixtures__|tests?|fixtures?|e2e|stories|mocks?)(\/|$)|\.(test|spec|stories?)\.(tsx?|jsx?)$|\.generated\.(tsx?|jsx?)$|\/\.tmp[-.]/

/** 文本位存量台账(逐条带理由;格式与判据见 judgeStockLedger,数据在 data/emoji-text-stock.mjs)。 */

// 评分星纯数据(非 JSX 渲染位):'★'.repeat(n) 生成字符串(如导出/纯逻辑),豁免。
//   注:JSX 渲染位 <Text>★ {rating}</Text> 仍由 RENDER_EMOJI_RE 捕获,不豁免。
/** 行级豁免判定 — 返回 true 表示该行不算违规 */
function isExempt(line, file) {
  const trimmed = line.trim()
  // 豁免 1:整行注释。JSX 注释只认 `{/*` 起手 —— 旧式写了 `\{`,于是**任何** JSX 表达式行
  // (`{selected && <Text>✓</Text>}` / `{r.success ? '✓' : '✗'}`)都被当成注释放过,
  // 这一支把本门对自己立项那一型的大部分站点整族隐身(2026-09-29 现读补)。
  if (/^\s*(\/\/|\/\*|\*|\/\*\*|\{\/\*)/.test(trimmed)) return true

  // 豁免 2:表情面板的**数据行**(仅面板文件、且该行就是数组元素/数组字面量)。
  // 刻意不是整文件豁免 —— 按钮位/渲染位即使在面板文件里也照样判(见 EMOJI_PICKER_FILE_RE 上方登记)。
  if (EMOJI_PICKER_FILE_RE.test(file)) {
    if (PANEL_ELEMENT_RE.test(trimmed) || PANEL_ARRAY_RE.test(trimmed)) return true
  }

  // 豁免 3:行内 // 注释之后出现的 emoji(说明性注释)
  const em = EMOJI_RE.exec(line)
  if (em && line.slice(0, em.index).includes('//')) return true

  // 豁免 4:模板字符串内的 emoji(markdown 导出 / 日志文本 / 内容文案,非 UI 渲染位)
  if (em) {
    // 检查 emoji 是否在反引号模板字符串内(统计行内反引号数量,奇数为在模板内)
    const backticks = (line.slice(0, em.index).match(/`/g) || []).length
    if (backticks % 2 === 1) return true
  }

  // 豁免 5:i18n 参数内的 emoji:tt('k', '📺') / t('k', ...) / useTt / getTranslations
  if (em) {
    const before = line.slice(0, em.index)
    if (/\b(?:tt|t|useTt|nt|getTranslations)\s*\(/.test(before)) {
      // 确认 emoji 在引号内(前面有未闭合的 ' 或 ")
      const quoteBefore = line.slice(0, em.index).split('').reverse().join('')
      const quoteMatch = quoteBefore.match(/['"`]/)
      if (quoteMatch) return true
    }
  }

  // 豁免 6:评分星纯数据('★'.repeat(n))与表格布尔标记(<td>{c.nullable ? '✓' : '—'}</td>)
  //   注意:★/☆/❤/♡ 若出现在 JSX 渲染位(如 <Text>★ {rating}</Text>、<Text>♡ {likes}</Text>)
  //   仍判违规——它们是 UI 图标位,须替换为图标库组件(web: lucide Star/Heart, Taro: star.svg/heart.svg)。
  if (em && /[★☆]/.test(em[0]) && /\.repeat\(/.test(line)) return true
  // 表格布尔标记(<td>{c.nullable ? '✓' : '—'}</td> 数据单元格)
  if (em && /[✓✗×✕—]/.test(em[0]) && /<t[dh]\b/.test(line)) return true

  // 豁免 7:键盘快捷键符号(⌘ ⇧ ⌥ ⌃ 等非 emoji 的 UI 指示符)
  if (em && /[⌘⇧⌥⌃⌫⌦]/.test(line)) return true

  // 豁免 8(2026-11-05 已删除):旧版按文件路径整片放行 `app/(main)/docs` 与 `(marketing)`,
  //   立因是"文档正文装饰性 emoji"与"<pre><code> 示例代码";前者与 A 类任务的方向相冲突
  //   (主席点名 docs 文案位 emoji 必须拦),后者由 judgeText 的**模板串/注释跨度**豁免精确覆盖。
  //   删整文件豁免后现读 docs 子树 0 命中(示例代码仍在模板串跨度内),误报评估见头注。

  return false
}

/**
 * 单行判定 —— 主循环与 `--self-test` **共用这一份**。
 * 本仓记过多次的失效型就是"判据有一份、自检另写一份",于是自检恒绿而门是瞎的。
 */
function judgeLine(line, lineNumber, file) {
  if (isExempt(line, file)) return null

  const im = ICON_FIELD_RE.exec(line)
  if (im) {
    return {
      line: lineNumber,
      col: im.index + 1,
      label: 'icon field emoji',
      snippet: line.trim().slice(0, 140),
    }
  }

  const rm = RENDER_EMOJI_RE.exec(line)
  if (rm) {
    return {
      line: lineNumber,
      col: rm.index + 1,
      label: 'render emoji icon',
      snippet: line.trim().slice(0, 140),
    }
  }

  // 违规 3:整行一个裸 emoji = 被拆成独立行的 JSX 文本子节点(前两条行内判据都看不见它)
  const bare = BARE_EMOJI_LINE_RE.exec(line.trim())
  if (bare) {
    return {
      line: lineNumber,
      col: line.length - line.trimStart().length + 1,
      label: 'bare emoji JSX child',
      snippet: line.trim().slice(0, 140),
    }
  }

  return null
}

/**
 * 加固维度单行判定(asset 文件)—— 与 judgeLine 同构:主循环与 `--self-test` 共用这一份。
 * 分流按扩展名;注释行豁免;非 asset 扩展名返回 null(代码维度请走 judgeLine)。
 */
function judgeAssetLine(rel, line, lineNumber) {
  const trimmed = line.trim()
  if (ASSET_COMMENT_RE.test(trimmed)) return null
  if (rel.endsWith('.json')) {
    const m = JSON_ICON_FIELD_RE.exec(line)
    if (m)
      return {
        line: lineNumber,
        col: m.index + 1,
        label: 'json icon field emoji',
        snippet: trimmed.slice(0, 140),
      }
    return null
  }
  if (rel.endsWith('.css')) {
    const m = CSS_CONTENT_EMOJI_RE.exec(line)
    if (m)
      return {
        line: lineNumber,
        col: m.index + 1,
        label: 'css content emoji icon',
        snippet: trimmed.slice(0, 140),
      }
    return null
  }
  if (rel.endsWith('.svg')) {
    const m = SVG_EMOJI_RE.exec(line)
    if (m)
      return {
        line: lineNumber,
        col: m.index + 1,
        label: 'svg emoji glyph',
        snippet: trimmed.slice(0, 140),
      }
    return null
  }
  return null
}

/**
 * `--self-test`:成对正反例。每条"豁免"都必须配一条"同一位置的另一种写法仍判违规",
 * 否则自检只能证明标记存在,不能证明它没被顺手放宽(本仓把这一型记作"恒绿的断言比没有断言更糟")。
 */
function runSelfTest() {
  const PANEL = 'apps/miniapp-taro/src/components/InputArea.tsx'
  const OTHER = 'apps/web/src/components/demo.tsx'
  // 用例登记走共用出口(scripts/lib/selftest-registrant.mjs):thunk 在消费循环里**必被调用**,
  // 值形态即算即得 —— 结构上封死"登记侧写 !!ok 而用例传箭头函数 ⇒ 恒真"的老洞(守门 41 同型)。
  // 第三参 detail 与旧 extra 同位:失败时进 got,成功时不打印。
  const { t, report } = makeRegistrar()

  // ① 面板**数据行**仍然豁免(收窄后不能把合法内容文案判红)
  t('面板文件里的数组元素行豁免', isExempt("      '😀',", PANEL))
  t('面板文件里的整行数组字面量豁免', isExempt("const EMOJI_LIST = ['😀','😁','😊']", PANEL))
  // ② 面板文件里的**渲染位**必须判违规(旧版整文件豁免吃掉的就是这两型)
  t('面板文件里的行内渲染位仍判违规', judgeLine('<Text className="x">😊</Text>', 1, PANEL) !== null)
  // 表达式行(`{…}` 起手)过去被"注释豁免"整族吃掉 —— 这两条就是那 26 处隐身的现场形态
  t(
    '{cond && <Text>✓</Text>} 必须判违规(旧豁免把它当注释)',
    judgeLine('{selected && <Text className="text-xs text-primary">✓</Text>}', 353, OTHER)
      ?.label === 'render emoji icon',
  )
  t(
    "{a ? '✓' : '✗'} 必须判违规",
    judgeLine("{r.success ? '✓' : '✗'}", 1393, OTHER)?.label === 'render emoji icon',
  )
  t(
    '面板文件里的裸 emoji 行(真实现场形态)判违规',
    judgeLine('              😊', 861, PANEL)?.label === 'bare emoji JSX child',
  )
  t(
    '面板文件里的 icon: 字段仍判违规',
    judgeLine("  icon: '🦄',", 1, PANEL)?.label === 'icon field emoji',
  )
  // ③ 数据形状豁免**不外溢**到非面板文件(否则"任何 emoji 数组都算数据"就是新盲区)
  t('非面板文件的数组元素行不豁免', !isExempt("      '😀',", OTHER))
  // ④ 既有豁免族逐一守住(证明本次改动没把它们一起削掉)
  t('注释行豁免', isExempt('// 这里曾有 😊', OTHER))
  t("评分星 '★'.repeat 豁免", isExempt("  return '★'.repeat(n)", OTHER))
  t('表格布尔标记豁免', isExempt("<td>{c.nullable ? '✓' : '—'}</td>", OTHER))
  t('i18n 参数豁免', isExempt("tt('live.start', '📺 我要开播')", OTHER))
  t('键盘键帽(⌫)豁免', isExempt('⌫', OTHER))
  // ⑤ 派生字符类必须与 EMOJI_RE 同结论(单份实现的等价性证明,不是"看着像")
  const derived = new RegExp(`[${EMOJI_CHAR_CLASS}]`, 'u')
  const probes = ['😀', '😊', '★', '✓', '⭐', '⌫', 'A', '©', '®', '中', ' ', '‍']
  t(
    '派生字符类与 EMOJI_RE 逐码位同结论',
    probes.every((c) => EMOJI_RE.test(c) === derived.test(c)),
    probes.filter((c) => EMOJI_RE.test(c) !== derived.test(c)).join(' '),
  )
  // ⑥ 判据有牙的反向证明:把裸行判据喂给一个**不是**整行 emoji 的形态,不得命中
  t(
    '带引号的裸数据形态不被违规 3 命中',
    judgeLine("  '😊',", 1, OTHER)?.label !== 'bare emoji JSX child',
  )
  t('普通赋值行不被违规 3 命中', judgeLine('const x = a ? 1 : 2', 1, OTHER) === null)
  // ⑦ 加固维度(G-880 判据③,asset):每条正例配同位反向对照,且证明分流互不污染
  t(
    'css content 生成位 emoji 判违规',
    judgeAssetLine('a.css', '  content: "🦄";', 3)?.label === 'css content emoji icon',
  )
  t(
    'css 块注释续行里的 emoji 豁免(实测 6 处存量全在这一族)',
    judgeAssetLine('a.css', ' * ⚠️ 说明 😊', 77) === null,
  )
  t(
    'json icon 字段 emoji 判违规',
    judgeAssetLine('a.json', '  "icon": "🦄",', 12)?.label === 'json icon field emoji',
  )
  t(
    'json 文案字段不判违规(非图标位)',
    judgeAssetLine('a.json', '  "label": "🎉 活动",', 13) === null,
  )
  t(
    'svg emoji 字形判违规',
    judgeAssetLine('a.svg', '<text>😊</text>', 4)?.label === 'svg emoji glyph',
  )
  t('svg 注释行豁免', judgeAssetLine('a.svg', '<!-- 😊 占位说明 -->', 2) === null)
  t(
    'asset 候选收 .css/.svg/.json',
    isScanCandidate('apps/web/src/a.css') &&
      isScanCandidate('packages/ui-react/icon.svg') &&
      isScanCandidate('apps/web/src/cfg.json'),
  )
  t('后端 asset 仍不收(射程锁)', !isScanCandidate('apps/api/src/a.css'))
  t(
    '分流互不污染:css 文件不吃代码维 icon 判据',
    judgeText('apps/web/src/a.css', "icon: '🦄'").length === 0,
  )
  t(
    '分流互不污染:ts 文件不吃 css 维 content 判据',
    judgeText(OTHER, '  content: "🦄";').length === 0,
  )
  t(
    'asset 判据与 EMOJI_RE 同码位集(派生单源)',
    ['🦄', '😊', 'A', '©', '中'].every((c) => SVG_EMOJI_RE.test(c) === EMOJI_RE.test(c)),
  )

  // ⑧ 射程扩到文本位(2026-11-05):docs 整文件豁免已删,可见文案位必须拦,代码示例仍豁免
  const DOCS = 'apps/web/app/(main)/docs/multilingual/page.tsx'
  t(
    'docs 标题位 emoji 判违规(整文件豁免已删)',
    judgeText(DOCS, '<h1 className="text-2xl">🌍 多语言支持</h1>').some(
      (f) => f.label === 'render emoji icon',
    ),
  )
  t(
    '段落中段 emoji 判违规(旧版行内判据的盲区)',
    judgeText(DOCS, '<p className="text-sm">支持 🌍 多语言与本地化部署</p>').some(
      (f) => f.label === 'text emoji (visible copy)' && f.ratchet === true,
    ),
  )
  t(
    '徽章位 emoji 判违规',
    judgeText(DOCS, '<span className="rounded bg-green-100">✅ 已支持</span>').some(
      (f) => f.label === 'render emoji icon',
    ),
  )
  t('表格单元格 emoji 判违规', judgeText(DOCS, '<td className="px-3">🟡 处理中</td>').length > 0)
  t(
    '拆行后的裸 emoji 判违规',
    judgeText(DOCS, '        ✓').some((f) => f.label === 'bare emoji JSX child'),
  )
  {
    const tpl = ['const tpl = `', "  icon: '📄',", '  这里演示 📁', '`', 'const after = 1'].join(
      '\n',
    )
    t(
      '跨行模板串里的代码示例 emoji 豁免(旧版单行反引号奇偶会误报)',
      judgeText(DOCS, tpl).length === 0,
    )
  }
  t('注释里的 emoji 仍豁免', judgeText(DOCS, '// TODO 支持 🌍').length === 0)
  t(
    'i18n 参数字符串里的 emoji 仍豁免',
    judgeText(DOCS, "const s = t('docs.title', { icon: '📁' })").length === 0,
  )
  t(
    '文本位维度不外溢到非文案行(数据数组仍豁免)',
    judgeText(OTHER, "const rows = ['✅ ok', '❌ fail']").length === 0,
  )
  // ⑨ 字符串文案第二支 + 台账(2026-11-05):中文串里 emoji 必拦,测试/生成物不拦
  t(
    '中文字符串文案里的 emoji 判违规(旧版整族隐身)',
    judgeText(OTHER, "return '✅ 会话执行完成'").some(
      (f) => f.label === 'string emoji (user copy)',
    ),
  )
  t(
    'JSX 表达式里的中文串 emoji 判违规',
    judgeText(OTHER, "<Text>{'Hi, 我是您的AI助手小方👋'}</Text>").some(
      (f) => f.label === 'string emoji (user copy)',
    ),
  )
  t('纯英文/符号串含 emoji 不判(键名/示例面)', judgeText(OTHER, "type T = 'ok ✅'").length === 0)
  t(
    '测试夹具文件里的 emoji 字符串不判(合法用途)',
    judgeText('apps/web/src/__tests__/x.test.tsx', "return '✅ 断言样例'").length === 0 &&
      judgeText('apps/web/src/a.generated.ts', "const s = '✅ 生成提示'").length === 0,
  )
  t(
    '台账判据:存量命中未落账 / 理由不足 10 字 / 残留已消失位置 三种都点名',
    judgeStockLedger({
      ledger: [
        { file: 'a.ts', line: 1, label: 'text emoji (visible copy)', class: 'legit', reason: '短' },
        {
          file: 'c.ts',
          line: 3,
          label: 'text emoji (visible copy)',
          class: 'violation',
          reason: '这一处已不存在但账还在',
        },
      ],
      hits: [
        { file: 'a.ts', line: 1, label: 'text emoji (visible copy)' },
        { file: 'b.ts', line: 2, label: 'text emoji (visible copy)' },
      ],
    }).problems.length === 3,
  )
  t(
    '台账判据:逐条落账 + 理由 ≥10 字 ⇒ 零问题',
    judgeStockLedger({
      ledger: [
        {
          file: 'a.ts',
          line: 1,
          label: 'text emoji (visible copy)',
          class: 'violation',
          reason: '真实文案位,待换图标',
        },
      ],
      hits: [{ file: 'a.ts', line: 1, label: 'text emoji (visible copy)' }],
    }).problems.length === 0,
  )

  const r = report()
  for (const c of r.cases) {
    console.log(
      `${c.pass ? '  ✅' : '  ❌'} ${c.name}${!c.pass && c.got && c.got !== 'false' ? ` — ${c.got}` : ''}`,
    )
  }
  console.log(`自检 ${r.pass} 通过 / ${r.fail} 失败(共 ${r.cases.length} 条)`)
  return r.fail === 0 ? 0 : 1
}

/**
 * 扫描候选:只看前端 UI 端(UI_SCAN_ROOTS)下的 .ts/.tsx/.js/.jsx,且路径段不含构建产物。
 * 与旧版磁盘 walk 的目录剪枝等价(2026-09-15 那条 .next* 教训原样保留),区别只在
 * **清单来源**:旧版 walk 磁盘(含未跟踪文件与并行会话的半编辑态),现在来自被审面。
 */
function isScanCandidate(rel) {
  // 射程锁:非 UI 扫描根直接不收。生产路径里 pathspec 已保证前缀(此判据是冗余防线),
  // 但导出口必须自洽 —— 镜像测试直判本函数,"后端不在射程"不能只靠调用方记得传 pathspec。
  if (!UI_SCAN_ROOTS.some((r) => rel.startsWith(r + '/'))) return false
  const parts = rel.split('/')
  if (parts.some((p) => isExcludedDirName(p) || p.startsWith('.next'))) return false
  const base = parts[parts.length - 1] ?? ''
  return SCAN_EXTS.some((e) => base.endsWith(e)) || ASSET_SCAN_EXTS.some((e) => base.endsWith(e))
}

/**
 * 单文件判定 —— 判据仍只有 `judgeLine`(代码维)/ `judgeAssetLine`(asset 维)各一份,
 * 主循环与 `--self-test` 共用。按扩展名分流,维度互不污染。
 * `allowedLines` 为 null 表示不限行(全量/HEAD 档);`--staged` 档只判本次新增行。
 *
 * 2026-11-05 扩射程:
 *   - 代码维命中若整行 emoji 全部落在**模板串/注释跨度**内 ⇒ 是代码示例或说明文字,丢弃
 *     (旧版只做单行反引号奇偶,跨行模板(如 docs 的 <CodeBlock code={`…`}> )会漏豁免);
 *   - 文本位维度:跨度**外**的裸 emoji(JSX 文本节点)逐处登记,标 `ratchet: true`。
 *     该维度只在 `--staged` 档阻塞新增,(全量/HEAD)由 analyze 计入存量只报数。
 */
function judgeText(rel, text, allowedLines = null) {
  const asset = ASSET_SCAN_EXTS.some((e) => rel.endsWith(e))
  const findings = []
  const spans = asset ? null : emojiSpans(text)
  const lines = text.split('\n')
  const starts = []
  let offset = 0
  for (const line of lines) {
    starts.push(offset)
    offset += line.length + 1
  }
  lines.forEach((line, idx) => {
    const lineNumber = idx + 1
    if (allowedLines && !allowedLines.has(lineNumber)) return
    // 判定只有一份实现(judgeLine / judgeAssetLine 按扩展名分流)—— 主循环与自检共用,
    // 避免"自检绿而门瞎"那一型
    const f = asset ? judgeAssetLine(rel, line, lineNumber) : judgeLine(line, lineNumber, rel)
    if (!f) return
    // 整行 emoji 都在模板串/注释跨度里 ⇒ 代码示例/说明文字,不是渲染位
    if (spans && lineEmojiAllSpanned(line, starts[idx], spans.code)) return
    findings.push(f)
  })
  // 文本位维度(棘轮):只在代码维判定后补漏,同行已有命中不重复登记
  if (spans) {
    const seenLines = new Set(findings.map((f) => f.line))
    for (const hit of rawTextEmoji(text, spans.all, starts)) {
      const lineNumber = hit.line
      if (seenLines.has(lineNumber)) continue
      if (allowedLines && !allowedLines.has(lineNumber)) continue
      const line = lines[lineNumber - 1] ?? ''
      if (isExempt(line, rel)) continue
      findings.push({
        line: lineNumber,
        col: hit.col,
        label: 'text emoji (visible copy)',
        snippet: line.trim().slice(0, 140),
        ratchet: true,
      })
      seenLines.add(lineNumber)
    }
    // 第二支:中文文案字符串字面量(见 CJK_RE 上方登记)。测试/生成物整文件不判。
    if (!NON_UI_STRING_FILE_RE.test(rel)) {
      for (const hit of stringEmojiHits(spans.strings, starts)) {
        const lineNumber = hit.line
        if (seenLines.has(lineNumber)) continue
        if (allowedLines && !allowedLines.has(lineNumber)) continue
        const line = lines[lineNumber - 1] ?? ''
        if (isExempt(line, rel)) continue
        findings.push({
          line: lineNumber,
          col: hit.col,
          label: 'string emoji (user copy)',
          snippet: line.trim().slice(0, 140),
          ratchet: true,
        })
        seenLines.add(lineNumber)
      }
    }
  }
  return findings
}

/** emoji 相关词法跨度(单源 = code-mask.scanSpans,不另造第二套扫描器)。 */
function emojiSpans(text) {
  if (!EMOJI_RE.test(text)) return null
  const spans = scanSpans(text)
  return {
    // 代码维豁免:模板串 + 注释
    code: spans.filter(
      (s) => s.kind === 'line' || s.kind === 'block' || (s.kind === 'string' && s.isTemplate),
    ),
    // 文本位维度豁免:任何字面量/注释都不算"可见文案"
    all: spans,
    // 第二支只看普通字符串字面量(模板串仍按代码示例面豁免)
    strings: spans.filter((s) => s.kind === 'string' && !s.isTemplate),
  }
}

/** 绝对偏移 → 行号(行起点已预计算,二分;与 rawTextEmoji 同一算法)。 */
function offsetToLine(idx, starts) {
  let lo = 0
  let hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= idx) lo = mid
    else hi = mid - 1
  }
  return lo + 1
}

/** 字符串字面量内的「中文 + emoji」命中(同一字面量必须两者都有)。 */
function stringEmojiHits(stringSpans, starts) {
  const out = []
  for (const s of stringSpans) {
    const body = s.body ?? ''
    if (!CJK_RE.test(body)) continue
    const m = new RegExp(EMOJI_RE.source, 'u').exec(body)
    if (!m) continue
    const abs = (s.bodyStart ?? s.start) + m.index
    const line = offsetToLine(abs, starts)
    out.push({ line, col: abs - starts[line - 1] + 1, ch: m[0] })
  }
  return out
}

function insideSpan(spans, idx) {
  for (const s of spans) if (idx > s.start && idx < s.end) return true
  return false
}

/** 该行所有 emoji 是否都落在给定跨度内(空行/无 emoji 返回 false)。 */
function lineEmojiAllSpanned(line, absStart, spans) {
  const matches = [...line.matchAll(new RegExp(EMOJI_RE.source, 'gu'))]
  if (matches.length === 0 || spans.length === 0) return false
  return matches.every((m) => insideSpan(spans, absStart + m.index))
}

/** 跨度外裸 emoji 扫描:绝对偏移 → 行/列(行起点预计算,避免逐命中切全文)。 */
function rawTextEmoji(text, spans, starts) {
  const out = []
  const matches = [...text.matchAll(new RegExp(EMOJI_RE.source, 'gu'))]
  for (const m of matches) {
    if (insideSpan(spans, m.index)) continue
    let lo = 0
    let hi = starts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (starts[mid] <= m.index) lo = mid
      else hi = mid - 1
    }
    out.push({ line: lo + 1, col: m.index - starts[lo] + 1, ch: m[0] })
  }
  return out
}

/** 台账键:文件 + 行 + 判据标签(不带 col —— 同行缩进调整不该让台账失效)。 */
function ledgerKey(h) {
  return `${h.file}:${h.line}:${h.label}`
}

/**
 * 文本位存量台账判据(纯函数)。
 * 规则:每条必须有 `class`(violation|legit)与 ≥10 字理由;存量命中必须在台账里逐条落账;
 * 台账不得残留已消失的位置(否则台账与现读两套事实,正是它要防的漂移)。
 * @returns {{problems: string[]}}
 */
export function judgeStockLedger({ ledger, hits }) {
  const problems = []
  const rows = new Map()
  for (const e of ledger) {
    const key = ledgerKey(e)
    if (typeof e?.reason !== 'string' || e.reason.trim().length < 10)
      problems.push(`台账理由不足 10 字:${key}`)
    if (!['violation', 'legit'].includes(e?.class))
      problems.push(`台账缺 class(violation|legit):${key}`)
    if (rows.has(key)) problems.push(`台账同位置重复登记:${key}`)
    else rows.set(key, e)
  }
  const hitKeys = new Set(hits.map(ledgerKey))
  for (const key of hitKeys) if (!rows.has(key)) problems.push(`存量未落账:${key}`)
  for (const key of rows.keys())
    if (!hitKeys.has(key)) problems.push(`台账残留(该位置已无命中):${key}`)
  return { problems }
}

/** 台账本体是随源码入库的模块(§22d:门内零磁盘读;台账与判据同版本,回滚一笔带走)。 */
export function loadStockLedger() {
  return EMOJI_TEXT_STOCK
}

/**
 * 取样 + 判定。清单与正文取自**同一个**被审面(AGENTS §0.4):取不到 ⇒ `Undetermined`
 * (调用方折成 exit 2),绝不回落另一个面 —— 混面会让报告说的和提交里的不是同一份代码。
 */
function analyze({ root = ROOT, face = 'head' } = {}) {
  const listed = listFaceFiles(root, face, { paths: UI_SCAN_ROOTS }).filter(isScanCandidate)
  if (listed.length === 0) {
    throw new Undetermined(
      `被审面 ${face} 在 ${UI_SCAN_ROOTS.length} 个 UI 扫描根下枚举到 0 个 .ts/.tsx/.js/.jsx/.svg/.css/.json 文件 ⇒ 无法判定(不冒红也不记绿)`,
    )
  }
  // --staged 档只判本次新增行(diff 解析只有 face-scan 一份实现,本文件不再自带第二份)
  const added = face === 'staged' ? addedLineNumbers(root) : null
  const targets = added ? listed.filter((rel) => added.has(rel)) : listed
  if (targets.length === 0) {
    return {
      face,
      scanned: 0,
      skippedMissing: [],
      totalViolations: 0,
      fileReports: [],
      assetStock: 0,
      assetReports: [],
      textStock: 0,
      textReports: [],
      empty: true,
    }
  }
  const { texts, skippedMissing } = readSources(root, face, targets)
  const staged = face === 'staged'
  let totalViolations = 0
  const fileReports = []
  let assetStock = 0
  const assetReports = []
  let textStock = 0
  const textReports = []
  for (const rel of targets) {
    // 只有 worktree 档会缺正文(并发席正删着),已计入 skippedMissing;判空串等于假绿
    if (!texts.has(rel)) continue
    const findings = judgeText(rel, texts.get(rel), staged ? added.get(rel) : null)
    if (findings.length === 0) continue
    // 棘轮(§0.5/§12e):asset 加固维度与文本位维度在**非 staged 档**(全量 HEAD / worktree)
    // 只报数不阻断;staged 档 judgeText 已按新增行过滤,命中必是"本次提交带进来的新增"⇒ 照拦。
    const blocking = staged ? findings : findings.filter((f) => !f.ratchet)
    const ratchet = staged ? [] : findings.filter((f) => f.ratchet)
    if (ratchet.length > 0) {
      textStock += ratchet.length
      textReports.push({ file: rel, findings: ratchet })
    }
    if (blocking.length === 0) continue
    if (!staged && ASSET_SCAN_EXTS.some((e) => rel.endsWith(e))) {
      assetStock += blocking.length
      assetReports.push({ file: rel, findings: blocking })
      continue
    }
    totalViolations += blocking.length
    fileReports.push({ file: rel, findings: blocking })
  }
  return {
    face,
    scanned: targets.length,
    skippedMissing,
    totalViolations,
    fileReports,
    assetStock,
    assetReports,
    textStock,
    textReports,
    empty: false,
  }
}

function printBanner(face) {
  const mode = face === 'staged' ? 'staged (新增违规阻塞 commit)' : '全量 (违规则 exit 1)'
  console.log(`${C.cyan}${C.bold}[emoji 图标守门] 扫描 UI 图标位 emoji 违规...${C.reset}`)
  console.log(
    `${C.dim}规则: AGENTS.md 第 4 节 — UI 图标统一图标库(web: lucide-react / RN: lucide-react-native / Taro: SVG <Image>),禁 emoji 充当图标${C.reset}`,
  )
  console.log(`${C.dim}模式: ${mode}${C.reset}`)
  console.log('')
}

/** 报告版式与旧版逐字一致(扫描结果 / 扫描文件 / 违规数 + 修复方法 6 条),只把 exit 换成返回值。 */
function printReport(a) {
  console.log(`${C.bold}扫描结果:${C.reset}`)
  console.log(`  扫描文件: ${a.scanned} 个`)
  if (a.skippedMissing.length > 0) {
    console.log(
      `  读不到而跳过: ${a.skippedMissing.length} 个(并行会话在扫描期间增删所致,不影响判定;非 0 时如实打印而非静默)`,
    )
  }
  console.log(`  违规数:   ${a.totalViolations} 处 (BLOCKING)`)
  if (a.assetStock > 0) {
    console.log(`  加固维度存量: ${a.assetStock} 处 (.svg/.css/.json — 棘轮档,全量面只报数不阻断)`)
  }
  if (a.textStock > 0) {
    console.log(
      `  文本位存量:   ${a.textStock} 处 (标题/段落/表格/徽章的裸 emoji — 棘轮档,只拦新增)`,
    )
  }
  console.log('')

  if (a.textReports.length > 0) {
    console.log(
      `${C.yellow}${C.bold}🔎 文本位 emoji 存量 ${a.textStock} 处 — 只拦本次提交新增(--staged),存量清零后由后续票升 blocking${C.reset}`,
    )
    for (const { file, findings } of a.textReports) {
      console.log(`${C.yellow}${file}${C.reset}`)
      for (const f of findings) {
        console.log(
          `  ${C.dim}行 ${f.line}:${f.col}${C.reset} ${C.yellow}[${f.label}]${C.reset} ${f.snippet}`,
        )
      }
    }
    console.log('')
  }

  if (a.assetReports.length > 0) {
    console.log(
      `${C.yellow}${C.bold}🔎 加固维度(asset emoji 图标位)命中 ${a.assetStock} 处 — 只拦本次提交新增(--staged),存量清零后由后续票升 blocking${C.reset}`,
    )
    for (const { file, findings } of a.assetReports) {
      console.log(`${C.yellow}${file}${C.reset}`)
      for (const f of findings) {
        console.log(
          `  ${C.dim}行 ${f.line}:${f.col}${C.reset} ${C.yellow}[${f.label}]${C.reset} ${f.snippet}`,
        )
      }
    }
    console.log('')
  }

  if (a.totalViolations === 0) {
    console.log(`${C.green}${C.bold}✅ emoji 图标守门通过${C.reset}`)
    return 0
  }

  console.log(`${C.red}${C.bold}❌ 发现 ${a.totalViolations} 处违规:${C.reset}`)
  console.log('')
  for (const { file, findings } of a.fileReports) {
    console.log(`${C.red}${file}${C.reset}`)
    for (const f of findings) {
      console.log(
        `  ${C.dim}行 ${f.line}:${f.col}${C.reset} ${C.red}[${f.label}]${C.reset} ${f.snippet}`,
      )
    }
    console.log('')
  }
  console.log(`${C.dim}修复方法:${C.reset}`)
  console.log(
    `  1. web 端:lucide-react 组件(import { X } from 'lucide-react' → <X className="h-4 w-4" />)`,
  )
  console.log(`  2. RN 端:lucide-react-native 组件(<X size={16} color={'#6b7280'} />)`)
  console.log(
    `  3. Taro 端:static/images/icons/*.svg + <Image src="/static/images/icons/xxx.svg" />`,
  )
  console.log(`  4. 配置数组 icon: 'emoji' → icon: LucideIcon 组件引用`)
  console.log(`  5. 动态切换图标用三元组件: {playing ? <Pause /> : <Play />}`)
  console.log(`  6. 豁免范围:注释 / i18n 文案参数 / 评分星 / 表情面板 / 代码示例与注释跨度(模板串)`)
  console.log('')

  if (a.face === 'staged') {
    console.log(`${C.red}${C.bold}❌ emoji 图标守门失败 — 提交已阻止${C.reset}`)
    console.log(`${C.dim}跳过方法:HUSKY_SKIP_NO_EMOJI=1 git commit ...${C.reset}`)
  }
  return 1
}

/** CLI 主流程。**返回退出码**而不是 process.exit —— 测试与自检要能拿到结论而不打死宿主。 */
export async function main(argv = process.argv.slice(2)) {
  if (process.env.HUSKY_SKIP_NO_EMOJI === '1') {
    console.log('⏭  emoji 图标守门(HUSKY_SKIP_NO_EMOJI=1, 跳过)')
    return 0
  }
  if (argv.includes('--help')) {
    console.log(HELP_TEXT)
    return 0
  }
  // 判据起不来 ⇒ 大声 exit 2(不静默降级成"全放行",也不冒红成"你违规")
  if (CHAR_CLASS_BROKEN) {
    console.error(CHAR_CLASS_ERROR)
    return 2
  }
  if (argv.includes('--self-test')) return runSelfTest()

  const picked = faceFromArgvOf(argv, { def: 'head' })
  if (picked.error) {
    console.error(`❌ ${picked.error}`)
    return 2
  }
  const { face } = picked
  try {
    assertRepoRoot(ROOT, 'emoji 图标守门')
  } catch (e) {
    console.error(`❌ 无法判定:${e?.message ?? e}`)
    return 2
  }

  printBanner(face)
  let result
  try {
    result = analyze({ root: ROOT, face })
  } catch (e) {
    console.error(`❌ 无法判定:${e?.message ?? e}`)
    return 2
  }
  if (result.empty) {
    console.log(`${C.green}✅ 暂存区无 .ts/.tsx/.js/.jsx/.svg/.css/.json 变更,跳过${C.reset}`)
    return 0
  }
  // 文本位存量台账对账(全量面;--staged 只看新增行,不对存量台账施加恒红)。
  // 台账不一致 = 存量与账两套事实;新增仍由 ratchet 拦截,故此处**只报不改退出码**
  // (存量清零属后续票;把它立刻升 blocking 会在并行席改动存量处恒红,§12e)。
  if (face !== 'staged' && result.textReports.length > 0) {
    let ledger
    try {
      ledger = loadStockLedger(ROOT)
    } catch (e) {
      console.error(`❌ 无法判定:${e?.message ?? e}`)
      return 2
    }
    const hits = result.textReports.flatMap(({ file, findings }) =>
      findings.map((f) => ({ file, line: f.line, label: f.label })),
    )
    const { problems } = judgeStockLedger({ ledger, hits })
    if (problems.length === 0)
      console.log(`${C.green}✅ 文本位存量台账:${hits.length} 处逐条对账通过${C.reset}`)
    else {
      console.log(`${C.yellow}${C.bold}❌ 文本位存量台账不一致(${problems.length} 项):${C.reset}`)
      for (const p of problems) console.log(`  - ${p}`)
    }
  }
  return printReport(result)
}

// §22d:模块加载不得触发主流程(镜像测试 import 判据就是这个姿势)。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    })
}

export const __test__ = {
  isExempt,
  judgeLine,
  judgeAssetLine,
  judgeText,
  isScanCandidate,
  analyze,
  runSelfTest,
  main,
  EMOJI_RE,
  ICON_FIELD_RE,
  RENDER_EMOJI_RE,
  BARE_EMOJI_LINE_RE,
  JSON_ICON_FIELD_RE,
  CSS_CONTENT_EMOJI_RE,
  SVG_EMOJI_RE,
  ASSET_COMMENT_RE,
  PANEL_ELEMENT_RE,
  PANEL_ARRAY_RE,
  EMOJI_PICKER_FILE_RE,
  EMOJI_CHAR_CLASS,
  CHAR_CLASS_BROKEN,
  judgeStockLedger,
  loadStockLedger,
  UI_SCAN_ROOTS,
  SCAN_EXTS,
  ASSET_SCAN_EXTS,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
