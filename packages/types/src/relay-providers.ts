// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 账号池、签到助手与服务商平台编码唯一词表。
 *
 * 服务端解析、Web/Miniapp/RN 号池新增表单、网页一键重登与签到助手都从这里取值，
 * 禁止各端再写第二份平台数组。
 */

/** 支持反代的第三方 AI IDE 平台全集（顺序即接口枚举顺序）。 */
export const RELAY_PROVIDERS = [
  'trae',
  'workbuddy',
  'codearts',
  'qoder',
  'codex',
  'opencode',
  'minimax',
  'zcode',
  'loomy',
  'doubao',
  'lingma',
  'grokbot',
  'raccoon',
  'cursor',
] as const
export type RelayProviderCode = (typeof RELAY_PROVIDERS)[number]

/** 账号池新增可选平台（codearts 无每日签到引擎，如实列出）。 */
export const ACCOUNT_POOL_PROVIDERS = ['trae', 'workbuddy', 'qoder', 'codearts'] as const
export type AccountPoolProviderCode = (typeof ACCOUNT_POOL_PROVIDERS)[number]

/** 签到助手可选平台。 */
export const CHECKIN_PLATFORMS = ['trae', 'workbuddy', 'qoder', 'minimax'] as const
export type CheckinPlatformCode = (typeof CHECKIN_PLATFORMS)[number]
