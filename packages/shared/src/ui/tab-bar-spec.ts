// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 底部悬浮胶囊(TabBar)的几何单一源 —— RN 端 apps/mobile-rn/src/components/TabBar.styles.ts
 * 与小程序端 apps/miniapp-taro/src/custom-tab-bar/index.tsx 用的是同一个界面元素,此前两端各写
 * 一份同名量(靠两份文件头注的散文互指维持),没有任何门兜底:门 128 按"同名成对文件"配对,
 * 而这两枚文件名不同 ⇒ 它看不见这一族。本文件把那把尺子收成一份实现。
 *
 * 单位:逻辑像素(RN 的 dp 与微信的 px 同尺,不做 rpx 换算 —— 小程序侧凡 rpx 档都已在端内换算完)。
 *
 * 收成一份源之后,跨端对账门 128 对这一族**读不到数字**:它的取档实现只认
 * `const X = <数字>` 这种字面量形状,不跟 import 走。这是「分叉在结构上已被消灭」的代价,
 * 不是判据缺口 —— 前提是两端真的都走转发,那条前提由
 * `packages/shared/src/ui/__tests__/tab-bar-spec-shape.test.ts` 钉住(含反向对照:任一端
 * 被改回字面量即红)。不要把这两枚文件登记进门 128 的 aliases 去"补"这一格:两边都会
 * 读到空,一条恒绿的配对比没有配对更坏。
 */
import { INPUT_AREA_CONTAINER_PADDING_X_PX, INPUT_AREA_SHELL_HEIGHT_PX } from './input-area-spec'
import { ICON_SIZES, rnType, rnSpacing } from '@ihui/design-tokens'

/**
 * 胶囊高 = AI 输入框外壳单行静态档(62)。
 * 依据 2026-10-20 用户定稿「底部菜单栏的高宽应该跟 AI 输入框一致」。
 * 2026-11-23 输入卡两层化后实际高 98,胶囊仍取原 62、不跟随变高(否则会被撑到 98)。
 */
export const TAB_BAR_HEIGHT_PX = INPUT_AREA_SHELL_HEIGHT_PX

/**
 * 矮屏（手机横屏）专属胶囊高 40，并**改布局**：图标在左、标签在右（横排一条）。
 *
 * 2026-12-10 真机定谳：横屏渲染 1640×720px（density 320 ⇒ 360dp 高）时，
 * 竖排胶囊 62 + 24 手势净空 + 6 顶隙 = 92dp，占屏 25.6%，公司页 WebView 只剩约 255dp，
 * H5「我的公司」大标题被切半截（k5 实拍）。矮屏档不做"竖排压扁"（会贴字），
 * 改横排：图标槽 22 + 间距 4 + 标签 11 号 = 一条 22 高内容，胶囊 40 仍有上下各 9dp 呼吸。
 *
 * 矮屏总高 = 40 + 24（手势净空，不可再压）+ 停靠 16 ⇒ 80dp，占 360dp 屏的 22%；
 * 配合 contentPaddingBottom 走单源（原硬编码 180 → 108），内容区从 255dp 回到约 280dp。
 *
 * 不改竖屏基准 62（那是 2026-10-20「与 AI 输入框同高」定稿）。
 */
export const TAB_BAR_HEIGHT_SHORT_PX = 40

/**
 * 矮屏判定阈值（dp）：窗口可视高 < 480 即矮屏。
 * 手机横屏 360~400dp 落此档；竖屏手机（640~900）与平板（700+）不受影响。
 */
export const TAB_BAR_SHORT_VIEWPORT_DP = 480

/**
 * 胶囊左右留边 = 输入区容器的同一枚横向 padding(10)。
 * 两端同时成立:RN 侧 InputArea 容器 paddingHorizontal 就是这一枚;小程序侧首页 ai-home
 * 输入栏写的是 `padding: '10rpx 20rpx 20rpx'`,20rpx 在 750 设计稿下 = 10 逻辑像素 —— 同一档。
 */
export const TAB_BAR_MARGIN_H_PX = INPUT_AREA_CONTAINER_PADDING_X_PX

/** 图标盒 24(两端同值,现收进单一源) */
export const TAB_BAR_ICON_SIZE_PX = ICON_SIZES['2xl']

/** 标签字号 11(未选中) */
export const TAB_BAR_FONT_SIZE_PX = rnType.caption.size

/**
 * 选中态字号 12:比未选中大 1px(2026-10-20 用户定稿「选中时文字稍微放大加粗」)。
 * 截断余量:最宽标签「AI应用商店」11px 占 54px / 单格约 81px,12px 约 60px ⇒ 不截断。
 */
export const TAB_BAR_FONT_SIZE_ACTIVE_PX = rnType.label.size

/** 选中态顶部指示条高 3 */
export const TAB_BAR_INDICATOR_H_PX = 3

/** 指示条左右缩进 12(它画在胶囊内部,与胶囊外留边是两回事) */
export const TAB_BAR_INDICATOR_INSET_PX = rnSpacing.md

/** 胶囊与上方内容/输入区的间隙 6 */
export const TAB_BAR_GAP_TOP_PX = rnSpacing['xs-loose']

/**
 * 底部悬浮量 —— **两枚档,语义不同,不是取值分叉**:
 *  - RN 用 *_MIN:无 safe-area 时的兜底悬浮量,真机上取 max(本值, inset.bottom×0.5+4);
 *  - 小程序用 *_MINIAPP:胶囊与页面底的最小间距,安全区由 CSS env(safe-area-inset-bottom) 另加。
 * 两端各引自己那一枚,不得"为了对齐"互相靠拢(合一枚会把某一端的底部距离改错)。
 */
export const TAB_BAR_GAP_BOTTOM_MIN_PX = rnSpacing.sm
export const TAB_BAR_GAP_BOTTOM_MINIAPP_PX = rnSpacing['xs-loose']

/**
 * 选中态光晕半径 6(小程序端 `drop-shadow` 光晕)。颜色不入本表(几何表只放几何)。
 * 本节是小程序单侧语义,RN 底栏不消费本档。
 * 取 deep 而非 DEFAULT 的依据:胶囊是纯色实底,浅蓝 #8fb8cc 的光晕压在实底上几乎不可见
 * —— 发光要看得见,就得比底更重一档。
 */
export const TAB_BAR_GLOW_RADIUS_PX = 6
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
