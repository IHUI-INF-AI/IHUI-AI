// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 容器底色分层守门(blocking)。
 *
 * 背景(2026-12-09 用户报「各个区域容器背景色跟页底色冲突且不一致,内部很多容器应该是透明的」):
 * RN 页面底色来自导航器 sceneStyle = surface.bg,但端内 245 处容器自己又刷 surface.light
 * (浅色 #FFFFFF / 深色 #262626),而 surface.card 是 #FFFFFF / #1A1A1A —— 于是同一页里
 * 一半容器"浮起"(比页底亮)、一半"下沉"(比页底暗),深色下 surface.light 与页底 #242424
 * 只差 2 阶,卡片直接融进背景。根因是 surface.light 被当容器底用:它是「品牌底上的对比白字」
 * 档,不是容器档。
 *
 * 四层契约(唯一写法,改档只能改 tokens.css → sync-rn-tokens.mjs 派生):
 *   L0 页面底   = surface.bg(导航器已画,页面根容器只允许这一个)
 *   L1 区域容器 = 不画底(透明,靠页底);要分组用间距/标题,不堆色块
 *   L2 卡片/面板/弹层/表单块 = surface.card
 *   L3 卡片内次级条/输入框 = surface.inputBg;小块标签/头像底 = surface.muted
 *
 * 判据:
 *   R1(blocking)`backgroundColor: *.surface.light` —— 硬编码浅色容器,两态恒亮,
 *      深色下融进页底。确属控件(开关滑块/分段抬起滑块/页头高光线)才可用行内
 *      `surface-light-exempt: <原因>` 豁免,作用域 = 所在 style 块。
 *      悬浮控件不在 R1 射程内:`position: 'absolute'` 的块是压在图片/地图/画布上的浮层,
 *      本来就该在两态都读得出(不是"页面里的一块区域"),用页底色反而会糊进底图。
 *   R2(blocking)`backgroundColor: *.surface.bg` 落在 card/panel/box/sheet 等卡片键上 ——
 *      与页底同色 = 卡片不可见。存量已归零(2026-12-10),升 blocking 防回潮。
 *   R3(blocking)页面级根容器(`flex: 1` + root 型键)底色只许 `surface.bg` / `transparent` /
 *      不写底色(由导航器 sceneStyle 铺)。整页刷成 card/muted 会让"整屏变成一张卡"。
 *      全屏黑底(视频播放 / 扫码 / 图片标注,gray.black / surface.dark)与遮罩层 overlay.*
 *      直接放行;页底取自局部变量时行内写 `page-bg-exempt: <原因>` 豁免。
 *   R4(blocking)大块区域容器(region 型键 + padding + 圆角 + 无固定高度)禁 `surface.muted`
 *      / `surface.inputBg` —— muted 在亮档比卡暗(下沉)、暗档比卡亮(浮起),同一令牌两主题
 *      语义相反,铺在大块上就是"有些块浮起、有些块下沉"的不一致。确需保留(工具栏槽 / 图位
 *      占位底)行内写 `region-bg-exempt: <原因>` 豁免。
 *   R5(blocking)输入框族键(input / searchInput / commentInput / editorInput / textarea …)
 *      底色必须是 `surface.inputBg` —— 用 `surface.bg` 在暗档会比输入框档更暗、与卡片糊在一起,
 *      输入框就"消失"了。确需随卡片同底时行内写 `input-bg-exempt: <原因>` 豁免。
 *   R6(blocking)区域/行容器禁铺 `surface.bg` —— 页底只属于页面根,内层刷页底色就是在卡片里
 *      打一块同色洞。页面根形状(flex:1 且无内边距)与全屏画布写 `region-bg-exempt` 放行。
 *   R7(blocking)描边只许七线型 `tokens.line.*`,`tk.border.light` / `tk.border.medium` 旧族零容忍
 *      —— 2026-12-14 全仓一次性收编(543 处 / 246 文件),立判据防回潮。旧族值与角色档不同源
 *      (亮档 0.16 vs 0.18、暗档 0.20 vs 0.22),两套并存即两套观感,故不给豁免口子。
 *   R8(blocking)className 风格的 Tailwind 屏/组件禁写调色板工具类(bg-gray-100 / border-neutral-200 /
 *      text-red-600 / bg-white 等)作容器底/描边/状态字色,必须走语义令牌类;带 `/NN` 透明档的
 *      遮罩浮层(bg-black/40)放行,图片上的白点浮层写 `palette-bg-exempt: <原因>` 豁免。
 *   R9(blocking)后缀区域容器(Row/Wrap/Body/Content/Area/Section/Block/Group/Inner 结尾)禁铺
 *      `surface.card`(仅限「无圆角、无固定高度」的满宽平铺形状)—— 2026-12-17 立,ConversationHistory
 *      的 searchRow/importRow/noticeRow/filterRow、StudyIndex 的 searchBar/scrollTitleWrap 等通栏白带
 *      即从此词缝漏出。同日二次扩面:Bar/Header/Footer/Toolbar/Strip/Banner 结尾同判(上一轮把
 *      searchBar 自测写成 0 例,StudyIndex.searchBar / topic-detail header 通栏白带因此留存)。
 *      带圆角的卡片、固定高条、弹层内体(popup/sheet/modal 前缀)、停靠底栏(chrome 条)与
 *      `region-bg-exempt: <原因>` 放行。
 *   R10(blocking)卡片内次级块(Object Content/Prompt/Code/Url/Field 结尾 + 内边距或圆角)禁铺
 *      `surface.bg` —— 四层契约 L3 要走 `surface.inputBg`;铺页底色是在卡片里打一块灰洞。
 *   R11(blocking)弹层/面板键(Popup/Modal/Dialog/Sheet 结尾)禁铺 `surface.bg` —— 弹层一律
 *      `surface.card`,铺页底会与页底同色、浮不出来。
 *   R12(blocking)className 卡片禁叠静息描边 —— `bg-card` 同串再写 `border border-line-container/strong`
 *      即回归「卡片四边框」旧观感(2026-12-17 定档:静息卡片无描边,靠底色+圆角+间距分层)。
 *      交互控件/浮层确有描边需求时行内写 `card-border-exempt: <原因>`。
 *   R13(blocking)className 大块容器禁铺 `bg-muted` 实底 —— 四层契约 L1 区域容器透明,
 *      `bg-muted` 只许小块标签/头像底(px-2 py-0.5 档);确需保留写 `region-bg-exempt: <原因>`。
 *   R14(blocking)NativeWind 屏的水平留白统一走 `rnSpacingFor.pagePadX`(8dp),className 禁写
 *      `mx-4` / `px-4`(16dp)与页面内容容器错位;确需特例写 `page-gutter-exempt: <原因>`。
 *   R15(blocking)嵌套同底色(2026-12-19 立):沿 JSX 祖先链找最近一个真正上色的面,
 *      内层再铺同档 card / muted(卡里套同色卡、muted 里套 muted)导致边界消失即红;
 *      行内写 `nested-surface-exempt: <原因>` 豁免(如 Android elevation 投影外框)。
 *   R16(blocking)cardSurface 卡片叠静息描边(2026-12-20 立):`...cardSurface(...)` 已承诺
 *      无描边/无投影,块内再写非零 `borderWidth` 会因缺 borderColor 落到平台默认黑框,
 *      与其余静息卡片不一致;需要强调的交互卡/浮卡改用 cardSurfaceRaised 或写
 *      `card-border-exempt: <原因>`。
 *
 * 用法:
 *   node scripts/check-rn-surface-layers.mjs            # 判仓库
 *   node scripts/check-rn-surface-layers.mjs --verbose  # 附命中明细
 *   node scripts/check-rn-surface-layers.mjs --self-test
 */

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { selectFace, listFaceFiles, catBatch } from './lib/face-reader.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')

/**
 * 2026-12-16:tone / _tk 是 llm-settings 等文件里 getTokens() 返回值的本地别名(与 tk 同源),
 * 原先不在识别表里 ⇒ tone.surface.card 这类写法从守门词缝逃逸,一并纳入同一把尺。
 */
const TOKEN = '(?:tk|tokens|tone|_tk|baseTokens|lightTokens|darkTokens|theme|t)'
/**
 * R1 取值面放宽(2026-12-14 实报):原判据要求冒号后**紧跟**令牌(`backgroundColor: tk.surface.light`),
 * 于是三元/条件写法 `backgroundColor: dark ? tk.gray[900] : tk.surface.light` 从词缝里逃逸 ——
 * 真机实测「远程控制」整屏纯白(页底 surface.bg 被覆盖成 surface.light)而门报 0。
 * 现改为:backgroundColor 的**同一个属性值**里出现 `.surface.light` 即命中(`[^,;}\n]*` 锁在同一行)。
 */
const LIGHT_BG_RE = new RegExp(`backgroundColor\\s*:\\s*[^,;}\\n]*\\.surface\\.light\\b`)
const BG_BG_RE = new RegExp(`backgroundColor\\s*:\\s*${TOKEN}\\.surface\\.bg\\b`)
const WAIVER_RE = /surface-light-exempt\s*:/
/** R1 放行:半透明玻璃材质(`withAlpha(<亮色>, 0.9)` 包一层,页头/浮层不是实底容器) */
const GLASS_ALPHA_RE = /withAlpha\([^)]*\.surface\.light\b/
/** R1 放行:二维码恒亮底 —— 必须取**亮色板**书面白(rnLightTokens/lightTokens/baseTokens),
 *  跟随当前主题的 `tokens.surface.light` 不在放行之列。 */
const QR_FIXED_LIGHT_RE = /(?:rnLightTokens|lightTokens|baseTokens)\.surface\.light\b/
const QR_KEY_RE = /qr/i
/** 悬浮控件判据:绝对定位块压在图片/地图/画布上,不是页面里的"区域",不归 R1 管 */
const FLOATING_RE = /position\s*:\s*['"]absolute['"]/
/** R3 豁免:页底取自局部变量(门静态看不到变量值,由作者自证等于 surface.bg) */
const PAGE_BG_OK_RE = /page-bg-exempt\s*:/
/** R3 白名单:遮罩层天然不是页底色 */
const OVERLAY_RE = new RegExp(`backgroundColor\\s*:\\s*${TOKEN}\\.overlay\\.`)
/** R3 白名单:全屏黑底(gray.black / surface.dark)本身就不可能等于页底色,直接放行 */
const FULLBLACK_RE = new RegExp(
  `backgroundColor\\s*:\\s*${TOKEN}\\.(?:gray\\.black|surface\\.dark)\\b`,
)
/** R3 白名单:web 桩件目录(编译替身,不是产品界面) */
const STUB_PATH_RE = /src\/lib\/web-stubs\//
/** R4 豁免:区域容器确需铺灰底(工具栏槽 / 图位占位底) */
const REGION_BG_OK_RE = /region-bg-exempt\s*:/
/** R5 输入框族键:枚举表 + 后缀兜底(input/textarea/field 结尾,新起名不再漏判) */
const INPUT_KEY_RE =
  /^(input|searchInput|chatInput|messageInput|commentInput|editorInput|textInput|textarea|field|nameInput|titleInput|codeInput|descInput|promptInput|replyInput)$/
const INPUT_SUFFIX_RE = /(input|textarea|field)$/i
/** 输入框本体形状:有高度、描边、内边距、字号(纯展示盒不会四样齐全) */
const INPUT_SHAPE_RE = /(minHeight|height)\s*:/
const INPUT_BORDER_RE = /border(Width|Color)?\s*:/
const INPUT_PAD_RE = /padding(Horizontal|Vertical|Top|Bottom)?\s*:/
const INPUT_FONT_RE = /fontSize\s*:/
/** R5 错误底色:页底/灰/卡片都不是输入框档(输入框必须 inputBg) */
const INPUT_WRONG_BG_RE = new RegExp(
  `backgroundColor\\s*:\\s*${TOKEN}\\.surface\\.(bg|muted|card)\\b`,
)
/** R5 豁免:输入框确需随卡片同底 */
const INPUT_BG_OK_RE = /input-bg-exempt\s*:/
/** R7 描边旧族:2026-12-14 已零残留,再出现即回潮(值也不同源,不容辩) */
const LEGACY_STROKE_RE =
  /\b(?:tk|tokens|tone|theme|baseTokens|lightTokens|darkTokens|t)\.border\.(?:light|medium)\b/
/**
 * R8(2026-12-16 立):Tailwind className 风格的屏/组件禁再写调色板类(neutral/gray/red/amber/orange/emerald/white/black …)
 * 作容器底、描边或状态字色 —— 必须走语义令牌类(bg-muted / bg-card / border-line-container /
 * text-danger-text / text-success-text / text-warning-text / bg-warning/10 …)。
 * 立因(李总 2026-12-16 实报「各个区域容器背景色跟页底色有冲突且不一致」):16 个 Tailwind 风格屏整文件
 * 绕过四层契约与 tokens,写 bg-neutral-800 / bg-gray-100 / border-gray-200 / text-red-600 等调色板类,
 * 与 tokens 语义档不是同源值,亮暗两态对不上,一屏内并存多套底色。
 * 判据:源码行(剥掉行尾注释,跳过纯注释行)里出现无透明档的调色板 bg-/border-/text- 工具类即红。
 * 压在图片/视频上的半透明遮罩(bg-black/40、bg-white/15)带 `/NN` 透明档,不是实底容器,放行。
 * 行内或紧邻上一行写 `palette-bg-exempt: <原因>` 豁免。
 */
const PALETTE_UTIL_RE =
  /(?<![\w-])(?:dark:)?(?:bg|border|text)-(?:neutral|gray|slate|zinc|stone|white|black|orange|amber|red|emerald|green|blue|sky|indigo|violet|purple|pink|rose)(?:-\d{2,3})?(?![\w-])/g
const PALETTE_EXEMPT_RE = /palette-bg-exempt\s*:/

/** 页面级根容器键 */
const ROOT_KEY_RE =
  /^(container|root|screen|page|pageContainer|shell|main|viewport|wizardContainer|rootContainer|screenRoot|pageRoot|rootView|screenContainer|pageShell)$/
/** 区域级容器键(页面里的一块,不是卡片也不是控件) */
const REGION_KEY_RE =
  /^(section|sectionBody|block|area|zone|band|group|wrap|wrapper|panel|body|content|contentBox|listWrap|listContainer|cardContainer|inner|box|frame|surface|layout|panelBody|boxBody)$/i
/** R6 内层区域/行容器键:铺 surface.bg 就是在卡片/弹层里打一块与页底同色的洞(2026-12-14) */
const INNER_REGION_KEY_RE =
  /^(section|sectionBody|block|area|zone|band|group|wrap|wrapper|body|content|contentBox|listWrap|listContainer|list|listBody|inner|frame|layout|panelBody|boxBody|row|item|rowBody|itemBody)$/i
const MUTED_BG_RE = new RegExp(`backgroundColor\\s*:\\s*${TOKEN}\\.surface\\.(?:muted|inputBg)\\b`)
const FIXED_HEIGHT_RE = /height\s*:\s*(?:[0-9]{1,3}\s*[,}]|rpx\(|rnControlHeight|rnp\()/
const PAD_RE =
  /padding(?:Vertical|Horizontal|Top|Bottom|Left|Right)?\s*:\s*(?:rnSpacing\.|rpx\(|[0-9]{1,2}\b)/
const RADIUS_RE = /borderRadius\s*:\s*(?:rnRadius\.|rnRadiusFor\.|[0-9]{1,2}\b)/
/** 内联 JSX style:单行 style={{ ... }}(主抽 StyleSheet/函数式块,内联单列一行补扫) */
const INLINE_STYLE_RE = /style=\{\{([^}]*?)\}\}/
const INLINE_PAD_RE = /\bp-[2345]\b/
const INLINE_NO_PAD_RE = /\b(?:px|py)-/
const INLINE_RADIUS_RE = /rounded/
/** 数组形式 style={[styles.xxx, { backgroundColor }]};引用名按卡片族后缀判 */
const INLINE_ARRAY_RE = /style=\{\[([^\]]*)\]\}/
const INLINE_REF_RE = /(?:styles|fallbackMediaStyles|box)\.([A-Za-z0-9_$]+)/g

/** R9 后缀区域键(2026-12-17 扩面):Row/Wrap/Body/Content/Area/Section/Block/Group/Inner 结尾的键
 *  也是"页面里的一块区域",此前精确枚举漏掉 searchRow/importRow/searchBar/scrollTitleWrap 等换名写法。 */
const REGION_SUFFIX_RE =
  /(Row|RowWrap|Wrap|Wrapper|Body|Content|Area|Section|Block|Band|Group|Inner)$/
/** R9 条类区域键(2026-12-17 二次扩面):Bar/Header/Footer/Toolbar/Strip/Banner 结尾的键。
 *  立因:上一轮误以为 searchBar 已被 R9 覆盖(自测还把 searchBar 写成 0 例),实测 StudyIndex.searchBar、
 *  topic-detail header 仍在刷通栏白带 —— 词缝就在后缀表只写了 Row 没写 Bar/Header/Footer。
 *  停靠底栏/弹窗内条/全屏画布工具条确需随卡面时,块内写 region-bg-exempt: <原因>(与 R4/R9 同一豁免)。 */
const REGION_BAR_SUFFIX_RE = /(bar|header|footer|toolbar|strip|banner)$/i
/** R11 弹层键:弹层/面板一律 surface.card,铺页底色 = 与页底同色的"假弹层" */
const OVERLAY_KEY_SUFFIX_RE = /(popup|modal|dialog|sheet)$/i
/** R10 卡片内次级块键:正文块/代码块/提示块/链接块铺页底色 = 在卡片里打灰洞,应走 inputBg */
const INNER_SUBSTANCE_SUFFIX_RE = /(Content|Prompt|Code|Url|Field)$/i
/** 弹层/卡片/面板内部的体与行随外层卡面,不归后缀规则管 */
const REGION_SUFFIX_EXEMPT_CTX_RE = /(popup|sheet|modal|dialog|card|panel)/i
/** 任意圆角键(borderTopLeftRadius / borderBottomLeftRadius …)都算卡片形状 */
const ANY_RADIUS_RE =
  /border(?:TopLeft|TopRight|BottomLeft|BottomRight|StartStart|StartEnd|EndStart|EndEnd)?Radius\s*:/
/** R9 豁免:区域条确需铺卡面(弹层内条 / 表单块内条) */
/** 卡片类键:落在这些键上的 surface.bg = 与页底同色卡片
 *  枚举表之外再按后缀兜底(Card/Sheet/Panel/Box 结尾即卡片族),避免"新起个名字就漏判";
 *  不含 Item/Tile 后缀那些是列表行与小件,不是卡片面。 */
const CARD_KEY_RE =
  /^(card|cards|panel|box|sheet|item|tile|productCard|pkgCard|reminderCard|statCard|metaCard|infoCard|infoBox|summaryCard|listCard|section|sectionCard|modalContent|modalPanel|entryCard|introCard|inviteCard|statsCard|itemCard|questionCard|sheetContentBox|contributionBox)$/
const CARD_SUFFIX_RE = /(Card|Sheet|Panel|Box)$/

/** L2 明确允许的小块底(surface.muted):图标底框 / 头像 / 徽标 / 标签 / 媒体占位。
 *  这些键名以 Box 结尾会被 CARD_KEY_RE 的枚举表或 CARD_SUFFIX_RE 当成"卡片面",
 *  但它们的语义是小件而不是卡片 ⇒ 在卡片判定前先排除,否则"图标底框铺灰"会与
 *  "卡片铺灰"混判(2026-12-14 实报 CapabilityAppView / FeatureCenter 的 iconBox 误红)。 */
const SMALL_CHIP_KEY_RE =
  /^(iconBox|iconWrap|avatar|avatarBox|avatarWrap|badge|badgeBox|chip|chipBox|tag|tagBox|countBox|thumb|thumbBox|imgBox|imageBox|mediaBox|coverBox)$/

/**
 * 抽取 style 块:两种写法都认
 *   key: { ... }                      (StyleSheet.create)
 *   key: (args) => ({ ... })          (共享组件的函数式样式,外壳是 CSSProperties)
 */
export function extractStyleBlocks(src) {
  const lines = src.split('\n')
  const blocks = []
  const braceForm = /^\s*([A-Za-z0-9_$]+)\s*:\s*\{\s*(.*)$/
  const fnForm = /^\s*([A-Za-z0-9_$]+)\s*:\s*\([^)]*\)\s*:\s*[^=]*=>\s*\(\{\s*$/
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(braceForm) || lines[i].match(fnForm)
    if (!m) continue
    let depth = 0
    let text = ''
    for (let k = i; k < lines.length; k++) {
      text += (k === i ? '' : '\n') + lines[k]
      for (const ch of lines[k]) {
        if (ch === '{') depth++
        else if (ch === '}') depth--
      }
      if (depth <= 0) break
    }
    blocks.push({ key: m[1], line: i + 1, text, prefix: i > 0 ? lines[i - 1] : '' })
  }
  return blocks
}

/**
 * 抽取内联 JSX style 对象:`style={{ ... }}`(允许跨行,按花括号配对收口)。
 * 为什么需要它:2026-12-14 真机实报「远程控制」整屏纯白,
 * 该处写法是 `<GlassPage style={{ flex: 1, backgroundColor: dark ? ... : tokens.surface.light }}>`——
 * 既不在 StyleSheet.create 里(extractStyleBlocks 抽不到),也不是单行(R4 那条内联正则也抽不到),
 * 于是 R1 对它全盲。凡 `style={{` 起的对象一律按同一把尺判。
 */
export function extractInlineStyleObjects(src) {
  const out = []
  const marker = 'style={{'
  let from = 0
  for (;;) {
    const at = src.indexOf(marker, from)
    if (at < 0) break
    let i = at + marker.length
    let depth = 0
    let end = -1
    for (; i < src.length; i++) {
      const ch = src[i]
      if (ch === '{') depth++
      else if (ch === '}') {
        if (depth === 0) {
          end = i
          break
        }
        depth--
      }
    }
    if (end < 0) break
    const text = src.slice(at, end + 1)
    out.push({ line: src.slice(0, at).split('\n').length, key: '<inline-style>', text })
    from = end + 1
  }
  return out
}

/**
 * R15:嵌套同底色(2026-12-19 立)。
 * 四层契约里 card 与 muted 是相邻两层,同一个面内再铺同档底色 ⇒ 边界直接消失
 * (卡里再套一张同色卡、muted 块里再套 muted 块),看着就像"容器没边界/脏了一坨"。
 * 判据:沿 JSX 祖先链找最近一个真正上色的面(transparent 不遮住更外层,不重置),
 * 内层若铺了与最近祖先相同的 card/muted 即红;行内写 `nested-surface-exempt: <原因>` 豁免。
 * 只认静态可判的 StyleSheet / 内联对象 / 三元分支;未知动态色按非令牌面截断,不猜。
 */
const NESTED_SURFACE_WAIVER_RE = /nested-surface-exempt\s*:/
const NESTED_BASE_CARD_COMPONENTS = new Set(['BottomPops', 'Card'])
const SURFACE_CLASSES = ['card', 'muted', 'bg', 'input', 'other', 'transparent']

function nestedSurfaceSetOfText(text) {
  const t = text.trim()
  const out = new Set()
  if (/^['"]transparent['"]$/.test(t) || /^['"]none['"]$/.test(t)) {
    out.add('transparent')
    return out
  }
  if (/cardSurface\s*\(/.test(t)) {
    out.add('card')
    return out
  }
  if (/\.surface\.card\b/.test(t)) out.add('card')
  if (/\.surface\.muted\b/.test(t)) out.add('muted')
  if (/\.surface\.bg\b/.test(t)) out.add('bg')
  if (/\.surface\.inputBg\b/.test(t)) out.add('input')
  if (out.size === 0) out.add('other')
  return out
}

/**
 * 返回 JSX 节点自身背景档集合;返回 null 表示这个 style 没写 backgroundColor(沿用祖先)。
 * 集合里可能同时有 transparent(条件分支透明) ⇒ 由调用方决定是否与更外层祖先求并。
 */
function nestedSurfaceSetOfExpr(expr, sf, styleMap) {
  if (!expr) return null
  if (ts.isParenthesizedExpression(expr))
    return nestedSurfaceSetOfExpr(expr.expression, sf, styleMap)
  if (ts.isAsExpression(expr) || ts.isSatisfiesExpression(expr)) {
    return nestedSurfaceSetOfExpr(expr.expression, sf, styleMap)
  }
  if (ts.isConditionalExpression(expr)) {
    const a = nestedSurfaceSetOfExpr(expr.whenTrue, sf, styleMap)
    const b = nestedSurfaceSetOfExpr(expr.whenFalse, sf, styleMap)
    if (!a && !b) return null
    const out = new Set()
    for (const c of a || []) out.add(c)
    for (const c of b || []) out.add(c)
    return out
  }
  if (ts.isArrayLiteralExpression(expr)) {
    let current = null
    for (const el of expr.elements) {
      if (ts.isSpreadElement(el)) continue
      const c = nestedSurfaceSetOfExpr(el, sf, styleMap)
      if (c) current = c
    }
    return current
  }
  if (ts.isPropertyAccessExpression(expr) && expr.expression.getText(sf) === 'styles') {
    return styleMap.get(expr.name.text) || null
  }
  if (ts.isIdentifier(expr)) return styleMap.get(expr.text) || null
  if (ts.isCallExpression(expr) && /cardSurface\s*$/.test(expr.expression.getText(sf))) {
    return new Set(['card'])
  }
  if (ts.isObjectLiteralExpression(expr)) {
    let found = false
    let current = null
    for (const p of expr.properties) {
      if (ts.isSpreadAssignment(p)) {
        if (/cardSurface\s*\(/.test(p.expression.getText(sf))) {
          found = true
          current = new Set(['card'])
        }
        continue
      }
      if (!ts.isPropertyAssignment(p)) continue
      const name = ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) ? p.name.text : ''
      if (name !== 'backgroundColor') continue
      found = true
      current = nestedSurfaceSetOfText(p.initializer.getText(sf))
    }
    return found ? current : null
  }
  if (ts.isStringLiteral(expr)) return nestedSurfaceSetOfText(expr.getText(sf))
  return new Set(['other'])
}

function judgeNestedSurfaces(src, relPath = '') {
  const findings = []
  if (relPath && /\.ts$/i.test(relPath)) return findings
  if (!/[<]/.test(src)) return findings
  const sf = ts.createSourceFile(
    'rn-surface.tsx',
    src,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const styleMap = new Map()
  function visitStyles(n) {
    if (
      ts.isCallExpression(n) &&
      /StyleSheet\.create$/.test(n.expression.getText(sf)) &&
      n.arguments[0] &&
      ts.isObjectLiteralExpression(n.arguments[0])
    ) {
      for (const p of n.arguments[0].properties) {
        if (ts.isPropertyAssignment(p) && ts.isObjectLiteralExpression(p.initializer)) {
          const key = p.name.getText(sf).replace(/^['"]|['"]$/g, '')
          const c = nestedSurfaceSetOfExpr(p.initializer, sf, styleMap)
          if (c) styleMap.set(key, c)
        }
      }
    }
    ts.forEachChild(n, visitStyles)
  }
  visitStyles(sf)
  // 两遍:第二遍补上前面引用后定义/相互引用的样式键(函数返回的样式对象不在 StyleSheet.create 里时也能识别)
  function collectPlainStyleObjects(n) {
    if (
      ts.isVariableDeclaration(n) &&
      n.initializer &&
      ts.isObjectLiteralExpression(n.initializer)
    ) {
      const c = nestedSurfaceSetOfExpr(n.initializer, sf, styleMap)
      if (c) styleMap.set(n.name.getText(sf), c)
    }
    ts.forEachChild(n, collectPlainStyleObjects)
  }
  collectPlainStyleObjects(sf)

  const lines = src.split('\n')
  function walk(node, nearest, inAbsolute) {
    let nextNearest = nearest
    let nextAbsolute = inAbsolute
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const tag = opening.tagName.getText(sf)
      let own = null
      let styleExpr = null
      let hasSurfaceProp = false
      for (const a of opening.attributes.properties) {
        if (!ts.isJsxAttribute(a)) continue
        if (a.name.getText(sf) === 'style' && a.initializer && ts.isJsxExpression(a.initializer)) {
          styleExpr = a.initializer.expression
        }
        if (
          a.name.getText(sf) === 'surface' &&
          a.initializer &&
          ts.isStringLiteral(a.initializer)
        ) {
          hasSurfaceProp = true
          own = a.initializer.text === 'muted' ? new Set(['muted']) : null
        }
      }
      if (styleExpr) own = nestedSurfaceSetOfExpr(styleExpr, sf, styleMap)
      if (!own && !styleExpr && NESTED_BASE_CARD_COMPONENTS.has(tag.split('.')[0])) {
        own = new Set(['card'])
      }
      if (styleExpr && /\bposition\s*:\s*['"]absolute['"]/.test(styleExpr.getText(sf))) {
        nextAbsolute = true
      }
      if (hasSurfaceProp && /\bposition\s*:\s*['"]absolute['"]/.test(opening.getText(sf))) {
        nextAbsolute = true
      }
      const ownPainted = own ? new Set([...own].filter((c) => c !== 'transparent')) : null
      if (own) {
        if (own.size === 0) {
          nextNearest = nearest
        } else if (own.has('transparent') && ownPainted.size > 0) {
          nextNearest = new Set([...(nearest || []), ...ownPainted])
        } else if (ownPainted.size > 0) {
          nextNearest = ownPainted
        } else {
          nextNearest = nearest
        }
      }
      if (
        ownPainted &&
        nearest &&
        ownPainted.size > 0 &&
        [...ownPainted].some((c) => (c === 'card' || c === 'muted') && nearest.has(c))
      ) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
        const windowText = lines
          .slice(Math.max(0, line - 4), Math.min(lines.length, line + 3))
          .join('\n')
        const waived = NESTED_SURFACE_WAIVER_RE.test(windowText)
        if (!waived && !nextAbsolute) {
          const same = [...ownPainted].find((c) => nearest.has(c))
          findings.push({
            line,
            key: `<${tag}>`,
            rule: 'R15',
            detail: `同底色嵌套(${same} 里再铺 ${same}),内层容器应透明或换相邻层档`,
          })
        }
      }
    }
    ts.forEachChild(node, (child) => {
      if (ts.isJsxAttribute(child)) return
      if (ts.isJsxExpression(child) && child.parent && ts.isJsxAttribute(child.parent)) return
      walk(child, nextNearest, nextAbsolute)
    })
  }
  walk(sf, null, false)
  return findings
}

export function judgeSource(src, relPath = '') {
  const blocking = []
  const warn = []
  const isStub = STUB_PATH_RE.test(relPath)
  for (const block of extractStyleBlocks(src)) {
    // 豁免标记允许写在样式块内,或紧邻样式键上一行(单行样式的注释位)
    const waived = WAIVER_RE.test(block.text) || WAIVER_RE.test(block.prefix || '')
    // 悬浮控件(绝对定位浮层)不是"页面里的区域",不归 R1 管
    const floating = FLOATING_RE.test(block.text)
    // 半透明玻璃材质 / 二维码恒亮底:两者都不是"随主题刷的实底容器",按放行处理
    const glassAlpha = GLASS_ALPHA_RE.test(block.text)
    const qrFixedLight = QR_KEY_RE.test(block.key) && QR_FIXED_LIGHT_RE.test(block.text)
    if (LIGHT_BG_RE.test(block.text) && !waived && !floating && !glassAlpha && !qrFixedLight) {
      blocking.push({
        line: block.line,
        key: block.key,
        rule: 'R1',
        detail: 'surface.light 作容器底',
      })
    }
    if (
      BG_BG_RE.test(block.text) &&
      (CARD_KEY_RE.test(block.key) || CARD_SUFFIX_RE.test(block.key))
    ) {
      blocking.push({
        line: block.line,
        key: block.key,
        rule: 'R2',
        detail: '卡片键用页底色,与页底同色不可见',
      })
    }
    // R5:输入框本体(枚举键或 input/textarea/field 后缀 + 高度/描边/内边距/字号四件套)
    // 底色必须 inputBg;用 bg/muted/card ⇒ 暗档与卡片糊在一起或两主题反语义。
    const isInputKey = INPUT_KEY_RE.test(block.key) || INPUT_SUFFIX_RE.test(block.key)
    const isInputShape =
      INPUT_SHAPE_RE.test(block.text) &&
      INPUT_BORDER_RE.test(block.text) &&
      INPUT_PAD_RE.test(block.text) &&
      INPUT_FONT_RE.test(block.text)
    if (isInputKey && isInputShape && INPUT_WRONG_BG_RE.test(block.text)) {
      const okInput = INPUT_BG_OK_RE.test(block.text) || INPUT_BG_OK_RE.test(block.prefix || '')
      if (!okInput) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R5',
          detail: '输入框用非输入档底色(bg/muted/card),暗档与卡片糊在一起或两主题反语义',
        })
      }
    }
    // R3:页面级根容器只许 bg / transparent / 不写底色;全屏黑与局部变量页底需显式豁免
    if (!isStub && ROOT_KEY_RE.test(block.key) && /flex\s*:\s*1\b/.test(block.text)) {
      const painted = /backgroundColor\s*:/.test(block.text)
      const isBg =
        BG_BG_RE.test(block.text) ||
        /backgroundColor\s*:\s*['"]transparent['"]/.test(block.text) ||
        OVERLAY_RE.test(block.text) ||
        FULLBLACK_RE.test(block.text)
      const waivedR3 = PAGE_BG_OK_RE.test(block.text) || PAGE_BG_OK_RE.test(block.prefix || '')
      if (painted && !isBg && !waivedR3) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R3',
          detail: '页面根容器不是页底色/透明',
        })
      }
    }
    // R4:大块区域容器禁 muted / inputBg(同一令牌两主题语义相反)
    if (REGION_KEY_RE.test(block.key) && MUTED_BG_RE.test(block.text)) {
      const small = FIXED_HEIGHT_RE.test(block.text)
      const regional = PAD_RE.test(block.text) && RADIUS_RE.test(block.text)
      const ok = REGION_BG_OK_RE.test(block.text) || REGION_BG_OK_RE.test(block.prefix || '')
      if (regional && !small && !ok) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R4',
          detail: '大块区域容器用 muted/inputBg 底(两主题语义相反)',
        })
      }
    }
    // R6(2026-12-14 立):区域/行容器禁铺页底色 —— 页底只属于页面根。
    // 立因(李总实报「各个区域容器的背景色跟页底色有冲突且不一致,内部很多容器应该是透明的」):
    // 内层容器刷 surface.bg 后,亮档在白色卡片里打出一块灰洞、暗档在深卡里打出一块亮洞,
    // 同一页里就出现「有的块浮起、有的块下沉」;它和 R2(卡片键用页底色)是同一病灶的两个面,
    // R2 只认卡片键,row/body/list 这些容器此前全从词缝里逃逸。
    // 页面根形状(flex:1 且无内边距)不判;全屏画布/视频页确需铺底时行内写 region-bg-exempt: <原因>。
    if (!isStub && INNER_REGION_KEY_RE.test(block.key) && BG_BG_RE.test(block.text)) {
      const pageRootLike = /flex\s*:\s*1\b/.test(block.text) && !PAD_RE.test(block.text)
      const okR6 =
        PAGE_BG_OK_RE.test(block.text) ||
        PAGE_BG_OK_RE.test(block.prefix || '') ||
        REGION_BG_OK_RE.test(block.text) ||
        REGION_BG_OK_RE.test(block.prefix || '')
      if (!floating && !pageRootLike && !okR6) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R6',
          detail: '区域/行容器铺页底色,卡片里会打出与页底同色的洞',
        })
      }
    }
    // R6 后缀兜底(2026-12-17):新起名的 Row/Wrap/Body/Content 家族铺页底色同样是在打洞。
    if (
      !isStub &&
      REGION_SUFFIX_RE.test(block.key) &&
      !REGION_SUFFIX_EXEMPT_CTX_RE.test(block.key) &&
      BG_BG_RE.test(block.text)
    ) {
      const pageRootLike =
        (/flex\s*:\s*1\b/.test(block.text) || /flexGrow\s*:/.test(block.text)) &&
        !PAD_RE.test(block.text)
      const okR6 =
        PAGE_BG_OK_RE.test(block.text) ||
        PAGE_BG_OK_RE.test(block.prefix || '') ||
        REGION_BG_OK_RE.test(block.text) ||
        REGION_BG_OK_RE.test(block.prefix || '')
      if (!floating && !pageRootLike && !okR6) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R6',
          detail: '区域/行容器(后缀族)铺页底色,卡片里会打出与页底同色的洞',
        })
      }
    }
    // R9(2026-12-17 立):区域容器铺 surface.card 零容忍(只认「满宽平铺、无圆角、无固定高度」的形状)。
    // 立因(李总 2026-12-17 实报):ConversationHistory 的 searchRow/importRow/noticeRow/filterRow、
    // StudyIndex 的 searchBar/scrollTitleWrap 等通栏行盒刷 surface.card,页底上横着几条白带;
    // 区域容器按四层契约应透明(靠间距分组),只有卡片/面板/弹层才铺 card 且必须带圆角。
    // 弹层内体(popupBody 等)、带圆角的卡片、固定高条、浮层、带 region-bg-exempt 的显式豁免放行。
    if (
      !isStub &&
      REGION_SUFFIX_RE.test(block.key) &&
      !REGION_SUFFIX_EXEMPT_CTX_RE.test(block.key) &&
      new RegExp(`backgroundColor\\s*:\\s*${TOKEN}\\.surface\\.card\\b`).test(block.text)
    ) {
      const shaped =
        ANY_RADIUS_RE.test(block.text) ||
        FIXED_HEIGHT_RE.test(block.text) ||
        /minHeight\s*:\s*(?:[0-9]{1,3}\s*[,}]|rnControlHeight|rnp\()/.test(block.text)
      const okR9 = REGION_BG_OK_RE.test(block.text) || REGION_BG_OK_RE.test(block.prefix || '')
      if (!floating && !shaped && !okR9) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R9',
          detail: '区域容器铺卡片底且无圆角(通栏白带),L1 区域容器应为透明',
        })
      }
    }
    // R9 条类后缀(2026-12-17 二次扩面):Bar/Header/Footer/Toolbar/Strip/Banner 结尾,满宽平铺无圆角/无定高铺 card ⇒ 白带。
    if (
      !isStub &&
      !/sidebar/i.test(block.key) &&
      REGION_BAR_SUFFIX_RE.test(block.key) &&
      !REGION_SUFFIX_EXEMPT_CTX_RE.test(block.key) &&
      new RegExp(`backgroundColor\\s*:\\s*${TOKEN}\\.surface\\.card\\b`).test(block.text)
    ) {
      const shaped =
        ANY_RADIUS_RE.test(block.text) ||
        FIXED_HEIGHT_RE.test(block.text) ||
        /minHeight\s*:\s*(?:[0-9]{1,3}\s*[,}]|rnControlHeight|rnp\()/.test(block.text)
      const okR9 = REGION_BG_OK_RE.test(block.text) || REGION_BG_OK_RE.test(block.prefix || '')
      if (!floating && !shaped && !okR9) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R9',
          detail: '区域条/区头铺卡片底且无圆角(通栏白带),L1 区域容器应为透明',
        })
      }
    }
    // R10(2026-12-17 立):卡片内正文块/代码块/提示块/链接块铺页底色 —— 在卡片里打一块与页底同色的洞。
    // 四层契约 L3:卡片内次级条/块 = surface.inputBg;页底色只归页面根。
    if (
      !isStub &&
      INNER_SUBSTANCE_SUFFIX_RE.test(block.key) &&
      BG_BG_RE.test(block.text) &&
      (PAD_RE.test(block.text) || ANY_RADIUS_RE.test(block.text))
    ) {
      const okR10 = REGION_BG_OK_RE.test(block.text) || REGION_BG_OK_RE.test(block.prefix || '')
      const pageRootLike = /flex\s*:\s*1\b/.test(block.text) && !PAD_RE.test(block.text)
      if (!floating && !okR10 && !pageRootLike) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R10',
          detail: '卡片内次级块铺页底色(灰洞),应走 surface.inputBg',
        })
      }
    }
    // R11(2026-12-17 立):弹层/面板键铺页底色 —— 弹层一律 surface.card;铺 bg 会与页底同色、浮不出来。
    if (!isStub && OVERLAY_KEY_SUFFIX_RE.test(block.key) && BG_BG_RE.test(block.text)) {
      const okR11 = REGION_BG_OK_RE.test(block.text) || REGION_BG_OK_RE.test(block.prefix || '')
      if (!floating && !okR11) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R11',
          detail: '弹层/面板键铺页底色,弹层应为 surface.card',
        })
      }
    }
    // R16(2026-12-20 立):cardSurface 静息卡片禁叠描边 —— 缺 borderColor 会落到平台默认黑框。
    if (!isStub && !/ui-native\/src\/card-appearance\.ts$/.test(relPath || '')) {
      const bodyNoComments = block.text.replace(/\/\/[^\n]*/g, '')
      const bw = bodyNoComments.match(/borderWidth\s*:\s*([^,\n}]+)/)
      const bwValue = bw ? bw[1].trim() : ''
      const hasPositiveBorder = bwValue.length > 0 && !/^0(?:\D|$)/.test(bwValue)
      const okR16 =
        /card-border-exempt\s*:/.test(block.text) ||
        /card-border-exempt\s*:/.test(block.prefix || '')
      if (
        /\.\.\.\s*cardSurface\s*\(/.test(bodyNoComments) &&
        hasPositiveBorder &&
        !okR16
      ) {
        blocking.push({
          line: block.line,
          key: block.key,
          rule: 'R16',
          detail: 'cardSurface 静息卡片叠描边(改为无描边或 cardSurfaceRaised;特例写 card-border-exempt: 原因)',
        })
      }
    }
  }

  // 内联 JSX style 的 R1 补扫(与 StyleSheet 块同一把尺):`style={{ ... surface.light }}` 也是容器底。
  // 浮层(absolute)/玻璃(withAlpha)/二维码恒亮底(亮色板)照旧放行。
  for (const block of extractInlineStyleObjects(src)) {
    const waived = WAIVER_RE.test(block.text)
    const floating = FLOATING_RE.test(block.text)
    const glassAlpha = GLASS_ALPHA_RE.test(block.text)
    const fixedLight = QR_FIXED_LIGHT_RE.test(block.text)
    if (LIGHT_BG_RE.test(block.text) && !waived && !floating && !glassAlpha && !fixedLight) {
      blocking.push({
        line: block.line,
        key: block.key,
        rule: 'R1',
        detail: 'surface.light 作容器底(内联 style)',
      })
    }
  }

  // 内联 JSX style 补扫:主抽只认 StyleSheet/函数式块,内联单列一行补扫。
  //   对象内联 style={{ ... }}:整面内边距(p-2/3/4/5)+ 圆角的区域块铺 muted/inputBg;
  //   数组内联 style={[styles.xxx, { ... }]}:引用名属卡片族(statCard/Box/Panel…)却铺 muted/inputBg。
  // 紧凑按钮走 px-/py- 内边距,Pressable/Button 标签直接排除,不进判据。
  const inlineLines = src.split('\n')
  for (let i = 0; i < inlineLines.length; i++) {
    const line = inlineLines[i]
    const prev1 = inlineLines[i - 1] || ''
    const prev2 = inlineLines[i - 2] || ''
    const prevLine = prev2 + ' ' + prev1
    const isButton = /<(?:Pressable|Button)\b/.test(prev1) || /<(?:Pressable|Button)\b/.test(prev2)

    const sm = INLINE_STYLE_RE.exec(line)
    if (sm) {
      const body = sm[1]
      if (!MUTED_BG_RE.test(body)) continue
      const ctx = prevLine + ' ' + line
      const isContainer =
        INLINE_PAD_RE.test(ctx) && !INLINE_NO_PAD_RE.test(ctx) && INLINE_RADIUS_RE.test(ctx)
      if (isButton || !isContainer || FLOATING_RE.test(body)) continue
      const ok = REGION_BG_OK_RE.test(body) || REGION_BG_OK_RE.test(prev1)
      if (!ok) {
        blocking.push({
          line: i + 1,
          key: '<inline>',
          rule: 'R4',
          detail: '内联区域块用 muted/inputBg 底(两主题语义相反)',
        })
      }
      continue
    }

    const am = INLINE_ARRAY_RE.exec(line)
    if (am) {
      const body = am[1]
      if (!MUTED_BG_RE.test(body) || isButton) continue
      const refs = [...body.matchAll(INLINE_REF_RE)].map((m) => m[1])
      // 小块标签/图标/头像底(管 L2)铺 muted 是契约内合法用法,先于卡片族判定排除。
      const isChipRef = refs.some((r) => SMALL_CHIP_KEY_RE.test(r))
      if (isChipRef) continue
      const isCardRef = refs.some((r) => CARD_KEY_RE.test(r) || CARD_SUFFIX_RE.test(r))
      if (!isCardRef || FLOATING_RE.test(body)) continue
      const ok = REGION_BG_OK_RE.test(body) || REGION_BG_OK_RE.test(prev1)
      if (!ok) {
        blocking.push({
          line: i + 1,
          key: '<inline-array>',
          rule: 'R4',
          detail: '卡片族引用内联铺 muted/inputBg 底(两主题语义相反)',
        })
      }
    }
  }

  // R7(2026-12-14 立):描边旧族 border.light/medium 零容忍。
  // 立因:同仓并存两套描边取值(旧族亮档 0.16/暗档 0.20,角色档 0.16→0.18 / 0.22),
  // 组装出来的观感一律"差一点点",改主题时改一处另一处不动 ⇒ 就是"乱七八糟"的来源。
  // 走行扫描而不是样式块扫描:描边会出现在内联 JSX、三元、模板字符串里,块扫描看不全。
  if (!isStub) {
    const srcLines = src.split('\n')
    for (let i = 0; i < srcLines.length; i++) {
      if (LEGACY_STROKE_RE.test(srcLines[i])) {
        blocking.push({
          line: i + 1,
          key: '<stroke>',
          rule: 'R7',
          detail: '描边取了 border.light/medium 旧族,必须走 tokens.line.* 七线型',
        })
      }
    }
    // R8:className 里的 Tailwind 调色板工具类(无透明档)零容忍。
    // 文件级豁免:前 40 行头部注释内写 palette-exempt-file: <原因>(媒体浮层整文件适用)。
    const paletteFileExempt = /palette-exempt-file\b/.test(srcLines.slice(0, 40).join('\n'))
    for (let i = 0; i < srcLines.length && !paletteFileExempt; i++) {
      const raw = srcLines[i]
      const trimmed = raw.trim()
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue
      const slash = raw.indexOf('//')
      const code = slash >= 0 ? raw.slice(0, slash) : raw
      if (!/className|\bcn\(|\bclsx\(|['"`][^'"`]*(?:bg-|border-|text-)/.test(code)) continue
      const windowText = srcLines.slice(Math.max(0, i - 5), i + 1).join('\n')
      if (PALETTE_EXEMPT_RE.test(windowText)) continue
      const hits = []
      for (const m of code.matchAll(PALETTE_UTIL_RE)) {
        const end = m.index + m[0].length
        if (code[end] === '/') continue // 带透明档(遮罩/浮层),不是实底容器
        hits.push(m[0])
      }
      if (hits.length > 0) {
        blocking.push({
          line: i + 1,
          key: '<class>',
          rule: 'R8',
          detail: `className 用了调色板类 ${hits.join(',')},必须走语义令牌类`,
        })
      }
    }
    // R12-R14(2026-12-18):className 通道的容器契约 —— 静息卡不描边 / 大块不铺灰底 / 水平留白对齐 pagePadX。
    // 只扫含 className/cn() 的代码行,剥掉行尾注释;每条都留行内豁免通道。
    for (let i = 0; i < srcLines.length; i++) {
      const raw = srcLines[i]
      const trimmed = raw.trim()
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue
      const slash = raw.indexOf('//')
      const code = slash >= 0 ? raw.slice(0, slash) : raw
      if (!/className|\bcn\(|\bclsx\(/.test(code)) continue
      const windowText = srcLines.slice(Math.max(0, i - 2), i + 1).join('\n')
      const tokens = code.replace(/[`"']/g, ' ').split(/\s+/).filter(Boolean)
      const hasToken = (t) => tokens.includes(t)
      const hasCardBg = hasToken('bg-card')
      const hasCardBorder =
        hasToken('border') &&
        tokens.some((t) => /^border-line-(?:container|container-strong)$/.test(t))
      if (hasCardBg && hasCardBorder && !/card-border-exempt\s*:/.test(windowText)) {
        blocking.push({
          line: i + 1,
          key: '<class>',
          rule: 'R12',
          detail: 'className 静态卡片叠描边(bg-card + border-line-*),静息卡片应无描边',
        })
      }
      const hasMuted = hasToken('bg-muted')
      const mutedLarge =
        hasToken('p-3') || hasToken('p-4') || (hasToken('px-3') && hasToken('py-2'))
      if (hasMuted && mutedLarge && !/region-bg-exempt\s*:/.test(windowText)) {
        blocking.push({
          line: i + 1,
          key: '<class>',
          rule: 'R13',
          detail: 'className 大块容器铺 bg-muted 实底,区域容器应透明',
        })
      }
      if ((hasToken('mx-4') || hasToken('px-4')) && !/page-gutter-exempt\s*:/.test(windowText)) {
        blocking.push({
          line: i + 1,
          key: '<class>',
          rule: 'R14',
          detail: 'className 用了 16dp 水平留白(mx-4/px-4),与页面 pagePadX(8dp)错位',
        })
      }
    }
  }

  if (!isStub) {
    for (const f of judgeNestedSurfaces(src, relPath)) blocking.push(f)
  }

  return { blocking, warn }
}

function selfTest() {
  const cases = [
    ['card: { backgroundColor: tk.surface.light },', 1, 0],
    ['card: { backgroundColor: tk.surface.card },', 0, 0],
    ['thumb: { backgroundColor: tk.surface.light }, // surface-light-exempt: 开关滑块', 0, 0],
    ['card: { backgroundColor: tk.surface.bg },', 1, 0],
    ['container: { flex: 1, backgroundColor: tk.surface.bg },', 0, 0],
    [
      'dialog: (tk: AppThemeTokens): CSSProperties => ({\n  backgroundColor: tk.surface.light,\n}),',
      1,
      0,
    ],
    ["close: { position: 'absolute', backgroundColor: tk.surface.light },", 0, 0],
    // R3:页面根容器只许页底色/透明/不写底色
    ['container: { flex: 1, backgroundColor: tk.surface.card },', 1, 0],
    ['container: { flex: 1 },', 0, 0],
    ['root: { flex: 1, backgroundColor: tk.gray.black }, // 全屏黑底直接放行', 0, 0],
    ['root: { flex: 1, backgroundColor: tk.surface.card }, // 整屏刷成卡色', 1, 0],
    [
      'container: { flex: 1, backgroundColor: pageBg }, // page-bg-exempt: pageBg = surface.bg',
      0,
      0,
    ],
    // R4:大块区域容器禁 muted/inputBg
    [
      'panel: { padding: rnSpacing.md, borderRadius: rnRadius.xl, backgroundColor: tk.surface.muted },',
      1,
      0,
    ],
    [
      'panel: { padding: rnSpacing.md, borderRadius: rnRadius.xl, backgroundColor: tk.surface.muted }, // region-bg-exempt: 工具栏槽底',
      0,
      0,
    ],
    [
      'frame: { height: 56, padding: rnSpacing.sm, borderRadius: rnRadius.md, backgroundColor: tk.surface.muted },',
      0,
      0,
    ],
    // R5:输入框族键必须走 surface.inputBg
    [
      'input: { height: 36, borderWidth: 1, paddingHorizontal: 12, fontSize: 14, borderRadius: rnRadius.md, backgroundColor: tk.surface.bg },',
      1,
      0,
    ],
    [
      'commentInput: { flex: 1, borderRadius: rnRadius.md, backgroundColor: tk.surface.inputBg },',
      0,
      0,
    ],
    [
      'input: { height: 36, borderWidth: 1, paddingHorizontal: 12, fontSize: 14, borderRadius: rnRadius.md, backgroundColor: tk.surface.bg }, // input-bg-exempt: 与卡片同底',
      0,
      0,
    ],
    [
      'editorInput: { minHeight: 44, borderWidth: 1, padding: 12, fontSize: 14, borderRadius: rnRadius.md, backgroundColor: tk.surface.bg },',
      1,
      0,
    ],
    // R5 后缀兜底:phoneInput 不在枚举表,但四件套齐全 + muted 底仍判红
    [
      'phoneInput: { minHeight: 36, borderWidth: 1, paddingHorizontal: 12, fontSize: 14, backgroundColor: tk.surface.muted },',
      1,
      0,
    ],
    // R5 card 底输入框同样判红(暗档与卡片同色消失)
    [
      'pwdInput: { minHeight: 36, borderWidth: 1, paddingHorizontal: 12, fontSize: 14, backgroundColor: tk.surface.card },',
      1,
      0,
    ],
    // 形状不全(无 fontSize)的同名键不放行,避免误杀展示盒
    [
      'input: { height: 36, borderWidth: 1, paddingHorizontal: 12, backgroundColor: tk.surface.muted },',
      0,
      0,
    ],
    // 内联 JSX style 补扫:区域块铺 muted 判红,紧凑按钮/悬浮块放行
    [
      '<View\n  className="mb-3 rounded-md border p-3"\n  style={{ backgroundColor: tk.surface.muted }}\n/>',
      1,
      0,
    ],
    [
      '<Pressable\n  className="rounded-md px-2 py-1"\n  style={{ backgroundColor: tk.surface.muted }}\n/>',
      0,
      0,
    ],
    // 数组内联:卡片族引用铺 muted 判红,非卡片族(媒体占位)放行
    ['<View style={[styles.statCard, { backgroundColor: tk.surface.muted }]} />', 1, 0],
    ['<View style={[fallbackMediaStyles.video, { backgroundColor: tk.surface.muted }]} />', 0, 0],
    // 小块标签/图标/头像底(L2 允许 muted)不因 *Box 后缀被误判成卡片面
    ['<View style={[styles.iconBox, { backgroundColor: tk.surface.muted }]} />', 0, 0],
    ['<View style={[styles.avatarBox, { backgroundColor: tk.surface.muted }]} />', 0, 0],
    ['<View style={[styles.rowBox, { backgroundColor: tk.surface.muted }]} />', 1, 0],
    // R1 取值面(2026-12-14):三元/条件写法不再从词缝逃逸 —— 真机「远程控制」整屏纯白就是这条漏的
    // 页面根 + 三元浅底:同一处违规会被 R1(容器底)与 R3(页面根非页底色)各记一条,故期望 2
    ['root: { flex: 1, backgroundColor: dark ? tk.gray[900] : tk.surface.light },', 2, 0],
    [
      "root: { flex: 1, backgroundColor: resolvedTheme === 'dark' ? tokens.gray[900] : tokens.surface.light },",
      2,
      0,
    ],
    [
      'avatar: { width: 26, height: 26, backgroundColor: agent ? tk.surface.muted : tk.surface.light },',
      1,
      0,
    ],
    // 半透明玻璃材质(withAlpha 包一层)不是实底容器
    ['header: { backgroundColor: withAlpha(tokens.surface.light, 0.9) },', 0, 0],
    // 二维码恒亮底只认亮色板(rnLightTokens/lightTokens/baseTokens);跟主题的那条仍判红
    ['qrCanvas: { padding: rnSpacing.sm, backgroundColor: rnLightTokens.surface.light },', 0, 0],
    [
      'qrWrap: { paddingVertical: rnSpacing.sm, backgroundColor: lightTokens.surface.light },',
      0,
      0,
    ],
    ['qrCanvas: { padding: rnSpacing.sm, backgroundColor: tokens.surface.light },', 1, 0],
    // 文字色/图标色取 surface.light 不算容器底(只认 backgroundColor 键)
    ['badge: { backgroundColor: tk.warning.DEFAULT, color: tk.surface.light },', 0, 0],
    // 内联 style 的 R1 补扫(2026-12-14):跨行 style={{ flex: 1, backgroundColor: ... }} 不再全盲
    [
      '<GlassPage\n  style={{ flex: 1, backgroundColor: dark ? tokens.gray[900] : tokens.surface.light }}\n  title="远程控制"\n/>',
      1,
      0,
    ],
    ['<View style={{ flex: 1, backgroundColor: tokens.surface.light }} />', 1, 0],
    ['<View style={{ position: "absolute", backgroundColor: tokens.surface.light }} />', 0, 0],
    ['<View style={{ backgroundColor: withAlpha(tokens.surface.light, 0.9) }} />', 0, 0],
    ['<QRCode value={inviteLink} backgroundColor={tokens.surface.light} />', 0, 0],
    // R6(2026-12-14):区域/行容器铺页底色 = 在卡片里打洞;页面根形状与显式豁免放行
    ['row: { paddingHorizontal: rnSpacing.md, backgroundColor: tokens.surface.bg },', 1, 0],
    ['body: { flex: 1, backgroundColor: tokens.surface.bg },', 0, 0],
    [
      'row: { paddingHorizontal: rnSpacing.md, backgroundColor: tokens.surface.bg /* region-bg-exempt: 全屏画布页 */ },',
      0,
      0,
    ],
    // R9(2026-12-17):后缀区域键的通栏行盒禁铺卡片底(无圆角即白带);圆角卡片/固定高条/弹层内体/显式豁免放行
    ['searchRow: { paddingHorizontal: rnSpacing.md, backgroundColor: tk.surface.card },', 1, 0],
    // 2026-12-17 二次扩面:Bar/Header/Footer 族此前被写成 0 例 —— 实测 StudyIndex.searchBar 仍在刷白带,现改为判红
    ['searchBar: { paddingHorizontal: rnSpacing.md, backgroundColor: tokens.surface.card },', 1, 0],
    ['header: { padding: rnSpacing.md, backgroundColor: tk.surface.card },', 1, 0],
    [
      'bottomBar: { padding: rnSpacing.md, backgroundColor: tk.surface.card /* region-bg-exempt: 停靠操作栏 */ },',
      0,
      0,
    ],
    [
      'infoCard: { paddingHorizontal: rnSpacing.md, borderRadius: rnRadius.md, backgroundColor: tk.surface.card },',
      0,
      0,
    ],
    [
      'noticeRow: { height: 44, paddingHorizontal: rnSpacing.md, backgroundColor: tk.surface.card },',
      0,
      0,
    ],
    ['popupBody: { padding: rnSpacing.md, backgroundColor: tk.surface.card },', 0, 0],
    [
      'noticeRow: { padding: rnSpacing.md, backgroundColor: tk.surface.card /* region-bg-exempt: 弹层内条 */ },',
      0,
      0,
    ],
    // R10:卡片内次级块(Content/Prompt/Code/Url/Field 后缀)铺页底色 = 打灰洞
    [
      'cardPrompt: { padding: rnSpacing.sm, borderRadius: rnRadius.md, backgroundColor: tk.surface.bg },',
      1,
      0,
    ],
    ['cardContent: { padding: rnSpacing.sm, backgroundColor: tk.surface.bg },', 1, 0],
    [
      'inviteUrl: { flex: 1, borderRadius: rnRadius.md, padding: rnSpacing.sm, backgroundColor: tk.surface.inputBg },',
      0,
      0,
    ],
    // R11:弹层键铺页底色应判红
    [
      'materialPopup: { width: "88%", borderRadius: rnRadiusFor.card, backgroundColor: tokens.surface.bg },',
      1,
      0,
    ],
    [
      'materialPopup: { width: "88%", borderRadius: rnRadiusFor.card, backgroundColor: tokens.surface.card },',
      0,
      0,
    ],
    // R6 后缀兜底:resultCell/itemRow 等非枚举行键铺页底色同样判红
    [
      'itemRow: { padding: rnSpacing.sm, borderRadius: rnRadius.md, backgroundColor: tokens.surface.bg },',
      1,
      0,
    ],
    ['scrollContent: { flexGrow: 1, backgroundColor: tk.surface.bg },', 0, 0],
    // R7(2026-12-14):描边旧族零容忍,角色档放行
    ['card: { borderWidth: 1, borderColor: tk.border.light },', 1, 0],
    ['card: { borderWidth: 1, borderColor: tk.border.medium },', 1, 0],
    ['<View style={{ borderBottomColor: tokens.border.light }} />', 1, 0],
    ['card: { borderWidth: 1, borderColor: tk.line.container },', 0, 0],
    ['card: { borderWidth: 1, borderColor: tk.line.containerStrong },', 0, 0],
    // R8(2026-12-16):className 调色板工具类零容忍;语义类与透明遮罩放行
    ['<View className="bg-gray-100 px-3 py-2" />', 1, 0],
    ['<View className="border-neutral-200 rounded-xl" />', 1, 0],
    ['<Text className="text-red-600 text-xs">x</Text>', 1, 0],
    ['<View className="bg-muted rounded-xl" />', 0, 0],
    ['<View className="bg-card border-line-container" />', 0, 0],
    ['<View className="bg-black/40" />', 0, 0],
    ['<View className="bg-white/15" />', 0, 0],
    ['// palette-bg-exempt: 轮播指示点白点\n<View className="bg-white" />', 0, 0],
    ['// border-gray-200 注释里的类名不算用量\n<View className="bg-card" />', 0, 0],
    // R12-R14(2026-12-18):className 通道契约
    ['<View className="rounded-lg border border-line-container bg-card p-3" />', 1, 0],
    ['<View className="rounded-lg bg-card p-3" />', 0, 0],
    [
      '<View className="rounded-lg border border-line-container bg-card p-3" /> // card-border-exempt: 可选卡控件',
      0,
      0,
    ],
    ['<View className="rounded-md bg-muted p-3" />', 1, 0],
    ['<View className="mt-2 rounded-md bg-muted px-3 py-2" />', 1, 0],
    ['<View className="rounded-xs bg-muted px-2 py-0.5" />', 0, 0],
    ['<View className="rounded-md bg-muted p-3" /> // region-bg-exempt: 工具槽', 0, 0],
    ['<View className="mx-4 mb-3 rounded-lg bg-card p-3" />', 1, 0],
    ['<Text className="px-4 pb-2 text-xs">x</Text>', 1, 0],
    ['<View className="px-2 pb-2" style={{ paddingHorizontal: rnSpacingFor.pagePadX }} />', 0, 0],
    ['<View className="px-4" /> // page-gutter-exempt: 全宽画布', 0, 0],
    // R15(2026-12-19):嵌套同底色(最近绘底祖先 card/muted 同档)
    [
      'const x = (<View style={{ backgroundColor: tokens.surface.card }}><View style={{ backgroundColor: tokens.surface.card }} /></View>)',
      1,
      0,
    ],
    [
      'const x = (<View style={{ backgroundColor: tokens.surface.muted }}><View style={{ backgroundColor: tokens.surface.muted }} /></View>)',
      1,
      0,
    ],
    [
      'const x = (<View style={{ backgroundColor: tokens.surface.card }}><View style={{ backgroundColor: tokens.surface.muted }} /></View>)',
      0,
      0,
    ],
    [
      'const x = (<View style={{ backgroundColor: tokens.surface.card }}><View style={{ backgroundColor: tokens.surface.card }} // nested-surface-exempt: 投影外框与裁剪内层同面\n /></View>)',
      0,
      0,
    ],
    [
      'const x = (<BottomPops><View style={{ backgroundColor: tokens.surface.card }} /></BottomPops>)',
      1,
      0,
    ],
    // R16(2026-12-20):cardSurface 静息卡片叠描边应判红,显式豁免与非描边放行
    [
      'const styles = StyleSheet.create({\n  card: {\n    ...cardSurface(tokens),\n    borderWidth: STROKE_WIDTH.hairline,\n  },\n})',
      1,
      0,
    ],
    [
      'const styles = StyleSheet.create({\n  card: {\n    ...cardSurface(tokens),\n    padding: rnSpacing.md,\n  },\n})',
      0,
      0,
    ],
    [
      'const styles = StyleSheet.create({\n  // card-border-exempt: 可选卡控件\n  card: {\n    ...cardSurface(tokens),\n    borderWidth: STROKE_WIDTH.hairline,\n  },\n})',
      0,
      0,
    ],
  ]
  let failed = 0
  for (const [src, expectBlock, expectWarn] of cases) {
    const { blocking, warn } = judgeSource(src)
    const ok = blocking.length === expectBlock && warn.length === expectWarn
    if (!ok) {
      failed++
      console.log(
        `[self-test] 失败: ${JSON.stringify(src)} 期望 blocking=${expectBlock} warn=${expectWarn} 实际 blocking=${blocking.length} warn=${warn.length}`,
      )
    }
  }
  console.log(
    failed === 0 ? `[self-test] 通过 ${cases.length} 例` : `[self-test] 失败 ${failed} 例`,
  )
  process.exit(failed === 0 ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const verbose = argv.includes('--verbose')

  // 判面层取材:--staged 判索引、--worktree 判磁盘、默认判 HEAD(worktree 只作逃生舱)。
  const picked = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`[rn-surface-layers] 未判定:${picked.error}`)
    process.exit(2)
  }
  const face = picked.face

  let files
  try {
    files = listFaceFiles(repoRoot, face, {
      paths: ['packages/app/src', 'apps/mobile-rn/src', 'packages/ui-native/src'],
    })
      .filter((p) => /\.(ts|tsx)$/.test(p))
      .filter(
        (p) => !p.includes('/__tests__/') && !p.includes('/node_modules/') && !p.includes('/dist/'),
      )
  } catch (e) {
    console.error(
      `[rn-surface-layers] 未判定:判定面文件清单取不到(${String(e?.message || e).split('\n')[0]})`,
    )
    process.exit(2)
  }

  let cache = null
  if (face !== 'worktree') {
    const prefix = face === 'staged' ? ':' : 'HEAD:'
    try {
      cache = catBatch(
        repoRoot,
        files.map((p) => prefix + p),
        { timeout: 120000 },
      )
    } catch (e) {
      console.error(
        `[rn-surface-layers] 未判定:判定面 blob 一次批量预取失败(${String(e?.message || e).split('\n')[0]})`,
      )
      process.exit(2)
    }
  }
  const readAt = (rel) => {
    if (face === 'worktree') {
      try {
        return fs.readFileSync(path.join(repoRoot, rel), 'utf8')
      } catch {
        return null
      }
    }
    return cache.get((face === 'staged' ? ':' : 'HEAD:') + rel) ?? null
  }

  // 棘轮(staged 面):守门只拦本轮带回的违规;索引里未改动文件(==HEAD)的存量违规
  // 降 warn 只报数,不升 blocking(§2 恒红门禁令:与本次提交无关的存量红不得逼人跳门)。
  let stagedChanged = new Set()
  if (face === 'staged') {
    try {
      stagedChanged = new Set(
        execSync('git diff --cached --name-only -z', {
          windowsHide: true,
          cwd: repoRoot,
          encoding: 'utf8',
        })
          .split('\0')
          .filter(Boolean),
      )
    } catch {
      stagedChanged = new Set()
    }
  }

  const blocking = []
  const warns = []
  for (const rel of files) {
    const src = readAt(rel)
    if (src === null) continue
    const { blocking: b, warn: w } = judgeSource(src, rel)
    const isChanged = face !== 'staged' || stagedChanged.has(rel)
    for (const item of b) {
      if (isChanged) blocking.push({ file: rel, ...item })
      else
        warns.push({
          file: rel,
          ...item,
          rule: item.rule,
          detail: `存量(非本轮改动):${item.detail}`,
        })
    }
    for (const item of w) warns.push({ file: rel, ...item })
  }

  if (blocking.length === 0) {
    console.log(
      `[rn-surface-layers] 通过:0 处违规(R1 浅色作容器底 / R2 卡片用页底色 / R3 页面根非页底 / R4 大块区域铺灰底 / R5 输入框底 / R6 区域容器铺页底色 / R7 描边旧族 / R8 className 调色板类 / R9 区域容器铺卡片白带 / R10 卡片内次级块铺页底 / R11 弹层铺页底 / R12 className 静态卡描边 / R13 className 大块灰底 / R14 className 16dp 水平留白 / R15 嵌套同底色 / R16 cardSurface 静息卡描边;${files.length} 个文件)`,
    )
  } else {
    console.log(`[rn-surface-layers] 红:${blocking.length} 处容器底色违反四层契约`)
    for (const item of blocking)
      console.log(`  ${item.file}:${item.line} [${item.key}] [${item.rule}] ${item.detail}`)
  }
  if (warns.length > 0) {
    console.log(`[rn-surface-layers] 提醒:${warns.length} 处待人工确认(默认只报数)`)
    if (verbose)
      for (const item of warns)
        console.log(`  ${item.file}:${item.line} [${item.key}] ${item.detail}`)
  }
  process.exit(blocking.length === 0 ? 0 : 1)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
