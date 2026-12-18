// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnType, rnSpacing } from '@ihui/design-tokens'

/**
 * SectionHeader「区段标题 + 更多」的结构与几何单一源(形状照 back-chevron-spec)。
 * 注:本表面向两端,RN 端唯一渲染腿见下方"两端真实实现",不要按"已共用"引用本表以外的副本。
 *
 * 两端真实实现(2026-10-27 现读):
 *  - RN 端:唯一渲染腿 = packages/app/src/components/SectionHeader.tsx(经 @ihui/rn-app 出口),
 *    几何 1:1 取本表(`SECTION_HEADER_*_PX` 不做 rpx 换算);RN 各屏/共享 feature 已接入,
 *    此前 9+ 屏各自自绘的区段头副本已收口。以下历史段保留,用于解释 2026-10-27 之前
 *    "本表在 RN 侧零渲染腿"为何成立(当时摘除后无替代件,各屏仍在屏内自绘):
 *    曾在的那一份 packages/app/src/components/SectionHeader.tsx
 *    是 RN 形态(View/StyleSheet)并由同目录 barrel re-export,但全仓没有任何屏具名取用它,
 *    2026-09-30 随 O92 票摘除(判据:零具名消费者 + 零深导入;摘除后 @ihui/rn-app 也不再出口该名);
 *    course-tab 与 learn 两屏里检索到的同名命中,是各自在屏内自绘的局部渲染函数
 *    (取证:两屏各有一处以自绘函数排「标题 + 更多」头部),与本表、与该组件都无引用关系。
 *    2026-10-27 立项派单重建该件并逐屏接线,RN 侧自此有单一源。
 *  - 小程序端**只有一条渲染腿** = apps/miniapp-taro/src/components/adapters/SectionHeader.taro.tsx
 *    (pkg-learn / pkg-shop 经适配层)。2026-09-29 实测更正本段原文:它写的是"两条渲染腿 =
 *    apps/miniapp-taro/src/components/SectionHeader.tsx(页面直连)与 …(经适配层),两条腿同取本表"。
 *    前半句"同取本表"是真的(两份的 SECTION_HEADER_* 取值集合逐字相同),后半句"页面直连"已经不做:
 *    那一份**没有任何消费者**,由两把互相独立的尺子各自量到 —— ① 按 import **绑定名**解析说明符的归因
 *    (阳性对照同一把尺量到 LineIcon 119 个、ThemeRoot 153 个消费点,证明它看得见在役件);② 穷尽
 *    `…/components/SectionHeader` 说明符的 git grep,默认导出形态也在内。`components/index.ts` 也没递它。
 *    P2-F 接线把三个页面切到适配层之后,它就成了"引用同一张表、却不在任何屏上"的副本;而它与适配层
 *    **并不等价** —— 适配层接 colorScheme 注入,它不接 ⇒ 谁按名字误接它,拿到的是一份静默脱主题的头部。
 *    所以本枚把它删掉,并把这段改成实测口径:留着一句"两条腿"比少一个文件危险得多 —— 它会让人以为
 *    改一条腿就算收口,而屏上其实只有一条。
 *    ⚠️ **这条删除需要每次合并后复核**:首次落地 f04590afb8 被并发 union 合并 26537d0fca 按
 *    "本侧整棵树"整份带回 —— `union-converge` 的构造刻意**不传播对侧删除**(那是为"零丢失"付的代价),
 *    而守门 100 的 A1 只管"新增文件被吞",单文件删除复活对它结构失明。复核一句:
 *    `git cat-file -e HEAD:apps/miniapp-taro/src/components/SectionHeader.tsx` 应当失败。
 *    (守门 99 对这枚删除判放行,但它的理由是"同名同后缀件仍在库",指的是 packages/app 那份 **RN 形态**件,
 *    不是这条小程序腿的等价物 —— 那一格属该门 E2 的口径边界,不得当成本段的佐证引用。)
 *    ⚠️ **上述"判放行"自 O92 票④ 起已不再成立,且这条复活真的发生过第二次**:2026-10-09 按本节复核判据
 *    现问,该路径仍在 HEAD(即 f04590afb8 的删除自 26537d0fca 带回后一直无人复删);而同名的 packages/app
 *    那份也已被摘除,于是门 99 的 E2 两面都够不上替代路径,本轮复删落地时它对**本件判红**并点名两处
 *    "引用方" —— 逐条读原文均为其他守门的测试夹具字符串(check-cross-end-ui-parity 自检㊪ 传的构造路径
 *    数组、check-glyph-arrow-icon 的 only() 内存夹具源码串),不是对本件的在役引用。处置按门 99 自己给的
 *    合法出口走:在 scripts/staged-deletions-allowlist.json 登记该路径并逐条写明取证,**不改别人守门的取证面**。
 *    ⇒ 通用教训:一句"某道门对这次删除判放行"是**当时**的读数,不是永久事实;被删件的同名同伴一旦被摘,
 *    同一枚删除就会从"放行"变成"判红",而下一个人只会看到门红、看不到门为什么红。
 *
 * 消费方式只能是子路径 `@ihui/shared/ui/section-header-spec`(禁挂根桶)。
 * spec 内只存逻辑 px;小程序端换算 `(px) => rpx(px * TARO_RPX_PER_PX)`,RN 端 1:1。
 *
 * 取值裁决(2026-10-28 收口第二刀):标题区几何住本表;「更多」入口的**文字字号与箭头字形同档**
 * (§4 定 12:web `text-xs` + `ChevronRight h-3 w-3`、RN MoreLink `ICON_SIZE`、小程序 `24rpx`),
 * 本表只存这一枚 `SECTION_HEADER_MORE_FONT_PX`,**箭头尺寸由它派生**,端内不再各写一个 12 / 24rpx。
 * 改这行之前那一版写的是"字号/箭头不在本表(…小程序 24rpx,RN 侧由 MoreLink 单源)"——
 * 那句话把同一枚档留成了三份(web 类名 / MoreLink 局部常量 / 小程序裸 24rpx),与"一份源 + 两端注入"
 * 相反;现读 2026-10-28:两端箭头实渲宽度都是 12(小程序 `size={24}` 经 `rpx()` = 24rpx = 12px)。
 * 箭头与文字的间距是**另一档** `SECTION_HEADER_ARROW_MARGIN_LEFT_PX`(rnSpacing['2xs']=2),两档别混。
 */

/** 每端注入的单位换算(一个逻辑 px 到该平台数值);泛型把单位类型带出来。 */
export type GeometryUnit<U extends string | number> = (px: number) => U

/**
 * 标题字号 16:RN 端现档;小程序端原 28rpx = 14、适配层原 14。规则 2 取可读更稳的一档,
 * 且与 NavBar 标题(16)同档,区段头与页头不再两级分叉。
 */
export const SECTION_HEADER_TITLE_FONT_PX = rnType.title.size

// 标题字重 700 与「行内居中 + 单行省略」的三件套由承载端自持(小程序适配层
// SectionHeader.taro 的 textStyles.title / RN 同名文件同形)——2026-10-27 撤零消费出口
// SECTION_HEADER_TITLE_FONT_WEIGHT 与 sectionHeaderTitleStyle。

/** 副标题字号 12:两端现值已同(小程序 `text-[length:24rpx]` / RN 12)。 */
export const SECTION_HEADER_SUBTITLE_FONT_PX = rnType.label.size

/** 副标题与标题间距 8:两端现值已同(小程序 `ml-2` / RN `marginLeft: 8`)。 */
export const SECTION_HEADER_SUBTITLE_GAP_PX = rnSpacing.sm

/** 「更多」入口与左侧内容区的间距 8:两端现值已同(小程序 `ml-2` / 适配层 marginLeft 8)。 */
export const SECTION_HEADER_MORE_MARGIN_LEFT_PX = rnSpacing.sm

/**
 * 文字与箭头图标间距 2:小程序 `4rpx` = 2、适配层 `toRpx(2)` 同值。
 * **小程序腿单侧**:RN 腿不渲染箭头图标(「更多」是纯文字 + 图标由 MoreLink 自带),故 RN 不消费本档 ——
 * 属结构差异,不是分叉;门 128 的 SL 维报「仅小程序引用」是准确的。
 */
export const SECTION_HEADER_ARROW_MARGIN_LEFT_PX = rnSpacing['2xs']

/**
 * 「更多」文字字号 12:两端现值已同(RN MoreLink LABEL_FONT_SIZE 12 / 小程序适配层 `toRpx(12)`);
 * 收一处防分叉。
 * **箭头字形同档**:箭头与标签必须同比(MoreLink 头注:系统字号放大时两者一起长),
 * 故 RN `ICON_SIZE` 与小程序 LineIcon `size` 都从这一档取,不再各写 12 / 24rpx。
 */
export const SECTION_HEADER_MORE_FONT_PX = rnType.label.size

/**
 * 标题前品牌竖条宽度 3(逻辑 px):2026-12-17 美化细化的品牌语言(暖金竖条,默认关闭、
 * 仅高频核心页显式 `accent` 开启)。竖条高度/右边距走 rnSpacing 档,宽度是独立设计档,住本表。
 */
export const SECTION_HEADER_ACCENT_WIDTH_PX = 3

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
