import { describe, expect, it } from 'vitest'

import {
  extractAiMarkingCommand,
  formatAiMarkingChatReply,
} from '../src/services/ai-marking-chat-command.js'

describe('extractAiMarkingCommand', () => {
  it('合并同轮相邻的用户文本 + 图片消息并识别批改意图', () => {
    const cmd = extractAiMarkingCommand([
      { role: 'assistant', content: '你好' },
      { role: 'user', content: '帮我批改这份数学作业，满分100' },
      { role: 'user', content: '![homework.png](/uploads/abc.png)' },
    ])
    expect(cmd).toEqual({ images: ['/uploads/abc.png'], subject: '数学', maxScore: 100 })
  })

  it('支持单条消息里同时带图与批改意图，且重复图片去重', () => {
    const cmd = extractAiMarkingCommand([
      {
        role: 'user',
        content: '![作业](/uploads/a.png) 看看错在哪了 ![作业](/uploads/a.png)',
      },
    ])
    expect(cmd).toEqual({ images: ['/uploads/a.png'] })
  })

  it('只并入最近一条批改指令之后的附件，不把更早孤立 user 消息里的旧图带进来', () => {
    const cmd = extractAiMarkingCommand([
      { role: 'assistant', content: '上一轮已批改' },
      { role: 'user', content: '帮我批改这份作业\n\n![旧作业](/uploads/old.png)' },
      { role: 'user', content: '帮我批改这份作业\n\n![新作业](/uploads/new.png)' },
    ])
    expect(cmd).toEqual({ images: ['/uploads/new.png'] })
  })

  it('只有图片或只有文字不误触发', () => {
    expect(extractAiMarkingCommand([{ role: 'user', content: '![图](/uploads/a.png)' }])).toBeNull()
    expect(extractAiMarkingCommand([{ role: 'user', content: '帮我批改一下' }])).toBeNull()
  })

  it('明确否定批改时不触发', () => {
    expect(
      extractAiMarkingCommand([
        { role: 'user', content: '不要批改 ![图](/uploads/a.png) 帮我看看题目' },
      ]),
    ).toBeNull()
  })
})

describe('formatAiMarkingChatReply', () => {
  it('输出总分、逐题表格、错题讲解与个人号池/不扣智汇值说明', () => {
    const md = formatAiMarkingChatReply(
      {
        score: 75,
        maxScore: 100,
        comment: '整体不错',
        strengths: ['加法正确'],
        weaknesses: ['减法口算'],
        suggestions: ['每天练10道减法'],
        model: 'sn-deepseek-v4-1-flash-1017',
        items: [
          {
            question: '9 - 4 =',
            studentAnswer: '6',
            correctAnswer: '5',
            verdict: '错误',
            score: 0,
            comment: '9减4应为5',
            errorType: '计算',
          },
        ],
      },
      'record-1',
    )
    expect(md).toContain('**总分：75 / 100**')
    expect(md).toContain('❌ 错误')
    expect(md).toContain('9减4应为5')
    expect(md).toContain('使用你个人号池算力，不扣智汇值')
    expect(md).toContain('已保存到「AI 一键批改作业 → 批改记录」')
  })
})
