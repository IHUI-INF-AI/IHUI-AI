// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 回复风格指令编译器(跨端共享 · 2026-12-05 从 apps/web 提升到此)。
 *
 * 提升理由:同一套风格偏好(语言/语气/篇幅/格式/解释深度/术语表/禁用词/额外要求)
 * 此前只在 Web 的发送链生效 —— Web 用户设了"始终用英文回答",换到手机或小程序
 * 立刻失效,而这两端本来就是同一个账号、同一份 appearance 云端快照。
 * 编译逻辑是纯函数、零平台依赖,搬到 @ihui/shared 后三端各调一次即可,
 * 不再需要各端各写一份词典(单一真相源,§3 共享层优先)。
 *
 * 边界(与 Web 原实现逐字一致):
 *   - 只生成「风格」约束,不覆盖用户自己的 systemPrompt、不改工具/权限/模式;
 *   - 与 personality 预设互补:预设写人设,这里写输出形态;
 *   - 全部为默认值时返回空串 ⇒ 请求体与接线前逐字节一致,不引入行为漂移。
 */

/**
 * 编译器只依赖这些字段,不绑定 Web 的 56 项 AppearanceConfig ——
 * AppearanceConfig 结构上天然满足本接口,传进来即可(结构化子类型)。
 */
export interface AiStyleConfig {
  tone: 'default' | 'professional' | 'friendly' | 'humorous' | 'concise' | 'academic'
  aiLanguage: 'auto' | 'zh-CN' | 'en' | 'zh-TW' | 'ja' | 'ko'
  aiLength: 'short' | 'medium' | 'long'
  aiFormat: 'auto' | 'list' | 'table' | 'paragraph' | 'minimal'
  explainDepth: 'beginner' | 'standard' | 'expert'
  emojiPolicy: 'auto' | 'none' | 'minimal'
  followQuestionLanguage: boolean
  chineseSpacing: boolean
  fullWidthPunctuation: boolean
  glossary: string
  bannedWords: string
  customStyle: string
}

/** 云端外观快照里与风格指令相关的字段(其余视觉/DOM 字段由 Web 自行消费)。 */
export const AI_STYLE_SNAPSHOT_KEYS: readonly (keyof AiStyleConfig)[] = [
  'tone',
  'aiLanguage',
  'aiLength',
  'aiFormat',
  'explainDepth',
  'emojiPolicy',
  'followQuestionLanguage',
  'chineseSpacing',
  'fullWidthPunctuation',
  'glossary',
  'bannedWords',
  'customStyle',
]

const LANGUAGE_LINES: Record<Exclude<AiStyleConfig['aiLanguage'], 'auto'>, string> = {
  'zh-CN': '始终使用简体中文回答。',
  en: 'Always answer in English.',
  'zh-TW': '始終使用繁體中文回答。',
  ja: '常に日本語で回答してください。',
  ko: '항상 한국어로 답변하세요.',
}

const TONE_LINES: Record<Exclude<AiStyleConfig['tone'], 'default'>, string> = {
  professional: '语气专业、准确、克制,避免口语化与情绪化表达。',
  friendly: '语气友好、自然、有耐心,像一位可靠的同事。',
  humorous: '在保证准确的前提下适度幽默,不要油腔滑调。',
  concise: '语气简洁直接,先给结论,省略客套与重复。',
  academic: '语气严谨、学术化,给出必要的推理依据与适用边界。',
}

const LENGTH_LINES: Record<Exclude<AiStyleConfig['aiLength'], 'medium'>, string> = {
  short: '尽量精简,只保留关键结论与必要步骤。',
  long: '尽可能详尽,补充背景、示例与边界情况。',
}

const FORMAT_LINES: Record<Exclude<AiStyleConfig['aiFormat'], 'auto'>, string> = {
  list: '优先使用列表组织要点,每点一句话说清。',
  table: '涉及比较或结构化信息时优先使用表格。',
  paragraph: '以连贯段落为主,减少列表与多级标题。',
  minimal: '少用 Markdown 装饰,保持纯文本可读性。',
}

const DEPTH_LINES: Record<Exclude<AiStyleConfig['explainDepth'], 'standard'>, string> = {
  beginner: '面向初学者,解释必要术语与背景。',
  expert: '面向专家,省略基础背景,直接给出关键细节与取舍。',
}

const GLOSSARY_MAX_ENTRIES = 30
const BANNED_WORDS_MAX_ENTRIES = 20

const EMOJI_LINES: Record<Exclude<AiStyleConfig['emojiPolicy'], 'auto'>, string> = {
  none: '不要使用 emoji 表情符号。',
  minimal: '尽量少用 emoji,仅在确有必要时使用。',
}

export interface GlossaryEntry {
  source: string
  target: string
}

/**
 * 术语表解析:每行一条「原文=译法」(也接受全角/半角冒号)。
 * 坏行(无分隔符、空侧、超长)直接跳过,不让一条脏数据毁掉整份指令。
 */
export function parseGlossary(raw: string): GlossaryEntry[] {
  const entries: GlossaryEntry[] = []
  for (const line of raw.split(/\r?\n/)) {
    const text = line.trim()
    if (!text) continue
    const match = /^(.{1,40}?)\s*(?:=|:|：)\s*(.{1,40})$/.exec(text)
    if (!match) continue
    const source = match[1]?.trim() ?? ''
    const target = match[2]?.trim() ?? ''
    if (!source || !target) continue
    entries.push({ source, target })
    if (entries.length >= GLOSSARY_MAX_ENTRIES) break
  }
  return entries
}

/** 禁用词解析:换行/逗号/顿号/分号分隔,去重并截断 */
export function parseBannedWords(raw: string): string[] {
  const unique = new Set<string>()
  for (const word of raw.split(/[\n,，、;；]+/)) {
    const text = word.trim()
    if (text) unique.add(text)
    if (unique.size >= BANNED_WORDS_MAX_ENTRIES) break
  }
  return [...unique]
}

/**
 * 编译为系统指令;全默认返回 ''。
 *
 * `fallbackLocale` 是界面语言兜底(2026-12-05 立):用户在电脑上把界面切成英文、
 * 却没单独设过"AI 回答语言"时,模型应当也说英文 —— 否则界面是他选的、回答是他
 * 看不懂的,这是明确的体验缺陷,不是风格偏好。
 *
 * 只在 `aiLanguage === 'auto'` 且未勾"跟随提问语言"时生效,显式语言永远优先。
 * 排除 `zh-CN`:中文界面是默认值,给它补一句"始终使用简体中文"会改变所有存量
 * 用户的请求体,收益为零、风险非零,不做。
 */
export function buildAiStyleDirective(
  config: AiStyleConfig,
  fallbackLocale?: Exclude<AiStyleConfig['aiLanguage'], 'auto'>,
): string {
  const lines: string[] = []

  if (config.aiLanguage !== 'auto') {
    lines.push(`- 语言:${LANGUAGE_LINES[config.aiLanguage]}`)
  } else if (config.followQuestionLanguage) {
    // 显式语言优先:两者同时设置时只输出上面那条语言行
    lines.push('- 语言:使用与用户提问相同的语言回答。')
  } else if (fallbackLocale && fallbackLocale !== 'zh-CN') {
    lines.push(`- 语言:${LANGUAGE_LINES[fallbackLocale]}`)
  }
  if (config.tone !== 'default') lines.push(`- 语气:${TONE_LINES[config.tone]}`)
  if (config.aiLength !== 'medium') lines.push(`- 篇幅:${LENGTH_LINES[config.aiLength]}`)
  if (config.aiFormat !== 'auto') lines.push(`- 格式:${FORMAT_LINES[config.aiFormat]}`)
  if (config.explainDepth !== 'standard')
    lines.push(`- 解释深度:${DEPTH_LINES[config.explainDepth]}`)
  if (config.chineseSpacing) lines.push('- 排版:中文与英文、数字之间保留一个半角空格。')
  if (config.fullWidthPunctuation) lines.push('- 标点:中文语境使用全角标点。')
  if (config.emojiPolicy !== 'auto') lines.push(`- Emoji:${EMOJI_LINES[config.emojiPolicy]}`)

  for (const entry of parseGlossary(config.glossary)) {
    lines.push(`- 术语:${entry.source} → ${entry.target}`)
  }

  const banned = parseBannedWords(config.bannedWords)
  if (banned.length > 0) lines.push(`- 禁用词:避免使用以下词汇:${banned.join('、')}`)

  const custom = config.customStyle.trim()
  if (custom) lines.push(`- 额外要求:${custom}`)

  if (lines.length === 0) return ''
  return ['【回复风格要求】', ...lines, '以上要求优先级低于用户的直接指令与安全规则。'].join('\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​​​‌​‌‍‍​‌​​​‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​‌​‌‍‍‌‌​‌‌‌​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌​‌​​‍‍​‌‌‌​‌​​‍‍​‌​‌​​‌​‍​​​‌​‌‌​‌‍‍​‌‌​‌‌﻿​⁠
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
