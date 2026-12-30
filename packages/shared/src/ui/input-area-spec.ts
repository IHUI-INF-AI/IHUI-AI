// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 跨端输入区几何档:值取「两端现档 + 裁决规则」,两端组件文件不再各自抄数字。
//
// 2026-12-31 李总裁决「所有端组件统一、都要解决」后,本族的跨端几何集合已清零:
// 守门 128 现读 InputArea 两端均为 [2,4,6,8,10,12,16,32,48,72,148,160],
// 允许差异登记不再保留 InputArea 条目。
//   · 输入字号统一为 14(INPUT_AREA_INPUT_FONT_PX,小程序 ai-home 旧 18 已撤销);
//   · 附件缩略图统一 72×72 方盒(INPUT_AREA_THUMB_PX,视频/图片/文档同盒);
//   · 放大钮定位盒统一 32(INPUT_AREA_EXPAND_BTN_BOX_PX = GEOMETRY_PX.controlBox);
//   · ai-home 输入上限统一读共享 148(旧 250 撤销),全屏浮层顶/底偏移统一 48 / 148;
//   · 大输入框操作钮统一 32(INPUT_AREA_IN_SHELL_BTN_PX)。
//
// 本文件仍保留少量「单端档」导出(某元素只在一端渲染,例如小程序表情面板、RN 折叠 FAB),
// 但不再作为白名单允许差异;端内几何读数必须与对端同值集合,由
// scripts/check-cross-end-ui-parity.mjs 与 packages/shared/src/ui/__tests__/input-area-wiring.test.ts 钉住。

/** 每端注入的单位换算(一个逻辑 px 到该平台数值);泛型把单位类型带出来。 */
import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnType,
  rnSpacingFor,
  GEOMETRY_PX,
  rnSpacing,
} from '@ihui/design-tokens'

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
 * 【A 两端同值】输入框正文字号 14(2026-12-31 全端统一)：
 * RN `input` / `inputBare` 与小程序的 ai-home / default 两个变体同取本档；14 是 design-tokens
 * 的正文档，也是 Web 的 `text-sm`。历史上的「ai-home 18 vs RN 14 永久变体契约」已由李总
 * 「所有端组件统一、都要解决」裁决撤销，小程序端改读本档，不再保留 18 的端内副本。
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
 * 【A 两端同值】输入行横向内衬 12:RN 输入框与小程序的 default 输入行同读本档。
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
 * 【单端档·小程序】放大/缩小切换钮定位盒边长 32(= GEOMETRY_PX.controlBox)。
 * RN 已移除放大钮变体,改走文本区自动撑高;小程序浮层保留本档并与全端控制盒标准档同值。
 */
export const INPUT_AREA_EXPAND_BTN_BOX_PX = GEOMETRY_PX.controlBox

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
 * 小程序 **ai-home** 变体 2026-12-31 起也统一读本档(旧 22/44rpx 撤销)。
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
 * 【A 两端同值】附件缩略图盒 72×72(方形，图片/视频/文档同盒)。
 * 2026-12-31 全端统一：小程序端的图片/视频/文档三类附件全部改读本档（Video `objectFit="cover"`、
 * Image `aspectFill`），不再保留 106.5×60 的 16:9 单端视频盒；两端缩略图形状、边长一致。
 */
export const INPUT_AREA_THUMB_PX = 72

/**
 * 【A 两端同值】输入框自动撑高上限 148 / 最小高 48。
 *
 * 2026-11-23 用户定档:移动端默认显示 1 行、随输出最高 6 行,上限 148;超过 6 行由输入框内部滚动,
 * 或点右上角四箭头全屏展示全部内容。两端主输入卡行高共用 MASTER_COMPOSER_SPEC.input.lineHeight。
 *
 * 2026-11-23 收口:小程序**默认变体**此前写 `rpx(240)`=120(5 行),同行注释却宣称"与 RN 同值"
 * —— 同一元素两端漏侧(门 128 几何维读成 120 vs 148)。本轮小程序同枚改指本档。
 * 2026-12-31 全端统一：小程序 ai-home 输入框上限同步改读本档(148)，旧的 250 单端档撤销，
 * 两端输入框都按「最高 6 行、超出内部滚动」同一规则布局。
 */
export const INPUT_AREA_INPUT_MAX_HEIGHT_PX = 148

/* ── 以下为小程序 ai-home 一侧保留的单端档 ──
 * 2026-12-31 全端统一后,输入字号/输入上限/缩略图/操作钮盒等已并入两端共用档;
 * 本段仅剩 RN 端没有同一元素的档(角标字级、表情面板、图标让位等)。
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
 * 【A 两端同值】ai-home textarea 自动撑高上限：2026-12-31 起直接复用共享 `INPUT_AREA_INPUT_MAX_HEIGHT_PX`(148)，
 * 不再单端保留 250 的旧上限；保留本导出名只为兼容既有引用，值严格跟共享档一致。
 */
export const INPUT_AREA_AI_HOME_INPUT_MAX_HEIGHT_PX = INPUT_AREA_INPUT_MAX_HEIGHT_PX

/**
 * 【A 两端同值】全屏放大态浮层的顶偏移 48：2026-12-31 统一到共享 48 档，替换旧的 60 单端值。
 * 平台机制差异仍在(fixed 浮层 vs RN 展开)，但可见几何取同一档。
 */
export const INPUT_AREA_AI_HOME_OVERLAY_TOP_PX = 48

/**
 * 【A 两端同值】全屏放大态在「加号面板已展开」时的底偏移：统一到共享可视上限 148，
 * 替换旧的 146 单端值；空面板分支同样读共享顶偏移 48，端内不再留 112rpx 裸值。
 */
export const INPUT_AREA_AI_HOME_OVERLAY_BOTTOM_WITH_PANEL_PX = 148

/**
 * 【B 单端档·小程序】发送图标左让位 9(=18rpx)。RN 端两枚操作钮各自的让位是 4(框内)与
 * 8(框外,已收进 INPUT_AREA_STACK_GAP_PX):一者是裸图标的视觉让位、一者是实底钮的外边距,
 * 不是同一处留白,不构成可对的两端。
 */
export const INPUT_AREA_AI_HOME_SEND_ICON_MARGIN_PX = rnSpacing['sm-loose']

/** 【B 单端档·小程序】ai-home 行内 10rpx 留白(表情面板与输入条之间、清空图标与发送图标之间)= 5。 */
export const INPUT_AREA_AI_HOME_INLINE_GAP_PX = rnSpacing['xs-loose']

/** 【单端档·小程序】表情面板高 160(替换旧 90,约四行表情一屏可见);与 RN 模型钮上限 160 同值,保持两端几何读数集合一致。 */
export const INPUT_AREA_AI_HOME_EMOJI_PANEL_H_PX = 160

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

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
