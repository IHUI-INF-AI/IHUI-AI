// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { ICON_SIZES, rnType, rnSpacing } from '@ihui/design-tokens'

/**
 * FloatBox 族 —— 结构与几何单一源(小程序端与 RN 端共用),形状照 loading-spec / section-header-spec。
 *
 * 本票(O81 票④)的关键结论(2026-09-26 源码实读,先于任何取值裁决):
 * 两端虽同名,却是**两个不同的 UI**——
 *  - 小程序端 `apps/miniapp-taro/src/components/GlobalFloatBox.tsx` = **右下角悬浮按钮组**
 *    (赚米/客服/反馈 三个入口 + 收起箭头),样式**全部是内联 `style={{...}}` 对象、
 *    取值为带引号的 rpx 字符串**(如 `'118rpx'`、`'28rpx'`)。这就是守门 128 把这一侧的
 *    样式语言读成 `none` 的原因:门只认 `className` 与 `StyleSheet.create` 两种形态,
 *    引号字符串里的数字结构上读不到。门当时唯一读到的小程序档 18,来自
 *    `<LineIcon size={36}>`(小程序端裸数字按 rpx 量纲 ⇒ 36/2=18px)。
 *  - RN 端 `apps/mobile-rn/src/components/FloatBox.tsx` = **顶部居中悬浮消息 toast**
 *    (fade in/out、4 种 type、多条堆叠由上层 Portal 按 index 累加),载体是绝对定位覆盖层。
 * 所以台账读数「仅 RN 档 8/10/14/16/20/80」不是"小程序端缺一档、RN 端多一档"的取值分叉,
 * 而是**同名不同物**——大部分档各属自己那一端的载体,不存在可"补"的对应槽位。
 *
 * 裁决口径(逐条见各常量注释):同语义槽位(浮层内图标墨迹 / 正文字号 / 正文行高)收进本表、
 * 两端同取;单端载体档(toast 顶偏移/内边距/行距)照 task 票「spec 只喂一端」的口径收进本表
 * 并标明载体归属,**不造新档、不给另一端补数字凑平**;两端都不收的残留(死字形回退样式、
 * 小程序按钮组自身盒档)在文末如实登记。
 *
 * 消费方式只能是子路径 `@ihui/shared/ui/float-box-spec`(禁挂根桶:根桶会把整棵 src/chat
 * 拉进被检程序,实测 rn-app typecheck 从 0 错变 8 错;`ui/index.ts` 桶也刻意不加这一行,
 * 与 loading-spec / section-header-spec 同形态)。spec 内只存逻辑 px;
 * 小程序端换算 `(px) => rpx(px * TARO_RPX_PER_PX)`,RN 端 1:1。
 */

/* ───────── 两端同语义槽位(两端都从这几档取数) ───────── */

/**
 * 浮层内图标墨迹 18:小程序端 LineIcon size 36rpx = 18,toast 端 ICON_SIZE 18
 * (含收起箭头,与 toast 状态图标同档)—— 两端现值已同,收一处(规则 1)。
 * 2026-11-23 变更:小程序端三个功能按钮去掉文字标签后图标单独承重,放大到 72rpx=36
 * (与 RN GlobalFloatBox 的 ICON_SIZE=36dp 同物理尺寸);那一档属按钮组载体专属,不进本表,
 * 本档此后只覆盖小程序收起箭头与 toast 状态图标。
 */
export const FLOAT_BOX_ICON_SIZE_PX = ICON_SIZES.lg

/**
 * 浮层正文字号 14:小程序端按钮 caption 28rpx = 14,toast 消息 FONT_SIZE 14 —— 两端已同(规则 1)。
 * 14 落既有字号档(12/14/18/24),未新增档(规则 4)。
 */
export const FLOAT_BOX_FONT_SIZE_PX = rnType.body.size

/**
 * 浮层正文行高 20:toast 端已显式 20;小程序端此前未显式设档(吃各端默认行盒)。
 * 规则 3「一端有档另一端无 ⇒ 取较大者并让缺失端补同档」→ 小程序端补 20。
 * caption 均为单行短文案,20px ≥ 14px 字形,无截断风险;两态(展开/收起)不改变这一行。
 */
export const FLOAT_BOX_TEXT_LINE_HEIGHT_PX = 20

/* ───────── 浮窗按钮组载体几何(小程序 GlobalFloatBox / RN GlobalFloatBox 两端同取) ───────── */

/** 浮窗盒宽 59(小程序 118rpx) */
export const FLOAT_BOX_WIDTH_PX = 59
/** 浮窗最小高度 170(小程序 340rpx) */
export const FLOAT_BOX_MIN_HEIGHT_PX = 170
/** 展开态距屏幕右缘 10(小程序 20rpx) */
export const FLOAT_BOX_RIGHT_OFFSET_PX = 10
/** 收起态距屏幕右缘 -120(小程序 -240rpx),负值表示滑出屏幕右侧 */
export const FLOAT_BOX_COLLAPSED_OFFSET_PX = -120
/** 展开态到收起态的右移距离(10 → -120 = 130),RN 用 translateX 平移同一距离 */
export const FLOAT_BOX_COLLAPSED_TRANSLATE_X_PX =
  FLOAT_BOX_RIGHT_OFFSET_PX - FLOAT_BOX_COLLAPSED_OFFSET_PX
/** 距底部安全区 55(小程序 110rpx + env(safe-area-inset-bottom)) */
export const FLOAT_BOX_BOTTOM_OFFSET_PX = 55
/** 展开态收起箭头相对盒子左缘 -80.5(小程序 -161rpx) */
export const FLOAT_BOX_ARROW_LEFT_OPEN_PX = -80.5
/** 收起态箭头相对盒子左缘 -18.5(小程序 -37rpx) */
export const FLOAT_BOX_ARROW_LEFT_COLLAPSED_PX = -18.5
/** 内容区纵向内边距 7(小程序 14rpx)：由 14dp 档折半派生，保持原像素不变 */
export const FLOAT_BOX_CONTENT_PADDING_Y_PX = rnSpacing['md-loose'] / 2
/** 功能按钮纵向间距 2.5(小程序 5rpx)：由 10dp 档四等分派生，保持原像素不变 */
export const FLOAT_BOX_ITEM_MARGIN_Y_PX = rnSpacing['sm-loose'] / 4
/** 功能按钮图标 36(小程序 72rpx),三枚纯图标按钮共用 */
export const FLOAT_BOX_ACTION_ICON_SIZE_PX = ICON_SIZES['4xl']

/* ───────── RN 端载体(顶部覆盖层 toast)专属档 ───────── */

/**
 * 以下档只喂 apps/mobile-rn 的 FloatBox 及其上层 Portal:小程序端没有"顶部自动消失的
 * 消息 toast"这一载体(它的浮层是页内 fixed 的右下角按钮组),**机制差异,非取值分叉**(规则 6)。
 * 收进本表的理由与 task 票口径一致:"小程序端无对应载体的档不造给小程序,但数收进 spec、只喂 RN 侧"。
 */

/**
 * toast 起始 y 偏移 104:原值 80 会让提示条压在 56 高的玻璃顶栏下沿(实拍 y=160~245,
 * 顶栏底 188),既挡标题又破坏"玻璃浮层"的层次。抬到 104 后提示条从顶栏下沿 20dp 起,
 * 不再与页头重叠。对外导出名 FLOAT_BOX_TOP_OFFSET 保持不变。
 */
export const FLOAT_BOX_TOAST_TOP_OFFSET_PX = 104

/** toast 横向内边距 16:toast 盒子内衬,小程序按钮组无此元素(其留白是自身档,见文末登记)。 */
export const FLOAT_BOX_TOAST_PADDING_X_PX = rnSpacing.lg

/** toast 纵向内边距 10:同上,仅 toast 载体消费。 */
export const FLOAT_BOX_TOAST_PADDING_Y_PX = rnSpacing['sm-loose']

/** toast 内图标与正文间距 8:toast 是横排行,小程序按钮组是纵向堆叠,无同名槽位。 */
export const FLOAT_BOX_TOAST_ROW_GAP_PX = rnSpacing.sm

/**
 * 多条 toast 堆叠步进 8:由上层按 index 在 TOP_OFFSET 基础上累加(对外导出名
 * FLOAT_BOX_STACK_GAP 保持不变)。小程序端无此堆叠机制。
 */

/* ───────── 未收进本表的残留(如实登记,不是遗漏) ───────── */

/**
 * 1) RN 端 `styles.icon` 是文本字形图标的**回退样式,当前无人引用**(渲染走 lucide 组件)。
 *    其行高已于 2026-09-26 改为引用本表的 `FLOAT_BOX_TEXT_LINE_HEIGHT_PX`(同值 20,端内不再留
 *    第二份数字 —— 小程序端 FloatBox 的 caption 行高取的就是这一档,同锚即同值);剩下的
 *    ICON_FONT_SIZE=16 在本表**无对应档**:web 端没有同一元素可作依据(实测 `apps/web/src/components/
 *    ui/float-indicator.tsx` 是滚动圆点轨、`common/Toaster.tsx` 无几何),而它所在样式不被任何渲染
 *    引用 ⇒ 按"另一端不渲染该元素不硬拉平"处理,须记台账 waiver(或由持有人清理死样式后自然消失);
 *    **不得**为一个不上屏的数字新增"只喂一端"的共享档。删除整个死样式属逻辑清理,仍超出几何票边界。
 *    ⚠️ 读数口径提醒(2026-09-26 实测):守门 128 的 `main()` 调 `audit(pairs, text, baseline)` 时
 *    **没有把 `collect()` 已算好的 `tiers` 传下去**(`audit` 第 4 形参默认 `{}`),于是现网读数看不见
 *    任何"已收进 spec 的数字"—— FloatBox 现读「仅 RN 档 16/20」正是这一格造成的:那两档来自端内
 *    裸数字,而两端经 spec 取的 14/18/20 与 toast 载体档 8/10/80 全都不进集合(把 tiers 传进 audit
 *    后同一份源码实测读数是「仅 RN 档 8/10/16/80」)。后果:**改档时"读数变小"不等于"两端同值"**,
 *    同值的证据只能取"两端是否引用同一档名"，不得拿这张尺子的绿灯当交付结论。
 * 2) 小程序端按钮组自身载体几何(盒宽 118rpx、minHeight 340rpx、展开 right 20rpx /
 *    收起 right -240rpx、bottom 9%、箭头命中块 40×100rpx 与 left -161/-37rpx、
 *    内容纵 padding 14rpx、按钮间距 margin 5rpx、功能按钮图标 72rpx、按钮内衬 12/16rpx):RN 端没有
 *    这一 UI,**不为它新造"只喂一端"的共享档**(规则 6 允许不同形),原样留在
 *    apps/miniapp-taro/src/components/GlobalFloatBox.tsx 内联样式里。
 *    2026-11-23 起三个按钮的文字标签已删(赚米/客服/反馈只剩图标),原"图字距 6rpx、字距 2rpx"随之消失;
 *    功能按钮图标由 36rpx 放大到 72rpx(与 RN GlobalFloatBox 36dp 同物理尺寸),命中区由内衬撑到 96rpx。
 * 3) z-index(1000/1004/1005/9999)属守门 27/28 射程,本票明确不碰。
 */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
