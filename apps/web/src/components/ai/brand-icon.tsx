// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useEffect, useState } from 'react'
import Image from 'next/image'
// 2026-09-30 AI 面板首屏根治:厂商代码清单与 inferVendor 已下沉到零依赖模块
// vendor-infer.ts(详见其文件头)。本文件只保留图标组件映射,并 re-export inferVendor
// 兼容既有调用方(model-selector 等)—— 但 AI 面板必须直接从 vendor-infer 导入,
// 否则 95+ 个 @lobehub/icons 组件会被拖回面板主 chunk(守门 R2 断言此事)。
import { type VendorCode } from './vendor-infer'

export { inferVendor, resolveModelVendor } from './vendor-infer'
// 2026-09-12 路由提速改造(深路径导入):
// 原写法 `import { ... } from '@lobehub/icons'` 会命中包的 barrel 入口
// (es/index.js → es/icons.js,~300 条 re-export),被迫解析/编译 es/ 下 2231 个 js 模块,
// 是每个路由冷编译(dev 下 ~3s)与缓存膨胀(~150MB/路由)的主要放大器之一。
// 改为深路径 default 导入(es/<Name>/index.js 为 `export default Icons`,包无 exports 字段
// 不阻断深路径),编译期只解析实际用到的 102 个厂商目录。
const OpenAI: VendorIconLoader = () =>
  import('@lobehub/icons/es/OpenAI').then((m) => m.default as VendorIconComponent)
const Anthropic: VendorIconLoader = () =>
  import('@lobehub/icons/es/Anthropic').then((m) => m.default as VendorIconComponent)
const AgentVoice: VendorIconLoader = () =>
  import('@lobehub/icons/es/AgentVoice').then((m) => m.default as VendorIconComponent)
const Google: VendorIconLoader = () =>
  import('@lobehub/icons/es/Google').then((m) => m.default as VendorIconComponent)
const DeepSeek: VendorIconLoader = () =>
  import('@lobehub/icons/es/DeepSeek').then((m) => m.default as VendorIconComponent)
const Qwen: VendorIconLoader = () =>
  import('@lobehub/icons/es/Qwen').then((m) => m.default as VendorIconComponent)
const Zhipu: VendorIconLoader = () =>
  import('@lobehub/icons/es/Zhipu').then((m) => m.default as VendorIconComponent)
const Moonshot: VendorIconLoader = () =>
  import('@lobehub/icons/es/Moonshot').then((m) => m.default as VendorIconComponent)
const Doubao: VendorIconLoader = () =>
  import('@lobehub/icons/es/Doubao').then((m) => m.default as VendorIconComponent)
const Stepfun: VendorIconLoader = () =>
  import('@lobehub/icons/es/Stepfun').then((m) => m.default as VendorIconComponent)
const Meta: VendorIconLoader = () =>
  import('@lobehub/icons/es/Meta').then((m) => m.default as VendorIconComponent)
const Minimax: VendorIconLoader = () =>
  import('@lobehub/icons/es/Minimax').then((m) => m.default as VendorIconComponent)
const Hunyuan: VendorIconLoader = () =>
  import('@lobehub/icons/es/Hunyuan').then((m) => m.default as VendorIconComponent)
const Baidu: VendorIconLoader = () =>
  import('@lobehub/icons/es/Baidu').then((m) => m.default as VendorIconComponent)
const Kimi: VendorIconLoader = () =>
  import('@lobehub/icons/es/Kimi').then((m) => m.default as VendorIconComponent)
const Baichuan: VendorIconLoader = () =>
  import('@lobehub/icons/es/Baichuan').then((m) => m.default as VendorIconComponent)
const Spark: VendorIconLoader = () =>
  import('@lobehub/icons/es/Spark').then((m) => m.default as VendorIconComponent)
const Wenxin: VendorIconLoader = () =>
  import('@lobehub/icons/es/Wenxin').then((m) => m.default as VendorIconComponent)
const Yi: VendorIconLoader = () =>
  import('@lobehub/icons/es/Yi').then((m) => m.default as VendorIconComponent)
const ZeroOne: VendorIconLoader = () =>
  import('@lobehub/icons/es/ZeroOne').then((m) => m.default as VendorIconComponent)
const SenseNova: VendorIconLoader = () =>
  import('@lobehub/icons/es/SenseNova').then((m) => m.default as VendorIconComponent)
const Tiangong: VendorIconLoader = () =>
  import('@lobehub/icons/es/Tiangong').then((m) => m.default as VendorIconComponent)
const InternLM: VendorIconLoader = () =>
  import('@lobehub/icons/es/InternLM').then((m) => m.default as VendorIconComponent)
const ByteDance: VendorIconLoader = () =>
  import('@lobehub/icons/es/ByteDance').then((m) => m.default as VendorIconComponent)
const Qingyan: VendorIconLoader = () =>
  import('@lobehub/icons/es/Qingyan').then((m) => m.default as VendorIconComponent)
const ChatGLM: VendorIconLoader = () =>
  import('@lobehub/icons/es/ChatGLM').then((m) => m.default as VendorIconComponent)
const AgnesAI: VendorIconLoader = () =>
  import('@lobehub/icons/es/AgnesAI').then((m) => m.default as VendorIconComponent) // Agnes 安格(国内厂商)
const Alibaba: VendorIconLoader = () =>
  import('@lobehub/icons/es/Alibaba').then((m) => m.default as VendorIconComponent)
const Tencent: VendorIconLoader = () =>
  import('@lobehub/icons/es/Tencent').then((m) => m.default as VendorIconComponent)
const Huawei: VendorIconLoader = () =>
  import('@lobehub/icons/es/Huawei').then((m) => m.default as VendorIconComponent)
const XiaomiMiMo: VendorIconLoader = () =>
  import('@lobehub/icons/es/XiaomiMiMo').then((m) => m.default as VendorIconComponent)
const Cursor: VendorIconLoader = () =>
  import('@lobehub/icons/es/Cursor').then((m) => m.default as VendorIconComponent)
// 国际原厂
const Mistral: VendorIconLoader = () =>
  import('@lobehub/icons/es/Mistral').then((m) => m.default as VendorIconComponent)
const XAI: VendorIconLoader = () =>
  import('@lobehub/icons/es/XAI').then((m) => m.default as VendorIconComponent)
const Cohere: VendorIconLoader = () =>
  import('@lobehub/icons/es/Cohere').then((m) => m.default as VendorIconComponent)
const Nvidia: VendorIconLoader = () =>
  import('@lobehub/icons/es/Nvidia').then((m) => m.default as VendorIconComponent)
const Ai21: VendorIconLoader = () =>
  import('@lobehub/icons/es/Ai21').then((m) => m.default as VendorIconComponent)
const Microsoft: VendorIconLoader = () =>
  import('@lobehub/icons/es/Microsoft').then((m) => m.default as VendorIconComponent)
const Perplexity: VendorIconLoader = () =>
  import('@lobehub/icons/es/Perplexity').then((m) => m.default as VendorIconComponent)
// 国际推理平台
const Groq: VendorIconLoader = () =>
  import('@lobehub/icons/es/Groq').then((m) => m.default as VendorIconComponent)
const Together: VendorIconLoader = () =>
  import('@lobehub/icons/es/Together').then((m) => m.default as VendorIconComponent)
const Fireworks: VendorIconLoader = () =>
  import('@lobehub/icons/es/Fireworks').then((m) => m.default as VendorIconComponent)
// 国际云/平台/聚合(本次新增)
const Aws: VendorIconLoader = () =>
  import('@lobehub/icons/es/Aws').then((m) => m.default as VendorIconComponent)
const Bedrock: VendorIconLoader = () =>
  import('@lobehub/icons/es/Bedrock').then((m) => m.default as VendorIconComponent)
const Azure: VendorIconLoader = () =>
  import('@lobehub/icons/es/Azure').then((m) => m.default as VendorIconComponent)
const AzureAI: VendorIconLoader = () =>
  import('@lobehub/icons/es/AzureAI').then((m) => m.default as VendorIconComponent)
const OpenRouter: VendorIconLoader = () =>
  import('@lobehub/icons/es/OpenRouter').then((m) => m.default as VendorIconComponent)
const HuggingFace: VendorIconLoader = () =>
  import('@lobehub/icons/es/HuggingFace').then((m) => m.default as VendorIconComponent)
const Replicate: VendorIconLoader = () =>
  import('@lobehub/icons/es/Replicate').then((m) => m.default as VendorIconComponent)
const Stability: VendorIconLoader = () =>
  import('@lobehub/icons/es/Stability').then((m) => m.default as VendorIconComponent)
const Inflection: VendorIconLoader = () =>
  import('@lobehub/icons/es/Inflection').then((m) => m.default as VendorIconComponent)
const IBM: VendorIconLoader = () =>
  import('@lobehub/icons/es/IBM').then((m) => m.default as VendorIconComponent)
const Cerebras: VendorIconLoader = () =>
  import('@lobehub/icons/es/Cerebras').then((m) => m.default as VendorIconComponent)
const SambaNova: VendorIconLoader = () =>
  import('@lobehub/icons/es/SambaNova').then((m) => m.default as VendorIconComponent)
const Snowflake: VendorIconLoader = () =>
  import('@lobehub/icons/es/Snowflake').then((m) => m.default as VendorIconComponent)
const DeepInfra: VendorIconLoader = () =>
  import('@lobehub/icons/es/DeepInfra').then((m) => m.default as VendorIconComponent)
const AlephAlpha: VendorIconLoader = () =>
  import('@lobehub/icons/es/AlephAlpha').then((m) => m.default as VendorIconComponent)
const NousResearch: VendorIconLoader = () =>
  import('@lobehub/icons/es/NousResearch').then((m) => m.default as VendorIconComponent)
const Github: VendorIconLoader = () =>
  import('@lobehub/icons/es/Github').then((m) => m.default as VendorIconComponent)
const GithubCopilot: VendorIconLoader = () =>
  import('@lobehub/icons/es/GithubCopilot').then((m) => m.default as VendorIconComponent)
const VertexAI: VendorIconLoader = () =>
  import('@lobehub/icons/es/VertexAI').then((m) => m.default as VendorIconComponent)
const GoogleCloud: VendorIconLoader = () =>
  import('@lobehub/icons/es/GoogleCloud').then((m) => m.default as VendorIconComponent)
const Gemma: VendorIconLoader = () =>
  import('@lobehub/icons/es/Gemma').then((m) => m.default as VendorIconComponent)
const PaLM: VendorIconLoader = () =>
  import('@lobehub/icons/es/PaLM').then((m) => m.default as VendorIconComponent)
const Copilot: VendorIconLoader = () =>
  import('@lobehub/icons/es/Copilot').then((m) => m.default as VendorIconComponent)
const Bing: VendorIconLoader = () =>
  import('@lobehub/icons/es/Bing').then((m) => m.default as VendorIconComponent)
// 国际推理/云平台扩展(本次新增)
const Novita: VendorIconLoader = () =>
  import('@lobehub/icons/es/Novita').then((m) => m.default as VendorIconComponent)
const Lambda: VendorIconLoader = () =>
  import('@lobehub/icons/es/Lambda').then((m) => m.default as VendorIconComponent)
const Baseten: VendorIconLoader = () =>
  import('@lobehub/icons/es/Baseten').then((m) => m.default as VendorIconComponent)
const Crusoe: VendorIconLoader = () =>
  import('@lobehub/icons/es/Crusoe').then((m) => m.default as VendorIconComponent)
const Targon: VendorIconLoader = () =>
  import('@lobehub/icons/es/Targon').then((m) => m.default as VendorIconComponent)
const CentML: VendorIconLoader = () =>
  import('@lobehub/icons/es/CentML').then((m) => m.default as VendorIconComponent)
const Nebius: VendorIconLoader = () =>
  import('@lobehub/icons/es/Nebius').then((m) => m.default as VendorIconComponent)
const Ollama: VendorIconLoader = () =>
  import('@lobehub/icons/es/Ollama').then((m) => m.default as VendorIconComponent)
const Upstage: VendorIconLoader = () =>
  import('@lobehub/icons/es/Upstage').then((m) => m.default as VendorIconComponent)
const LeptonAI: VendorIconLoader = () =>
  import('@lobehub/icons/es/LeptonAI').then((m) => m.default as VendorIconComponent)
const Hyperbolic: VendorIconLoader = () =>
  import('@lobehub/icons/es/Hyperbolic').then((m) => m.default as VendorIconComponent)
const Featherless: VendorIconLoader = () =>
  import('@lobehub/icons/es/Featherless').then((m) => m.default as VendorIconComponent)
const Parasail: VendorIconLoader = () =>
  import('@lobehub/icons/es/Parasail').then((m) => m.default as VendorIconComponent)
const OpenWebUI: VendorIconLoader = () =>
  import('@lobehub/icons/es/OpenWebUI').then((m) => m.default as VendorIconComponent)
const LmStudio: VendorIconLoader = () =>
  import('@lobehub/icons/es/LmStudio').then((m) => m.default as VendorIconComponent)
const Friendli: VendorIconLoader = () =>
  import('@lobehub/icons/es/Friendli').then((m) => m.default as VendorIconComponent)
const Anyscale: VendorIconLoader = () =>
  import('@lobehub/icons/es/Anyscale').then((m) => m.default as VendorIconComponent)
const Infermatic: VendorIconLoader = () =>
  import('@lobehub/icons/es/Infermatic').then((m) => m.default as VendorIconComponent)
const Replit: VendorIconLoader = () =>
  import('@lobehub/icons/es/Replit').then((m) => m.default as VendorIconComponent)
// 国内推理/云平台扩展
const SiliconCloud: VendorIconLoader = () =>
  import('@lobehub/icons/es/SiliconCloud').then((m) => m.default as VendorIconComponent)
const ModelScope: VendorIconLoader = () =>
  import('@lobehub/icons/es/ModelScope').then((m) => m.default as VendorIconComponent)
const PPIO: VendorIconLoader = () =>
  import('@lobehub/icons/es/PPIO').then((m) => m.default as VendorIconComponent)
const Volcengine: VendorIconLoader = () =>
  import('@lobehub/icons/es/Volcengine').then((m) => m.default as VendorIconComponent)
const Bailian: VendorIconLoader = () =>
  import('@lobehub/icons/es/Bailian').then((m) => m.default as VendorIconComponent)
const BAAI: VendorIconLoader = () =>
  import('@lobehub/icons/es/BAAI').then((m) => m.default as VendorIconComponent)
const TII: VendorIconLoader = () =>
  import('@lobehub/icons/es/TII').then((m) => m.default as VendorIconComponent)
const Liquid: VendorIconLoader = () =>
  import('@lobehub/icons/es/Liquid').then((m) => m.default as VendorIconComponent)
const Ai2: VendorIconLoader = () =>
  import('@lobehub/icons/es/Ai2').then((m) => m.default as VendorIconComponent)
const Figma: VendorIconLoader = () =>
  import('@lobehub/icons/es/Figma').then((m) => m.default as VendorIconComponent)
// 2026-07-31 补全:plugins-data.ts 中已有 vendor 但此前未映射的 7 个真实矢量
const Vercel: VendorIconLoader = () =>
  import('@lobehub/icons/es/Vercel').then((m) => m.default as VendorIconComponent)
const Cloudflare: VendorIconLoader = () =>
  import('@lobehub/icons/es/Cloudflare').then((m) => m.default as VendorIconComponent)
const Notion: VendorIconLoader = () =>
  import('@lobehub/icons/es/Notion').then((m) => m.default as VendorIconComponent)
const Adobe: VendorIconLoader = () =>
  import('@lobehub/icons/es/Adobe').then((m) => m.default as VendorIconComponent)
const Brave: VendorIconLoader = () =>
  import('@lobehub/icons/es/Brave').then((m) => m.default as VendorIconComponent)
const AlibabaCloud: VendorIconLoader = () =>
  import('@lobehub/icons/es/AlibabaCloud').then((m) => m.default as VendorIconComponent)
const HuaweiCloud: VendorIconLoader = () =>
  import('@lobehub/icons/es/HuaweiCloud').then((m) => m.default as VendorIconComponent)
// 2026-08-02 补全:ModelsNav PROVIDER_GROUPS 缺失映射的 provider
const OpenCode: VendorIconLoader = () =>
  import('@lobehub/icons/es/OpenCode').then((m) => m.default as VendorIconComponent) // OpenCode Zen(OpenCode Zen 开源推理框架)
const Qoder: VendorIconLoader = () =>
  import('@lobehub/icons/es/Qoder').then((m) => m.default as VendorIconComponent) // qoder/if(Qoder AI 代码平台)

import { AppWindow, Video, Server, Cpu, Globe, Boxes, type LucideIcon } from 'lucide-react'

const L_AppWindow: VendorIconLoader = async () => AppWindow
const L_Video: VendorIconLoader = async () => Video
const L_Server: VendorIconLoader = async () => Server
const L_Cpu: VendorIconLoader = async () => Cpu
const L_Globe: VendorIconLoader = async () => Globe
const L_Boxes: VendorIconLoader = async () => Boxes

import { cn } from '@/lib/utils'

/**
 * BrandIcon — 厂商图标组件,基于 @lobehub/icons(1575+ AI/LLM 厂商真实矢量图标)
 *
 * 图标来源:https://www.npmjs.com/package/@lobehub/icons
 * 所有图标均为厂商官方真实矢量 SVG(单色 Mono 版本,通过 currentColor 着色)
 *
 * 支持厂商(共 80+ 个):
 *   - 国际原厂:OpenAI / Anthropic / Google / DeepSeek / Meta / Mistral / xAI Grok
 *              Cohere / Nvidia / AI21 / Microsoft / Perplexity
 *   - 国际推理平台:Groq / Together / Fireworks
 *   - 国际云/平台/聚合:AWS / AWS Bedrock / Azure / Azure AI / OpenRouter
 *              HuggingFace / Replicate / Stability AI / Inflection AI (Pi)
 *              IBM Watsonx / Cerebras / SambaNova / Snowflake / DeepInfra
 *              Aleph Alpha / NousResearch / GitHub / Github Copilot / Vertex AI
 *              Google Cloud / Gemma / PaLM / Microsoft Copilot / Bing / Figma
 *   - 国际推理/云平台扩展:Novita / Lambda / Baseten / Crusoe / Targon
 *              CentML / Nebius / Ollama / Upstage / LeptonAI
 *              Hyperbolic / Featherless / Parasail / OpenWebUI / LmStudio
 *              Friendli / Anyscale / Infermatic / Replit
 *   - 国内推理/云平台扩展:SiliconCloud / ModelScope / PPIO / Volcengine
 *              Bailian / BAAI / TII / Liquid / Ai2
 *   - 国内原厂:Qwen 通义千问 / Zhipu 智谱 / Moonshot 月之暗面 / Doubao 豆包
 *              Stepfun 阶跃星辰 / Minimax / Hunyuan 腾讯混元 / Baidu 百度
 *              Baichuan 百川 / Spark 讯飞星火 / Wenxin 文心一言 / Yi 零一万物
 *              SenseNova 商汤 / Tiangong 天工 / InternLM 书生
 *   - 集团:ByteDance /  Alibaba / Tencent / Huawei / Tongyi / Qingyan / ChatGLM / Kimi
 *   - 2026-07-31 兜底:Chrome / Remotion / Hyperframes(lobehub 无收录,lucide 同色兜底)
 */

/** 图标组件类型(VENDOR_COMPONENTS 的值类型) */
type VendorIconComponent = React.ComponentType<{
  size?: number | string
  style?: React.CSSProperties
}>

/** 厂商图标懒加载器：只在真正渲染该厂商时才下载对应的小 chunk。 */
type VendorIconLoader = () => Promise<VendorIconComponent>

/** 厂商代码 → @lobehub/icons 组件映射
 *  satisfies Record<VendorCode, ...>:键集合被 vendor-infer.ts 的 VENDOR_CODES 编译期锁死,
 *  新增/删除厂商必须同步改 VENDOR_CODES,否则 tsc 报错(不会静默漂移)。 */
const VENDOR_COMPONENTS = {
  // 国际原厂
  openai: OpenAI,
  anthropic: Anthropic,
  agent: AgentVoice,
  google: Google,
  gemini: Google, // 2026-08-02 alias:Google AI Studio Gemini(provider_code=gemini)
  deepseek: DeepSeek,
  meta: Meta,
  mistral: Mistral,
  xai: XAI,
  grok: XAI, // Grok 是 xAI 公司产品
  cohere: Cohere,
  nvidia: Nvidia,
  nvidia_nim: Nvidia, // 2026-08-02 alias:后端 provider_code 用 nvidia_nim
  ai21: Ai21,
  microsoft: Microsoft,
  perplexity: Perplexity,
  // 国际推理平台
  groq: Groq,
  together: Together,
  fireworks: Fireworks,
  // 国际云/平台/聚合(本次新增)
  aws: Aws,
  bedrock: Bedrock,
  azure: Azure,
  azureai: AzureAI,
  openrouter: OpenRouter,
  huggingface: HuggingFace,
  replicate: Replicate,
  stability: Stability,
  inflection: Inflection,
  ibm: IBM,
  watsonx: IBM,
  cerebras: Cerebras,
  sambanova: SambaNova,
  snowflake: Snowflake,
  deepinfra: DeepInfra,
  alephalpha: AlephAlpha,
  nous: NousResearch,
  nousresearch: NousResearch,
  github: Github,
  github_models: Github, // 2026-08-02 alias:后端 provider_code 用 github_models
  githubcopilot: GithubCopilot,
  vertexai: VertexAI,
  vertex: VertexAI,
  googlecloud: GoogleCloud,
  gemma: Gemma,
  palm: PaLM,
  copilot: Copilot,
  bing: Bing,
  // 国际推理/云平台扩展(本次新增)
  novita: Novita,
  lambda: Lambda,
  baseten: Baseten,
  crusoe: Crusoe,
  targon: Targon,
  centml: CentML,
  nebius: Nebius,
  ollama: Ollama,
  upstage: Upstage,
  leptonai: LeptonAI,
  hyperbolic: Hyperbolic,
  featherless: Featherless,
  parasail: Parasail,
  openwebui: OpenWebUI,
  lmstudio: LmStudio,
  friendli: Friendli,
  anyscale: Anyscale,
  infermatic: Infermatic,
  replit: Replit,
  // 国内推理/云平台扩展
  siliconcloud: SiliconCloud,
  modelscope: ModelScope,
  ppio: PPIO,
  volcengine: Volcengine,
  bailian: Bailian,
  baai: BAAI,
  tii: TII,
  liquid: Liquid,
  ai2: Ai2,
  // 国内原厂
  qwen: Qwen,
  zhipu: Zhipu,
  moonshot: Moonshot,
  doubao: Doubao,
  agnes: AgnesAI, // Agnes 安格
  stepfun: Stepfun,
  minimax: Minimax,
  hunyuan: Hunyuan,
  xiaomi_mimo: XiaomiMiMo,
  cursor: Cursor,
  baidu: Baidu,
  kimi: Kimi,
  baichuan: Baichuan,
  spark: Spark,
  wenxin: Wenxin,
  ernie: Wenxin, // 文心一言
  yi: Yi,
  '01ai': ZeroOne,
  zeroone: ZeroOne,
  sensenova: SenseNova,
  tiangong: Tiangong,
  skywork: Tiangong, // 天工 Skywork
  internlm: InternLM,
  // 集团
  bytedance: ByteDance,
  tongyi: Qwen, // 通义 = Qwen 同厂商
  qingyan: Qingyan,
  chatglm: ChatGLM,
  alibaba: Alibaba,
  alibaba_intl: Alibaba, // 2026-08-02 alias:后端 provider_code 用 alibaba_intl(阿里云国际版)
  tencent: Tencent,
  huawei: Huawei,
  // 2026-07-31 Codex 10 插件补全:Chrome / Figma(已收录) / Remotion / Hyperframes
  chrome: L_AppWindow, // lucide 兜底(@lobehub 无 Chrome 真实矢量;v1 品牌图标移除,Chrome→AppWindow 语义化替代)
  figma: Figma, // @lobehub/icons 真实 Figma 矢量
  remotion: L_Video, // lucide 兜底(@lobehub 无 Remotion 真实矢量,与 video 共享)
  hyperframes: L_Video, // lucide 兜底(@lobehub 无 Hyperframes 真实矢量,与 video 共享)
  // 2026-07-31 补全 7 个真实矢量:@lobehub/icons 5.14 已收录,此前遗漏映射
  vercel: Vercel,
  vercel_ai_gateway: Vercel, // 2026-08-02 alias:后端 provider_code 用 vercel_ai_gateway
  cloudflare: Cloudflare,
  cloudflare_workers_ai: Cloudflare, // 2026-08-02 alias:后端 provider_code 用 cloudflare_workers_ai
  notion: Notion,
  adobe: Adobe,
  brave: Brave,
  'alibaba-cloud': AlibabaCloud,
  'huawei-cloud': HuaweiCloud,
  // 2026-08-02 补全:ModelsNav PROVIDER_GROUPS 缺失映射的 provider
  opencode_zen: OpenCode, // OpenCode Zen(lobehub 真实矢量)
  opencode: OpenCode, // alias
  qoder: Qoder, // Qoder AI(lobehub 真实矢量)
  if: Qoder, // alias:后端 provider_code 用 if(qoder 内部代号)
  // 无 lobehub 真实矢量的 provider:lucide 语义化兜底(非 logo.png)
  // 语义:Server=云服务 / Cpu=本地算力 / Globe=网络服务 / Boxes=聚合平台
  modal: L_Server, // Modal(云函数推理平台)
  inferencenet: L_Server, // InferenceNet(推理网络)
  nlpcloud: L_Globe, // NLP Cloud(NLP API 服务)
  scaleway: L_Server, // Scaleway(欧洲云服务商)
  local: L_Cpu, // 本地 LLM 泛指(非特定厂商)
  ornith: L_Boxes, // Ornith(国内新势力,无公开 logo,用 Boxes 兜底)
  codebrain: L_Boxes, // CodeBrain(国内新势力,无公开 logo)
  mai: L_Boxes, // Mai(国内新势力,无公开 logo)
} satisfies Record<VendorCode, VendorIconLoader>

export interface BrandIconProps {
  /** 厂商代码(如 'openai'、'deepseek') */
  vendor?: string | null
  /** 内嵌 SVG 字符串(保留接口兼容,实际不再使用) */
  iconSvg?: string | null
  /** 图标 URL(保留接口兼容,实际不再使用) */
  iconUrl?: string | null
  /** 像素尺寸,默认 16 */
  size?: number
  className?: string
  /**
   * lucide-react 兜底图标(2026-07-31 新增,根因修复):
   * vendor 在 VENDOR_COMPONENTS 中无映射时,优先使用此图标而非 logo.png。
   * 解决 PluginMarketplace 之前 vendor 找不到就显示 logo.png(蝴蝶结)、
   * 完全忽略 plugin.fallbackIcon 字段的 bug。
   */
  fallbackIcon?: LucideIcon
}

function LazyVendorIcon({ loader, size }: { loader: VendorIconLoader; size: number }) {
  const [Icon, setIcon] = useState<VendorIconComponent | null>(null)
  useEffect(() => {
    let alive = true
    loader()
      .then((mod) => {
        if (alive) setIcon(() => mod)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [loader])
  if (!Icon) {
    // 等尺寸占位：图标下载完成前后不产生布局跳动。
    return <span style={{ width: size, height: size, display: 'inline-block' }} aria-hidden="true" />
  }
  return <Icon size={size} style={{ display: 'flex' }} />
}

export function BrandIcon({
  vendor,
  iconSvg: _iconSvg,
  iconUrl: _iconUrl,
  size = 16,
  className,
  fallbackIcon: FallbackIcon,
}: BrandIconProps) {
  const VendorIcon = vendor
    ? (VENDOR_COMPONENTS as Record<string, VendorIconLoader>)[vendor.toLowerCase()]
    : undefined

  if (VendorIcon) {
    return (
      <span
        className={cn('inline-flex shrink-0 items-center justify-center', className)}
        style={{ width: size, height: size, color: 'currentColor' }}
        aria-hidden="true"
      >
        <LazyVendorIcon loader={VendorIcon} size={size} />
      </span>
    )
  }

  // vendor 无映射但有 lucide fallbackIcon(2026-07-31 修复):优先用业务图标,避免乱码 logo
  if (FallbackIcon) {
    return (
      <span
        className={cn('inline-flex shrink-0 items-center justify-center', className)}
        style={{ width: size, height: size, color: 'currentColor' }}
        aria-hidden="true"
      >
        <FallbackIcon size={size} />
      </span>
    )
  }

  // 终极兜底:项目纯图标 logo-36.png(蝴蝶结,不含 IHUI INF 文字)
  // 2026-12-03 立:模型行/平台组图标在 12~16px 下,带文字的 logo.png 会糊成一个黑块;
  // 统一改用纯图标资产,避免用户看到的“logo 全不对”。
  // 仅在 vendor 无映射 + 无 fallbackIcon 时使用(无 vendor 字段的旧调用方)
  return (
    <Image
      src="/images/logo-36.png?v=20261203"
      alt=""
      width={size}
      height={size}
      aria-hidden="true"
      className={cn('inline-flex shrink-0 object-contain', className)}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
