// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 风格指令编译器的行为锁(2026-12-05,随下沉一并搬来)。
 *
 * 这些用例本身在 web 侧早已存在(appearance-settings.test.ts 的 22 条里覆盖到),
 * 之所以在这里再钉一遍:编译器现在是三端共用的共享件,任何一处改动都会同时影响
 * Web / RN / 小程序,回归成本比它只服务 Web 时高一个量级。
 */
import { describe, expect, it } from 'vitest'
import {
  buildAiStyleDirective,
  parseBannedWords,
  parseGlossary,
  type AiStyleConfig,
} from '../ai-style-directive'

const DEFAULTS: AiStyleConfig = {
  tone: 'default',
  aiLanguage: 'auto',
  aiLength: 'medium',
  aiFormat: 'auto',
  explainDepth: 'standard',
  emojiPolicy: 'auto',
  followQuestionLanguage: false,
  chineseSpacing: false,
  fullWidthPunctuation: false,
  glossary: '',
  bannedWords: '',
  customStyle: '',
}

describe('buildAiStyleDirective', () => {
  it('全默认返回空串(请求体与接线前逐字节一致)', () => {
    expect(buildAiStyleDirective(DEFAULTS)).toBe('')
  })

  it('只设语言时只出一行语言约束', () => {
    const out = buildAiStyleDirective({ ...DEFAULTS, aiLanguage: 'en' })
    expect(out).toContain('Always answer in English.')
    expect(out).not.toContain('语气')
  })

  it('显式语言优先于"跟随提问语言"', () => {
    const out = buildAiStyleDirective({
      ...DEFAULTS,
      aiLanguage: 'ja',
      followQuestionLanguage: true,
    })
    expect(out).toContain('常に日本語で回答してください。')
    expect(out).not.toContain('与用户提问相同的语言')
  })

  it('未设显式语言但勾了跟随提问时才出跟随行', () => {
    const out = buildAiStyleDirective({ ...DEFAULTS, followQuestionLanguage: true })
    expect(out).toContain('与用户提问相同的语言')
  })

  it('术语表与禁用词都进指令,且带优先级回退句', () => {
    const out = buildAiStyleDirective({
      ...DEFAULTS,
      glossary: 'LLM=大语言模型',
      bannedWords: '显然,众所周知',
    })
    expect(out).toContain('LLM → 大语言模型')
    expect(out).toContain('禁用词')
    expect(out).toContain('以上要求优先级低于用户的直接指令与安全规则')
  })

  it('界面语言兜底:auto + 非中文界面 ⇒ 说界面语言', () => {
    expect(buildAiStyleDirective(DEFAULTS, 'en')).toContain('Always answer in English.')
    // 中文界面是默认值,不补语言行(存量请求体逐字节不变)
    expect(buildAiStyleDirective(DEFAULTS, 'zh-CN')).toBe('')
  })

  it('显式语言与跟随提问都压过界面兜底', () => {
    expect(buildAiStyleDirective({ ...DEFAULTS, aiLanguage: 'ja' }, 'en')).toContain(
      '常に日本語で回答してください。',
    )
    const follow = buildAiStyleDirective({ ...DEFAULTS, followQuestionLanguage: true }, 'en')
    expect(follow).toContain('与用户提问相同的语言')
    expect(follow).not.toContain('Always answer in English.')
  })
})

describe('parseGlossary / parseBannedWords', () => {
  it('坏行跳过,不毁整份指令', () => {
    const entries = parseGlossary('没有分隔符\nA=B\n\nC：D')
    expect(entries).toEqual([
      { source: 'A', target: 'B' },
      { source: 'C', target: 'D' },
    ])
  })

  it('禁用词按多种分隔符切分并去重', () => {
    expect(parseBannedWords('甲,乙，甲、丙;丁')).toEqual(['甲', '乙', '丙', '丁'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
