// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * v2 LLM 设置 helpers —— 唯一实现在 `@ihui/api-client` 的 `endpoints/llm-settings.ts`。
 *
 * 2026-12-15:本文件原是 302 行逐字副本(与 api-client 版只差 5 行 import 路径),
 * 改为再导出,杜绝同一件事的第二套实现(§6 单一真相源)。新增端点只改 api-client 那一份。
 */
export * from '@ihui/api-client'
// 2026-12-15 补:包的公开面里没有 llm-settings 这一份 —— api-client 的 index 无法
// `export *` 它,因为 `UserLlmProvider` 与 endpoints/llm.ts 的同名 interface 冲突。
// 缺了它,createModelV2 / createProviderV2 / EMPTY_MODEL_FORM / EMPTY_PROVIDER_FORM
// 全部取不到,QuickKeyDialog 与共享 LLM 设置页双双 Build Error
// ("Export createModelV2 doesn't exist in target module")。
// 按包 exports 的 `./endpoints/*` 子路径显式取第二份,并把 UserLlmProvider 指向
// 带 healthStatus / usage30d 等增强字段的严格版,消掉两处同名的歧义。
export * from '@ihui/api-client/endpoints/llm-settings'
export type { UserLlmProvider } from '@ihui/api-client/endpoints/llm-settings'
