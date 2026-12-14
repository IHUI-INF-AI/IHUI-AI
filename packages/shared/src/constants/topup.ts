// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 充值 / 快捷金额档位 —— 前端选择器与后端校验必须同源。
 *
 * 抽出来的起因：`apps/mobile-rn/src/screens/PurchaseScreen.tsx` 与
 * `apps/web/app/(main)/purchase/TopupTab.tsx` 各写一份逐字相同的
 * `[50, 100, 200, 500, 1000, 2000]` 与 1 / 50000 / 100 三个边界值。
 * 这类金额一旦两端不一致，用户会在 App 上看到一档、在网页上看到另一档，
 * 或者 App 允许输入而网页拒绝 —— 属于「同一事实的第二份真相」。
 */

/** 快捷金额档位（元）。 */
export const TOPUP_QUICK_AMOUNTS = [50, 100, 200, 500, 1000, 2000] as const

/** 自定义金额下限（元）。 */
export const TOPUP_MIN_YUAN = 1

/** 自定义金额上限（元）。 */
export const TOPUP_MAX_YUAN = 50000

/** 自定义金额输入框的默认值（元）。 */
export const TOPUP_DEFAULT_YUAN = 100