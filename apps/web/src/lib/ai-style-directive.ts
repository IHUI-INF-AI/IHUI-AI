// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​​‌​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​​​‌​‌‍‍​‌​​​‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​‌​‌‍‍‌‌​‌‌‌​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌​‌​​‍‍​‌‌‌​‌​​‍‍​‌​‌​​‌​‍​​​‌​‌‌​‌‍‍​‌‌​‌‌​‍​​​‌​‌‌​⁠

/**
 * AI 回复风格指令编译器 —— web 侧出口(2026-12-05 下沉)。
 *
 * 实现已搬到 `@ihui/shared/chat`(packages/shared/src/chat/ai-style-directive.ts),
 * 目的:同一账号的同一份风格偏好(语言/语气/篇幅/格式/解释深度/术语表/禁用词/额外要求)
 * 在三端都生效。此前只在 Web 的发送链上编译,换到手机或小程序立刻失效。
 *
 * 本文件只做转出,保留原 import 路径(`@/lib/ai-style-directive`,5 处调用)零改动。
 * AppearanceConfig 在结构上满足共享层的 AiStyleConfig,调用点无需改类型。
 */
export { buildAiStyleDirective, parseGlossary, parseBannedWords } from '@ihui/shared/chat'
export type { GlossaryEntry } from '@ihui/shared/chat'
