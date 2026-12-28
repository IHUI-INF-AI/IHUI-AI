import { describe, expect, it } from 'vitest'
import { __test__ } from '../src/services/relay-magpie-session-content.js'

describe('dsh 会话上游语义补齐', () => {
  it('识别 skill-invocation / skill 工具、title-llm-request 开题与 assistant 元数据', () => {
    const createdAt = Date.parse('2026-12-23T03:00:00.000Z')
    const transcript = __test__.parseDshSession({
      path: '/tmp/dsh/session.v2.jsonl',
      mtimeMs: createdAt,
      header: {
        type: 'session',
        version: 2,
        id: 'dsh-semantic',
        cwd: '/work/dsh/semantic',
        createdAt,
        isSeeded: false,
        seedLength: 0,
      },
      events: [
        {
          type: 'user/message',
          seq: 1,
          time: createdAt + 1000,
          data: {
            source: { kind: 'skill-invocation', name: 'web-review' },
            content: [{ type: 'text', text: 'SECRET SKILL BODY MUST NOT LEAK' }],
          },
        },
        {
          type: 'session/title-llm-request',
          seq: 2,
          time: createdAt + 1500,
          data: {
            messages: [
              { role: 'system', content: 'title prompt' },
              {
                role: 'user',
                content: [{ type: 'text', text: 'Build dsh parity from opening' }],
              },
            ],
          },
        },
        {
          type: 'tool/call',
          seq: 3,
          time: createdAt + 2000,
          data: { name: 'skill', arguments: JSON.stringify({ name: 'pdf-helper' }) },
        },
        {
          type: 'assistant/message',
          seq: 4,
          time: createdAt + 3000,
          data: {
            message: {
              role: 'assistant',
              content: [{ type: 'text', text: 'Answer with metadata.' }],
              source: {
                model: 'deepseek-v4',
                provider: 'magpie',
                replayState: { response: { responseId: 'resp_123' } },
              },
            },
            usage: {
              inputTokens: 10,
              outputTokens: 5,
              cacheReadTokens: 2,
              cacheWriteTokens: 1,
            },
          },
        },
      ],
    })
    expect(transcript).not.toBeNull()
    if (!transcript) return
    expect(transcript.title).toBe('Build dsh parity from opening')
    const texts = transcript.turns.map((t) => t.text)
    expect(texts).toContain('[tool skill] web-review')
    expect(texts).toContain('[tool skill] pdf-helper')
    expect(texts.join('\n')).not.toContain('SECRET SKILL BODY')
    const assistant = transcript.turns.find((t) => t.role === 'assistant')
    expect(assistant).toMatchObject({
      text: 'Answer with metadata.',
      model: 'deepseek-v4',
      provider: 'magpie',
      responseId: 'resp_123',
      usage: {
        inputTokens: 10,
        outputTokens: 5,
        cacheReadTokens: 2,
        cacheWriteTokens: 1,
      },
    })
  })
})
