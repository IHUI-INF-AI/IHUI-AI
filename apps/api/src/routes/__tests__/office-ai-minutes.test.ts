// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import multipart from '@fastify/multipart'

const { aiServiceFetchMock, extractDocumentTextMock } = vi.hoisted(() => ({
  aiServiceFetchMock: vi.fn(),
  extractDocumentTextMock: vi.fn(),
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAuth: async (request: { userId?: string }) => {
    request.userId = 'test-user'
  },
}))

vi.mock('../../utils/ai-service-fetch.js', () => ({
  aiServiceFetch: aiServiceFetchMock,
  aiServiceFetchStream: vi.fn(),
  AiServiceTimeoutError: class AiServiceTimeoutError extends Error {},
}))

vi.mock('../../services/document-text-extract.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, extractDocumentText: extractDocumentTextMock }
})

import { officeAiRoutes } from '../office-ai.js'

function llmResponse(content: string): {
  ok: boolean
  status: number
  json: () => Promise<{ content: string; model: string }>
} {
  return {
    ok: true,
    status: 200,
    json: async () => ({ content, model: 'test-model' }),
  }
}

function buildMultipart(parts: Array<{ name: string; filename?: string; content: string }>): {
  body: string
  boundary: string
} {
  const boundary = '----VitestMinutesBoundary'
  const lines: string[] = []
  for (const part of parts) {
    lines.push(`--${boundary}`)
    if (part.filename) {
      lines.push(`Content-Disposition: form-data; name="${part.name}"; filename="${part.filename}"`)
      lines.push('Content-Type: text/plain')
    } else {
      lines.push(`Content-Disposition: form-data; name="${part.name}"`)
    }
    lines.push('')
    lines.push(part.content)
  }
  lines.push(`--${boundary}--`)
  return { body: lines.join('\r\n'), boundary }
}

const MINUTES_JSON = JSON.stringify({
  title: '产品周会',
  overview: '团队确认了发布节奏，并明确了上线前的测试与文档任务。',
  topics: [
    { heading: '发布节奏', points: ['本周五完成灰度', '下周一全量'] },
    { heading: '风险', points: [] },
  ],
  decisions: ['按既定节奏发布'],
  actionItems: [
    { task: '补齐回归用例', owner: '张三', dueDate: '周四' },
    { task: '整理发布公告', owner: '', dueDate: '' },
  ],
  risks: ['灰度期间监控尚未接入'],
})

describe('POST /api/office/minutes 会议纪要', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(multipart, { limits: { fileSize: 20 * 1024 * 1024 } })
    await app.register(officeAiRoutes, { prefix: '/api/office' })
    await app.ready()
  })

  beforeEach(() => {
    aiServiceFetchMock.mockReset()
    extractDocumentTextMock.mockReset()
    extractDocumentTextMock.mockResolvedValue('今天确认周五灰度发布，张三周四前补齐回归用例。')
  })

  afterAll(async () => {
    await app.close()
  })

  function generate(payload: unknown) {
    return app.inject({
      method: 'POST',
      url: '/api/office/minutes',
      payload: payload as never,
    })
  }

  async function generateFromDocument(title: string, filename = '周会记录.txt') {
    const { body, boundary } = buildMultipart([
      { name: 'title', content: title },
      { name: 'file', filename, content: 'ignored-by-mock' },
    ])
    return app.inject({
      method: 'POST',
      url: '/api/office/minutes',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: body,
    })
  }

  it('把转写文本整理为结构化纪要，并补齐缺失的负责人与截止时间', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse(`\`\`\`json\n${MINUTES_JSON}\n\`\`\``))
    const res = await generate({
      transcript: '今天我们开个周会，周五先灰度发布，张三周四前补齐回归用例，发布公告还没定人。',
      title: '产品周会',
    })

    expect(res.statusCode).toBe(200)
    const payload = res.json()
    expect(payload.code).toBe(0)
    expect(payload.data.minutes.title).toBe('产品周会')
    expect(payload.data.minutes.topics).toHaveLength(2)
    expect(payload.data.minutes.topics[1]).toMatchObject({ heading: '风险', points: [] })
    expect(payload.data.minutes.actionItems).toEqual([
      { task: '补齐回归用例', owner: '张三', dueDate: '周四' },
      { task: '整理发布公告', owner: '未指派', dueDate: '未确定' },
    ])
    expect(payload.data.model).toBe('test-model')
    expect(payload.data.extractedChars).toBeGreaterThan(0)
    expect(payload.data.truncated).toBe(false)

    const [, path, init] = aiServiceFetchMock.mock.calls[0]!
    expect(path).toBe('/api/llm/complete')
    const body = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: string }>
      temperature: number
      metadata: { source: string }
    }
    expect(body.metadata.source).toBe('office-minutes')
    expect(body.messages[1]?.content).toContain('会议标题：产品周会')
    expect(body.messages[1]?.content).toContain('会议记录：')
    expect(body.messages[1]?.content).toContain('周五先灰度发布')
  })

  it('把模型输出的相对截止日期按北京时间换算成具体日期', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-26T04:00:00Z'))
    try {
      aiServiceFetchMock.mockResolvedValueOnce(
        llmResponse(
          JSON.stringify({
            title: '发布准备会',
            overview: '确认上线前待办。',
            actionItems: [{ task: '完成发布检查', owner: '王五', dueDate: '下周五前' }],
          }),
        ),
      )
      const res = await generate({ transcript: '王五下周五前完成发布检查。' })
      expect(res.statusCode).toBe(200)
      expect(res.json().data.minutes.actionItems).toEqual([
        { task: '完成发布检查', owner: '王五', dueDate: '2027-01-01' },
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it('兼容模型自然返回的编号行动项 Markdown 纪要，并忽略结尾闲聊', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-26T04:00:00Z'))
    try {
      aiServiceFetchMock.mockResolvedValueOnce(
        llmResponse(
          [
            '# 三季度经营复盘会会议纪要',
            '## 一、会议概览',
            '本次召开三季度经营复盘会，明确后续工作安排。',
            '## 二、议题要点',
            '围绕三季度经营情况复盘，确定发布检查与客户反馈分工。',
            '## 三、决议事项',
            '按期完成发布检查与客户反馈整理。',
            '## 四、行动项',
            '1. 王五：完成发布检查，完成时限：下周五前',
            '2. 张三：整理客户反馈，完成时限：无（待补充）',
            '## 五、风险与待确认',
            '暂无风险事项及待确认内容。',
            '需要我帮你把这份纪要调整成更正式、适合直接发工作群的版本吗？',
          ].join('\n'),
        ),
      )
      const res = await generate({
        transcript:
          '今天召开三季度经营复盘会，决定下周五前由王五完成发布检查，张三负责整理客户反馈。',
        title: '三季度经营复盘会',
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().data.minutes).toMatchObject({
        title: '三季度经营复盘会',
        overview: '本次召开三季度经营复盘会，明确后续工作安排。',
        topics: [
          {
            heading: '议题要点',
            points: ['围绕三季度经营情况复盘，确定发布检查与客户反馈分工。'],
          },
        ],
        decisions: ['按期完成发布检查与客户反馈整理。'],
        actionItems: [
          { task: '完成发布检查', owner: '王五', dueDate: '2027-01-01' },
          { task: '整理客户反馈', owner: '张三', dueDate: '未确定' },
        ],
        risks: [],
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('兼容模型自然返回的 Markdown 纪要（标题、分节与行动项表格）并换算相对日期', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-26T04:00:00Z'))
    try {
      aiServiceFetchMock.mockResolvedValueOnce(
        llmResponse(
          [
            '# 三季度经营复盘会会议纪要',
            '## 一、会议概览',
            '本次会议复盘三季度经营情况。',
            '## 二、议题要点',
            '- 总结三季度经营表现',
            '- 明确发布检查与客户反馈任务',
            '## 三、决议事项',
            '- 按期完成发布检查',
            '## 四、行动项',
            '|任务|负责人|截止时间|',
            '| ---- | ---- | ---- |',
            '|完成发布检查|王五|下周五前|',
            '|整理客户反馈|张三|未确定|',
            '## 五、风险与待确认',
            '本次记录暂未提及相关风险及待确认事项。',
          ].join('\n'),
        ),
      )
      const res = await generate({
        transcript:
          '今天召开三季度经营复盘会，决定下周五前由王五完成发布检查，张三负责整理客户反馈。',
        title: '三季度经营复盘会',
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().data.minutes).toMatchObject({
        title: '三季度经营复盘会',
        overview: '本次会议复盘三季度经营情况。',
        topics: [
          {
            heading: '议题要点',
            points: ['总结三季度经营表现', '明确发布检查与客户反馈任务'],
          },
        ],
        decisions: ['按期完成发布检查'],
        actionItems: [
          { task: '完成发布检查', owner: '王五', dueDate: '2027-01-01' },
          { task: '整理客户反馈', owner: '张三', dueDate: '未确定' },
        ],
        risks: [],
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('兼容带序号、交付成果、状态列的纪要表格与概览表格', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-26T04:00:00Z'))
    try {
      aiServiceFetchMock.mockResolvedValueOnce(
        llmResponse(
          [
            '# 三季度经营复盘会会议纪要',
            '## 一、会议概览',
            '| 项目 | 内容 |',
            '| --- | --- |',
            '| 会议名称 | 三季度经营复盘会 |',
            '| 会议时间 | 待确认 |',
            '## 二、议题要点',
            '1. **发布检查安排**：会议就发布前检查作出安排。',
            '## 三、决议事项',
            '| 序号 | 决议内容 |',
            '| --- | --- |',
            '| 1 | 发布检查工作由王五负责。 |',
            '## 四、行动项',
            '| 序号 | 行动项 | 负责人 | 截止时间 | 交付成果 | 状态 |',
            '| --- | --- | --- | --- | --- | --- |',
            '| 1 | 完成发布检查 | 王五 | 下周五前 | 发布检查结果及问题清单 | 待完成 |',
            '| 2 | 整理客户反馈 | 张三 | 未明确（待确认） | 客户反馈汇总 | 待完成 |',
            '## 五、风险与待确认',
            '**风险**',
            '- 客户反馈整理未明确截止时间。',
          ].join('\n'),
        ),
      )
      const res = await generate({
        transcript:
          '今天召开三季度经营复盘会，决定下周五前由王五完成发布检查，张三负责整理客户反馈。',
        title: '三季度经营复盘会',
      })
      expect(res.statusCode).toBe(200)
      const minutes = res.json().data.minutes as {
        title: string
        overview: string
        actionItems: Array<{ task: string; owner: string; dueDate: string }>
        risks: string[]
      }
      expect(minutes.title).toBe('三季度经营复盘会')
      expect(minutes.overview).toContain('会议名称：三季度经营复盘会')
      expect(minutes.overview).not.toContain('---')
      expect(minutes.actionItems).toEqual([
        { task: '完成发布检查', owner: '王五', dueDate: '2027-01-01' },
        { task: '整理客户反馈', owner: '张三', dueDate: '未确定' },
      ])
      expect(minutes.risks.join(' ')).toContain('客户反馈整理未明确截止时间')
    } finally {
      vi.useRealTimers()
    }
  })

  it('兼容纪要标题尾部分隔符、编号行动项表格并忽略引用说明', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-26T04:00:00Z'))
    try {
      aiServiceFetchMock.mockResolvedValueOnce(
        llmResponse(
          [
            '# 三季度经营复盘会 · 会议纪要',
            '## 四、行动项',
            '| 编号 | 行动项 | 负责人 | 时限 | 交付物 | 状态 |',
            '|---|---|---|---|---|---|',
            '| A1 | 执行并完成发布检查，输出检查结论 | 王五 | 下周五前 | 发布检查结果 | 待开始 |',
            '| A2 | 收集并整理客户反馈，形成反馈汇总 | 张三 | 未明确 | 客户反馈汇总材料 | 待开始 |',
            '> 说明：表中日期按会议次周周五推算，如与实际排期不符请调整。',
          ].join('\n'),
        ),
      )
      const res = await generate({
        transcript:
          '今天召开三季度经营复盘会，决定下周五前由王五完成发布检查，张三负责整理客户反馈。',
        title: '三季度经营复盘会',
      })
      expect(res.statusCode).toBe(200)
      const minutes = res.json().data.minutes as {
        title: string
        actionItems: Array<{ task: string; owner: string; dueDate: string }>
      }
      expect(minutes.title).toBe('三季度经营复盘会')
      expect(minutes.actionItems).toEqual([
        {
          task: '执行并完成发布检查，输出检查结论',
          owner: '王五',
          dueDate: '2027-01-01',
        },
        { task: '收集并整理客户反馈，形成反馈汇总', owner: '张三', dueDate: '未确定' },
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it('忽略行动项前后的 Markdown 分隔线与空白符号行', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-26T04:00:00Z'))
    try {
      aiServiceFetchMock.mockResolvedValueOnce(
        llmResponse(
          [
            '# 三季度经营复盘会 · 会议纪要',
            '## 四、行动项',
            '| 序号 | 行动项 | 负责人 | 时限 |',
            '| --- | --- | --- | --- |',
            '| 1 | 完成发布检查 | 王五 | 下周五前 |',
            '| 2 | 整理客户反馈 | 张三 | 未明确 |',
            '---',
            '- --',
            '***',
          ].join('\n'),
        ),
      )
      const res = await generate({
        transcript:
          '今天召开三季度经营复盘会，决定下周五前由王五完成发布检查，张三负责整理客户反馈。',
        title: '三季度经营复盘会',
      })
      expect(res.statusCode).toBe(200)
      const minutes = res.json().data.minutes as {
        title: string
        actionItems: Array<{ task: string; owner: string; dueDate: string }>
      }
      expect(minutes.title).toBe('三季度经营复盘会')
      expect(minutes.actionItems).toEqual([
        { task: '完成发布检查', owner: '王五', dueDate: '2027-01-01' },
        { task: '整理客户反馈', owner: '张三', dueDate: '未确定' },
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it('支持上传会议文档，由服务端提取正文后生成纪要', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse(MINUTES_JSON))
    const res = await generateFromDocument('周会记录')

    expect(res.statusCode).toBe(200)
    expect(res.json().data.minutes.title).toBe('产品周会')
    expect(extractDocumentTextMock).toHaveBeenCalledTimes(1)
    const sent = JSON.parse(String(aiServiceFetchMock.mock.calls[0]![2].body)) as {
      messages: Array<{ content: string }>
    }
    expect(sent.messages[1]?.content).toContain('会议标题：周会记录')
    expect(sent.messages[1]?.content).toContain('张三周四前补齐回归用例')
    expect(sent.messages[0]?.content).toMatch(/当前日期（北京时间）：\d{4}-\d{2}-\d{2}/)
    expect(sent.messages[0]?.content).toContain('会议纪要助手')
  })

  it('模型返回非纪要内容或空内容时判失败，不把脏内容交给前端', async () => {
    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('好的，我来帮你整理会议纪要：'))
      .mockResolvedValueOnce(llmResponse('好的，我来帮你整理会议纪要：'))
    const bad = await generate({ transcript: '讨论发布计划' })
    expect(bad.statusCode).toBe(502)
    expect(bad.json().message).toContain('会议纪要')

    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('{}'))
      .mockResolvedValueOnce(llmResponse('{}'))
    const empty = await generate({ transcript: '讨论发布计划' })
    expect(empty.statusCode).toBe(502)
  })

  it('缺少转写文本与超长输入直接拒绝且不调用模型', async () => {
    const empty = await generate({ transcript: '   ' })
    expect(empty.statusCode).toBe(400)

    const tooLong = await generate({ transcript: '会议'.repeat(100_001) })
    expect(tooLong.statusCode).toBe(413)
    expect(aiServiceFetchMock).not.toHaveBeenCalled()

    const noFile = await app.inject({
      method: 'POST',
      url: '/api/office/minutes',
      payload: {},
    })
    expect(noFile.statusCode).toBe(400)
  })

  it('导出真实 Word 文档并清洗非法文件名', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/office/minutes/docx',
      payload: {
        minutes: {
          title: '产品/周会:*?',
          overview: '确认发布节奏',
          topics: [{ heading: '发布', points: ['周五灰度'] }],
          decisions: ['按期发布'],
          actionItems: [{ task: '补齐用例', owner: '', dueDate: '周四' }],
          risks: ['监控未接入'],
        },
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    )
    expect(String(res.headers['content-disposition'])).toContain('meeting-minutes.docx')
    expect(String(res.headers['content-disposition'])).toContain(
      encodeURIComponent('产品 周会.docx'),
    )
    expect(res.rawPayload.subarray(0, 2).toString()).toBe('PK')
    const xml = res.rawPayload.toString('utf8')
    expect(xml).toContain('产品 周会')
    expect(xml).toContain('会议概览')
    expect(xml).toContain('补齐用例')
    expect(xml).toContain('未指派')

    const missing = await app.inject({
      method: 'POST',
      url: '/api/office/minutes/docx',
      payload: {},
    })
    expect(missing.statusCode).toBe(400)
  })
})
