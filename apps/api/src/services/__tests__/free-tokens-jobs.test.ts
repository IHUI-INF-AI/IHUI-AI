// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达与巡查的纯函数单测（2026-11-30 立）。
 *
 * 这些函数决定「一条额度能不能上架」「上架后还算不算数」，错一个方向
 * 就是把假羊毛推给用户（或者把真羊毛误杀），所以每条判据都钉死。
 * 只测不碰库、不发请求的部分：DB 侧交给集成环境。
 */
import { describe, it, expect, vi } from 'vitest'

import { aiServiceSystemFetch } from '../../utils/ai-service-fetch.js'
import {
  applyRuleGate,
  buildJudgePrompt,
  extractAssistantText,
  extractJsonObject,
  judgeCandidate,
  normalizeJudgedOffers,
} from '../../jobs/free-tokens-radar'
import { pageSaysEnded, pickQuoteFromPage, quoteStillPresent } from '../../jobs/free-tokens-watch'
import { extractDeepLink, extractDownloadUrl, isFeedUrl, parseRssItems } from '../free-tokens/http'

// 判定环节只打桩模型调用：这条链最容易错的是「模型回什么、我们怎么解」，不是 HTTP 本身。
vi.mock('../../utils/ai-service-fetch.js', () => ({
  aiServiceSystemFetch: vi.fn(),
}))

/** 造一个够用的 Response 形状。 */
function fakeResponse(body: unknown, ok = true, status = 200): Response {
  return { ok, status, json: async () => body } as unknown as Response
}

/** 造一条最小候选（只喂 payload 里真正读的字段）。 */
function fakeCandidate(title: string, text: string) {
  return { rawTitle: title, rawText: text } as unknown as Parameters<typeof judgeCandidate>[0]
}

describe('extractJsonObject 从模型回复抠 JSON', () => {
  it('围栏块里能抠出对象', () => {
    const out = extractJsonObject('这是解释\n```json\n{"offers":[{"title":"x"}]}\n```\n完')
    expect(out).toEqual({ offers: [{ title: 'x' }] })
  })

  it('裸文本里能抠出对象', () => {
    expect(extractJsonObject('{"offers":[]}')).toEqual({ offers: [] })
  })

  it('没有 JSON 时返回 null，不抛', () => {
    expect(extractJsonObject('模型今天不想干活')).toBeNull()
  })

  it('截断的 JSON 也返回 null', () => {
    expect(extractJsonObject('{"offers":[{"title":"半截')).toBeNull()
  })
})

describe('normalizeJudgedOffers 收敛模型输出', () => {
  it('缺标题或缺提供方的条目被丢弃', () => {
    const out = normalizeJudgedOffers({
      offers: [{ title: '有标题' }, { provider: '有提供方' }, { provider: 'p', title: 't' }],
    })
    expect(out).toHaveLength(1)
    expect(out[0]?.title).toBe('t')
  })

  it('非法 cadence 回退 once，非法 category 回退 other', () => {
    const out = normalizeJudgedOffers({
      offers: [{ provider: 'p', title: 't', cadence: 'hourly', category: 'weird' }],
    })
    expect(out[0]?.cadence).toBe('once')
    expect(out[0]?.category).toBe('other')
  })

  it('deadline 只认 YYYY-MM-DD，其它写法一律 null', () => {
    const out = normalizeJudgedOffers({
      offers: [
        { provider: 'p', title: 'a', deadline: '2026-12-31' },
        { provider: 'p', title: 'b', deadline: '12月31日' },
      ],
    })
    expect(out[0]?.deadline).toBe('2026-12-31')
    expect(out[1]?.deadline).toBeNull()
  })

  it('verdict 只认 wool，其余全部按 not_wool', () => {
    const out = normalizeJudgedOffers({
      offers: [
        { provider: 'p', title: 'a', verdict: 'wool' },
        { provider: 'p', title: 'b' },
      ],
    })
    expect(out[0]?.verdict).toBe('wool')
    expect(out[1]?.verdict).toBe('not_wool')
  })

  it('空数组与非对象输入返回空列表', () => {
    expect(normalizeJudgedOffers(null)).toEqual([])
    expect(normalizeJudgedOffers({ offers: 'no' })).toEqual([])
    expect(normalizeJudgedOffers({ offers: [] })).toEqual([])
  })
})

describe('applyRuleGate 规则二次过滤', () => {
  const base = {
    provider: 'p',
    title: 't',
    cadence: 'once' as const,
    category: 'other' as const,
    amountText: null,
    amountBasis: null,
    howToClaim: null,
    whereUsable: null,
    threshold: null,
    deadline: null,
    claimUrl: null,
    quote: null,
    verdict: 'wool' as const,
    rejectCode: null,
    rejectLabel: null,
  }

  it('模型说羊毛但其实是中转站 → 降为 not_wool', () => {
    const out = applyRuleGate([
      { ...base, title: '某某 API 中转站限时免费', howToClaim: '注册即用' },
    ])
    expect(out[0]?.verdict).toBe('not_wool')
    expect(out[0]?.rejectCode).toBe('relay_station')
  })

  it('只能用在上代模型 → 降级标 old_model', () => {
    const out = applyRuleGate([
      { ...base, title: '新用户赠送额度', whereUsable: '仅可用于 GLM-4.7 与 DeepSeek v3' },
    ])
    expect(out[0]?.verdict).toBe('not_wool')
    expect(out[0]?.rejectCode).toBe('old_model')
  })

  it('本来就不算羊毛的条目原样放过，不重复改判', () => {
    const out = applyRuleGate([{ ...base, verdict: 'not_wool', rejectCode: 'paid_only' }])
    expect(out[0]?.verdict).toBe('not_wool')
    expect(out[0]?.rejectCode).toBe('paid_only')
  })

  it('干净的新人福利原样保留', () => {
    const out = applyRuleGate([
      { ...base, title: '新用户注册送 100 万 tokens', howToClaim: '注册后在控制台领取' },
    ])
    expect(out[0]?.verdict).toBe('wool')
  })
})

describe('extractAssistantText 兼容响应形态', () => {
  it('字符串直出', () => {
    expect(extractAssistantText('hello')).toBe('hello')
  })

  it('content 字段', () => {
    expect(extractAssistantText({ content: 'c' })).toBe('c')
  })

  it('OpenAI choices 形态', () => {
    expect(extractAssistantText({ choices: [{ message: { content: 'm' } }] })).toBe('m')
  })

  it('认不出就返回空串', () => {
    expect(extractAssistantText({ weird: 1 })).toBe('')
    expect(extractAssistantText(null)).toBe('')
  })
})

describe('buildJudgePrompt 判定提示词', () => {
  it('带信源与厂商名，并截断正文', () => {
    const long = 'x'.repeat(5000)
    const prompt = buildJudgePrompt({
      sourceName: '硅基流动',
      vendorName: 'SiliconFlow',
      title: '活动页',
      text: long,
    })
    expect(prompt).toContain('硅基流动')
    expect(prompt).toContain('SiliconFlow')
    expect(prompt).toContain('relay_station')
    expect(prompt.length).toBeLessThan(long.length + 4000)
  })
})

describe('quoteStillPresent 原话比对', () => {
  it('句子过半命中就算还在', () => {
    const quote = '新用户注册即送 100 积分。每日签到还能再领一次。活动长期有效。'
    const page = '注册页面：新用户注册即送 100 积分，每日签到还能再领一次，快来。'
    expect(quoteStillPresent(quote, page)).toBe(true)
  })

  it('页面彻底改版、措辞全换 → 判丢失', () => {
    const quote = '新用户注册即送 100 积分。每日签到还能再领一次。'
    const page = '本页面已迁移至新版控制台，请前往新地址查看配额说明。'
    expect(quoteStillPresent(quote, page)).toBe(false)
  })

  it('空原话或空页面判丢失', () => {
    expect(quoteStillPresent('', 'anything')).toBe(false)
    expect(quoteStillPresent('some quote here', '')).toBe(false)
  })

  it('短原话走整串包含', () => {
    expect(quoteStillPresent('送 5 美元', '注册即送 5 美元赠金')).toBe(true)
    expect(quoteStillPresent('送 5 美元', '注册送 50 美元')).toBe(false)
  })

  it('分号两侧被排版拆开也算还在', () => {
    const quote =
      '图片输入：每次任务前 5 张免费，超出部分按张计费；单价不随图片或输出视频分辨率变化。'
    const page =
      '图片输入：每次任务前 5 张免费，超出部分按张计费。单价不随图片或输出视频分辨率变化。'
    expect(quoteStillPresent(quote, page)).toBe(true)
  })
})

describe('pickQuoteFromPage 挑原话', () => {
  it('优先挑含额度数字的句子', () => {
    const page = '欢迎来到控制台。本次活动每月赠送 100 万 tokens，可用于全部模型。'
    const picked = pickQuoteFromPage(page, '每月 100 万 tokens')
    expect(picked).toContain('100 万 tokens')
  })

  it('数字要带边界：5 不能命中 1.5', () => {
    const page =
      '该层级按标准价格的 1.5 倍计费。视频生成时每次任务前 5 张输入图片自动免费，赠送 200 积分。'
    const picked = pickQuoteFromPage(page, '前 5 张图片输入免费')
    expect(picked).not.toContain('1.5')
    expect(picked).toContain('5 张')
  })

  it('数字对不上又没有免费语义时返回 null，不拿页首凑数', () => {
    const page = '第一句话够长可以当快照。第二句话也一样够长。第三句也很长但用不上。'
    expect(pickQuoteFromPage(page, null)).toBeNull()
  })

  it('页面太短返回 null', () => {
    expect(pickQuoteFromPage('短', null)).toBeNull()
  })
})

describe('pageSaysEnded 结束字眼', () => {
  it('明说结束就命中', () => {
    expect(pageSaysEnded('本活动已结束，感谢参与')).toBe(true)
    expect(pageSaysEnded('名额已领完')).toBe(true)
  })

  it('正常活动页不命中', () => {
    expect(pageSaysEnded('注册即送 100 积分，长期有效')).toBe(false)
  })
})

describe('judgeCandidate 判定解包与降级', () => {
  const mocked = vi.mocked(aiServiceSystemFetch)

  it('模型回合法 JSON 且判为羊毛', async () => {
    mocked.mockResolvedValue(
      fakeResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                offers: [
                  {
                    provider: '某厂商',
                    title: '新用户送 100 万 tokens',
                    cadence: 'once',
                    category: 'newcomer',
                    amountText: '100 万 tokens',
                    howToClaim: '注册后在控制台领取',
                    verdict: 'wool',
                  },
                ],
              }),
            },
          },
        ],
      }),
    )
    const r = await judgeCandidate(
      fakeCandidate('新用户福利', '注册即送 100 万 tokens'),
      '某厂商定价页',
      '某厂商',
    )
    expect(r.verdict).toBe('wool')
    expect(r.offers).toHaveLength(1)
    expect(r.offers[0]?.verdict).toBe('wool')
  })

  it('调用的就是 ai-service 真实内部路径 /api/llm/complete', async () => {
    mocked.mockResolvedValue(fakeResponse({ content: '{"offers":[]}' }))
    const r = await judgeCandidate(fakeCandidate('t', 'text'), 'src', null)
    expect(r.verdict).toBe('not_wool')
    // 回归锁：曾误写成 /api/v1/ai/llm/complete（那是 OpenAI 兼容网关），真实退回 404。
    expect(mocked.mock.calls.at(-1)?.[0]).toBe('/api/llm/complete')
  })

  it('围栏代码块里的 JSON 也能解', async () => {
    mocked.mockResolvedValue(
      fakeResponse({
        content:
          '好的，结果如下：\n```json\n{"offers":[{"provider":"P","title":"T","cadence":"daily","verdict":"wool"}]}\n```',
      }),
    )
    const r = await judgeCandidate(fakeCandidate('t', 'text'), 'src', null)
    expect(r.verdict).toBe('wool')
    expect(r.offers[0]?.cadence).toBe('daily')
  })

  it('回复不是 JSON → error，不抛栈', async () => {
    mocked.mockResolvedValue(fakeResponse({ content: '我觉得这个活动不错' }))
    const r = await judgeCandidate(fakeCandidate('t', 'text'), 'src', null)
    expect(r.verdict).toBe('error')
    expect(r.reason).toContain('JSON')
    expect(r.offers).toEqual([])
  })

  it('HTTP 失败 → error 并带上状态码', async () => {
    mocked.mockResolvedValue(fakeResponse({}, false, 429))
    const r = await judgeCandidate(fakeCandidate('t', 'text'), 'src', null)
    expect(r.verdict).toBe('error')
    expect(r.reason).toContain('429')
  })

  it('模型说是羊毛，但标题其实是中转站 → 规则层降级', async () => {
    mocked.mockResolvedValue(
      fakeResponse({
        content: JSON.stringify({
          offers: [
            {
              provider: '某站',
              title: 'API 中转站限时免费',
              cadence: 'once',
              verdict: 'wool',
            },
          ],
        }),
      }),
    )
    const r = await judgeCandidate(fakeCandidate('t', 'text'), 'src', null)
    expect(r.verdict).toBe('not_wool')
    expect(r.offers[0]?.rejectCode).toBe('relay_station')
  })

  it('模型一条都没判出羊毛 → not_wool 并给原因', async () => {
    mocked.mockResolvedValue(
      fakeResponse({
        content: JSON.stringify({
          offers: [
            {
              provider: '某厂商',
              title: 'Pro 会员专享额度',
              cadence: 'monthly',
              verdict: 'wool',
            },
          ],
        }),
      }),
    )
    const r = await judgeCandidate(fakeCandidate('t', 'text'), 'src', null)
    expect(r.verdict).toBe('not_wool')
    expect(r.reason).toBeTruthy()
  })
})

describe('客户端唤起信息抽取', () => {
  it('抽得到自定义协议，抽不到就是 null', () => {
    expect(extractDeepLink('<a href="workbuddy://open?id=1">打开</a>')).toBe(
      'workbuddy://open?id=1',
    )
    // 普通网页链接不是「唤起客户端」的证据
    expect(extractDeepLink('<a href="https://kimi.com">官网</a>')).toBeNull()
    expect(extractDeepLink('没有任何链接的一段话')).toBeNull()
  })

  it('只认同域的下载页，第三方下载站不算', () => {
    expect(
      extractDownloadUrl('<a href="/download">下载客户端</a>', 'https://workbuddy.example/free'),
    ).toBe('https://workbuddy.example/download')
    // 跳到别人的站（应用商店、下载站）不是「官网下载页」
    expect(
      extractDownloadUrl(
        '<a href="https://third-party.example/app">下载客户端</a>',
        'https://workbuddy.example/free',
      ),
    ).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('RSS 源解析', () => {
  const xml = `<?xml version="1.0"?><rss><channel>
    <item><title>某厂上线新模型，新用户免费领 100 万 token</title><link>https://example.com/a</link><description>&lt;p&gt;注册即送额度&lt;/p&gt;</description></item>
    <item><title>纯技术文章：注意力机制</title><link>https://example.com/b</link><description>没有福利</description></item>
  </channel></rss>`

  it('解出条目标题、链接与摘要', () => {
    const items = parseRssItems(xml, 'https://example.com/feed')
    expect(items.length).toBe(2)
    const first = items[0]!
    expect(first.title).toContain('免费领')
    expect(first.url).toBe('https://example.com/a')
    expect(first.text).toContain('注册即送')
  })

  it('识别订阅地址', () => {
    expect(isFeedUrl('https://www.ithome.com/rss/')).toBe(true)
    expect(isFeedUrl('https://www.qbitai.com/feed')).toBe(true)
    expect(isFeedUrl('https://siliconflow.cn/pricing')).toBe(false)
  })
})
