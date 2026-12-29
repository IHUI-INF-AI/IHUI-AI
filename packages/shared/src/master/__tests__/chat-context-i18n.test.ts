// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
/**
 * 总管对话上下文与附件块五语言守卫（2026-12-29）：
 * 页面坐标（当前页面/标题/提示）与附件正文块（附件头/超长截断提示）传翻译器按当前语言输出，缺词条回落旧中文。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildMasterChatPayload, buildMasterPageContextLine, type MasterTextFn } from '../index'
import { MASTER_MAX_ATTACHMENT_CONTEXT_CHARS, readMasterAttachmentContext } from '../attachments'

const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const KEYS = [
  'pageLine',
  'headingLine',
  'alertLine',
  'attachmentHeader',
  'attachmentTruncated',
] as const

function load(locale: string) {
  return JSON.parse(
    readFileSync(resolve(__dirname, `../../../../i18n/messages/shared/${locale}.json`), 'utf8'),
  ) as { master: { chatContext: Record<string, string> } }
}

function translatorFor(locale: string): MasterTextFn {
  const dict = load(locale)
  return (key, values) => {
    let node: unknown = dict
    for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
    if (typeof node !== 'string') return key
    if (!values) return node
    return node.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m))
  }
}

const ctx = {
  pageName: '资讯台',
  pathname: '/news',
  heading: '今日头条',
  alert: '有 2 条待处理',
}

describe('master chat context i18n', () => {
  it('五语言词条对齐且非空', () => {
    for (const locale of LOCALES) {
      const dict = load(locale).master.chatContext
      for (const key of KEYS) {
        expect(typeof dict[key], `${locale}.${key}`).toBe('string')
        expect(dict[key]!.trim().length, `${locale}.${key}`).toBeGreaterThan(0)
      }
    }
  })

  it('页面坐标逐语言输出，简中与旧原文一致', () => {
    expect(buildMasterPageContextLine(ctx)).toBe(
      '当前页面：资讯台（/news）\n页面标题：今日头条\n页面提示：有 2 条待处理',
    )
    expect(buildMasterPageContextLine(ctx, translatorFor('zh-CN'))).toBe(
      buildMasterPageContextLine(ctx),
    )
    for (const locale of LOCALES) {
      const out = buildMasterPageContextLine(ctx, translatorFor(locale))
      expect(out, locale).toContain('/news')
      expect(out, locale).toContain('今日头条')
      expect(out, locale).not.toContain('master.')
      expect(out.split('\n'), locale).toHaveLength(3)
    }
    const en = buildMasterPageContextLine(ctx, translatorFor('en'))
    expect(en).toBe(
      'Current page: 资讯台 (/news)\nPage heading: 今日头条\nPage alert: 有 2 条待处理',
    )
    expect(
      buildMasterChatPayload({ message: 'hi', pageContext: ctx }, translatorFor('ja')).page_context,
    ).toContain('現在のページ：')
  })

  it('附件正文头与超长截断提示逐语言输出', async () => {
    const convert = async () => ({ success: true, markdown: 'x'.repeat(70000) })
    const translate = (key: string) => `[${key}]`
    const zh = await readMasterAttachmentContext(
      [{ fileId: 'f1', name: 'report.pdf' }],
      convert,
      translate,
    )
    expect(zh.context.startsWith('【附件:report.pdf】\n')).toBe(true)
    expect(zh.context.endsWith('\n\n(附件正文过长,已截断)')).toBe(true)

    for (const locale of LOCALES) {
      const block = await readMasterAttachmentContext(
        [{ fileId: 'f1', name: 'report.pdf' }],
        convert,
        translate,
        translatorFor(locale),
      )
      const dict = load(locale).master.chatContext
      expect(block.context, locale).toContain(
        dict.attachmentHeader!.replace('{name}', 'report.pdf').replace('{body}', ''),
      )
      expect(block.context.endsWith(`\n\n${dict.attachmentTruncated}`), locale).toBe(true)
      expect(block.context, locale).not.toContain('master.chatContext')
      expect(block.context.length).toBeGreaterThan(MASTER_MAX_ATTACHMENT_CONTEXT_CHARS)
    }
  })

  it('不传翻译器或局部缺词条时回落旧中文，不泄露词条键', async () => {
    const missing: MasterTextFn = (key) => key
    expect(buildMasterPageContextLine(ctx, missing)).toBe(buildMasterPageContextLine(ctx))
    const payload = buildMasterChatPayload({ message: 'hi', pageContext: ctx }, missing)
    expect(payload.page_context).toBe(buildMasterPageContextLine(ctx))
    const block = await readMasterAttachmentContext(
      [{ fileId: 'f1', name: 'a.md' }],
      async () => ({ success: true, markdown: 'body' }),
      (key) => key,
      missing,
    )
    expect(block.context).toBe('【附件:a.md】\nbody')
  })
})
