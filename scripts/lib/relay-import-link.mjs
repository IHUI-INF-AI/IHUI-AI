// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 导入链接（Import links）的共享解析与校验单一实现。
 *
 * 支持两种输入形态：
 *  1. `magpie://import?preset=deepseek&key=...`
 *  2. `https://<任意主机>/import#<同样的参数>`（参数在 fragment 中，浏览器不发给服务器）
 *
 * 只做纯解析与静态校验：不联网、不写盘、不落库、不回显明文密钥。
 * 实际添加 provider 由管理 API 在用户明确确认后执行。
 */

const ALLOWED_PARAMS = new Set([
  'preset',
  'region',
  'name',
  'id',
  'key',
  'chat',
  'responses',
  'anthropic',
  'gemini',
  'models',
  'catalog',
  'website',
  'keys',
  'icon',
  'balance',
  'balance_path',
  'balance_method',
])

const ENDPOINT_KEYS = ['chat', 'responses', 'anthropic', 'gemini']

/** Magpie 文档列出但明确不能走预设的 id。 */
const BLOCKED_PRESETS = new Set(['google-vertex'])

const ICON_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg'])

/**
 * 内置预设（只收录端点明确、零付费可用的公开 API）。
 * deepseek 与 Magpie 文档示例一致；其余均为各厂商公开 API 文档中的稳定端点。
 */
const IMPORT_PRESETS = Object.freeze({
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    chat: 'https://api.deepseek.com/v1',
    anthropic: 'https://api.deepseek.com/anthropic',
    website: 'https://platform.deepseek.com',
    keys: 'https://platform.deepseek.com/api_keys',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    chat: 'https://api.openai.com/v1',
    responses: 'https://api.openai.com/v1',
    website: 'https://platform.openai.com',
    keys: 'https://platform.openai.com/api-keys',
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic',
    anthropic: 'https://api.anthropic.com',
    website: 'https://console.anthropic.com',
    keys: 'https://console.anthropic.com/settings/keys',
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    gemini: 'https://generativelanguage.googleapis.com/v1beta',
    website: 'https://aistudio.google.com',
    keys: 'https://aistudio.google.com/apikey',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    chat: 'https://openrouter.ai/api/v1',
    website: 'https://openrouter.ai',
    keys: 'https://openrouter.ai/keys',
  },
  moonshot: {
    id: 'moonshot',
    name: 'Moonshot / Kimi',
    chat: 'https://api.moonshot.cn/v1',
    website: 'https://platform.moonshot.cn',
    keys: 'https://platform.moonshot.cn/console/api-keys',
  },
  zhipu: {
    id: 'zhipu',
    name: '智谱 GLM',
    chat: 'https://open.bigmodel.cn/api/paas/v4',
    website: 'https://open.bigmodel.cn',
    keys: 'https://open.bigmodel.cn/usercenter/apikeys',
  },
  dashscope: {
    id: 'dashscope',
    name: '阿里云百炼 DashScope',
    defaultRegion: 'cn',
    regions: {
      cn: {
        chat: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        website: 'https://dashscope.console.aliyun.com',
        keys: 'https://dashscope.console.aliyun.com/apiKey',
      },
      intl: {
        chat: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
        website: 'https://modelstudio.console.alibabacloud.com',
        keys: 'https://modelstudio.console.alibabacloud.com',
      },
    },
  },
  siliconflow: {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow',
    chat: 'https://api.siliconflow.cn/v1',
    website: 'https://siliconflow.cn',
    keys: 'https://cloud.siliconflow.cn/account/ak',
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    chat: 'https://api.groq.com/openai/v1',
    website: 'https://groq.com',
    keys: 'https://console.groq.com/keys',
  },
  xai: {
    id: 'xai',
    name: 'xAI',
    chat: 'https://api.x.ai/v1',
    website: 'https://x.ai',
    keys: 'https://console.x.ai',
  },
  mistral: {
    id: 'mistral',
    name: 'Mistral AI',
    chat: 'https://api.mistral.ai/v1',
    website: 'https://mistral.ai',
    keys: 'https://console.mistral.ai/api-keys',
  },
})

/** 预设列表（供管理接口/CLI 展示，不含任何密钥）。 */
export function listImportPresets() {
  return Object.values(IMPORT_PRESETS).map((preset) => ({
    id: preset.id,
    name: preset.name,
    regions: preset.regions ? Object.keys(preset.regions) : undefined,
  }))
}

function fail(message) {
  throw new Error(message)
}

function cleanControlChars(value, label) {
  if (/[\u0000-\u001f\u007f]/.test(value)) fail(`${label}不能包含控制字符或换行`)
  return value
}

/** 判断主机名是否属于本机或局域网（仅这类地址允许用明文 http）。 */
function isLocalOrPrivateHost(rawHostname) {
  const host = String(rawHostname || '')
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
  if (!host) return false
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (host === '::1') return true
  if (host.endsWith('.local')) return true
  if (host.includes(':')) {
    // IPv6 私有/链路本地地址：fc00::/7 与 fe80::/10
    if (/^f[cd][0-9a-f]{0,2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host)) return true
    return false
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (ipv4) {
    const octets = ipv4.slice(1).map((n) => Number(n))
    if (octets.some((n) => n > 255)) return false
    if (octets[0] === 0) return false
    if (octets[0] === 127) return true
    if (octets[0] === 10) return true
    if (octets[0] === 192 && octets[1] === 168) return true
    if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return true
    if (octets[0] === 169 && octets[1] === 254) return true
    return false
  }
  // 单段主机名（如 nas、gateway）按局域网主机处理
  return !host.includes('.')
}

/** 校验并规范化 base URL：必须 https；仅本机/局域网允许 http。 */
function normalizeBaseUrl(raw, label) {
  const trimmed = String(raw || '').trim()
  if (!trimmed) fail(`${label}不能为空`)
  if (trimmed.length > 500) fail(`${label}过长（最多 500 字符）`)
  let url
  try {
    url = new URL(trimmed)
  } catch {
    fail(`${label}不是合法 URL：${trimmed}`)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    fail(`${label}只支持 https（本机/局域网可用 http）`)
  }
  if (url.username || url.password) fail(`${label}不能包含用户名或密码`)
  if (url.hash) fail(`${label}不能包含 # 片段`)
  if (url.search) fail(`${label}不能包含查询参数`)
  if (url.protocol === 'http:' && !isLocalOrPrivateHost(url.hostname)) {
    fail(`${label}必须使用 https（只有本机或局域网地址允许 http）`)
  }
  const pathname = url.pathname.replace(/\/+$/, '')
  return `${url.origin}${pathname === '/' ? '' : pathname}`
}

/** 校验普通外链（网站/Key 页面）：只允许 https。 */
function normalizeHttpsLink(raw, label) {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return undefined
  if (trimmed.length > 500) fail(`${label}过长（最多 500 字符）`)
  let url
  try {
    url = new URL(trimmed)
  } catch {
    fail(`${label}不是合法 URL：${trimmed}`)
  }
  if (url.protocol !== 'https:') fail(`${label}必须使用 https`)
  if (url.username || url.password) fail(`${label}不能包含用户名或密码`)
  if (url.hash) fail(`${label}不能包含 # 片段`)
  return url.pathname === '/' ? url.origin : url.toString()
}

/** 校验图标链接：https，且扩展名属于 PNG/JPEG/GIF/WebP/ICO/SVG。 */
function normalizeIconUrl(raw) {
  const link = normalizeHttpsLink(raw, 'icon')
  if (!link) return undefined
  let url
  try {
    url = new URL(link)
  } catch {
    fail(`icon 不是合法 URL：${link}`)
  }
  const lowerPath = url.pathname.toLowerCase()
  const ext = lowerPath.slice(lowerPath.lastIndexOf('.'))
  if (!ICON_EXTENSIONS.has(ext)) {
    fail('icon 只支持 PNG、JPEG、GIF、WebP、ICO、SVG 图片链接')
  }
  return url.toString()
}

/** 校验余额读取地址：https，且必须与某个 base URL 同主机；`{key}` 占位保留。 */
function normalizeBalanceUrl(raw, endpointHosts) {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return undefined
  if (trimmed.length > 500) fail('balance 过长（最多 500 字符）')
  const probe = trimmed.replaceAll('{key}', 'KEY')
  let url
  try {
    url = new URL(probe)
  } catch {
    fail(`balance 不是合法 URL：${trimmed}`)
  }
  if (url.protocol !== 'https:') fail('balance 必须使用 https')
  if (url.username || url.password) fail('balance 不能包含用户名或密码')
  if (url.hash) fail('balance 不能包含 # 片段')
  const host = url.hostname.toLowerCase()
  if (!endpointHosts.has(host)) {
    fail('balance 必须与某个 base URL 使用同一主机')
  }
  return trimmed
}

function normalizeBalanceMethod(raw, hasBalance) {
  const value = String(raw || '').trim()
  if (!value) return hasBalance ? 'GET' : undefined
  if (!hasBalance) fail('balance_method 需要同时提供 balance')
  const upper = value.toUpperCase()
  if (upper !== 'GET' && upper !== 'POST') fail('balance_method 只支持 GET 或 POST')
  return upper
}

function normalizeBalancePath(raw, hasBalance) {
  const value = String(raw || '').trim()
  if (!value) return undefined
  if (!hasBalance) fail('balance_path 需要同时提供 balance')
  if (value.length > 500) fail('balance_path 过长（最多 500 字符）')
  const parts = value
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) fail('balance_path 不能为空')
  for (const part of parts) {
    if (part.length > 160) fail('balance_path 单段过长（最多 160 字符）')
    if (!/^[\w$.*@[\]\s/+-]+$/.test(part)) fail(`balance_path 含非法字符：${part}`)
  }
  return parts.join(';')
}

function normalizeModels(raw) {
  const value = String(raw || '').trim()
  if (!value) return []
  const seen = new Set()
  const out = []
  for (const item of value.split(',')) {
    const model = item.trim()
    if (!model) continue
    if (model.length > 128) fail(`模型 id 过长（最多 128 字符）：${model.slice(0, 40)}…`)
    if (/\s/.test(model)) fail(`模型 id 不能包含空白字符：${model}`)
    if (/[\u0000-\u001f\u007f]/.test(model)) fail('模型 id 不能包含控制字符')
    if (seen.has(model)) continue
    seen.add(model)
    out.push(model)
    if (out.length > 200) fail('models 最多 200 个')
  }
  return out
}

function normalizeName(raw) {
  const value = cleanControlChars(String(raw || '').trim(), 'name')
  if (!value) fail('缺少 provider 名称（name），无预设时必填')
  if (value.length > 100) fail('name 过长（最多 100 字符）')
  return value
}

/** 从展示名派生 provider id（小写字母/数字/短横线/下划线，≤64）。 */
export function deriveImportId(name) {
  const slug = String(name || '')
    .normalize('NFKD')
    .replace(/[^\x00-\x7f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '')
  return slug || 'provider'
}

function normalizeId(raw, fallback) {
  const value =
    raw === undefined || raw === null || String(raw).trim() === '' ? fallback : String(raw).trim()
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(value)) {
    fail('id 只能是小写字母、数字、短横线或下划线，以字母或数字开头，最长 64 字符')
  }
  return value
}

function normalizeKey(raw) {
  const value = String(raw ?? '').trim()
  if (!value) return ''
  if (value.length > 4096) fail('key 过长（最多 4096 字符）')
  if (/[\u0000-\u001f\u007f]/.test(value)) fail('key 不能包含控制字符或换行')
  return value
}

/** 预览/日志用掩码：保留前 4 与后 4，其余隐藏；短 key 完全隐藏。 */
export function maskImportKey(key) {
  const value = String(key || '')
  if (!value) return ''
  if (value.length <= 8) return '***'
  return `${value.slice(0, 4)}***${value.slice(-4)}`
}

function extractParams(input) {
  const text = String(input || '').trim()
  if (!text) fail('导入链接不能为空')
  if (text.length > 16384) fail('导入链接过长（最多 16384 字符）')
  let url
  try {
    url = new URL(text)
  } catch {
    fail('导入链接格式不正确，应为 magpie://import?... 或 https://<主机>/import#...')
  }
  if (url.protocol === 'magpie:') {
    if (url.hostname.toLowerCase() !== 'import') {
      fail('只支持 magpie://import?... 形式的导入链接')
    }
    if (!url.search || url.search.length <= 1) fail('导入链接缺少参数')
    return { source: 'magpie://import', params: new URLSearchParams(url.search.slice(1)) }
  }
  if (url.protocol === 'https:') {
    if (!/\/import\/?$/i.test(url.pathname)) {
      fail('https 导入链接的路径必须以 /import 结尾，参数放在 # 之后')
    }
    const hash = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash
    const query = hash.startsWith('?') ? hash.slice(1) : hash
    if (!query) fail('导入链接缺少 # 参数')
    return { source: `${url.origin}${url.pathname}#`, params: new URLSearchParams(query) }
  }
  fail('导入链接必须是 magpie://import?... 或 https://<主机>/import#...')
}

/**
 * 解析导入链接并返回完整内部描述（含明文 key，仅供服务端确认添加时使用，禁止直接返回给客户端）。
 */
export function resolveImportLink(input, overrides = {}) {
  const { source, params } = extractParams(input)
  for (const key of params.keys()) {
    if (!ALLOWED_PARAMS.has(key)) fail(`不支持的导入参数：${key}`)
  }
  const presetId = (params.get('preset') || '').trim()
  const explicitRegion = (params.get('region') || '').trim()
  let preset = null
  if (presetId) {
    if (BLOCKED_PRESETS.has(presetId)) {
      fail('google-vertex 需要你自己的 Google Cloud 项目，不能通过预设导入')
    }
    preset = IMPORT_PRESETS[presetId]
    if (!preset) fail(`未知预设：${presetId}`)
  }

  let region
  const merged = {}
  if (preset) {
    const { regions, defaultRegion, id: _presetId, ...basePreset } = preset
    Object.assign(merged, basePreset)
    if (regions) {
      region = explicitRegion || defaultRegion || Object.keys(regions)[0]
      if (!Object.prototype.hasOwnProperty.call(regions, region)) {
        fail(
          `预设 ${presetId} 不支持 region=${region}（可选：${Object.keys(regions).join(' / ')}）`,
        )
      }
      Object.assign(merged, regions[region])
    } else if (explicitRegion) {
      fail(`预设 ${presetId} 没有 region 选项`)
    }
  } else if (explicitRegion) {
    fail('region 只能与带区域的预设一起使用')
  }

  const name = normalizeName(params.get('name') ?? merged.name ?? '')
  const idSource = params.get('id') ?? params.get('preset') ?? name
  const id = normalizeId(params.get('id') ?? '', preset?.id ?? deriveImportId(idSource))
  if (id === preset?.id && preset?.id && params.get('name') && !params.get('id')) {
    // 显式改了名称但没给 id：仍沿用预设 id（与 Magpie 预设导入行为一致）
  }

  const endpoints = {}
  for (const kind of ENDPOINT_KEYS) {
    const raw = params.get(kind) ?? merged[kind]
    if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
      endpoints[kind] = normalizeBaseUrl(raw, kind)
    }
  }
  if (!endpoints.chat && !endpoints.responses && !endpoints.anthropic && !endpoints.gemini) {
    fail('至少需要提供 chat、responses、anthropic、gemini 中的一个 base URL')
  }

  const endpointHosts = new Set(
    Object.values(endpoints).map((raw) => new URL(raw).hostname.toLowerCase()),
  )
  const website = normalizeHttpsLink(params.get('website') ?? merged.website ?? '', 'website')
  const keysLink = normalizeHttpsLink(params.get('keys') ?? merged.keys ?? '', 'keys')
  const icon = normalizeIconUrl(params.get('icon') ?? '')
  const catalogRaw = String(params.get('catalog') ?? '').trim()
  const catalog = catalogRaw ? cleanControlChars(catalogRaw, 'catalog') : undefined
  if (catalog && catalog.length > 128) fail('catalog 过长（最多 128 字符）')

  const balance = normalizeBalanceUrl(params.get('balance') ?? '', endpointHosts)
  const balanceMethod = normalizeBalanceMethod(params.get('balance_method') ?? '', Boolean(balance))
  const balancePath = normalizeBalancePath(params.get('balance_path') ?? '', Boolean(balance))

  const key = normalizeKey(overrides.key !== undefined ? overrides.key : params.get('key'))
  const models = normalizeModels(params.get('models') ?? '')

  let primaryKind = 'chat'
  if (!endpoints.chat) {
    if (endpoints.responses) primaryKind = 'responses'
    else if (endpoints.anthropic) primaryKind = 'anthropic'
    else primaryKind = 'gemini'
  }
  const apiFormatByKind = {
    chat: 'openai_chat',
    responses: 'openai_responses',
    anthropic: 'anthropic_messages',
    gemini: 'gemini_native',
  }
  const primary = {
    endpoint: primaryKind,
    baseUrl: endpoints[primaryKind],
    apiFormat: apiFormatByKind[primaryKind],
  }

  const warnings = []
  if (!key) warnings.push('链接未带 API Key，添加时需要粘贴')
  if (models.length === 0) warnings.push('链接未指定 models，添加后不会自动登记模型')
  if (Object.keys(endpoints).length > 1) {
    warnings.push(
      `链接包含多个 API 端点，当前以 ${primaryKind} 作为主端点，其余端点保存在补充配置中`,
    )
  }

  return {
    source,
    preset: presetId || undefined,
    region,
    id,
    name,
    endpoints,
    primary,
    models,
    catalog,
    website,
    keys: keysLink,
    icon,
    balance: balance
      ? {
          url: balance,
          method: balanceMethod || 'GET',
          ...(balancePath ? { path: balancePath } : {}),
        }
      : undefined,
    hasKey: Boolean(key),
    keyMasked: key ? maskImportKey(key) : undefined,
    warnings,
    needsKey: !key,
    /** 内部字段：服务端确认添加时使用，禁止直接回显给客户端。 */
    key,
  }
}

/** 只取可公开的预览对象（剥离明文 key）。 */
export function previewImportLink(input, overrides = {}) {
  const { key: _key, ...preview } = resolveImportLink(input, overrides)
  return preview
}

/**
 * 生成规范的导入链接（供文档、测试与后续链接构建器使用）。
 * `scheme` 为 `magpie` 生成 `magpie://import?...`；为 `https` 生成 `https://<base>/import#...`。
 */
export function buildImportLink(params = {}, options = {}) {
  const search = new URLSearchParams()
  for (const key of ALLOWED_PARAMS) {
    const value = params[key]
    if (value === undefined || value === null || value === '') continue
    search.set(key, Array.isArray(value) ? value.join(',') : String(value))
  }
  const query = search.toString()
  if (!query) fail('生成导入链接至少需要一个参数')
  if (options.scheme === 'https') {
    const base = String(options.base || 'https://usemagpie.ai/import').replace(/#.*$/, '')
    return `${base}#${query}`
  }
  return `magpie://import?${query}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
