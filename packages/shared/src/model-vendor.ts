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
  /^(?:@cf(?=[\s/])|cf(?=[/:])|openrouter(?=[/:])|workbuddy(?=[/:_])|trae(?=[/:])|qoder(?=[/:])|codearts(?=[/:])|zcode(?=[/:])|loomy(?=[/:])|swiftapi(?:_gpt|_foreign|_claude|_image)?(?=[/:])|pollinations(?=[/:]))[\s/:_-]+(?:[a-z0-9._-]+\/)*/i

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
  'hy4-flash-free': 'Hunyuan 4 Flash Free',
  'hy4flash-free': 'Hunyuan 4 Flash Free',
  'hy4-preview': 'Hunyuan 4 Preview',
  'hy4-preview-x': 'Hunyuan 4 Preview',
  'qmodel-38max': 'Qwen3.8-Max (Qoder)',
  kmodel: 'Kimi-K2.7-Code (Qoder)',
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
    .replace(/^智汇AI[ ·\-]*/, '')
    .replace(/[ ·\-]*智汇AI$/, '')
    .trim()
  const knownAlias = KNOWN_MODEL_ALIAS_LABELS[canonicalModelAliasKey(cleaned)]
  if (knownAlias) return knownAlias
  return tidyPublicModelLabel(cleaned)
}

/**
 * 自动路由在界面上的统一短名。后端 `FALLBACK_MODELS` 的 label 是「智能路由 (智汇AI)」，
 * 首页未选模型时走 `chat.modelAuto`（「自动」）；同一个状态不能因为宿主不同而出现两种叫法。
 */
export const AUTO_MODEL_LABEL = '自动'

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
