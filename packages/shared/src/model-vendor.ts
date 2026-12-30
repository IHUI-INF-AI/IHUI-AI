// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * model-vendor.ts - 全端模型厂商代码推断的唯一真源(2026-12-03 迁移至共享层)
 *
 * 背景(AI 面板首屏延迟根治):
 *   inferVendor 原先与 BrandIcon 同居于 brand-icon.tsx,而后者静态 import 了
 *   ~95 个 @lobehub/icons/es/<Name> 深路径组件。AISidePanel 只用 inferVendor
 *   这个纯函数,却因同一模块被迫把 95 个图标组件拖进自己的 chunk —— 这是
 *   "面板要过一会才显示"的最大单点成因。
 *
 * 方案:把纯函数与厂商代码清单抽到本文件(零 import),brand-icon.tsx 改为
 *   re-export 兼容旧调用方;AISidePanel 从本文件导入 → 图标组件彻底移出面板主 chunk。
 *
 * 防漂移(关键):
 *   - VENDOR_CODES 是厂商代码的唯一真源;
 *   - brand-icon.tsx 的 VENDOR_COMPONENTS 用 satisfies Record<VendorCode, ...> 编译期锁死,
 *     新增/删除厂商必须同步改这里,否则 tsc 直接报错(不会静默漂移);
 *   - 守门 scripts/check-ai-panel-mount-guards.mjs R2 断言 inferVendor 不得改回从 brand-icon 导入。
 */

/** 全量厂商代码清单(唯一真源,与 brand-icon.tsx 的 VENDOR_COMPONENTS 键一一对应) */
export const VENDOR_CODES = [
  'openai',
  'anthropic',
  'agent',
  'google',
  'gemini',
  'deepseek',
  'meta',
  'mistral',
  'xai',
  'grok',
  'cohere',
  'nvidia',
  'nvidia_nim',
  'ai21',
  'microsoft',
  'perplexity',
  'groq',
  'together',
  'fireworks',
  'aws',
  'bedrock',
  'azure',
  'azureai',
  'openrouter',
  'huggingface',
  'replicate',
  'stability',
  'inflection',
  'ibm',
  'watsonx',
  'cerebras',
  'sambanova',
  'snowflake',
  'deepinfra',
  'alephalpha',
  'nous',
  'nousresearch',
  'github',
  'github_models',
  'githubcopilot',
  'vertexai',
  'vertex',
  'googlecloud',
  'gemma',
  'palm',
  'copilot',
  'bing',
  'novita',
  'lambda',
  'baseten',
  'crusoe',
  'targon',
  'centml',
  'nebius',
  'ollama',
  'upstage',
  'leptonai',
  'hyperbolic',
  'featherless',
  'parasail',
  'openwebui',
  'lmstudio',
  'friendli',
  'anyscale',
  'infermatic',
  'replit',
  'siliconcloud',
  'modelscope',
  'ppio',
  'volcengine',
  'bailian',
  'baai',
  'tii',
  'liquid',
  'ai2',
  'qwen',
  'zhipu',
  'moonshot',
  'doubao',
  'agnes',
  'stepfun',
  'minimax',
  'hunyuan',
  'xiaomi_mimo',
  'cursor',
  'baidu',
  'kimi',
  'baichuan',
  'spark',
  'wenxin',
  'ernie',
  'yi',
  '01ai',
  'zeroone',
  'sensenova',
  'tiangong',
  'skywork',
  'internlm',
  'bytedance',
  'tongyi',
  'qingyan',
  'chatglm',
  'alibaba',
  'alibaba_intl',
  'tencent',
  'huawei',
  'chrome',
  'figma',
  'remotion',
  'hyperframes',
  'vercel',
  'vercel_ai_gateway',
  'cloudflare',
  'cloudflare_workers_ai',
  'notion',
  'adobe',
  'brave',
  'alibaba-cloud',
  'huawei-cloud',
  'opencode_zen',
  'opencode',
  'qoder',
  'if',
  'modal',
  'inferencenet',
  'nlpcloud',
  'scaleway',
  'local',
  'ornith',
  'codebrain',
  'mai',
] as const

export type VendorCode = (typeof VENDOR_CODES)[number]

const VENDOR_CODE_SET: ReadonlySet<string> = new Set<string>(VENDOR_CODES)

/** 根据 model 字符串前缀推断厂商代码 */
export function inferVendor(model: string | undefined | null): string | undefined {
  if (!model) return undefined
  const m = model.toLowerCase()
  // 去掉 providerCode/ 前缀(如 'stepfun/step-3.7-flash' → 'step-3.7-flash')
  const bare = m.includes('/') ? m.split('/').slice(1).join('/') : m
  // === 国际原厂 ===
  if (
    bare.startsWith('gpt') ||
    bare.startsWith('o1') ||
    bare.startsWith('o3') ||
    bare.startsWith('o4') ||
    bare.startsWith('chatgpt')
  )
    return 'openai'
  if (bare.startsWith('claude')) return 'anthropic'
  if (bare.startsWith('gemini') || bare.startsWith('palm') || bare.startsWith('bard'))
    return 'google'
  if (bare.startsWith('deepseek')) return 'deepseek'
  if (bare.startsWith('llama') || bare.startsWith('meta-llama')) return 'meta'
  if (
    bare.startsWith('mistral') ||
    bare.startsWith('mixtral') ||
    bare.startsWith('codestral') ||
    bare.startsWith('pixtral') ||
    bare.startsWith('open-mistral') ||
    bare.startsWith('open-mixtral')
  )
    return 'mistral'
  if (bare.startsWith('grok')) return 'xai'
  if (
    bare.startsWith('command-r') ||
    bare.startsWith('command-a') ||
    bare.startsWith('command-light') ||
    bare.startsWith('command-nightly') ||
    bare.startsWith('cohere')
  )
    return 'cohere'
  if (bare.startsWith('nemotron') || bare.startsWith('llama-3.1-nemotron')) return 'nvidia'
  if (bare.startsWith('jamba') || bare.startsWith('j2-')) return 'ai21'
  if (bare.startsWith('phi-') || bare.startsWith('phi3') || bare.startsWith('phi4'))
    return 'microsoft'
  if (bare.startsWith('sonar') || bare.startsWith('pplx') || bare.startsWith('perplexity'))
    return 'perplexity'
  // === 国际云/平台/聚合(本次新增) ===
  if (bare.startsWith('amazon') || bare.startsWith('aws') || bare.startsWith('titan-')) return 'aws'
  if (
    bare.startsWith('bedrock') ||
    bare.startsWith('anthropic.claude') ||
    bare.startsWith('amazon.nova') ||
    bare.startsWith('meta.llama') ||
    bare.startsWith('ai21.jamba')
  )
    return 'bedrock'
  if (
    bare.startsWith('azure') ||
    bare.startsWith('azure-openai') ||
    bare.startsWith('gpt-4o-azure') ||
    bare.startsWith('azure-gpt')
  )
    return 'azure'
  if (bare.startsWith('openrouter/') || bare.startsWith('openrouter')) return 'openrouter'
  if (bare.startsWith('huggingface/') || bare.startsWith('hf/') || bare.startsWith('huggingface'))
    return 'huggingface'
  if (bare.startsWith('replicate/') || bare.startsWith('replicate')) return 'replicate'
  if (
    bare.startsWith('stable-') ||
    bare.startsWith('stability') ||
    bare.startsWith('sdxl') ||
    bare.startsWith('sd3') ||
    bare.startsWith('stable-diffusion')
  )
    return 'stability'
  if (bare.startsWith('pi-') || bare.startsWith('inflection')) return 'inflection'
  if (
    bare.startsWith('watsonx') ||
    bare.startsWith('ibm/') ||
    bare.startsWith('ibm-') ||
    bare.startsWith('granite')
  )
    return 'ibm'
  if (bare.startsWith('cerebras') || bare.startsWith('cerebras-llama')) return 'cerebras'
  if (bare.startsWith('sambanova') || bare.startsWith('samba-')) return 'sambanova'
  if (bare.startsWith('snowflake') || bare.startsWith('arctic')) return 'snowflake'
  if (bare.startsWith('deepinfra/') || bare.startsWith('deepinfra')) return 'deepinfra'
  if (
    bare.startsWith('aleph-alpha') ||
    bare.startsWith('alephalpha') ||
    bare.startsWith('luminous')
  )
    return 'alephalpha'
  if (bare.startsWith('nous-') || bare.startsWith('nous/') || bare.startsWith('hermes'))
    return 'nous'
  if (bare.startsWith('vertex/') || bare.startsWith('vertex-ai')) return 'vertexai'
  if (bare.startsWith('gemma')) return 'gemma'
  if (bare.startsWith('palm') || bare.startsWith('bard')) return 'palm'
  if (bare.startsWith('copilot') || bare.startsWith('microsoft-copilot')) return 'copilot'
  if (bare.startsWith('bing') || bare.startsWith('bing-chat')) return 'bing'
  // === 国际推理/云平台扩展 ===
  if (bare.startsWith('novita/') || bare.startsWith('novita')) return 'novita'
  if (bare.startsWith('lambda/') || bare.startsWith('lambda-')) return 'lambda'
  if (bare.startsWith('baseten/') || bare.startsWith('baseten')) return 'baseten'
  if (bare.startsWith('crusoe/') || bare.startsWith('crusoe-')) return 'crusoe'
  if (bare.startsWith('targon/') || bare.startsWith('targon-')) return 'targon'
  if (bare.startsWith('centml/') || bare.startsWith('centml-')) return 'centml'
  if (bare.startsWith('nebius/') || bare.startsWith('nebius-')) return 'nebius'
  if (
    bare.startsWith('ollama/') ||
    bare.startsWith('ollama-') ||
    bare.startsWith('llama3.1:') ||
    bare.startsWith('llama3:')
  )
    return 'ollama'
  if (bare.startsWith('upstage/') || bare.startsWith('solar-')) return 'upstage'
  if (bare.startsWith('leptonai/') || bare.startsWith('lepton-')) return 'leptonai'
  if (bare.startsWith('hyperbolic/') || bare.startsWith('hyperbolic-')) return 'hyperbolic'
  if (bare.startsWith('featherless/') || bare.startsWith('featherless-')) return 'featherless'
  if (bare.startsWith('parasail/') || bare.startsWith('parasail-')) return 'parasail'
  if (bare.startsWith('openwebui/') || bare.startsWith('open-webui-')) return 'openwebui'
  if (bare.startsWith('lmstudio/') || bare.startsWith('lm-studio-')) return 'lmstudio'
  if (bare.startsWith('friendli/') || bare.startsWith('friendli-')) return 'friendli'
  if (bare.startsWith('anyscale/') || bare.startsWith('anyscale-')) return 'anyscale'
  if (bare.startsWith('infermatic/') || bare.startsWith('infermatic-')) return 'infermatic'
  if (bare.startsWith('replit/') || bare.startsWith('replit-') || bare.startsWith('replit-code-'))
    return 'replit'
  // === 国内推理/云平台扩展 ===
  if (
    bare.startsWith('siliconcloud/') ||
    bare.startsWith('siliconflow/') ||
    bare.startsWith('siliconcloud-')
  )
    return 'siliconcloud'
  if (
    bare.startsWith('modelscope/') ||
    bare.startsWith('modelscope-') ||
    bare.startsWith('dashscope/')
  )
    return 'modelscope'
  if (bare.startsWith('ppio/') || bare.startsWith('ppio-')) return 'ppio'
  if (bare.startsWith('volcengine/') || bare.startsWith('volc-') || bare.startsWith('ark/'))
    return 'volcengine'
  if (
    bare.startsWith('bailian/') ||
    bare.startsWith('bailian-') ||
    bare.startsWith('dashscope/bailian')
  )
    return 'bailian'
  if (bare.startsWith('baai/') || bare.startsWith('flag-') || bare.startsWith('aquila-'))
    return 'baai'
  if (
    bare.startsWith('tii/') ||
    bare.startsWith('falcon-') ||
    bare.startsWith('falcon2-') ||
    bare.startsWith('falcon3-')
  )
    return 'tii'
  if (bare.startsWith('liquid/') || bare.startsWith('lfm-') || bare.startsWith('liquid-'))
    return 'liquid'
  if (
    bare.startsWith('ai2/') ||
    bare.startsWith('olmo-') ||
    bare.startsWith('tulu-') ||
    bare.startsWith('molmo-')
  )
    return 'ai2'
  // === 国内厂商 ===
  if (bare.startsWith('qwen') || bare.startsWith('wan') || bare.startsWith('tongyi')) return 'qwen'
  if (bare.startsWith('glm') || bare.startsWith('chatglm')) return 'zhipu'
  if (bare.startsWith('moonshot') || bare.startsWith('kimi')) return 'moonshot'
  if (bare.startsWith('doubao')) return 'doubao'
  if (bare.startsWith('agnes')) return 'agnes'
  if (bare.startsWith('step') || bare.startsWith('stepfun')) return 'stepfun'
  if (bare.startsWith('minimax') || bare.startsWith('abab') || bare.startsWith('hailuo'))
    return 'minimax'
  if (bare.startsWith('hunyuan')) return 'hunyuan'
  if (bare.startsWith('ernie') || bare.startsWith('wenxin')) return 'wenxin'
  if (bare.startsWith('baichuan')) return 'baichuan'
  if (bare.startsWith('spark')) return 'spark'
  if (bare.startsWith('yi-') || bare.startsWith('yi01')) return 'yi'
  if (bare.startsWith('sensenova')) return 'sensenova'
  if (bare.startsWith('skywork')) return 'skywork'
  if (bare.startsWith('internlm')) return 'internlm'
  // === 2026-07 国内新势力(无 lobehub 官方图标,fallback 项目 logo) ===
  if (bare.startsWith('ornith')) return 'ornith'
  if (bare.startsWith('codebrain')) return 'codebrain'
  if (bare.startsWith('mai')) return 'mai'
  // === 反查 providerCode 前缀(如 'openai/gpt-4o' → 'openai') ===
  if (m.includes('/')) {
    const providerCode = m.split('/')[0]
    if (providerCode && VENDOR_CODE_SET.has(providerCode)) return providerCode
  }
  return undefined
}

/** 判断某厂商代码是否在册(供调试/测试使用) */
export function isKnownVendor(code: string | undefined | null): boolean {
  if (!code) return false
  return VENDOR_CODE_SET.has(code)
}

export interface ModelVendorInput {
  id?: string | null
  name?: string | null
  provider?: string | null
  bareModel?: string | null
}

/**
 * 模型品牌 → 厂商代码的唯一解析入口(2026-12-03 立)。
 *
 * 模型广场与对话模型选择器共用本函数,不再各自维护一套“从模型名猜 logo”的规则。
 * 解析顺序:
 *   1. 平台专属别名(如 Cursor 的 Auto/Composer/Muse、CodeArts 的 Speed)
 *   2. 模型家族别名(MiMo→小米、Hy4→混元、OpenPangu→华为、Seed→豆包)
 *   3. inferVendor 的通用前缀规则
 *   4. provider 本身是模型厂商时直接用 provider
 *   5. 平台 code 的语义兜底(CodeArts→华为)
 * 全部未命中才返回 undefined,由 UI 用中性图标兜底,不再挂平台/项目 logo。
 */
const MODEL_VENDOR_ALIAS_RULES: ReadonlyArray<{ test: RegExp; vendor: string }> = [
  { test: /^(?:xiaomi[ ._-]*)?(?:mi-?mo)(?:[ ._-]|$)/, vendor: 'xiaomi_mimo' },
  { test: /^hy[-_]?[0-9]/, vendor: 'hunyuan' },
  { test: /^(?:open)?pangu/, vendor: 'huawei' },
  { test: /^seed(?:[ ._-]|$)/, vendor: 'doubao' },
]

/** 平台类型别名不是模型厂商,但用户认知上就是这个平台的模型(如 Cursor 的 Composer/Muse)。 */
const CURSOR_MODEL_ALIAS = /^(?:auto|default|composer|muse|balanced|deep|fast)(?:[ ._-]|$)/

const PLATFORM_VENDOR_FALLBACK: Readonly<Record<string, string>> = {
  codearts: 'huawei',
}

/** 这些 code 只是接入平台,不是模型品牌;不能因为 provider 恰好有图标就把平台 logo 当模型 logo。 */
const PLATFORM_ONLY_VENDORS: ReadonlySet<string> = new Set([
  'opencode',
  'opencode_zen',
  'workbuddy',
  'codearts',
  'zcode',
  'loomy',
  'raccoon',
])

function modelVendorCandidates(input: ModelVendorInput): string[] {
  const values = [input.bareModel, input.id, input.name]
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    if (typeof value !== 'string' || !value.trim()) continue
    // 去掉号池后缀与端口/厂商命名空间,只留真正上游模型名;provider 前缀由 inferVendor 处理。
    let token = value
      .trim()
      .toLowerCase()
      .replace(/\s+\[[^\]]*\]$/, '')
    if (token.includes('/')) token = token.split('/').pop() ?? token
    token = token.replace(/^(?:person|sn)[-_]/, '')
    if (!token || seen.has(token)) continue
    seen.add(token)
    out.push(token)
  }
  return out
}

export function resolveModelVendor(input: ModelVendorInput): string | undefined {
  const candidates = modelVendorCandidates(input)
  const provider = typeof input.provider === 'string' ? input.provider.trim().toLowerCase() : ''

  if (provider === 'cursor' && candidates.some((candidate) => CURSOR_MODEL_ALIAS.test(candidate))) {
    return 'cursor'
  }

  for (const candidate of candidates) {
    for (const rule of MODEL_VENDOR_ALIAS_RULES) {
      if (rule.test.test(candidate)) return rule.vendor
    }
  }

  for (const candidate of candidates) {
    const inferred = inferVendor(candidate)
    if (inferred) return inferred
  }

  if (provider && isKnownVendor(provider) && !PLATFORM_ONLY_VENDORS.has(provider)) return provider
  return PLATFORM_VENDOR_FALLBACK[provider]
}

/* -------------------------------------------------------------------------- */
/* 品牌资产代码：全端（Web / RN / 小程序 / 扩展）唯一的厂商 → 图标键映射。          */
/* resolveModelVendor 会返回 'xai'、'gemini' 等上游代码，而图标资产按产品名存放；   */
/* 这里统一收敛，禁止各端再各自写一张 alias 表。                                  */
/* -------------------------------------------------------------------------- */

export const MODEL_VENDOR_ASSET_CODES = [
  'agnes',
  'anthropic',
  'cursor',
  'deepseek',
  'doubao',
  'google',
  'grok',
  'huawei',
  'hunyuan',
  'minimax',
  'moonshot',
  'openai',
  'qwen',
  'sensenova',
  'spark',
  'stepfun',
  'xiaomi_mimo',
  'zhipu',
] as const

export type ModelVendorAssetCode = (typeof MODEL_VENDOR_ASSET_CODES)[number] | 'platform'

const MODEL_VENDOR_ASSET_SET = new Set<string>(MODEL_VENDOR_ASSET_CODES)

/** 上游厂商代码 → 图标资产键（只处理同物异名，不新增品牌）。 */
const MODEL_VENDOR_ASSET_ALIASES: Readonly<Record<string, string>> = {
  claude: 'anthropic',
  gemini: 'google',
  googleai: 'google',
  xai: 'grok',
  grokai: 'grok',
  bytedance: 'doubao',
  volcengine: 'doubao',
  tencent: 'hunyuan',
  aliyun: 'qwen',
  dashscope: 'qwen',
  zhipuai: 'zhipu',
  moonshotai: 'moonshot',
  sensetime: 'sensenova',
  iflytek: 'spark',
  xiaomi: 'xiaomi_mimo',
  mimo: 'xiaomi_mimo',
}

/** 模型 → 可直接落到资产文件的稳定键；无法判定或无资产时返回 platform（IHUI 纯图标兜底）。 */
export function resolveModelVendorAsset(input: ModelVendorInput): ModelVendorAssetCode {
  const vendor = resolveModelVendor(input)
  if (!vendor) return 'platform'
  const key = MODEL_VENDOR_ASSET_ALIASES[vendor] ?? vendor
  return MODEL_VENDOR_ASSET_SET.has(key) ? (key as ModelVendorAssetCode) : 'platform'
}

/**
 * 上游路由前缀（不是模型名的一部分）。
 *
 * Cloudflare 的 `/v1/models` 会把 name 直接写成 `@cf Qwen Qwen2.5 Coder 32B Instruct`，
 * 号池/中转也可能带 `openrouter/`、`workbuddy/`、`swiftapi/` 等路由层。展示名必须
 * 剥掉这些“从哪条通道来”的信息，只保留模型本体；模型 id 不能动，路由仍靠 id。
 *
 * 正则只锚在字符串开头，且必须带分隔符，避免把真实模型名 `@cfx` 或 `cf-model` 误伤。
 * 允许 `@cf/qwen/qwen2.5-...` 这类多段路径：只留最后一段模型本体。
 */
const UPSTREAM_ROUTE_PREFIX_RE =
  /^(?:@cf(?=[\s/])|cf(?=[/:])|openrouter(?=[/:])|workbuddy(?=[/:_])|trae(?=[/:])|qoder(?=[/:])|qwenwork(?=[/:])|codearts(?=[/:])|zcode(?=[/:])|loomy(?=[/:])|swiftapi(?:_gpt|_foreign|_claude|_image)?(?=[/:])|pollinations(?=[/:]))[\s/:_-]+(?:[a-z0-9._-]+\/)*/i

/**
 * 上游只给内部代号、但代号含义确定的模型，展示名在这里一次性收口。
 *
 * 这些不是靠字母猜厂商：`hy*` 是腾讯混元（Hunyuan）在 WorkBuddy/SwiftAPI 的代号，
 * `qmodel-38max` / `kmodel` 是 Qoder 通道的 Qwen / Kimi 映射。模型 id 与路由不动，
 * 只改普通用户看到的名称；没有确定映射的代号继续保留原样，不编造厂商。
 * 展示名一律用官方英文原名，不擅自翻成汉字。
 */
const KNOWN_MODEL_ALIAS_LABELS: Readonly<Record<string, string>> = {
  hy3: 'Hunyuan 3',
  hy4: 'Hunyuan 4',
  hy4std: 'Hunyuan 4',
  hy4flash: 'Hunyuan 4 Flash',
  'hy4-flash': 'Hunyuan 4 Flash',
  'hy4-flash-free': 'Hunyuan 4 Flash',
  'hy4flash-free': 'Hunyuan 4 Flash',
  'hy4-preview': 'Hunyuan 4 Preview',
  'hy4-preview-x': 'Hunyuan 4 Preview',
  'qmodel-38max': 'Qoder · Qwen3.8 Max',
  kmodel: 'Qoder · Kimi K2.7 Code',
}

function canonicalModelAliasKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
}

/**
 * 上游把“人类可读名”也写歪时的收口：只处理带空格/大写的展示名，不碰 `glm-5.4`
 * 这类裸代码（裸代码由各端 prettify 负责），避免把模型 id 风格改成另一种写法。
 */
function tidyPublicModelLabel(value: string): string {
  if (!/\s/.test(value)) return value
  const fixed = value
    // 人工展示名里 `GPT-6.2 Astra Pro` 这类「家族-版本」连字符统一成空格
    .replace(/\b([A-Z][A-Za-z0-9]*)-(\d+(?:\.\d+)?)(?=\s|$)/g, '$1 $2')
    .replace(/\bAisingapore\b/g, 'AI Singapore')
    .replace(/\bIbm\b/g, 'IBM')
    .replace(/\bGpt\b/g, 'GPT')
    .replace(/\bGlm\b/g, 'GLM')
    .replace(/\bDeepseek\b/g, 'DeepSeek')
    .replace(/\bMinimax\b/g, 'MiniMax')
    .replace(/\bTts\b/g, 'TTS')
    .replace(/\bIt\b/g, 'IT')
  const tokens: string[] = []
  for (const token of fixed.split(/\s+/)) {
    const prev = tokens[tokens.length - 1]
    if (!prev) {
      tokens.push(token)
      continue
    }
    if (prev.toLowerCase() === token.toLowerCase()) continue
    // `Qwen Qwen2.5` / `Granite Granite` 这类相邻重复：保留信息更完整的那个。
    if (
      token.toLowerCase().startsWith(prev.toLowerCase()) &&
      /^\d/.test(token.slice(prev.length))
    ) {
      tokens[tokens.length - 1] = token
      continue
    }
    tokens.push(token)
  }
  return tokens.join(' ')
}

export const AUTO_MODEL_LABEL = '自动'

/** 普通用户可见的统一模型名：剥掉接入平台品牌词/路由前缀，不改变真实模型名与 id。 */
export function publicModelLabel(label: string): string {
  const raw = (label ?? '').trim()
  if (!raw) return ''
  // 号池偶尔给上游名再套一层平台前缀（如 `cf/@cf/qwen/...`），连续剥到稳定为止。
  let withoutRoute = raw
  for (let i = 0; i < 3; i += 1) {
    const next = withoutRoute.replace(UPSTREAM_ROUTE_PREFIX_RE, '').trim()
    if (!next || next === withoutRoute) break
    withoutRoute = next
  }
  const cleaned = withoutRoute
    .replace(/（智汇AI）/g, '')
    .replace(/\(智汇AI\)/g, '')
    // 平台接入备注常被拼进 label(如「OpenAI Fast (Pollinations 永久免费)」),
    // 括号里是渠道/计费说明而不是模型名本身,输入卡只留可识别的模型短名。
    .replace(/[（(]\s*Pollinations[^）)]*[）)]/gi, '')
    .replace(/[（(]\s*(?:永久)?免费[^）)]*[）)]/g, '')
    // 同步器曾把内部 id 以「(原: openai/gpt-6.2)」的形式挂在展示名后面,
    // 那是溯源信息不是模型名,展示侧一律去掉。
    .replace(/[（(]\s*原\s*[:：][^）)]*[）)]/g, '')
    // 运维告警也被拼进过展示名(「GPT-OSS 20B (⚠️ 上游 500/D150 实证,默认链不可用)」)。
    // 模型行只放模型名,上游故障交给健康徽章/详情面板,不能写进名字里。
    .replace(/[（(][^）)]*(?:⚠|不可用|实证|上游\s*\d{3})[^）)]*[）)]/g, '')
    // 同步器把接入平台名以括号形式挂在模型名后面(`Kimi-K2.7-Code (Qoder)`)。
    // 平台归属由「通道 · 名字」的通道段表达,不再重复在括号里。
    .replace(
      /[（(]\s*(?:Qoder|WorkBuddy|Trae|CodeArts|Cursor|OpenCode|Zcode|Loomy|SwiftAPI)\s*[）)]/gi,
      '',
    )
    .replace(/^智汇AI[ ·\-]*/, '')
    .replace(/[ ·\-]*智汇AI$/, '')
    .trim()
  // 自动路由在界面上的统一短名：与首页输入卡的「自动」保持同一叫法。
  if (cleaned === '智能路由' || cleaned === '自动' || cleaned.toLowerCase() === 'auto') {
    return AUTO_MODEL_LABEL
  }
  const displayBase = cleaned.replace(/\s+Free$/i, '').trim() || cleaned
  const knownAlias = KNOWN_MODEL_ALIAS_LABELS[canonicalModelAliasKey(displayBase)]
  if (knownAlias) return knownAlias
  return tidyPublicModelLabel(displayBase)
}

/** 判断一个模型展示名是否其实是「自动路由」而不是用户显式选中的具体模型。 */
export function isAutoModelLabel(label: string | null | undefined): boolean {
  const normalized = publicModelLabel(label ?? '').toLowerCase()
  return (
    normalized === '' || normalized === 'auto' || normalized === '自动' || normalized === '智能路由'
  )
}

/**
 * 输入卡模型钮的唯一展示口径：自动路由 → null（调用方兜底「自动」），
 * 具体模型 → 剥掉平台品牌词后的短名。屏幕侧不要再各自 `replace(/\\(.*\\)/)`。
 */
export function modelChipLabel(label: string | null | undefined): string | null {
  if (!label) return null
  const normalized = publicModelLabel(label)
  return isAutoModelLabel(normalized) ? null : normalized || null
}

/* ───────────────────── 模型行展示名（2026-12-15 李总定档） ─────────────────────
 * 只有三种"用户读不懂的名字"才拼通道前缀，真实模型名一律不加，避免每行拖一串平台名：
 *  1) 账号池内部代号 dmodel / jmodel / kmodel_latest → 「Qoder · D 模型」
 *  2) 路由档位 auto / default / balanced-model → 「Qoder · 自动选择」
 *  3) 平台前缀包装 person-* / sn-* → 「豆包 · GLM 5.3」
 * 代号无法反推真实模型，就老老实实显示"通道 + 代号"，绝不编造模型名。
 */

/** 接入平台 code → 用户可见通道名（只登记会出现在代号/档位/前缀行上的平台）。 */
const PROVIDER_DISPLAY_LABELS: Readonly<Record<string, string>> = {
  qoder: 'Qoder',
  raccoon: '小浣熊',
  workbuddy: 'WorkBuddy',
  trae: 'Trae',
  codearts: 'CodeArts',
  cursor: 'Cursor',
  qwenwork: '千问办公',
  opencode: 'OpenCode',
  opencode_zen: 'OpenCode Zen',
  zcode: 'Zcode',
  loomy: 'Loomy',
  swiftapi: 'SwiftAPI',
  swiftapi_foreign: 'SwiftAPI 外模',
  swiftapi_gpt: 'SwiftAPI GPT',
  swiftapi_image: 'SwiftAPI 生图',
  doubao: '豆包',
  gemini: 'Gemini',
  minimax: 'MiniMax',
  zhipu: '智谱',
  siliconflow: '硅基流动',
  openrouter: 'OpenRouter',
  groq: 'Groq',
  nvidia_nim: 'NVIDIA NIM',
  github_models: 'GitHub Models',
  sambanova: 'SambaNova',
}

export function providerDisplayLabelOf(provider: string | undefined | null): string {
  const raw = (provider ?? '').trim()
  if (!raw) return ''
  return PROVIDER_DISPLAY_LABELS[raw.toLowerCase()] ?? raw
}

/** 账号池内部代号：`dmodel` / `dfmodel` / `kmodel_latest`，名字里不含真实模型信息。 */
const INTERNAL_CODENAME_RE = /^([a-z]{1,2})model(?:_latest)?$/i
const INTERNAL_CODENAME_NAMES: Readonly<Record<string, string>> = {
  d: 'D 模型',
  df: 'DF 模型',
  g: 'G 模型',
  gf: 'GF 模型',
  j: 'J 模型',
  k: 'K 模型',
  m: 'M 模型',
  q: 'Q 模型',
  qf: 'QF 模型',
}

export function internalCodenameLabelOf(id: string | undefined | null): string | undefined {
  const raw = (id ?? '').trim()
  const hit = INTERNAL_CODENAME_RE.exec(raw)
  const prefix = hit?.[1]?.toLowerCase()
  if (!prefix) return undefined
  const name = INTERNAL_CODENAME_NAMES[prefix]
  if (!name) return undefined
  return /_latest$/i.test(raw) ? `${name}（最新）` : name
}

/** 路由档位不是模型，是"走哪条通道"的策略档，直接给中文语义。 */
const ROUTE_MODE_LABELS: Readonly<Record<string, string>> = {
  auto: '自动选择',
  default: '默认',
  fast: '快速',
  speed: '极速',
  'balanced-model': '均衡模式',
  'deep-model': '深度模式',
  'fast-model': '快速模式',
  'auto-model': '自动模式',
}

export function routeModeLabelOf(id: string | undefined | null): string | undefined {
  return ROUTE_MODE_LABELS[(id ?? '').trim().toLowerCase()]
}

/** 平台给官方模型名套了自己的前缀：`person-glm-5-3` / `sn-qwen4-max`。 */
const PROVIDER_CODE_PREFIX_RE = /^(?:person|sn)-/i

export function stripProviderCodePrefix(id: string | undefined | null): string {
  return (id ?? '').trim().replace(PROVIDER_CODE_PREFIX_RE, '')
}

/**
 * 模型行展示名：代号/档位/平台前缀三种形态拼「通道 · 中文名」，其余原样返回。
 * 不做大小写美化（那是各端 prettify 的职责），保证共享层只有一条判定源。
 */
export function modelRowLabelOf(input: {
  id: string
  name?: string | null
  provider?: string | null
}): string {
  const id = (input.id ?? '').trim()
  const channel = providerDisplayLabelOf(input.provider)
  const withChannel = (body: string) => (channel ? `${channel} · ${body}` : body)

  const codename = internalCodenameLabelOf(id)
  if (codename) return withChannel(codename)

  const mode = routeModeLabelOf(id)
  if (mode) return withChannel(mode)

  const name = publicModelLabel((input.name ?? '').trim())
  const stripped = stripProviderCodePrefix(id)
  // 带平台前缀的 id 必须有通道名，否则用户看到的就是 `sn-xxx` 这种内部串。
  if (stripped !== id) return withChannel(name || stripped)

  return name || id
}

// ── 平台/厂商展示名(2026-12-23 从 Web fallback-models 上收共享,Web 与 RN 同源) ──
export const VENDOR_LABEL: Record<string, string> = {
  // === 项目主力(plan 套餐已接入)===
  ihui_relay: 'vendor.ihuiRelay',
  /**
   * 2026-11-18 修「分组名把内部 code 漏给用户」:ai-service `build_model_catalog` 把
   * workbuddy 号池模型的 provider 写成 `workbuddy_relay`(走中转桥,供可用性/能力判定用),
   * 前端按 VENDOR_LABEL 查不到就原样回退 ⇒ 下拉里出现「WORKBUDDY_RELAY」这种内部串。
   * 账号池侧同一平台的 provider 是 `workbuddy`,两者必须落到同一个展示名。
   */
  workbuddy: 'WorkBuddy',
  workbuddy_relay: 'WorkBuddy',
  stepfun: 'vendor.stepfun',
  cloudflare_workers_ai: 'vendor.cloudflareWorkersAi',
  agnes: 'vendor.agnes',
  gemini: 'vendor.gemini',
  openrouter: 'vendor.openrouter',
  nvidia_nim: 'vendor.nvidiaNim',
  // === 国际原厂 ===
  openai: 'vendor.openai',
  anthropic: 'vendor.anthropic',
  google: 'vendor.google',
  deepseek: 'vendor.deepseek',
  meta: 'vendor.meta',
  mistral: 'vendor.mistral',
  xai: 'vendor.xai',
  cohere: 'vendor.cohere',
  nvidia: 'vendor.nvidia',
  ai21: 'vendor.ai21',
  microsoft: 'vendor.microsoft',
  perplexity: 'vendor.perplexity',
  // === 国内厂商 ===
  qwen: 'vendor.qwen',
  qwen_local: 'vendor.qwenLocal',
  zhipu: 'vendor.zhipu',
  moonshot: 'vendor.moonshot',
  doubao: 'vendor.doubao',
  hunyuan: 'vendor.hunyuan',
  wenxin: 'vendor.wenxin',
  minimax: 'vendor.minimax',
  baichuan: 'vendor.baichuan',
  spark: 'vendor.spark',
  yi: 'vendor.yi',
  sensenova: 'vendor.sensenova',
  skywork: 'vendor.skywork',
  internlm: 'vendor.internlm',
  ornith: 'vendor.ornith',
  codebrain: 'vendor.codebrain',
  mai: 'vendor.mai',
  // === 2026-09-21 补:新厂商(值为显示名,next-intl 对非 i18n key 原样回显,后续可迁移 vendor.* key) ===
  zai: 'Z.ai 智谱国际',
  minimaxintl: 'MiniMax 国际',
  dashscopeintl: '通义国际',
  byteplus: 'BytePlus',
  pangu: '华为盘古',
  infini: '无问芯穹',
  mureka: 'Mureka 天工音乐',
  // === 推理加速(补) ===
  vercel: 'Vercel Gateway',
  nscale: 'Nscale',
  gmi: 'GMI Cloud',
  ubicloud: 'Ubicloud',
  vllm: 'vLLM',
  xinference: 'Xinference',
  fal: 'Fal.ai',
  // === 语音/媒体(补) ===
  hume: 'Hume',
  inworld: 'Inworld',
  soniox: 'Soniox',
  gladia: 'Gladia',
  getimg: 'GetIMG',
  bria: 'Bria',
  freepik: 'Freepik',
  // === 推理加速 ===
  groq: 'vendor.groq',
  together: 'vendor.together',
  fireworks: 'vendor.fireworks',
  novita: 'vendor.novita',
  lambda: 'vendor.lambda',
  baseten: 'vendor.baseten',
  crusoe: 'vendor.crusoe',
  targon: 'vendor.targon',
  centml: 'vendor.centml',
  nebius: 'vendor.nebius',
  upstage: 'vendor.upstage',
  leptonai: 'vendor.leptonai',
  hyperbolic: 'vendor.hyperbolic',
  featherless: 'vendor.featherless',
  parasail: 'vendor.parasail',
  friendli: 'vendor.friendli',
  anyscale: 'vendor.anyscale',
  infermatic: 'vendor.infermatic',
  replit: 'vendor.replit',
  // === 云平台 ===
  aws: 'vendor.aws',
  bedrock: 'vendor.bedrock',
  azure: 'vendor.azure',
  vertexai: 'vendor.vertexai',
  huggingface: 'vendor.huggingface',
  replicate: 'vendor.replicate',
  stability: 'vendor.stability',
  inflection: 'vendor.inflection',
  ibm: 'vendor.ibm',
  cerebras: 'vendor.cerebras',
  sambanova: 'vendor.sambanova',
  snowflake: 'vendor.snowflake',
  deepinfra: 'vendor.deepinfra',
  alephalpha: 'vendor.alephalpha',
  nous: 'vendor.nous',
  gemma: 'vendor.gemma',
  copilot: 'vendor.copilot',
  bing: 'vendor.bing',
  siliconcloud: 'vendor.siliconcloud',
  modelscope: 'vendor.modelscope',
  ppio: 'vendor.ppio',
  volcengine: 'vendor.volcengine',
  bailian: 'vendor.bailian',
  baai: 'vendor.baai',
  tii: 'vendor.tii',
  liquid: 'vendor.liquid',
  ai2: 'vendor.ai2',
  github_models: 'vendor.githubModels',
  vercel_ai_gateway: 'vendor.vercelAiGateway',
  opencode_zen: 'vendor.opencodeZen',
  modal: 'vendor.modal',
  inferencenet: 'vendor.inferencenet',
  nlpcloud: 'vendor.nlpcloud',
  scaleway: 'vendor.scaleway',
  alibaba_intl: 'vendor.alibabaIntl',
  // === 免费 zero_cost provider ===
  llm7: 'vendor.llm7',
  pollinations: 'vendor.pollinations',
  swiftapi_image: 'SwiftAPI',
  aihorde: 'vendor.aihorde',
  // === 本地 LLM ===
  ollama: 'vendor.ollama',
  lmstudio: 'vendor.lmstudio',
  openwebui: 'vendor.openwebui',
  local: 'vendor.local',
  // === 个人号池平台(与 apps/api 的 RELAY_PROVIDERS 同一批 code;品牌名不译) ===
  // 这些 code 会作为 /llm/models 与 /api/account-pool/models 的 provider 下发,
  // 选择器按 provider 分组 ⇒ 缺映射就会把平台内部 code 直接摆给用户看。
  trae: 'Trae',
  codearts: 'CodeArts',
  qoder: 'Qoder',
  codex: 'Codex',
  opencode: 'OpenCode',
  zcode: 'ZCode',
  loomy: 'Loomy',
  lingma: '通义灵码',
  grokbot: 'GrokBot',
  raccoon: 'Raccoon',
  cursor: 'Cursor',
  qwenwork: '千问办公',
}

/**
 * vendor code → 展示名(带别名归并)。
 *
 * 2026-11-18 立:`key` 命中映射表时为 i18n key 或原样显示的显示名;`_relay` 结尾的
 * 内部接入别名(平台经中转桥接入,如 workbuddy_relay)回退到平台自身的展示名。
 * 2026-11-22 起未命中的 code 也回退到美化后的名字(剥后缀 + 分词大写),绝不原样外露。
 */
/** 内部接入后缀(平台经中转桥接入时由后端加在 provider code 上,如 workbuddy_relay)。
 *  2026-11-22 用户定档:「所有平台的名都不希望有这个后缀」——展示名一律剥掉,不区分平台。 */
const INTERNAL_VENDOR_SUFFIX_RE = /[_-]relay$/i

/** 剥掉内部接入后缀:`workbuddy_relay` → `workbuddy`(大小写 / 横线 / 下划线都认)。 */
export function stripInternalVendorSuffix(vendor: string): string {
  return vendor.replace(INTERNAL_VENDOR_SUFFIX_RE, '')
}

/** 原始 code 美化:unknown_provider → `Unknown Provider`;永不保留 `_relay` 后缀。 */
export function prettifyVendorCode(vendor: string): string {
  return stripInternalVendorSuffix(vendor)
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ')
}

export function resolveVendorLabel(vendor: string | undefined): {
  /** 命中的 i18n key / 显示名;未命中为 null */
  key: string | null
  /** 回退显示名(已剥内部后缀并美化,永不含 `_relay`) */
  fallback: string
} {
  if (!vendor) return { key: null, fallback: '' }
  const direct = VENDOR_LABEL[vendor] ?? VENDOR_LABEL[vendor.toLowerCase()]
  if (direct) return { key: direct, fallback: prettifyVendorCode(vendor) }
  const base = stripInternalVendorSuffix(vendor)
  if (base !== vendor) {
    const mapped = VENDOR_LABEL[base] ?? VENDOR_LABEL[base.toLowerCase()]
    return { key: mapped ?? null, fallback: prettifyVendorCode(base) }
  }
  return { key: null, fallback: prettifyVendorCode(vendor) }
}

/**
 * 平台展示名唯一出口:有 i18n key 走 t(),无 key 用美化后的兜底名。
 * 所有"平台名 / 厂商名"展示都应走它,不要直接拼 provider code。
 */
export function resolveVendorDisplayName(
  vendor: string | undefined,
  t?: (key: string) => string,
): string {
  const { key, fallback } = resolveVendorLabel(vendor)
  if (!key) return fallback
  if (key.startsWith('vendor.')) return t ? t(key) : fallback
  return key
}

/** 分组归并键:同一品牌的多套接入 code 落到同一组标题(否则会出现两个同名分组) */
export function vendorGroupKey(vendor: string): string {
  const { key, fallback } = resolveVendorLabel(vendor)
  return key ?? fallback
}
