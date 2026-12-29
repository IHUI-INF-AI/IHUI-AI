// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildNewsAlertDingtalkMarkdown,
  buildNewsAlertFeishuCard,
  emptyNewsAlertInput,
  formatNewsAlertPlainText,
  maskNewsAlertWebhookUrl,
  matchNewsAlertRule,
  normalizeNewsAlertInput,
  normalizeNewsAlertOverview,
  parseNewsAlertWebhookResponse,
  validateNewsAlertRuleInput,
  validateNewsAlertWebhookUrl,
} from '../alerts'

describe('news alerts shared model', () => {
  it('主题限定 + 关键词任一命中 + 精选与评分门槛共同生效', () => {
    const rule = {
      keywords: ['Claude'],
      topics: ['coding'],
      minScore: 80,
      onlySelected: true,
    }
    const article = {
      id: 'a1',
      title: 'Claude 编程能力更新',
      summary: '面向开发者的新版本',
      topicTags: ['coding'],
      aiScore: 90,
      isSelected: true,
    }
    const matched = matchNewsAlertRule(rule, article)
    expect(matched.matched).toBe(true)
    expect(matched.reasons).toContain('命中主题「AI 编码」')
    expect(matched.reasons).toContain('命中关键词「Claude」')
    expect(matched.reasons).toContain('精选文章')
    expect(matched.reasons).toContain('AI 评分 90 ≥ 80')

    expect(
      matchNewsAlertRule({ ...rule, onlySelected: false }, { ...article, isSelected: false })
        .matched,
    ).toBe(true)
    expect(matchNewsAlertRule(rule, { ...article, aiScore: 60 }).matched).toBe(false)
    expect(
      matchNewsAlertRule(rule, {
        ...article,
        topicTags: ['openai'],
        title: 'Claude 更新',
        summary: '',
      }).matched,
    ).toBe(false)
    expect(matchNewsAlertRule({ ...rule, keywords: ['Gemini'] }, article).matched).toBe(false)
  })

  it('规则草稿归一化并校验关键词/主题至少一项', () => {
    const input = normalizeNewsAlertInput({
      ...emptyNewsAlertInput(),
      name: '  AI 编码  动态  ',
      keywords: ['  Claude ', 'claude', '', 'x'.repeat(80)],
      topics: ['coding', 'not-a-topic', 'coding'],
      minScore: 150,
      channels: ['feishu', 'in_app', 'unknown' as never],
    })
    expect(input.name).toBe('AI 编码 动态')
    expect(input.keywords).toHaveLength(2)
    expect(input.keywords[1]).toHaveLength(24)
    expect(input.topics).toEqual(['coding'])
    expect(input.minScore).toBe(100)
    expect(input.channels).toEqual(['in_app', 'feishu'])
    expect(validateNewsAlertRuleInput(input)).toContain('Webhook')

    const empty = normalizeNewsAlertInput({ ...emptyNewsAlertInput(), name: '空规则' })
    expect(validateNewsAlertRuleInput(empty)).toContain('关键词或选择一个主题')
  })

  it('Webhook 地址只接受飞书/钉钉官方自定义机器人域名', () => {
    expect(
      validateNewsAlertWebhookUrl('feishu', 'https://open.feishu.cn/open-apis/bot/v2/hook/abc-123'),
    ).toBeNull()
    expect(
      validateNewsAlertWebhookUrl('feishu', 'http://open.feishu.cn/open-apis/bot/v2/hook/abc'),
    ).toContain('https')
    expect(
      validateNewsAlertWebhookUrl('feishu', 'https://evil.example/open-apis/bot/v2/hook/abc'),
    ).toContain('飞书 Webhook')
    expect(
      validateNewsAlertWebhookUrl('feishu', 'https://open.feishu.cn/open-apis/bot/v2/hook/'),
    ).toContain('飞书 Webhook')
    expect(
      validateNewsAlertWebhookUrl(
        'dingtalk',
        'https://oapi.dingtalk.com/robot/send?access_token=secret-token',
      ),
    ).toBeNull()
    expect(
      validateNewsAlertWebhookUrl('dingtalk', 'https://oapi.dingtalk.com/robot/send'),
    ).toContain('钉钉 Webhook')
    expect(
      maskNewsAlertWebhookUrl('https://oapi.dingtalk.com/robot/send?access_token=abcdef123456'),
    ).toContain('••••')
    expect(
      maskNewsAlertWebhookUrl('https://open.feishu.cn/open-apis/bot/v2/hook/abcdefgh'),
    ).toContain('••••')
  })

  it('三类渠道消息模板携带标题、命中原因与站内链接', () => {
    const ctx = {
      ruleName: 'AI 编码动态',
      article: {
        id: 'article-1',
        title: 'Claude 编程能力更新',
        summary: '面向开发者的新版本',
        sourceName: 'Anthropic',
        aiScore: 92,
        sourceUrl: 'https://example.com/post',
      },
      reasons: ['命中关键词「Claude」', '精选文章'],
      siteUrl: 'https://aizhs.top/',
    }
    const text = formatNewsAlertPlainText(ctx)
    expect(text).toContain('情报提醒 · AI 编码动态')
    expect(text).toContain('命中原因：命中关键词「Claude」；精选文章')
    expect(text).toContain('https://aizhs.top/news/article-1')

    const feishu = buildNewsAlertFeishuCard(ctx) as {
      msg_type: string
      card: { elements: Array<{ content?: string; actions?: Array<{ url?: string }> }> }
    }
    expect(feishu.msg_type).toBe('interactive')
    expect(feishu.card.elements[0]?.content).toContain('Claude 编程能力更新')
    expect(feishu.card.elements[1]?.actions?.[0]?.url).toBe('https://aizhs.top/news/article-1')

    const dingtalk = buildNewsAlertDingtalkMarkdown(ctx) as {
      msgtype: string
      markdown: { title: string; text: string }
    }
    expect(dingtalk.msgtype).toBe('markdown')
    expect(dingtalk.markdown.text).toContain('[查看详情](https://aizhs.top/news/article-1)')
    expect(dingtalk.markdown.text).toContain('AI 评分：92')
  })

  it('Webhook 响应以业务码为准，HTTP 200 但业务拒收仍判失败', () => {
    expect(parseNewsAlertWebhookResponse('feishu', 200, '{"code":0,"msg":"success"}')).toEqual({
      ok: true,
      detail: '飞书机器人已接收',
    })
    expect(
      parseNewsAlertWebhookResponse('feishu', 200, '{"code":19024,"msg":"Key Words Not Found"}').ok,
    ).toBe(false)
    expect(parseNewsAlertWebhookResponse('dingtalk', 200, '{"errcode":0,"errmsg":"ok"}').ok).toBe(
      true,
    )
    expect(
      parseNewsAlertWebhookResponse('dingtalk', 200, '{"errcode":310000,"errmsg":"sign not match"}')
        .ok,
    ).toBe(false)
    expect(parseNewsAlertWebhookResponse('dingtalk', 500, 'oops').detail).toContain('HTTP 500')
    expect(parseNewsAlertWebhookResponse('feishu', 200, 'not-json').ok).toBe(false)
  })

  it('响应归一容忍脏数据并保留投递状态', () => {
    const overview = normalizeNewsAlertOverview({
      rules: [
        { id: 'r1', name: '规则', keywords: ['Claude'], topics: [], channels: ['in_app'] },
        { nope: true },
      ],
      deliveries: [
        {
          id: 'n1',
          articleId: 'a1',
          status: 'partial',
          channels: ['in_app', 'feishu'],
          channelResults: [
            { channel: 'in_app', status: 'sent', detail: '站内已落库' },
            { channel: 'feishu', status: 'failed', detail: 'HTTP 500' },
          ],
        },
      ],
    })
    expect(overview.rules).toHaveLength(1)
    expect(overview.rules[0]?.name).toBe('规则')
    expect(overview.deliveries[0]?.status).toBe('partial')
    expect(overview.deliveries[0]?.channelResults).toHaveLength(2)
    expect(normalizeNewsAlertOverview(null).rules).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
