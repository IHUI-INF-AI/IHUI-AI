// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 轮询失败后的退避阶梯（毫秒）—— 3s / 8s / 20s 各补一次，成功即清零。
 *
 * 抽出来的起因：`use-master-health.ts` 与 `use-master-run-pulse.ts` 各写一份逐字相同的
 * `const RETRY_MS = [3_000, 8_000, 20_000]`。这组数字决定「用户点了刷新之后多久能看见结果」，
 * 两处一旦分叉，同一个总览页上两个面板的恢复节奏就会不一致 —— 用户会以为其中一个坏了。
 */
export const POLL_RETRY_MS = [3_000, 8_000, 20_000] as const