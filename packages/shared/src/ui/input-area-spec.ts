// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 跨端输入区几何档:值取"两端现档 + 裁决规则",两端组件文件不再各自抄数字。
//
// 刻意只收两端已同值/按规则可定档的一档。ai-home 三层结构(小程序复刻原 InputArea.vue)
// 与 RN 卡片式布局是**变体契约分叉**,其差异档(输入字号 18 vs 14、发送钮 25 vs 40/44、
// 附件缩略图 106.5×60 vs 72×72、emoji 面板小程序独有)未收进来 —— 清单见交付报告待裁决。
// ⚠️ 上面那句"未收进来"是 2026-09-25 票③ 的口径;票④(下一段)已把其中可机器判定的一批
// 收进本表(缩略图盒、发送钮盒、emoji 面板、输入上下限等)。仍待裁决的只剩**输入字号 18 vs 14**
// 一枚 —— 它牵住两端各自的共享档(18 同时是 RN 框外发送钮字形与删除角标盒),见下面清单。
//
// 【2026-12-07 收官裁决】输入字号 18(小程序 ai-home) vs 14(RN 卡片)**裁定为永久变体契约,不再收敛**。
// 依据三条,任一成立即足以否掉"统一成一个值":
//   ① 18 这一档两端共享 —— RN 框外发送钮字形与删除角标盒同取 18。把小程序这枚拉到 14,18 会从
//      "两端同值"翻成"仅 RN 档",守门台账不减反增(与上面"刻意不入表"第 3 条同型机制);
//   ② 两端不是同一个输入形态 —— ai-home 是三层大输入框(可从 80rpx 逐层放大到全屏、6 行起内部滚动),
//      RN 卡片是「文本行 48 + 工具行 32 + 间距 4」两层,行高 20、6 行上限 148 全部按 14 号字反推。
//      改字号必须同时改行高上限、发送钮与计数角标的联动,那是重排版,不是"对齐一个数";
//   ③ 本轮 390×844 双端取证未出现由该字号差导致的断行/裁切/错位缺陷。若将来产品要求"输入区完全同构",
//      正确解法是把输入区收成一份共享实现 + 平台 adapter(P2),而不是把两端字号改成同一个数字。
//   ⇒ 本条自此从"待裁决"转为"已裁决(保留分叉)",产品侧不再挂账,门禁也不再把它当未决项。
//
// 票④(2026-09-26)收编上面那句"未收进来"里可以机器判定的一批:每条都标了
// 【A 两端同值】(两端屏幕上这一档同值:两端都读同一枚常数,或另一端同值落在 CSS/类臂并已注记)
// 或【B 单端档·X】(**只有一端有这一处元素/留白:机制、素材或变体差异,非取值分叉**,
// 措辞与 `intelligent-assistant-spec` 的 IA_ROBOT_DECOR_* / IA_TEXT_INDENT_PX 同形)。
// 裁决口径:票④ 起按 AGENTS §4 compact **取两端较小档**,只有取小会贴边/裁切才取较大并写明;
// 上面 2026-09-25 那批常数(如 INPUT_AREA_VOICE_BTN_GAP_PX)是在"间距取较大者"的旧口径下定档的,
// 两种口径同存于本文件是事实,不得按其中一条去"顺手统一"另一条 —— 那会把已同值的档重新拆开。
//
// 另有六处**刻意不入表**的数字,分两类。第一类的原因相同:该档两端**当前共享且另一端确有出处**;
// 收编单侧会把共用档翻成"仅另一端档",守门 128 台账不减反增(23→24 那一型),端内已就地留注:
//  1) 小程序 `bottom: rpx(112)`(56 与 RN 折叠 FAB 的 56 同档);
//  2) 小程序表情格字级 `rpx(32)`(16 与 RN 图标墨迹同档);
//  3) 小程序 ai-home 输入字号 `rpx(36)` / 行高 `rpx(40)`(18、20 两档 RN 各有多处出处;
//     18 vs 14 的字号分叉本身属变体契约,待裁决,不是本表能单方面定档的);
//  4) 小程序语音钮盒高 `rpx(44)`(22 与 RN 框内放大钮盒同档);
//  5) RN `micInShell.width: 36`(36 与小程序 `w-9` 步同档,且它本身就是 `rnGeometry.tapBox`)。
// 第二类只有一处,原因不同:
//  6) 小程序 default 变体表情面板 `className="h-48"`(折 192)。它是 Tailwind **间距步**而不是
//     端内抄的数字,而 `packages/design-tokens/src/geometry.js` 头注规定"CSS/类名侧尺寸走
//     Tailwind 档位,禁写 px/rpx 字面量" —— 把它换成 `style={{ height: toUnit(192) }}` 读数会
//     变好看,但违反那条口径,故保留类名。它与 ai-home 变体的 90 同属本端两个变体的表情面板,
//     是**本端内部两份取值**而非跨端分叉:统一它等于改 default 变体的观感(192→90),
//     须产品裁决,本表不擅自收编。
//     ⚠️ 旧句"这是本族唯一剩余的差异档"已于 2026-10-28 作废:现读 15 档,逐条见下面 O02 段。

// ── O02 票④(第 ④ 格)收口证据:本族"只剩一份源"────────────────────────────
// 票④当时读数(2026-10-28,**历史值**,现读见下面 2026-11-23 段):
//   findings[InputArea] = diffCount 15(几何仅小程序 10 + 仅 RN 5)/ radiusCount 2 /
//   elementRadiusCount 0;同名档取值冲突(named)= 0、RE 维同名元素 = 0。
// 两条腿的几何档**全部**经本文件取数,端内不再自持"跨端可共享"的数值 —— 两端 import 点:
//   · apps/miniapp-taro/src/components/InputArea.tsx  →  '@ihui/shared/ui/input-area-spec'
//   · apps/mobile-rn/src/components/InputArea.tsx     →  '@ihui/shared/ui/input-area-spec'
//
// ⚠️ 一条实测出来的边界(2026-10-28,本轮试过又撤回):RN 端最后一枚未入表的几何档
//   `catChip.maxWidth: 96`(模型钮截断上限,= web max-w-6rem)**不得**收进本表。
//   试收编时它是"仅 RN 引用、小程序无该元素"的单侧档,守门 128 的 SL 维据此报
//   `SL InputArea 36→37、新增判红 1`(判据:`specLegAudit` 只把基线里已登记的单侧档降为只报数,
//   新出现的单侧档名一律当场判红)。⇒ 单端档的正确去处是**端内留裸数字 + 本头注清单登记**
//   (与上面第 1~5 条同型),不是入表。这条边界由 wiring 测试 ⑪「导出面全覆盖」+ ⑫ 三枚变异钉住:
//   ⑨ 只测**已登记**单端档的归属,拦不住"入表却无人取数"的幻影档(同 AGENTS §0.9「造好没装车 = 没有」)。
//   2026-10-28 两种形态都实测过:① 常数入表 + RN 腿**真接线** ⇒ 值集合不变,但 SL 维按档名算出一条
//   新的单侧引用,`SL InputArea 36→37` 当场判红;② 只入表不接线 ⇒ ⑪ 的幻影档判据红。
//   ⇒ 单端档唯一的合法去处是**端内留裸数字** + 本头注清单 + ⑨ 的归属表登记,不是入表。
//
// 16 档逐条归属 —— 分三类。**没有一条属于"本可同值却各写一份"**。
//
// 2026-11-24 现读(`node scripts/check-cross-end-ui-parity.mjs --json`):
// diffCount 16(几何仅小程序 12 + 仅 RN 4)。
// 本轮动的是**判据**:readGeometry 补上 `min-*`/`max-*` 四型(此前只认 `w-`/`h-` 刻度档与
// `minHeight` 键,`min-h-*` 整族在读数面之外)。补后原「仅 RN 40」当场消失(小程序把同值写在
// `min-h-*` 类名里、判据读不到),16→15 —— 那条从来不是分叉,是判据失明。同批把 VoiceInput
// 的「仅小程序 48」收口(只统一最小高 40,横向/纵向经三轮实测后回滚端内各写一份)。
//
// 2026-11-24 三次重锚(同批修第二处判据漏洞):`NON_GEO_KEY` 补 `shadow` 后,小程序
// `boxShadow: '0 0 8px 0 …, 0 0 22px -2px …'` 的**模糊半径**不再被 `box` 子串当盒档收进集合 ——
// 原「仅小程序 22」是纯假读数,撤销;同时露出两条被它掩盖的单端档(A 组新增的 1 与 8)。
// 计数 15→16 是**更诚实**而不是更糟:假档退场、真单端上账。
//
// 2026-11-23 已收口三对"同元素各写一份"(上一批):
//   ① 展开钮定位盒 20 vs 28    —— RN 腿漂成裸 28,改回本档(见本常量注)
//   ② 输入框撑高上限 120 vs 148 —— 小程序腿写 rpx(240)=120 而注释宣称"与 RN 同值",改指本档
//   ③ 输入行最小高 40 vs 48    —— 小程序写 Tailwind `min-h-10`(=40,且 `min-h-*` 不进几何读数面),改指本档
// 三对收口后两端同值,不再计差。
//
//  A 一端根本没有该元素(往另一端补引用 = 往屏幕上加一个不存在的节点):
//    仅小程序 30    EMOJI_CELL                RN 无表情面板
//    仅小程序 90    EMOJI_PANEL_H             RN 无表情面板
//    仅小程序 146   OVERLAY_BOTTOM_WITH_PANEL 小程序 fixed 全屏浮层;RN 放大走 Modal,无 fixed 浮层
//    仅小程序 192   default 变体 `h-48`       类名档(见上面第 6 条);RN 无面板
//    仅小程序 56    放大浮层基础 bottom `rpx(112)`  RN 无 fixed 浮层(56 与 RN 折叠 FAB 的 56 是巧合同值,不同元素)
//    仅 RN 26       GLYPH_LG                  collapsible 折叠 FAB 加号;小程序无该变体
//    仅 RN 160      端内裸 `maxWidth: 160`     模型名截断上限(同 web max-w-40);小程序 ai-home 无该元素
//    仅小程序 1     附件角标内衬 `padding: '2rpx 10rpx'` 的上下 1px;RN 该角标无同名元素(计数徽章各走自身载体)
//    仅 RN 8        放大态头部 `paddingBottom: rnSpacing.sm`;小程序无展开头这一元素
//
//  B 同一元素、两端按**已裁决**的变体契约取不同档(取任一端会破另一端的版 ⇒ 须产品裁决,
//    不由本表单方面定档;这正是本族 counts 停在 16 而不是被"补数字"抹平的原因):
//    （原「22 小程序语音钮宽 `rpx(44)` ↔ 36 RN `micInShell`」已于 2026-11-24 撤销:该 22 的唯一
//      来源是 `boxShadow` 的模糊半径,属判据误收 —— 它从来不是任何元素的宽度档。）
//    25 AI_HOME_VOICE_BTN_W     ↔ 32 VOICE_BTN_WIDTH      紧凑条 22 行高 vs 卡片 48 行高
//    60 VIDEO_THUMB_H           ↔ 72 THUMB_PX             16:9 内容盒高 vs 方盒边长
//    106.5 VIDEO_THUMB_W        ↔ 72 THUMB_PX             16:9 内容盒宽 vs 方盒边长(素材固有比)
//    250 AI_HOME_INPUT_MAX_HEIGHT ↔ RN Modal 全屏          ai-home 可视区上限 vs 无上限全屏
//
//  C 同槽位留白,两端各由自身机制决定(不是同一个量的两条写法):
//    仅小程序 5     INLINE_GAP                表情格内衬 / 清空与发送图标间距;RN 该槽位是实底钮 marginLeft 4
//    仅小程序 9     SEND_ICON_MARGIN          占位条里裸图标的视觉让位;RN 同位是实底钮 marginLeft 4
//    （原第三条「仅 RN 40 · 输入框右侧让位」已于 2026-11-24 消失:小程序把同值写在 `min-h-*` 类名里、
//      旧读数面读不到,补上四型后两端同值 —— 它不是"让位对象不同",是判据失明。）
//
// ⇒ 结论:本族**无可继续收敛项** —— A 组补引用是造假,C 组量纲不同,B 组是产品裁决面。
//   逐档归属(含每组属于谁)另由 packages/shared/src/ui/__tests__/input-area-wiring.test.ts
//   的 ⑨ 号用例机器钉住:谁往"另一端"补了引用,那条用例就红。
//
// **为什么"把几何维升级到元素×键→值"仍不足以判本族**(2026-11-24 两轮实测;第一轮结论已自我纠正)
//   第一轮:用 `blockOwnerOf` 按「块」反查来源行,得出"小程序侧内联 style 没有元素名" —— **这句是错的**,
//   错在反查口径:按块反查时命中的是 `style` 对象里的属性键(`bottom:` / `borderRadius:`),那是键不是元素。
//   第二轮:改成按 **JSX 宿主标签** 反查(取「包含该字符偏移、且起点最大」的 `<View|Text|ScrollView…>`
//   开放标签,再从标签里取 `className` 的非工具类 token),小程序侧立刻抓到语义名:
//   `input-area` / `search-input` / `search-box1`。RN 侧沿用块级(值住在 StyleSheet 对象里,
//   8/8 都归到键:`thumbClose` / `micInShell` / `inputBare` / `catChip` / `voiceBars` / `sendButton` …)。
//   ⇒ **两端各自都能归到元素名**。真正的缺口不是"归不到",是**两端命名体系不同**:
//   小程序 = kebab-case CSS 类名(`input-area` / `search-input`),RN = camelCase StyleSheet 键
//   (`fieldShell` / `micInShell`) —— 同一元素在两端的**名字就不是同一个**,机器无法同名配对
//   (实测配对结果:16 条单端档逐条去 RN 找同名元素,**命中 0 条**)。
//   ⇒ 元素×键口径的充分前提是**四段**,第④段才是本族真正的门槛:
//     ① 判据升级到元素×键;
//     ② 小程序侧按 JSX 宿主标签归元素(已证可行);
//     ③ RN 侧按 StyleSheet 键归元素(已证可行);
//     ④ **跨端元素名映射表**(kebab ↔ camelCase),手工维护、必须与两端改名同枚提交 ——
//        映射一腐烂,整维立刻退化成"全部配不上",而且比没有这一维更糟:它会**假装判过**。
//   在第④段存在之前,本族的单端档里必然混着"另一端无此元素"与"同元素不同值",机器分不开 ——
//   这正是本表**只登记不取值**的判据依据。
//   （复跑取证:读 `readGeometry().hints` 得来源行 → 小程序侧按 JSX 宿主标签、RN 侧按 StyleSheet 对象
//     归元素名,全程复用门内既有提取,不需要第二套读数面。）

/** 每端注入的单位换算(一个逻辑 px 到该平台数值);泛型把单位类型带出来。 */
import { STROKE_WIDTH, ICON_SIZES, rnType, rnSpacingFor, GEOMETRY_PX, rnSpacing } from '@ihui/design-tokens'

export type GeometryUnit<U extends string | number> = (px: number) => U

/**
 * 放大按钮顶端内缩 6:小程序 `top: rpx(12)` = 6 / RN 放大钮 `top: 6`。两端现值已同,
 * 收一处防分叉。上一轮只搬小程序侧这一处时,RN 的命中外扩/计数浮层仍写裸 6,
 * 巧合的"两端同值"被拆成"仅 RN 档",守门 128 台账 23→24 —— 所以本档必须与下面两枚
 * 同枚提交、两端同时改指本文件,6 才会在两侧文件同时归零。
 */
export const INPUT_AREA_FANGDA_TOP_PX = 6

/**
 * 计数浮层距底 6(RN 端,小程序端不渲染计数器 —— 契约分叉见头注):与上面两枚同源,
 * 收进来是为了两侧文件同时不再出现裸 6(见 INPUT_AREA_FANGDA_TOP_PX 注)。
 */
export const INPUT_AREA_COUNTER_BOTTOM_PX = 6

/**
 * 语音切换按钮与输入框的间距:小程序 `marginRight: rpx(20)` = 10 / RN `marginRight: 6`。
 * 裁决规则 2(间距取两端较大者)→ 10。RN 侧那一枚 6 必须同枚提交改指本档:留着裸 6
 * 而小程序侧的 6 已进 spec,6 就成了"仅 RN 档"(台账 23→24 的成因,机制同
 * INPUT_AREA_FANGDA_TOP_PX 注)。
 */
export const INPUT_AREA_VOICE_BTN_GAP_PX = rnSpacing['sm-loose']

/**
 * 输入行顶部内边距 10:RN `input/inputBare paddingTop: 10`;小程序端对应值在 CSS 类臂
 * (`textareaPadding` 字符串)不具名。与 INPUT_AREA_VOICE_BTN_GAP_PX 同枚入表:两侧文件里
 * 若一侧留裸 10 一侧进 spec,10 就从"两端同值"翻成"仅 RN 档"(与 6 那族同型的账)。
 */
export const INPUT_AREA_INPUT_PADDING_TOP_PX = rnSpacing['sm-loose']

/** 附件文件名跑马字级 10:RN 现值;小程序端同名条字级在 CSS 类臂,不具名。 */
export const INPUT_AREA_DOC_NAME_FONT_PX = rnType.badge.size

/** 附件删除角标内 X 墨迹 10:RN 现值;小程序端删除件走端内图片资产,无墨迹数字。 */
export const INPUT_AREA_ATTACHMENT_CLOSE_GLYPH_PX = ICON_SIZES.xs

/* ───────────────────── 票④(2026-09-26):剩余两端各写的可见几何档 ───────────────────── */

/**
 * 【A 两端同值】缩略图底部"文件名条"高度 16:小程序 `height: rpx(32)` = 16 / RN
 * `docMarquee.height: 16`。现值已同,收进一处只为不再分叉(同一枚压字条,两端各抄一次)。
 */
export const INPUT_AREA_DOC_NAME_STRIP_PX = 16

/**
 * 【B 单端档·RN】输入框正文字号 14:RN `input` / `inputBare` 的 `fontSize`。
 * 依据:字号只能落 design-tokens 既有档(12/14/18/24),14 是 RN 现值且就是 web 的 `text-sm`。
 * 小程序 ai-home 的正文字号是 18(`rpx(36)`)—— 变体契约分叉(首页大输入框),本档刻意不把 18
 * 拉到 14(18 这一档两端共享:RN 框外发送钮字形/删除角标盒也是 18,拆开小程序侧会把 18
 * 变成"仅 RN 档",见头注"刻意不入表"清单同一机制)。
 */
export const INPUT_AREA_INPUT_FONT_PX = rnType.body.size

/**
 * 容器横向留白:取页面留白角色 `SPACING_ROLES.pagePadX`(2026-12-14 改判)。
 *
 * 改判立因:输入区、TabBar 胶囊、页头、页面内容四者必须落在同一条垂直边线上,
 * 否则一屏里会出现「页头 16 / 内容 10 / 胶囊 10」三条边线。此前本枚被 compact 规则
 * 压到 10,与页头 16 差 6dp,是「所有页面左右看着不齐」的直接来源之一。
 * 现在改为引用页面留白角色:改档只改 `packages/design-tokens/src/spacing.ts` 一处,
 * 输入区 / 胶囊 / 首页 / 页头 / 页容器一起动。纵向不同形见 INPUT_AREA_CONTAINER_PADDING_V_PX。
 */
export const INPUT_AREA_CONTAINER_PADDING_X_PX = rnSpacingFor.pagePadX

/**
 * 【B 单端档·RN】容器纵向留白 8。机制差异,非取值分叉:小程序同一处是
 * `padding: '10rpx 20rpx 20rpx'` + CSS 里 `calc(20rpx + env(safe-area-inset-bottom))`
 * (底部留白随安全区动态决定,不是一个可补的固定档),RN 侧安全区由 `useSafeAreaInsets` 在
 * 容器外补偿。上留白两端本来就不是同一个量,强行同值等于把小程序的键盘避让算进静态档。
 */
export const INPUT_AREA_CONTAINER_PADDING_V_PX = rnSpacing.sm

/**
 * 【B 单端档·RN】输入框内左右留白 12。机制差异,非取值分叉:小程序同一处走
 * `textareaPadding` 字符串(`12rpx 134rpx 12rpx 44rpx` / `12rpx 38rpx 82rpx 0`,按是否放大、
 * 是否长文三种形态切换),不具名也无单一档 —— 与 INPUT_AREA_INPUT_PADDING_TOP_PX 同一情况。
 */
export const INPUT_AREA_INPUT_PADDING_X_PX = rnSpacing.md

/**
 * 【B 单端档·RN】紧凑间距步 8(堆叠留白单一档):缩略图行的 gap / 上下留白、参数行的
 * gap / 顶留白、转写行 gap、参数输入行内边距、框外发送钮左边距。
 * 小程序这些位置分别是 20rpx(=10)、10rpx(=5)与原项目 CSS 里的定值,且**没有对应元素**
 * (小程序无缩略图行 gap 的同物:附件条用 `imgs-list` 类臂)—— 属"一端有档、另一端不具名",
 * 按旧口径本可取较大者,但两端元素不是一对一,补过去就是在没有元素的地方造留白。故登记为单端档。
 */
export const INPUT_AREA_STACK_GAP_PX = rnSpacing.sm

/**
 * 【B 单端档·RN】浮层控件右内缩 8(计数浮层 / 放大钮 / 折叠态关闭钮)。
 * 机制差异,非取值分叉:这三处都是 absolute 浮在输入盒内的 RN 控件;小程序端计数浮层与
 * 关闭钮都不渲染(计数器与折叠 FAB 是 RN 变体),放大钮固定贴 `right: 0`(原项目档,见
 * INPUT_AREA_AI_HOME_* 那一组)。
 */
export const INPUT_AREA_CONTROL_RIGHT_PX = 8

/**
 * 【A 两端同值】放大/缩小切换钮的**定位盒边长** 20。
 * 同一元素、两端各写一份:
 *  - 小程序 ai-home 的 `search-right`(放大态)与 `search-right search-suo`(缩小态)两个浮层,
 *    收编前各自写 `width: rpx(40), height: rpx(40)`(= 20px);
 *  - RN 卡片态的 `expandBtn` 浮层写 `width: 20, height: 20`。
 * 三个渲染点是同一个控件(输入框右上角的 ⤢/⤡ 切换钮)的定位盒,两端值本就同档,
 * 但**字面量各写一份** ⇒ 改一端不会带着另一端走(本票要拆的就是这一型)。
 * 依据:与 INPUT_AREA_FANGDA_TOP_PX(该钮的顶端内缩 6,两端已同源)同属一枚钮的两条档,
 * 盒边长与内缩一起收进本表,那一枚钮的位置与尺寸就整体只有一份真相。
 * 收编只动**盒边长**,不动位置:小程序的 `right: 0` 与 RN 的 `right: INPUT_AREA_CONTROL_RIGHT_PX`(8)
 * 是两端各自的位置机制(小程序贴右缘、RN 让开浮层计数),仍留端内,不在本档管辖内。
 *
 * 2026-11-23 复核:RN 侧 `expandBtn` 已漂成裸 `width/height: 28`(本注上文写的 20 只剩小程序在引),
 * 门 128 几何维因此读成"仅小程序档 20 / 仅 RN 档 28"。本轮 RN 改回本档,两端重新同值。
 */
export const INPUT_AREA_EXPAND_BTN_BOX_PX = 20

/**
 * 【B 单端档·RN·裁决】次要文字字号 12(语音区提示/录音时长/参数标题/参数输入),同时是
 * 计数浮层字号:RN 收编前写 11 —— **11 不在 design-tokens 字号档上**,按裁决规则 4
 * 就近吸附到 12。小程序端这些文字在 CSS 类臂,不具名。
 */
export const INPUT_AREA_SECONDARY_FONT_PX = rnType.label.size

/**
 * 【B 单端档·RN】大图标墨迹 26(折叠态 FAB 里的加号)。
 * 变体差异,非取值分叉:collapsible FAB 只有 RN 侧实现(小程序首页用的是原项目常驻输入条),
 * 没有可对齐的另一端。同一常数也被未被任何渲染点引用的遗留样式 `docIcon` 取用 ——
 * 那一条属遗留清理项(另计一票),本票不删,只把裸数字挪出端内。
 */
export const INPUT_AREA_GLYPH_LG_PX = ICON_SIZES['2xl']

/**
 * 【B 单端档·RN·裁决】缩略图行图标墨迹 24:RN 文档缩略图里的 `FileText` 收编前是 26,
 * 而**同一行**的图片/视频占位图标已经是 24(`Film` / `ImageIcon`)。取同行已有的档(compact
 * 较小且是端内既存的第 2 大墨迹档),否则两种缩略图并排时墨迹不齐 —— 这跟"两端各写一份"
 * 是同一型缺陷,只是发生在同一端内部。
 */
export const INPUT_AREA_THUMB_GLYPH_PX = ICON_SIZES['2xl']

/**
 * 【A 两端同值】控件字形档 —— 值就是几何表的 `controlGlyph`,本文件不再抄第二份 14。
 * 依据:裁决规则 4 —— 字号只能落既有档(12/14/18/24),RN 收编前写 15 不在档上,就近取 14。
 * 两条腿的消费面(共用这一枚常数,不再一档多名):
 *  - RN:`inputBare` 框内 ⤢/⤡ 字符字号、模型行 ChevronDown、附件删除 X、放大钮字形;
 *  - 小程序 ai-home:发送/清空图标墨迹、加号(附件钮)墨迹。
 * 历史(本票收的口):上面两枚小程序档此前各挂一枚别名
 * `INPUT_AREA_AI_HOME_ICON_BOX_PX`(注释写 25)与 `INPUT_AREA_AI_HOME_ADD_GLYPH_PX`(注释写 22),
 * 而"首页活体 ai-home 发送/附件键与 RN 同档"那一票已经把两枚别名的**值**改指 `controlGlyph`,
 * 别名与注释却留在原地 —— 同一档挂三个名字,注释还在声称"与 RN 不成对",账面与实态互相打脸。
 * 现并成一名:别名摘除,两端一律引本常数;数值 14 未动,两端观感零变化。
 */
export const INPUT_AREA_CONTROL_GLYPH_PX = ICON_SIZES.sm

/**
 * 【A 两端同值】输入行最小高 48:输入框 `minHeight`、语音区 `minHeight`、语音钮盒 `height`
 * 三处同档(它们同排,上缘要对齐,分两档就会看到一根错位 1px 的缝)。
 *
 * 2026-11-23 收口:小程序**默认变体**(灰底圆角输入行)此前用 Tailwind `min-h-10`(=40) ——
 * 同一元素两端差 8px,且 `min-h-*` 不在几何维的刻度档正则里,这个 40 根本没进读数面
 * (门 128 只看见 RN 的 48,报成"仅 RN 档")。本轮小程序改指本档,两端同值。
 * 小程序 **ai-home** 变体仍是 44rpx(=22) 一行高的紧凑条 —— 那是另一个变体(大输入框外壳),
 * 不归本档管辖。
 */
export const INPUT_AREA_INPUT_MIN_HEIGHT_PX = 48

/**
 * 【B 单端档·RN】大输入框外壳(fieldShell)的上下内边距 6 与描边 1 —— 写成常数是为了让
 * 外壳高度能被推导,而不是让端内再抄一遍。
 *
 * 2026-11-23 用户定档:移动端输入卡改为「文本行 + 工具行」两层,本档仍只表示外壳内衬,
 * 工具行(32)与两行间距(4)另计,见下方 INPUT_AREA_SHELL_HEIGHT_PX 的派生式。
 */
export const INPUT_AREA_SHELL_PADDING_V_PX = rnSpacing['xs-loose']
export const INPUT_AREA_SHELL_BORDER_PX = STROKE_WIDTH.base

/**
 * 【B 单端档·RN】大输入框外壳单行静态高 = 输入行最小高 + 上下内边距×2 + 上下描边×2 = 62。
 *
 * 2026-11-23 输入卡改为「文本行 48 + 工具行 32 + 间距 4」两层,实际静态高 98;本档不再
 * 等于实际外壳高,但仍是**底部 TabBar 胶囊**的高度来源(`TAB_BAR_HEIGHT_PX` 纯别名)。
 * 胶囊不跟随输入卡变高,否则会被一并撑到 98。98 由 RN 端按 spec 的 48/32/4/6/1 现算,
 * 不在 spec 再造第二枚同值档。
 */
export const INPUT_AREA_SHELL_HEIGHT_PX =
  INPUT_AREA_INPUT_MIN_HEIGHT_PX +
  INPUT_AREA_SHELL_PADDING_V_PX * 2 +
  INPUT_AREA_SHELL_BORDER_PX * 2

/**
 * 【B 单端档·RN】语音波形条:整条容器高 32、单条基线高 8(端内按 `8 + (i % 6) * 4` 排齿)。
 * 机制差异,非取值分叉:小程序端语音条是 `.voice-bar-animation` + line1~line30 的 CSS 关键帧,
 * 每根线的高度写死在类里(30 条各一档),没有可与 dp 对齐的单一数字。
 */
export const INPUT_AREA_VOICE_BARS_HEIGHT_PX = 32
export const INPUT_AREA_VOICE_BAR_BASE_PX = 8

/**
 * 【B 单端档·RN】删除角标的命中外扩 8(RN hitSlop 通道,小程序无对应属性)。
 * 贴在缩略图角上且可见盒只有 18,故外扩档与贴容器边的控件不同。
 */
export const INPUT_AREA_CLOSE_HIT_SLOP_PX = 8

/**
 * 【A 两端同值】大输入框(showVoiceMic)内的发送钮 / 麦克风方盒 32。
 *
 * 本条原先登记为「B 单端档·RN 40」,理由是"小程序端这一位置是 `sand_msg.png` 的 50rpx(=25)
 * 裸图标,一者是实底钮、一者是裸图标"。**那个前提已经过期**:首页 ai-home 的发送钮已收成
 * `GEOMETRY_PX.controlBox`(32)的 cta 实底方块(票⑨,`bg-cta` + `ctaForeground` 成对),
 * 与 RN 框内右侧那一枚是同一个控件 —— 于是 40 vs 32 不再是"变体差异",而是同一元素两端各取一档。
 * 取 32 的依据不是"两端较小档",而是这一档已有单一源头:`geometry.js` 的 `controlBox: 32`
 * 注释即引 web `message-input.tsx` 的 `h-8 w-8`,小程序端已按它取数;RN 接回同一枚常数即可。
 * 麦克风钮共用这一枚常数,所以它同步变 32;小程序端语音切换钮另有单端档
 * `INPUT_AREA_AI_HOME_VOICE_BTN_W_PX`,那是"元素形态不同"而非本条的取值分叉。
 * 右侧偏移那条(`INPUT_AREA_AI_HOME_INLINE_GAP_PX` 的派生式)由本常数自动跟随,无需另改。
 */
export const INPUT_AREA_IN_SHELL_BTN_PX = GEOMETRY_PX.controlBox

/**
 * 【B 单端档·RN】附件缩略图盒 72×72(方形,图片/视频/文档同盒)。
 * 媒介差异,非取值分叉:小程序端图片走 `imgs-list-item-img`(CSS `mode="heightFix"`,高度由
 * 类定、宽度随素材),视频走 16:9 内容盒(见 INPUT_AREA_VIDEO_THUMB_*),两端不是同一个盒子。
 */
export const INPUT_AREA_THUMB_PX = 72

/**
 * 【A 两端同值】输入框自动撑高上限 148 / 最小高 48。
 *
 * 2026-11-23 用户定档:移动端默认显示 1 行、随输出最高 6 行。行高取 `rnType.body.lineHeight`
 * (20),故上限 = 48 + 5×20 = 148;超过 6 行由输入框内部滚动,或点右上角四箭头全屏展示
 * 全部内容。
 *
 * 2026-11-23 收口:小程序**默认变体**此前写 `rpx(240)`=120(5 行),同行注释却宣称"与 RN 同值"
 * —— 同一元素两端漏侧(门 128 几何维读成 120 vs 148)。本轮小程序同枚改指本档。
 * 与小程序 ai-home 的 250(INPUT_AREA_AI_HOME_INPUT_MAX_HEIGHT_PX)仍是变体契约分叉:
 * 小程序 ai-home 是可从 80rpx 逐层放大到全屏的大输入框,500rpx 是复刻原项目的可视区上限。
 */
export const INPUT_AREA_INPUT_MAX_HEIGHT_PX = 148

/**
 * 【B 单端档·RN】缩略图删除角标文字阴影纵向偏移 1。
 * 绘制细节,非布局档:小程序端的同类角标是实底色块 + 图片资产,没有阴影通道。
 * 收进本表只为端内不留裸数字;该样式条目当前无渲染点(遗留,清理另计一票)。
 */
export const INPUT_AREA_LEGACY_SHADOW_OFFSET_PX = 1

/**
 * 【B 单端档·RN】遗留删除叉字形的行盒 12。同上一条:条目未被渲染引用,数值入表以免端内
 * 再抄一份 12。若遗留样式被清理,本档随它一起消失。
 */
export const INPUT_AREA_LEGACY_GLYPH_LINE_PX = 12

/* ── 以下为小程序 ai-home(复刻原项目 InputArea.vue)一侧的档 ──
 * 这一族 RN 端**没有同一元素**:RN 卡片态用主题 token + 实底钮,小程序态逐条对齐原项目
 * 的 rpx 定值。全部登记为【B 单端档·小程序】,机制/变体差异,非取值分叉。
 */

/**
 * 【B 单端档·小程序】附件类型角标("文档"/"视频")字号 12。
 * 依据:裁决规则 4 —— 收编前端内写 `rpx(18)` = 9,不在 design-tokens 任何字号档上,
 * 就近吸到最低档 12(取小会小到读不清,故不往 10 走)。RN 端这一位置是 <Play> 矢量角标,无文字。
 */
export const INPUT_AREA_ATTACHMENT_BADGE_FONT_PX = rnType.label.size

/** 【B 单端档·小程序】附件类型角标行盒 16。取 16 与上面那枚文件名条同档,不再第三个"压字条"高。 */
export const INPUT_AREA_ATTACHMENT_BADGE_LINE_PX = 16

/**
 * 【B 单端档·小程序】视频缩略内容盒 106.5×60(=213×120rpx,16:9)。
 * 素材固有比:它是按视频画面比例给的内容盒,与 RN 的 72×72 方形盒不是同一形态
 * (裁决规则 6 点名的"看起来像内容上限/动态测量"那一类,实测它是静态 16:9 盒)。
 */
export const INPUT_AREA_VIDEO_THUMB_W_PX = 106.5
export const INPUT_AREA_VIDEO_THUMB_H_PX = 60

/** 【B 单端档·小程序】ai-home textarea 自动撑高上限 250(=500rpx,复刻原项目)。与 RN 148(6 行)不同形,依据见 INPUT_AREA_INPUT_MAX_HEIGHT_PX 注。 */
export const INPUT_AREA_AI_HOME_INPUT_MAX_HEIGHT_PX = 250

/**
 * 【B 单端档·小程序】全屏放大态浮层的顶偏移 60(=120rpx)。
 * 平台机制差异:这是 fixed 浮层让开原生导航栏与页面标题的偏移,RN 端全屏态走另一套
 * (放大即解除 `maxHeight`,不产生 fixed 浮层),没有可对的另一端。
 */
export const INPUT_AREA_AI_HOME_OVERLAY_TOP_PX = 60

/**
 * 【B 单端档·小程序】全屏放大态在「加号面板已展开」时的底偏移 146(=292rpx = 112rpx 基础
 * 偏移 + 92rpx 面板高)。基础偏移那一支(`rpx(112)` = 56)**刻意留在端内做字面量**:56 这一档
 * 两端共享(RN 折叠 FAB 盒也是 56),把这一支一起收编会让 56 变成"仅 RN 档",台账不减反增。
 */
export const INPUT_AREA_AI_HOME_OVERLAY_BOTTOM_WITH_PANEL_PX = 146

/**
 * 【B 单端档·小程序】发送图标左让位 9(=18rpx)。RN 端两枚操作钮各自的让位是 4(框内)与
 * 8(框外,已收进 INPUT_AREA_STACK_GAP_PX):一者是裸图标的视觉让位、一者是实底钮的外边距,
 * 不是同一处留白,不构成可对的两端。
 */
export const INPUT_AREA_AI_HOME_SEND_ICON_MARGIN_PX = rnSpacing['sm-loose']

/** 【B 单端档·小程序】ai-home 行内 10rpx 留白(表情面板与输入条之间、清空图标与发送图标之间)= 5。 */
export const INPUT_AREA_AI_HOME_INLINE_GAP_PX = rnSpacing['xs-loose']

/** 【B 单端档·小程序】表情面板高 90(=180rpx)、单格 30(=60rpx)。RN 端没有表情面板(契约分叉)。 */
export const INPUT_AREA_AI_HOME_EMOJI_PANEL_H_PX = 90
export const INPUT_AREA_AI_HOME_EMOJI_CELL_PX = 30

/**
 * 【A 两端同值·裁决】图标墨迹 20(O81 票⑤ 取代原 4 枚位图墨迹比常数):
 * 语音/键盘切换钮与"添加附件"加号的墨迹档。依据三处同源:
 *  - RN `InputArea.tsx` 的 `<Mic size={20}/>` 与 `<Keyboard size={20}/>`(同一切换钮的两态);
 *  - 小程序 default 变体这一处一直是 Tailwind `w-5 h-5`(= 20);
 *  - 小程序 ai-home 的 `.search-box1-img` 类臂 38×40rpx,其墨迹高 40rpx = 20。
 * 被删掉的四枚常数(`..._VOICE_GLYPH_TEXT_W/H`、`..._VOICE_GLYPH_VOICE_W/H`)记的是
 * **两张 PNG 素材各自的非方形墨迹比**(38×40 / 50×30rpx),矢量图标是正方形盒,
 * 位图退役后那两对比值不再有载体,故整体并成本枚方形档,不保留死表。
 */
export const INPUT_AREA_GLYPH_MD_PX = ICON_SIZES.xl

/**
 * 【B 单端档·小程序】ai-home 放大/缩小钮墨迹 24(= 收编前位图内联 `rpx(48)`)。
 * RN 端同一处不是矢量图标:输入框里是 `⤢`/`⤡` 字符(取 `INPUT_AREA_CONTROL_GLYPH_PX`),
 * 底部辅助行才是 lucide `Maximize` 18 —— 三处三种载体,取值不同形,故本档只登记小程序这一枚,
 * 数值取原位图墨迹盒以免改观感。
 * (加号/发送/清空三处墨迹**不在本档**:它们与 RN 的控件字形同槽同档,统一引
 * `INPUT_AREA_CONTROL_GLYPH_PX`,见那一枚的"历史"段。)
 */
export const INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX = ICON_SIZES['2xl']

/**
 * 【B 单端档·小程序】ai-home 语音钮盒宽 25(=50rpx)。高度刻意不收:那一行的 22 这一档
 * 两端共享(小程序 44rpx / RN 放大钮 22),把高度收进表会把共用档变成"仅 RN 档"。
 * 与头注"刻意不入表"清单同源。
 */
export const INPUT_AREA_AI_HOME_VOICE_BTN_W_PX = 25
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
