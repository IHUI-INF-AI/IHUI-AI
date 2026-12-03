// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * vendor-infer.ts - Web 兼容出口(2026-12-03 收口)
 *
 * 厂商代码清单、inferVendor、resolveModelVendor 的唯一真源已迁移到
 * `@ihui/shared/model-vendor`，Web / RN / 小程序 / 扩展 / 桌面端共用同一套规则。
 * 本文件只做 web 既有导入路径的兼容 re-export，不再保留第二份规则。
 *
 * 守门 scripts/check-ai-panel-mount-guards.mjs 仍要求 AI 面板从 `vendor-infer`
 * (而非 brand-icon)导入 inferVendor；本出口保证该约束不变。
 */
export * from '@ihui/shared/model-vendor'
