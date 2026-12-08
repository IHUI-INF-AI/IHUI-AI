// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 向后兼容转发壳(2026-12-08):真源已上收到 `@ihui/api-client/endpoints/llm-settings`。
 *
 * 为什么留这一行:本目录下 6 个弹窗 + 目录外 2 处(chat/settings、models/QuickKeyDialog)
 * 都按 `./helpers-v2` 取函数,一次性改 8 处引用容易漏;留**只转发、零实现**的一行壳,
 * 引用路径不动而实现只有一份 —— Web 与 RN 从此读同一份封装,不再各写一套。
 *
 * 新增能力请加到 `packages/api-client/src/endpoints/llm-settings.ts`,不要加在这里。
 */
export * from '@ihui/api-client/endpoints/llm-settings'
