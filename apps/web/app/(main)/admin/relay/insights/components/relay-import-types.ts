// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‍‌​​‌​‌​‍​‌​‌​‌​‌‍‌​‌‌‌​‌‍‍‌​‌​‌​‌​​‌​​‌​‍​‌​‍​​‌‍‍‌​​​‌‌‍​‌‌​‌​‌⁠

export interface RelayImportPreset {
  id: string
  name: string
  regions?: string[]
}

export interface RelayImportEndpoints {
  chat?: string
  responses?: string
  anthropic?: string
  gemini?: string
}

export interface RelayImportPreviewData {
  source?: string
  preset?: string
  region?: string
  id: string
  name: string
  endpoints: RelayImportEndpoints
  primary: { endpoint: string; baseUrl: string; apiFormat: string }
  models: string[]
  catalog?: string
  website?: string
  keys?: string
  icon?: string
  balance?: { url: string; method: string; path?: string }
  hasKey: boolean
  keyMasked?: string
  warnings: string[]
  needsKey: boolean
}

export interface RelayImportCommitResult {
  provider: {
    id: number
    code: string
    name: string
    baseUrl: string
    apiFormat: string
    enabled: boolean
    providerGroup: string
  }
  keyPool: { id: string; keyPrefix: string }
  models: { requested: number; inserted: number; ids: number[]; publishRequired: boolean }
  icon?: { saved: boolean; error?: string }
  warnings: string[]
}

export interface RelayImportProviderView {
  configId: number
  code: string
  name: string
  baseUrl: string
  apiFormat: string
  website: string | null
  keysUrl: string | null
  iconDataUrl: string | null
  balanceConfigured: boolean
}

export interface RelayImportBalanceMatch {
  path: string
  value: unknown
  label?: string
  kind?: 'value' | 'time'
}

export interface RelayImportBalanceResult {
  code: string
  ok: boolean
  status: number
  value?: unknown
  matches?: RelayImportBalanceMatch[]
  error?: string
}

export interface RelayImportBuildResult {
  link: string
  preview: RelayImportPreviewData
}

export interface RelayImportGeneratorForm {
  preset: string
  region: string
  name: string
  id: string
  key: string
  chat: string
  responses: string
  anthropic: string
  gemini: string
  models: string
  website: string
  keys: string
  icon: string
  balance: string
  balancePath: string
  balanceMethod: 'GET' | 'POST'
}

export const EMPTY_GENERATOR_FORM: RelayImportGeneratorForm = {
  preset: '',
  region: '',
  name: '',
  id: '',
  key: '',
  chat: '',
  responses: '',
  anthropic: '',
  gemini: '',
  models: '',
  website: '',
  keys: '',
  icon: '',
  balance: '',
  balancePath: '',
  balanceMethod: 'GET',
}

export function generatorParams(form: RelayImportGeneratorForm): Record<string, string | string[]> {
  const params: Record<string, string | string[]> = {}
  const put = (key: string, value: string) => {
    const trimmed = value.trim()
    if (trimmed) params[key] = trimmed
  }
  put('preset', form.preset)
  put('region', form.region)
  put('name', form.name)
  put('id', form.id)
  put('key', form.key)
  put('chat', form.chat)
  put('responses', form.responses)
  put('anthropic', form.anthropic)
  put('gemini', form.gemini)
  const models = form.models
    .split(/[\n,，]+/)
    .map((item) => item.trim())
    .filter(Boolean)
  if (models.length > 0) params.models = models
  put('website', form.website)
  put('keys', form.keys)
  put('icon', form.icon)
  put('balance', form.balance)
  put('balance_path', form.balancePath)
  if (form.balance.trim()) params.balance_method = form.balanceMethod
  return params
}
