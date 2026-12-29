// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { AGENT_ROLE_VALUES } from '../contracts'
import {
  AGENT_TEMPLATES,
  getAgentTemplates,
  seedAgentDraft,
  type AgentDraftTranslate,
} from '../agent-draft'

/**
 * 一句话起草模板多语言守卫（2026-12-29 立）。
 *
 * 六个新建智能体模板原先写死中文：英日韩繁用户点模板得到的是中文草稿。
 * 现在结构定义在共享层，全部文案住 `master.agentDraft.*`（五语言对齐）。
 */
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const TEMPLATE_PREFIXES = [
  'weeklyReport',
  'research',
  'codeReview',
  'support',
  'dataClean',
  'rewrite',
] as const
const BASE_KEYS = [
  'promptIntro',
  'promptRulesTitle',
  'promptRule1',
  'promptRule2',
  'promptRule3',
  'matchedNote',
  'genericNote',
  'assistantSuffix',
  'newAssistant',
  'defaultDuty',
] as const

function loadAgentDraft(locale: (typeof LOCALES)[number]) {
  const url = new URL(`../../../../i18n/messages/shared/${locale}.json`, import.meta.url)
  const parsed = JSON.parse(readFileSync(url, 'utf8')) as {
    master?: { agentDraft?: Record<string, unknown> }
  }
  return parsed.master?.agentDraft ?? {}
}

function makeT(locale: (typeof LOCALES)[number]): AgentDraftTranslate {
  const dict = loadAgentDraft(locale)
  return (key, values) => {
    const raw = dict[key.replace('master.agentDraft.', '')]
    const template = typeof raw === 'string' ? raw : key
    if (!values) return template
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in values ? String(values[name]) : match,
    )
  }
}

describe('agent-draft 多语言守卫', () => {
  it('五个语言包都提供 46 个非空模板键，六个模板带足字段', () => {
    for (const locale of LOCALES) {
      const draft = loadAgentDraft(locale)
      for (const key of BASE_KEYS) {
        expect(typeof draft[key], `${locale} ${key}`).toBe('string')
        expect(String(draft[key]).trim().length, `${locale} ${key}`).toBeGreaterThan(0)
        expect(String(draft[key]), `${locale} ${key}`).not.toBe(`master.agentDraft.${key}`)
      }
      for (const prefix of TEMPLATE_PREFIXES) {
        for (const suffix of ['Label', 'OneLiner', 'Name', 'Duty', 'Skill', 'Extra']) {
          const key = `${prefix}${suffix}`
          expect(typeof draft[key], `${locale} ${key}`).toBe('string')
          expect(String(draft[key]).trim().length, `${locale} ${key}`).toBeGreaterThan(0)
        }
        const extraLines = String(draft[`${prefix}Extra`])
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
        expect(extraLines.length, `${locale} ${prefix}Extra`).toBeGreaterThanOrEqual(2)
      }
      expect(Object.keys(draft)).toHaveLength(46)
    }
    expect(String(loadAgentDraft('zh-CN').promptIntro)).toContain('{name}')
    expect(String(loadAgentDraft('zh-CN').promptIntro)).toContain('{duty}')
    expect(String(loadAgentDraft('zh-CN').matchedNote)).toContain('{label}')
  })

  it('英文用户套模板与一句话起草都得到英文草稿（含技能与提示词）', () => {
    const t = makeT('en')
    const templates = getAgentTemplates(t)
    expect(templates).toHaveLength(6)
    expect(templates.find((item) => item.id === 'weekly-report')?.label).toBe('Weekly report')
    for (const template of templates) {
      expect(AGENT_ROLE_VALUES).toContain(template.seed.role)
      expect(template.seed.systemPrompt).toContain('Working rules:')
      expect(template.seed.systemPrompt).not.toContain('master.agentDraft.')
      expect(template.seed.skills[0]).not.toMatch(/[\u4e00-\u9fff]/)
    }

    const seed = seedAgentDraft('Review this Pull Request for BUGS', t)
    expect(seed.displayName).toBe('Code Reviewer')
    expect(seed.role).toBe('reviewer')
    expect(seed.skills).toEqual(['Code review'])
    expect(seed.note).toContain('"Code review" template')
    expect(seed.systemPrompt).toContain('You are "Code Reviewer".')
    expect(seed.systemPrompt).toContain('4. Look at behavior changes')
    expect(seed.description).toBe('Review this Pull Request for BUGS')
  })

  it('日文模板标签本地化，未命中模板时兜底文案与提示词也跟随语言', () => {
    const templates = getAgentTemplates(makeT('ja'))
    expect(templates.find((item) => item.id === 'weekly-report')?.label).toBe('週報整理')
    const seed = seedAgentDraft('リポジトリの依存バージョンを見守って', makeT('ja'))
    expect(seed.displayName.endsWith('アシスタント')).toBe(true)
    expect(seed.note).toContain('汎用アシスタント')
    expect(seed.systemPrompt).toContain('行動ルール：')
    expect(seed.systemPrompt).toContain('リポジトリの依存バージョンを見守って')
  })

  it('词库缺失时回落旧中文行为，不把词条键渲染出来', () => {
    const partial: AgentDraftTranslate = (key) => key
    const seed = seedAgentDraft('帮我把周报整理一下', partial)
    expect(seed.displayName).toBe(
      AGENT_TEMPLATES.find((item) => item.id === 'weekly-report')?.seed.displayName,
    )
    expect(seed.note).toBe('按「周报整理」模板起草：字段都可以改，描述保留了你刚才那句话。')
    expect(seed.systemPrompt).toContain('做事规则：')
  })
})
