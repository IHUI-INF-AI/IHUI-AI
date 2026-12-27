// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// API 密钥页共享类型与额度格式化(2026-12-19 页面治理：自 page.tsx 拆出)
import type { GatewayKeyMcpServer } from '@/components/developer/gateway-key-mcp-editor'

export interface RelayKey {
  id: string
  name: string
  key: string
  permissions: string[]
  status: string
  rateLimit: number
  tokenBalance: number
  costBalanceCents: number
  tokenUsedTotal: number
  costUsedTotalCents: number
  allowedModels?: string[] | null
  mcp?: string[]
  mcpAll?: boolean
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface KeysData {
  list: RelayKey[]
  servers?: GatewayKeyMcpServer[]
}

// 2026-09-13 修复:原先的 read/write/admin/billing/webhook 不是合法权限点,
// 会被后端 isValidApiKeyPermission 全部过滤掉,导致新建 Key permissions 为空
// 2026-09-23 i18n 接线:本表只存 `developer.relayKeys` 族内的取词键名(渲染处 t(s.labelKey)),
// value 是后端权限点字面值,不得改动。
export const SCOPES: Array<{ value: string; labelKey: string }> = [
  { value: 'chat:write', labelKey: 'scopeChat' },
  { value: 'models:read', labelKey: 'scopeModels' },
  { value: 'embeddings:write', labelKey: 'scopeEmbeddings' },
  { value: 'images:write', labelKey: 'scopeImages' },
  { value: 'audio:write', labelKey: 'scopeAudio' },
  { value: 'videos:write', labelKey: 'scopeVideos' },
]

export function maskKey(k: string): string {
  if (k.length <= 8) return k
  return k.slice(0, 4) + '****' + k.slice(-4)
}

/** 额度三态文案(取词在组件内完成,模块层不取词) */
export interface QuotaLabels {
  unlimited: string
  exhausted: string
}

interface QuotaCell {
  text: string
  danger: boolean
}

export function formatToken(n: number, labels: QuotaLabels, num: Intl.NumberFormat): QuotaCell {
  if (n === -1) return { text: labels.unlimited, danger: false }
  if (n === 0) return { text: labels.exhausted, danger: true }
  return { text: num.format(n), danger: false }
}

export function formatBalance(
  cents: number,
  labels: QuotaLabels,
  money: Intl.NumberFormat,
): QuotaCell {
  if (cents === -1) return { text: labels.unlimited, danger: false }
  if (cents === 0) return { text: labels.exhausted, danger: true }
  return { text: money.format(cents / 100), danger: false }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
