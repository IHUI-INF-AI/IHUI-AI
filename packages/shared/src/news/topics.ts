// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-topic-catalog-20261219

/**
 * 资讯主题目录（跨端与后端共用的唯一关键词口径）。
 *
 * 用户不再只能在 12 个行政分类里翻找，而是按「公司 / 技术方向 / 内容类型」追踪主题。
 * 后端采集入库打标、API 主题过滤、Web/RN 主题条全部消费这一份字典，禁止各端另写关键词表。
 */

export interface NewsTopic {
  slug: string
  label: string
  keywords: readonly string[]
}

export interface NewsTopicGroup {
  id: string
  label: string
  description: string
  topics: readonly NewsTopic[]
}

export const NEWS_TOPIC_GROUPS: readonly NewsTopicGroup[] = [
  {
    id: 'companies',
    label: '公司与模型',
    description: '追踪重点 AI 公司与模型发布动态',
    topics: [
      { slug: 'openai', label: 'OpenAI', keywords: ['openai', 'chatgpt', 'gpt-', 'sora', 'codex'] },
      { slug: 'anthropic', label: 'Anthropic', keywords: ['anthropic', 'claude'] },
      { slug: 'google', label: 'Google', keywords: ['google', 'gemini', 'deepmind', 'nano banana'] },
      { slug: 'deepseek', label: 'DeepSeek', keywords: ['deepseek', '深度求索'] },
      { slug: 'qwen', label: '千问 Qwen', keywords: ['qwen', '千问', '通义', 'alibaba', '阿里'] },
      { slug: 'kimi', label: '月之暗面 Kimi', keywords: ['kimi', 'moonshot', '月之暗面'] },
      { slug: 'minimax', label: 'MiniMax', keywords: ['minimax'] },
      { slug: 'zhipu', label: '智谱 GLM', keywords: ['glm', 'zhipu', '智谱'] },
      { slug: 'meta', label: 'Meta', keywords: ['meta ', 'llama', 'muse '] },
      { slug: 'nvidia', label: 'NVIDIA', keywords: ['nvidia', '英伟达', 'cuda'] },
      { slug: 'xai', label: 'xAI Grok', keywords: ['xai', 'grok', 'spacexai'] },
      { slug: 'microsoft', label: 'Microsoft', keywords: ['microsoft', '微软', 'copilot', 'azure'] },
      { slug: 'bytedance', label: '字节跳动', keywords: ['字节', 'bytedance', '豆包', 'doubao', 'seedance', 'seedream', '即梦'] },
      { slug: 'tencent', label: '腾讯混元', keywords: ['腾讯', 'tencent', '混元', 'hunyuan', '元宝'] },
      { slug: 'baidu', label: '百度文心', keywords: ['百度', 'baidu', '文心', 'ernie'] },
      { slug: 'mistral', label: 'Mistral', keywords: ['mistral', 'mixtral', 'codestral'] },
      { slug: 'xiaomi', label: '小米', keywords: ['小米', 'xiaomi', 'mimo'] },
      { slug: 'apple', label: 'Apple', keywords: ['apple intelligence', '苹果', 'apple '] },
      { slug: 'amazon', label: 'Amazon', keywords: ['amazon', 'aws', 'bedrock'] },
      { slug: 'huggingface', label: 'Hugging Face', keywords: ['hugging face', 'huggingface', 'transformers'] },
    ],
  },
  {
    id: 'directions',
    label: '技术方向',
    description: '按技术方向深挖：Agent、多模态、开源生态……',
    topics: [
      { slug: 'agent', label: 'Agent 智能体', keywords: ['agent', '智能体', '工具调用', 'mcp'] },
      { slug: 'coding', label: 'AI 编码', keywords: ['编码', '编程', 'codex', 'cursor', 'copilot', '代码'] },
      { slug: 'reasoning', label: '推理能力', keywords: ['推理', 'reasoning', '思维链'] },
      { slug: 'multimodal', label: '多模态', keywords: ['多模态', 'multimodal', '视觉语言'] },
      { slug: 'video', label: 'AI 视频', keywords: ['视频', 'video', 'sora', 'seedance'] },
      { slug: 'voice', label: '语音与音频', keywords: ['语音', '音频', 'voice', 'audio', '实时对话'] },
      { slug: 'open-source', label: '开源生态', keywords: ['开源', 'open source', '权重', 'hugging face'] },
      { slug: 'embodied', label: '具身智能', keywords: ['具身', '机器人', 'robot', '人形'] },
      { slug: 'safety', label: '安全对齐', keywords: ['安全', '对齐', 'alignment', '越狱', '隐私'] },
      { slug: 'image-gen', label: 'AI 图像', keywords: ['文生图', '图像生成', '绘画', 'midjourney', 'flux', '生图'] },
      { slug: 'world-model', label: '3D 与世界模型', keywords: ['世界模型', 'world model', '空间智能', '3d 生成', '3d生成'] },
      { slug: 'rag', label: '检索增强 RAG', keywords: ['rag', '检索增强', '知识库', '向量数据库', '向量检索'] },
      { slug: 'inference', label: '推理优化与算力', keywords: ['推理优化', '算力', 'ai 芯片', 'gpu', 'tpu', '模型量化', '模型蒸馏'] },
      { slug: 'training', label: '训练与微调', keywords: ['微调', '预训练', 'fine-tun', '强化学习', 'rlhf', '合成数据'] },
      { slug: 'music', label: 'AI 音乐', keywords: ['ai 音乐', '音乐生成', '作曲', 'suno', 'udio'] },
      { slug: 'ai-search', label: 'AI 搜索', keywords: ['ai 搜索', 'perplexity', '深度搜索', 'deep research'] },
      { slug: 'enterprise', label: '企业应用', keywords: ['企业级', '商业化落地', '智能客服', 'ai 办公', '营销自动化'] },
    ],
  },
  {
    id: 'formats',
    label: '内容类型',
    description: '按内容形式看：模型发布、论文研究、教程实践……',
    topics: [
      { slug: 'model-release', label: '模型发布', keywords: ['发布', '推出', '上线', '开源模型', '新模型'] },
      { slug: 'product', label: '产品更新', keywords: ['更新', '功能', '版本', 'app', '插件'] },
      { slug: 'paper', label: '论文研究', keywords: ['论文', '研究', 'paper', '证明', 'arxiv'] },
      { slug: 'benchmark', label: '评测基准', keywords: ['评测', '基准', 'benchmark', '排名', '得分'] },
      { slug: 'tutorial', label: '教程实践', keywords: ['教程', '指南', '工作流', '如何', '实践'] },
      { slug: 'opinion', label: '观点趋势', keywords: ['观点', '认为', '趋势', '预测', '访谈'] },
      { slug: 'policy', label: '政策监管', keywords: ['政策', '监管', '法案', '诉讼', '政府', '欧盟'] },
    ],
  },
]

export const NEWS_TOPICS: readonly NewsTopic[] = NEWS_TOPIC_GROUPS.flatMap((g) => g.topics)

const TOPIC_BY_SLUG = new Map(NEWS_TOPICS.map((topic) => [topic.slug, topic]))

/** 取全部主题 slug（请求参数校验用）。 */
export const NEWS_TOPIC_SLUGS: readonly string[] = NEWS_TOPICS.map((t) => t.slug)

export function findNewsTopic(slug: string | null | undefined): NewsTopic | undefined {
  if (!slug) return undefined
  return TOPIC_BY_SLUG.get(slug.trim().toLowerCase())
}

/** 根据标题与摘要匹配主题 slug（保序去重，最多返回 6 个，避免一条资讯挂满标签）。 */
export function matchNewsTopics(text: string): string[] {
  const normalized = text.toLowerCase()
  if (!normalized) return []
  const hits: string[] = []
  for (const topic of NEWS_TOPICS) {
    if (hits.length >= 6) break
    if (topic.keywords.some((keyword) => normalized.includes(keyword.toLowerCase()))) {
      hits.push(topic.slug)
    }
  }
  return hits
}

/** 主题的展示名称（未知 slug 回退为原字符串，避免脏数据渲染出 undefined）。 */
export function newsTopicLabel(slug: string): string {
  return TOPIC_BY_SLUG.get(slug)?.label ?? slug
}
