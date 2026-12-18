// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 管理面 provider 元数据。
 *
 * `provider_code` 本身只是路由键,但管理页需要回答"它是直连、账号池还是本机桥"。
 * 这张表刻意放在服务层而不是数据库:先让展示语义单源,后续再迁到 provider registry。
 */
import { isRelayProviderCode } from './relay-account-format.js'

export type ProviderRuntimeMode = 'account_pool' | 'local_bridge' | 'http' | 'mock'

const LOCAL_BRIDGE_PROVIDERS = new Set(['qoder'])
const MOCK_PROVIDERS = new Set(['custom', 'mock'])

const DISPLAY_NAMES: Record<string, string> = {
  qoder: 'Qoder',
  trae: 'Trae',
  workbuddy: 'WorkBuddy',
  codearts: 'CodeArts',
  opencode: 'OpenCode',
  zcode: 'Zcode',
  loomy: 'Loomy',
  minimax: 'MiniMax',
  doubao: '豆包',
  lingma: '通义灵码',
  grokbot: 'GrokBot',
  raccoon: 'Raccoon',
  cursor: 'Cursor',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  cohere: 'Cohere',
  swiftapi: 'SwiftAPI',
  custom: '自定义',
}

export function providerRuntimeMode(
  providerCode: string | null | undefined,
  opts?: { hasApiKey?: boolean },
): ProviderRuntimeMode {
  const code = String(providerCode ?? '').toLowerCase()
  if (LOCAL_BRIDGE_PROVIDERS.has(code)) return 'local_bridge'
  if (MOCK_PROVIDERS.has(code)) return 'mock'
  // 账号池平台与直连平台共用 provider_code(doubao/minimax 等既可能是官方直连,
  // 也可能导入账号池)。配置行带独立 API Key 时按 HTTP 直连处理,否则才是账号池。
  if (isRelayProviderCode(code)) return opts?.hasApiKey ? 'http' : 'account_pool'
  return 'http'
}

export function providerDisplayName(providerCode: string | null | undefined): string {
  const code = String(providerCode ?? '').toLowerCase()
  return DISPLAY_NAMES[code] ?? providerCode ?? ''
}

export function runtimeModeLabel(mode: ProviderRuntimeMode): string {
  switch (mode) {
    case 'account_pool':
      return '账号池反代'
    case 'local_bridge':
      return '本机 SDK 桥'
    case 'mock':
      return 'Mock'
    default:
      return 'HTTP 直连'
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
