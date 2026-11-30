// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI World 应用/工具目录的单一事实源。
 *
 * 设计口径(2026-11-29):
 * - 应用集是「消费级应用 + 商业平台」，不参与评分排序，只按收录/热度展示。
 * - 工具榜是「开源 AI 工具榜」，每条必须有 GitHub 仓库，榜单按 GitHub stars 实时排序。
 * - 所有图标都落本地 /brands/ai-world/**，禁止依赖第三方 og:image 外链，避免 404。
 * - 新条目只在这里维护；同步任务负责刷新简介、stars 与图标，退役旧 source 由 prune 逻辑处理。
 */

export interface AiWorldCatalogEntry {
  source: string
  name: string
  url: string
  category: string
  logo: string
  repo?: { owner: string; repo: string }
  /** 目录内置的中文简介，首次落库与详情页使用 */
  description?: string
  language?: string | null
  license?: string | null
  topics?: string[]
  homepage?: string | null
  /** 生成目录时的 GitHub Stars 基线；运行时以 syncTrendingMetrics 抓取值为准 */
  stars?: number
  /** 应用集默认排序置顶(目前仅智汇AI) */
  pinned?: boolean
  /** 国内/海外标记,只用于筛选;不参与真实榜单排序 */
  region?: 'cn' | 'global'
  /** 详情页正文;未填时回退 description */
  content?: string
}

import { AI_TOOLS_EXTRA } from './ai-world-tools-extra.js'
import { AI_APPS_EXTRA } from './ai-world-apps-extra.js'
import { AI_APPS_DOMESTIC } from './ai-world-apps-cn.js'
import { AI_TOOLS_DOMESTIC } from './ai-world-tools-cn.js'

/**
 * 现有目录里已收录的国内产品/团队。新补的国内条目带 region:'cn',
 * 这里把上一轮就在库里的国内条目补齐,避免筛选「国内」时漏掉深度求索、扣子等。
 */
export const AI_WORLD_CN_SOURCES = new Set<string>([
  'ihui-ai',
  'deepseek',
  'kimi',
  'doubao',
  'qwen',
  'zhipu',
  'minimax',
  'manus',
  'trae',
  'qoder',
  'kling',
  'hailuo',
  'fishaudio',
  'bailian',
  'volcengine-ark',
  'qianfan',
  'zhipu-open',
  'dify',
  'ragflow',
  'deer-flow',
  'llamafactory',
  'cowagent',
  'astrbot',
  'weknora',
  'fish-speech',
  'hunyuanvideo',
  'wenxin-app',
  'yuanbao',
  'xinghuo-app',
  'tiangong',
  'nami',
  'quark',
  'metaso',
  'jimeng',
  'wanxiang',
  'yige',
  'whee',
  'liblib',
  'vidu',
  'pixverse',
  'tencent-zhijing',
  'xunfei-zhizuo',
  'wps-ai',
  'xunfei-zhiwen',
  'aippt',
  'coze',
  'yuanqi',
  'wenxin-agents',
  'lingma',
  'comate',
  'codegeex',
  'marscode',
  'codebuddy',
  'xiaohuanyou',
  'modelscope',
  'siliconflow',
])

/** 消费级 AI 应用 + 商业平台(基础 48 条;国内 30 条插入前三之后) */
const AI_APPS_BASE: AiWorldCatalogEntry[] = [
  // 对话助手 / Agent / 生产力(15)
  {
    source: 'ihui-ai',
    name: '智汇AI',
    url: 'https://www.aizhs.top/chat',
    category: 'chat',
    logo: '/brands/ai-world/apps/ihui-ai.svg',
    pinned: true,
  },
  {
    source: 'chatgpt',
    name: 'ChatGPT',
    url: 'https://chatgpt.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/chatgpt.svg',
  },
  {
    source: 'claude',
    name: 'Claude',
    url: 'https://claude.ai',
    category: 'chat',
    logo: '/brands/ai-world/apps/claude.svg',
  },
  {
    source: 'gemini',
    name: 'Gemini',
    url: 'https://gemini.google.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/gemini.svg',
  },
  {
    source: 'deepseek',
    name: 'DeepSeek',
    url: 'https://chat.deepseek.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/deepseek.svg',
  },
  {
    source: 'kimi',
    name: 'Kimi',
    url: 'https://kimi.moonshot.cn',
    category: 'chat',
    logo: '/brands/ai-world/apps/kimi.svg',
  },
  {
    source: 'doubao',
    name: 'Doubao',
    url: 'https://www.doubao.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/doubao.svg',
  },
  {
    source: 'qwen',
    name: 'Qwen',
    url: 'https://tongyi.aliyun.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/qwen.svg',
  },
  {
    source: 'zhipu',
    name: 'Zhipu',
    url: 'https://chatglm.cn',
    category: 'chat',
    logo: '/brands/ai-world/apps/zhipu.svg',
  },
  {
    source: 'minimax',
    name: 'MiniMax',
    url: 'https://www.minimaxi.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/minimax.svg',
  },
  {
    source: 'mistral',
    name: 'Le Chat',
    url: 'https://chat.mistral.ai',
    category: 'chat',
    logo: '/brands/ai-world/apps/mistral.svg',
  },
  {
    source: 'grok',
    name: 'Grok',
    url: 'https://grok.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/grok.svg',
  },
  {
    source: 'manus',
    name: 'Manus',
    url: 'https://manus.im',
    category: 'chat',
    logo: '/brands/ai-world/apps/manus.svg',
  },
  {
    source: 'notion-ai',
    name: 'Notion AI',
    url: 'https://www.notion.so/product/ai',
    category: 'chat',
    logo: '/brands/ai-world/apps/notion-ai.svg',
  },
  {
    source: 'perplexity-app',
    name: 'Perplexity',
    url: 'https://www.perplexity.ai',
    category: 'search',
    logo: '/brands/ai-world/apps/perplexity.svg',
  },
  // 编程应用(7)
  {
    source: 'trae',
    name: 'Trae',
    url: 'https://www.trae.ai',
    category: 'code',
    logo: '/brands/ai-world/apps/trae.svg',
  },
  {
    source: 'qoder',
    name: 'Qoder',
    url: 'https://qoder.com',
    category: 'code',
    logo: '/brands/ai-world/apps/qoder.svg',
  },
  {
    source: 'cursor',
    name: 'Cursor',
    url: 'https://cursor.com',
    category: 'code',
    logo: '/brands/ai-world/apps/cursor.svg',
  },
  {
    source: 'github-copilot',
    name: 'GitHub Copilot',
    url: 'https://github.com/features/copilot',
    category: 'code',
    logo: '/brands/ai-world/apps/github-copilot.svg',
  },
  {
    source: 'claude-code',
    name: 'Claude Code',
    url: 'https://claude.com/product/claude-code',
    category: 'code',
    logo: '/brands/ai-world/apps/claude-code.svg',
  },
  {
    source: 'codex-app',
    name: 'Codex',
    url: 'https://openai.com/codex',
    category: 'code',
    logo: '/brands/ai-world/apps/codex.svg',
  },
  {
    source: 'devin',
    name: 'Devin',
    url: 'https://devin.ai',
    category: 'code',
    logo: '/brands/ai-world/apps/devin.svg',
  },
  // 图像应用(5)
  {
    source: 'midjourney',
    name: 'Midjourney',
    url: 'https://www.midjourney.com',
    category: 'image',
    logo: '/brands/ai-world/apps/midjourney.svg',
  },
  {
    source: 'ideogram',
    name: 'Ideogram',
    url: 'https://ideogram.ai',
    category: 'image',
    logo: '/brands/ai-world/apps/ideogram.svg',
  },
  {
    source: 'gpt-image',
    name: 'GPT Image',
    url: 'https://openai.com/images',
    category: 'image',
    logo: '/brands/ai-world/apps/gpt-image.svg',
  },
  {
    source: 'firefly',
    name: 'Adobe Firefly',
    url: 'https://www.adobe.com/products/firefly.html',
    category: 'image',
    logo: '/brands/ai-world/apps/firefly.svg',
  },
  {
    source: 'civitai',
    name: 'Civitai',
    url: 'https://civitai.com',
    category: 'image',
    logo: '/brands/ai-world/apps/civitai.svg',
  },
  // 视频应用(5)
  {
    source: 'sora',
    name: 'Sora',
    url: 'https://sora.com',
    category: 'video',
    logo: '/brands/ai-world/apps/sora.svg',
  },
  {
    source: 'runway',
    name: 'Runway',
    url: 'https://runwayml.com',
    category: 'video',
    logo: '/brands/ai-world/apps/runway.svg',
  },
  {
    source: 'pika',
    name: 'Pika',
    url: 'https://pika.art',
    category: 'video',
    logo: '/brands/ai-world/apps/pika.svg',
  },
  {
    source: 'kling',
    name: 'Kling',
    url: 'https://klingai.com',
    category: 'video',
    logo: '/brands/ai-world/apps/kling.svg',
  },
  {
    source: 'hailuo',
    name: 'Hailuo',
    url: 'https://hailuoai.com',
    category: 'video',
    logo: '/brands/ai-world/apps/hailuo.svg',
  },
  // 音频应用(4)
  {
    source: 'suno',
    name: 'Suno',
    url: 'https://suno.com',
    category: 'audio',
    logo: '/brands/ai-world/apps/suno.svg',
  },
  {
    source: 'elevenlabs-app',
    name: 'ElevenLabs',
    url: 'https://elevenlabs.io',
    category: 'audio',
    logo: '/brands/ai-world/apps/elevenlabs-app.svg',
  },
  {
    source: 'udio',
    name: 'Udio',
    url: 'https://www.udio.com',
    category: 'audio',
    logo: '/brands/ai-world/apps/udio.svg',
  },
  {
    source: 'fishaudio',
    name: 'Fish Audio',
    url: 'https://fish.audio',
    category: 'audio',
    logo: '/brands/ai-world/apps/fishaudio.svg',
  },
  // 开发平台(12)
  {
    source: 'huggingface',
    name: 'Hugging Face',
    url: 'https://huggingface.co',
    category: 'platform',
    logo: '/brands/ai-world/apps/huggingface.svg',
  },
  {
    source: 'replicate',
    name: 'Replicate',
    url: 'https://replicate.com',
    category: 'platform',
    logo: '/brands/ai-world/apps/replicate.svg',
  },
  {
    source: 'together',
    name: 'Together AI',
    url: 'https://www.together.ai',
    category: 'platform',
    logo: '/brands/ai-world/apps/together.svg',
  },
  {
    source: 'openrouter',
    name: 'OpenRouter',
    url: 'https://openrouter.ai',
    category: 'platform',
    logo: '/brands/ai-world/apps/openrouter.svg',
  },
  {
    source: 'groq',
    name: 'Groq',
    url: 'https://groq.com',
    category: 'platform',
    logo: '/brands/ai-world/apps/groq.svg',
  },
  {
    source: 'fireworks',
    name: 'Fireworks AI',
    url: 'https://fireworks.ai',
    category: 'platform',
    logo: '/brands/ai-world/apps/fireworks.svg',
  },
  {
    source: 'anyscale',
    name: 'Anyscale',
    url: 'https://www.anyscale.com',
    category: 'platform',
    logo: '/brands/ai-world/apps/anyscale.svg',
  },
  {
    source: 'cohere-platform',
    name: 'Cohere',
    url: 'https://cohere.com',
    category: 'platform',
    logo: '/brands/ai-world/apps/cohere.svg',
  },
  {
    source: 'bailian',
    name: '阿里百炼',
    url: 'https://bailian.console.aliyun.com',
    category: 'platform',
    logo: '/brands/ai-world/apps/bailian.svg',
  },
  {
    source: 'volcengine-ark',
    name: '火山方舟',
    url: 'https://www.volcengine.com/product/ark',
    category: 'platform',
    logo: '/brands/ai-world/apps/volcengine-ark.svg',
  },
  {
    source: 'qianfan',
    name: '百度千帆',
    url: 'https://qianfan.cloud.baidu.com',
    category: 'platform',
    logo: '/brands/ai-world/apps/qianfan.svg',
  },
  {
    source: 'zhipu-open',
    name: '智谱开放平台',
    url: 'https://open.bigmodel.cn',
    category: 'platform',
    logo: '/brands/ai-world/apps/zhipu-open.svg',
  },
]

/**
 * 应用集顺序:智汇AI置顶 → ChatGPT/Claude 两个海外旗舰 → 30 个国内产品 → 其余海外/平台。
 * 只有智汇AI自己的 pinned 字段参与置顶;其他应用不伪造热度或排名。
 */
export const AI_APPS: AiWorldCatalogEntry[] = [
  ...AI_APPS_BASE.slice(0, 3),
  ...AI_APPS_DOMESTIC,
  ...AI_APPS_BASE.slice(3),
  ...AI_APPS_EXTRA,
]

/** 开源 AI 工具榜:全部有 GitHub 仓库,按 GitHub stars 实时排序 */
export const AI_TOOLS: AiWorldCatalogEntry[] = [
  // 图像(4)
  {
    source: 'comfyui',
    name: 'ComfyUI',
    url: 'https://github.com/Comfy-Org/ComfyUI',
    category: 'image',
    logo: '/brands/ai-world/tools/comfyui.svg',
    repo: { owner: 'Comfy-Org', repo: 'ComfyUI' },
  },
  {
    source: 'automatic1111',
    name: 'AUTOMATIC1111',
    url: 'https://github.com/AUTOMATIC1111/stable-diffusion-webui',
    category: 'image',
    logo: '/brands/ai-world/tools/automatic1111.svg',
    repo: { owner: 'AUTOMATIC1111', repo: 'stable-diffusion-webui' },
  },
  {
    source: 'invokeai',
    name: 'InvokeAI',
    url: 'https://github.com/invoke-ai/InvokeAI',
    category: 'image',
    logo: '/brands/ai-world/tools/invokeai.png',
    repo: { owner: 'invoke-ai', repo: 'InvokeAI' },
  },
  {
    source: 'flux',
    name: 'FLUX',
    url: 'https://github.com/black-forest-labs/flux',
    category: 'image',
    logo: '/brands/ai-world/tools/flux.svg',
    repo: { owner: 'black-forest-labs', repo: 'flux' },
  },
  // 视频(1)
  {
    source: 'hunyuanvideo',
    name: 'HunyuanVideo',
    url: 'https://github.com/Tencent-Hunyuan/HunyuanVideo',
    category: 'video',
    logo: '/brands/ai-world/tools/hunyuanvideo.png',
    repo: { owner: 'Tencent-Hunyuan', repo: 'HunyuanVideo' },
  },
  // 音频(1)
  {
    source: 'fish-speech',
    name: 'Fish Speech',
    url: 'https://github.com/fishaudio/fish-speech',
    category: 'audio',
    logo: '/brands/ai-world/tools/fish-speech.png',
    repo: { owner: 'fishaudio', repo: 'fish-speech' },
  },
  // 编程 Agent(7)
  {
    source: 'aider',
    name: 'Aider',
    url: 'https://github.com/Aider-AI/aider',
    category: 'code',
    logo: '/brands/ai-world/tools/aider.png',
    repo: { owner: 'Aider-AI', repo: 'aider' },
  },
  {
    source: 'continue',
    name: 'Continue',
    url: 'https://github.com/continuedev/continue',
    category: 'code',
    logo: '/brands/ai-world/tools/continue.png',
    repo: { owner: 'continuedev', repo: 'continue' },
  },
  {
    source: 'cline',
    name: 'Cline',
    url: 'https://github.com/cline/cline',
    category: 'code',
    logo: '/brands/ai-world/tools/cline.svg',
    repo: { owner: 'cline', repo: 'cline' },
  },
  {
    source: 'browser-use',
    name: 'Browser Use',
    url: 'https://github.com/browser-use/browser-use',
    category: 'code',
    logo: '/brands/ai-world/tools/browser-use.png',
    repo: { owner: 'browser-use', repo: 'browser-use' },
  },
  {
    source: 'openhands',
    name: 'OpenHands',
    url: 'https://github.com/OpenHands/OpenHands',
    category: 'code',
    logo: '/brands/ai-world/tools/openhands.svg',
    repo: { owner: 'OpenHands', repo: 'OpenHands' },
  },
  {
    source: 'firecrawl',
    name: 'Firecrawl',
    url: 'https://github.com/firecrawl/firecrawl',
    category: 'code',
    logo: '/brands/ai-world/tools/firecrawl.svg',
    repo: { owner: 'firecrawl', repo: 'firecrawl' },
  },
  {
    source: 'crawl4ai',
    name: 'Crawl4AI',
    url: 'https://github.com/unclecode/crawl4ai',
    category: 'code',
    logo: '/brands/ai-world/tools/crawl4ai.png',
    repo: { owner: 'unclecode', repo: 'crawl4ai' },
  },
  // 框架(12)
  {
    source: 'langchain',
    name: 'LangChain',
    url: 'https://github.com/langchain-ai/langchain',
    category: 'framework',
    logo: '/brands/ai-world/tools/langchain.svg',
    repo: { owner: 'langchain-ai', repo: 'langchain' },
  },
  {
    source: 'llamaindex',
    name: 'LlamaIndex',
    url: 'https://github.com/run-llama/llama_index',
    category: 'framework',
    logo: '/brands/ai-world/tools/llamaindex.svg',
    repo: { owner: 'run-llama', repo: 'llama_index' },
  },
  {
    source: 'crewai',
    name: 'CrewAI',
    url: 'https://github.com/crewAIInc/crewAI',
    category: 'framework',
    logo: '/brands/ai-world/tools/crewai.svg',
    repo: { owner: 'crewAIInc', repo: 'crewAI' },
  },
  {
    source: 'autogen',
    name: 'AutoGen',
    url: 'https://github.com/microsoft/autogen',
    category: 'framework',
    logo: '/brands/ai-world/tools/autogen.png',
    repo: { owner: 'microsoft', repo: 'autogen' },
  },
  {
    source: 'dspy',
    name: 'DSPy',
    url: 'https://github.com/stanfordnlp/dspy',
    category: 'framework',
    logo: '/brands/ai-world/tools/dspy.png',
    repo: { owner: 'stanfordnlp', repo: 'dspy' },
  },
  {
    source: 'semantic-kernel',
    name: 'Semantic Kernel',
    url: 'https://github.com/microsoft/semantic-kernel',
    category: 'framework',
    logo: '/brands/ai-world/tools/semantic-kernel.png',
    repo: { owner: 'microsoft', repo: 'semantic-kernel' },
  },
  {
    source: 'vllm',
    name: 'vLLM',
    url: 'https://github.com/vllm-project/vllm',
    category: 'framework',
    logo: '/brands/ai-world/tools/vllm.svg',
    repo: { owner: 'vllm-project', repo: 'vllm' },
  },
  {
    source: 'litellm',
    name: 'LiteLLM',
    url: 'https://github.com/BerriAI/litellm',
    category: 'framework',
    logo: '/brands/ai-world/tools/litellm.png',
    repo: { owner: 'BerriAI', repo: 'litellm' },
  },
  {
    source: 'dify',
    name: 'Dify',
    url: 'https://github.com/langgenius/dify',
    category: 'framework',
    logo: '/brands/ai-world/tools/dify.svg',
    repo: { owner: 'langgenius', repo: 'dify' },
  },
  {
    source: 'n8n',
    name: 'n8n',
    url: 'https://github.com/n8n-io/n8n',
    category: 'framework',
    logo: '/brands/ai-world/tools/n8n.svg',
    repo: { owner: 'n8n-io', repo: 'n8n' },
  },
  {
    source: 'flowise',
    name: 'Flowise',
    url: 'https://github.com/FlowiseAI/Flowise',
    category: 'framework',
    logo: '/brands/ai-world/tools/flowise.png',
    repo: { owner: 'FlowiseAI', repo: 'Flowise' },
  },
  {
    source: 'langflow',
    name: 'Langflow',
    url: 'https://github.com/langflow-ai/langflow',
    category: 'framework',
    logo: '/brands/ai-world/tools/langflow.png',
    repo: { owner: 'langflow-ai', repo: 'langflow' },
  },
  // 本地部署/平台(5)
  {
    source: 'ollama',
    name: 'Ollama',
    url: 'https://github.com/ollama/ollama',
    category: 'platform',
    logo: '/brands/ai-world/tools/ollama.svg',
    repo: { owner: 'ollama', repo: 'ollama' },
  },
  {
    source: 'localai',
    name: 'LocalAI',
    url: 'https://github.com/mudler/LocalAI',
    category: 'platform',
    logo: '/brands/ai-world/tools/localai.png',
    repo: { owner: 'mudler', repo: 'LocalAI' },
  },
  {
    source: 'jan',
    name: 'Jan',
    url: 'https://github.com/janhq/jan',
    category: 'platform',
    logo: '/brands/ai-world/tools/jan.png',
    repo: { owner: 'janhq', repo: 'jan' },
  },
  {
    source: 'gpt4all',
    name: 'GPT4All',
    url: 'https://github.com/nomic-ai/gpt4all',
    category: 'platform',
    logo: '/brands/ai-world/tools/gpt4all.png',
    repo: { owner: 'nomic-ai', repo: 'gpt4all' },
  },
  {
    source: 'openwebui',
    name: 'Open WebUI',
    url: 'https://github.com/open-webui/open-webui',
    category: 'platform',
    logo: '/brands/ai-world/tools/openwebui.svg',
    repo: { owner: 'open-webui', repo: 'open-webui' },
  },
  {
    source: 'anythingllm',
    name: 'AnythingLLM',
    url: 'https://github.com/Mintplex-Labs/anything-llm',
    category: 'platform',
    logo: '/brands/ai-world/tools/anythingllm.png',
    repo: { owner: 'Mintplex-Labs', repo: 'anything-llm' },
  },
  ...AI_TOOLS_DOMESTIC,
  ...AI_TOOLS_EXTRA,
]

export const AI_REPOS_GITHUB: Array<{
  source: string
  kind: 'tool'
  owner: string
  repo: string
}> = AI_TOOLS.filter((entry) => entry.repo).map((entry) => ({
  source: entry.source,
  kind: 'tool' as const,
  owner: entry.repo!.owner,
  repo: entry.repo!.repo,
}))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
