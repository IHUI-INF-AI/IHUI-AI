// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { MOTION_STEPS, rnSpacing } from '@ihui/design-tokens'

/**
 * Tooltip 族的结构与几何单一源(web 薄壳与 RN 薄壳共用),形状照 card-spec / badge-spec / vip-badge-spec。
 *
 * 两端真实实现坐标:
 *  - web 端 = packages/ui-react/src/components/tooltip.tsx(Radix 四件套
 *    Provider / Root / Trigger / Content,`TooltipContent` 是 forwardRef 薄壳,
 *    Tailwind 类承载,hover/focus 触发;2026-12-31 起全站去箭头);
 *  - RN 端  = packages/ui-native/src/tooltip.tsx(单体 `children + content + side`(:9-13),
 *    `Pressable` 长按触发 + `Modal` + `Animated` 自绘定位(:79-105),nativewind 类承载,
 *    无 Arrow,107 行)。
 *
 * 本表只存**取值档**,不存承载形式;承载形式(类名 / 样式表 / Radix prop)留在两端薄壳里。
 * 代价是两端壳必须把本表的**每一个**导出常量都接走并真用 —— 挂了常量却没人消费就是"造好没装车",
 * 由同族判据 packages/shared/src/ui/__tests__/tooltip-wiring.test.ts 逐条判红。
 *
 * 本族要收的**核心档** = 气泡与触发点之间的间距 gap:
 *  - web:Radix `sideOffset`(数值,原 4);
 *  - RN :`TOOLTIP_GAP`(本地常量,原 8,computePosition 里 ± 它)。
 *  2026-12-31 去箭头后统一取 8:4px 会让气泡左边贴进侧栏右边界的渐变区、两个左圆角与右边
 *  白色面板上的右圆角看起来弧度不一致;8 与 RN 原值同档,气泡整枚落在内容区白底上,四角同形。
 *  由 `TOOLTIP_GAP_PX` 收口(裁定见该常量注释)。
 *  其余已同值的五档(圆角 / 横向内边距 / 纵向内边距 / 字号 / 投影)两端**逐字相同** ⇒
 *  本票的作用是**回归锁**:现在零差异不等于永远零差异,任一侧单方面改档都会被 wiring 判据挡回。
 *
 * 承载机制差异(规则6:机制,非取值分叉,逐条登记 —— 允许不同形,**不下沉**):
 *  - **触发机制**:web = hover / focus(Radix Provider 的 :hover 通道);
 *    RN = **长按 300ms**(RN:81 `delayLongPress={300}`,移动端无 hover 通道)。
 *    ⇒ 机制差,不下沉。但"间距"是触发之后气泡落点的**几何**,与触发机制正交 ⇒ 照收;
 *    两端把同一个 GAP 档落进两套完全不同的定位实现里,恰恰证明它不该是两份常量。
 *  - **定位机制**:web 由 Radix Popper 计算(`sideOffset` 是个 prop);RN 由 `measureInWindow`
 *    手算(:63-77 的 computePosition)。同一档的量在两个坐标系里落点形态不同,但**取值同源**。
 *  - `z-popover` + `Portal`(web:19,:24):仅 web。RN 用 `Modal` 全屏层(RN:84),没有 z-index 通道。
 *  - **去箭头**(2026-12-31 李总定调):小圆角白气泡 + 描边小箭头被嫌“太卡哇伊”，
 *    web 与 RN 两端都不渲染箭头(无箭头即无箭头描边与气泡边框的接缝问题)；间距继续按下述 GAP 档，不用箭头补位。
 *  - `animate-in` / `data-[state=closed]:animate-out` / `data-[side=…]:slide-in-*`(web:25):仅 web,
 *    依赖 CSS 动画 + Radix 的 data-attr 通道;RN 进出场走 `Animated.timing`(JS 通道)。
 *    2026-12-19 起两端的**进出场时长、位移与缩放**已收敛到本表 `TOOLTIP_MOTION_*`,机制不同但观感同源。
 *  - 裁剪:两端**都不裁**。web 原先挂 overflow-hidden 是为裁剪外溢的 Arrow；2026-12-31 去箭头后
 *    两端统一保持不裁剪,内容靠 break-words 换行,描边/圆角完整可见。
 *  - 描边承载:web 用 1px 内描边 `ring-1 ring-inset ring-line-container-strong`(不占布局高度,四边绘制一致);
 *    RN 用 `border border-line-container`(nativewind 不继承 web tokens 的边框默认色,且 RN 布局含边框、
 *    16dp 行高下总高仍是整数 30dp)。两端都不再用外部投影(SHADOW_TIER='none')。
 *  - 字色落点:web 落在 Content 根(`text-popover-foreground`,web:24);RN 落在内层 `Text`(RN:97)。
 *  - 类名字面量:两端都写 Tailwind 风格类,但**字面量必须留在两端壳里** —— spec 文件不在
 *    Tailwind / nativewind 的扫描面内,把类名搬进 spec 会让规则根本不产出。
 *  ⇒ 上述不同形由 parity 基线入账(waivers 之外的锚点登记),不算欠债。
 *
 * 单端档(本票**不收**,逐条登记留痕 —— 免得被"已下沉"的账盖掉):
 *  - `MAX_WIDTH = 240`(仅 RN:17):web 端没有这处上限。按规则3 本该"取较大者并让缺失端补同档",
 *    但下沉它等于给 web 端**新加**一条 240px 上限(web 现有长文案 tooltip 会提前折行),
 *    那是产品定档而不是取值收口 ⇒ 维持单端,登记待裁。
 *  - `delayLongPress = 300`(仅 RN:81):触发机制的一部分,不下沉。
 *  - 进出场动效已不再是单端项:时长取共享动效档 `MOTION_STEPS.fast`(200ms),位移取 `rnSpacing.xs`(4px),
 *    缩放统一 95%→100%;两端各用自己的承载通道(web CSS 关键帧 / RN Animated),观感一致。
 *
 * 消费方式:子路径 `@ihui/shared/ui/tooltip-spec`(禁挂根桶:同 card-spec:30-31,
 * 根桶出口会把整棵 src/chat 拉进被检程序,rn-app typecheck 从 0 错变 8 错,O81 实测)。
 * spec 内只存逻辑 px;web 端 1:1(CSS px),RN 端 1:1(逻辑 pt)。
 * 圆角**只给档名不给 px**:px 归 packages/design-tokens/src/radius.js 的 RADIUS_STEPS 与守门 77
 * 单源;本表只记"气泡取哪一档"。
 *
 * 裁定规则(同 card-spec:36-38):规则1 两端现值已同,收一处防再分叉;规则2 同义不同值取 compact
 * 较小档(取小会贴边/裁切才取较大档并写明);规则3 一端有档、另一端没这处留白 → 取较大者并让缺失端
 * 补同档;规则6 平台承载机制差异 → 允许不同形,注明理由。
 */

/**
 * 气泡与触发点的间距 8(2026-12-31 去箭头后定档)。
 * 历史分歧现场:web `sideOffset = 4` vs RN `TOOLTIP_GAP = 8`;去箭头时先收成 4,实拍发现
 * 侧栏 48px 收回态下 4px 会让气泡左缘压进侧栏右边界(触发项右缘 42 + 4 = 46 < 48),
 * 左圆角落在侧栏灰蓝渐变上、右圆角落在白色内容区,肉眼像“两边弧度不一样”。
 * 取 8(规则3 取较大者并让两端同档):web 与 RN 统一 8,气泡左缘 50 完全越过 48 边界,
 * 四角同在白底上;8 也是 RN 原值,只改 web 一处落点,不动触发与进出场机制。
 */
export const TOOLTIP_GAP_PX = rnSpacing.sm

/**
 * 圆角档 'md'(规则1):两端现值均已 `rounded-md`(web:24 / RN:96)。
 * 只给档名不给 px —— px 由 radius.js 单源产出;两端各自把档名映射成本端承载类名。
 */
export const TOOLTIP_RADIUS_TIER = 'md'

/**
 * 横向内边距 12(规则1):两端同为 `px-3` = 12(web:24 / RN:96)。已同值 ⇒ 本票的作用是回归锁。
 */
export const TOOLTIP_PADDING_X_PX = rnSpacing.md

/**
 * 纵向内边距 6(规则1):两端同为 `py-1.5` = 6(web:24 / RN:96)。已同值 ⇒ 回归锁。
 */
export const TOOLTIP_PADDING_Y_PX = rnSpacing['xs-loose']

/**
 * 字号档 'xs'(规则1):两端同为 `text-xs` = 12(web:24 / RN:97)。
 * 只给档名不给 px —— 字号档由两端各自的 Tailwind / nativewind 尺度产出,本表不复制一份 px,
 * 免得同一语义出现两个可改点。
 */
export const TOOLTIP_TEXT_TIER = 'xs'

/**
 * 文本行高 16(2026-12-31 圆角观感治本档):
 * 原先 web 依赖 text-xs 默认行高 13.6px,加 6px 上下内边距与 1px 描边后气泡总高 26.7px 非整数,
 * 上下描边落在半像素抗锯齿行、再叠加向下投影,肉眼像「上下圆角直径不同」。
 * 固定 16px 行高后总高 = 16 + 6×2 = 28px 整数(内描边不占布局高度),四边落在单像素行。
 * web 映射 `leading-4`;RN 映射 Text 的 lineHeight(与 text-label 同值,显式接走防字号档漂移)。
 */
export const TOOLTIP_LINE_HEIGHT_PX = rnSpacing.lg

/**
 * 投影档 'none'(2026-12-31 去箭头后定档):提示气泡改用 1px 内描边浮签,去掉投影。
 * 原先两端同为 shadow-md,但向下 2px 偏移的投影只加重气泡下沿,上沿仍是细线 ⇒ 上下圆角
 * 抗锯齿/明暗不一致,肉眼像“直径不同”;改无投影后四边粗细一致,浮签仍靠描边与底色可读。
 * 只给档名,两端各自映射成本端承载类名(shadow-none / ELEVATION_STEPS.none)。
 */
export const TOOLTIP_SHADOW_TIER = 'none'

/**
 * 提示气泡进出场统一动效(2026-12-19 李总要求「有动画效果、项目统一」):
 *  - 时长取共享动效档 `MOTION_STEPS.fast`(=200ms,设计令牌注释里的「小元素淡入/弹层淡入」档);
 *  - 位移取 `rnSpacing.xs`(=4px),由 web 的 slide-in/out 类与 RN 的 translate 插值共同消费;
 *  - 缓动 web 走 `var(--ease-unified)`,缩放统一 95%→100%(web `zoom-in/out-95`,RN interpolate 0.95→1);
 *  - 系统或应用内开启「减弱动效」时,两端都直接落终态、不播补间。
 * 时长/位移是两端同义的观感档位,必须下沉;承载通道不同形由规则6 放行。
 */
export const TOOLTIP_MOTION_DURATION_MS = MOTION_STEPS.fast

/** 气泡沿出现方向的滑入/滑出位移 4px(与触发点保持起手不压到的紧凑感,独立于 GAP=8)。 */
export const TOOLTIP_MOTION_TRAVEL_PX = rnSpacing.xs
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
