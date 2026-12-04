// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { GLASS_BLUR_PX } from './glass-spec'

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
import { rnType } from '@ihui/design-tokens'

/**
 * 胶囊高 = AI 输入框外壳单行静态档(62)。
 * 依据 2026-10-20 用户定稿「底部菜单栏的高宽应该跟 AI 输入框一致」。
 * 2026-11-23 输入卡两层化后实际高 98,胶囊仍取原 62、不跟随变高(否则会被撑到 98)。
 */
export const TAB_BAR_HEIGHT_PX = INPUT_AREA_SHELL_HEIGHT_PX

/**
 * 胶囊左右留边 = 输入区容器的同一枚横向 padding(10)。
 * 两端同时成立:RN 侧 InputArea 容器 paddingHorizontal 就是这一枚;小程序侧首页 ai-home
 * 输入栏写的是 `padding: '10rpx 20rpx 20rpx'`,20rpx 在 750 设计稿下 = 10 逻辑像素 —— 同一档。
 */
export const TAB_BAR_MARGIN_H_PX = INPUT_AREA_CONTAINER_PADDING_X_PX

/** 图标盒 24(两端同值,现收进单一源) */
export const TAB_BAR_ICON_SIZE_PX = 24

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
export const TAB_BAR_INDICATOR_INSET_PX = 12

/** 胶囊与上方内容/输入区的间隙 6 */
export const TAB_BAR_GAP_TOP_PX = 6

/**
 * 底部悬浮量 —— **两枚档,语义不同,不是取值分叉**:
 *  - RN 用 *_MIN:无 safe-area 时的兜底悬浮量,真机上取 max(本值, inset.bottom×0.5+4);
 *  - 小程序用 *_MINIAPP:胶囊与页面底的最小间距,安全区由 CSS env(safe-area-inset-bottom) 另加。
 * 两端各引自己那一枚,不得"为了对齐"互相靠拢(合一枚会把某一端的底部距离改错)。
 */
export const TAB_BAR_GAP_BOTTOM_MIN_PX = 8
export const TAB_BAR_GAP_BOTTOM_MINIAPP_PX = 6

/**
 * 选中态光晕半径 6。颜色不入本表(几何表只放几何):两端各自取强调档
 * (RN 用 brandAccent.deep 经 withAlpha,小程序用 var(--color-brand-accent-deep))。
 * 取 deep 而非 DEFAULT 的依据:2026-10-20 同日玻璃底回调至 0.6 后,浅蓝 #8fb8cc 的光晕
 * 压在近乎实底的胶囊上几乎不可见 —— 发光要看得见,就得比底更重一档。
 */
export const TAB_BAR_GLOW_RADIUS_PX = 6

/**
 * 胶囊毛玻璃模糊半径 24(px)。
 *
 * 2026-10-29 收口:此前 RN(TabBar.styles.ts)与小程序(custom-tab-bar/index.tsx)各写一份
 * `GLASS_BLUR_PX = 24`,靠两边注释互指"与对端同值对齐"维持 —— 正是本仓反复记录的
 * "两份副本靠注释同步"反模式,任一端单独改值都不会被任何门发现。两端消费同一枚后,
 * 要改只改 `glass-spec.ts` 的 `GLASS_BLUR_PX.bar`;本常量只是 TabBar 的具名投影。
 *
 * 注意:这是喂给 CSS `blur()` 的半径,不是圆角档位 —— 端点侧取名一律带 `_PX`,
 * 以免圆角单源门 B2 把它误判成本地圆角常量。
 * 原生端(expo-blur)另有一枚 `intensity`(0-100,见 TabBar.tsx),两套机制不同量纲,
 * 视觉对齐靠真机目检而不是数值相等。
 */
export const TAB_BAR_GLASS_BLUR_PX = GLASS_BLUR_PX.bar
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
