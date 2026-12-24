import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchApi } from '@/lib/api'
import { loadDesktopCustomInstructionsDirective } from '@/lib/desktop-custom-instructions'
import { runBestOfN } from './best-of-api'

vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }))
vi.mock('@/lib/desktop-custom-instructions', () => ({
  loadDesktopCustomInstructionsDirective: vi.fn(),
}))

const mockedFetchApi = vi.mocked(fetchApi)
const mockedLoadDirective = vi.mocked(loadDesktopCustomInstructionsDirective)

const OK_RESULT = {
  success: true,
  data: {
    winner: {
      candidate_id: 0,
      content: '润色后的结果',
      model: 'test-model',
      ok: true,
      error: '',
      score: null,
      latency_ms: 12,
    },
    candidates: [],
    nRequested: 1,
    evaluatorModel: 'auto',
    evaluatorFallback: false,
    rationale: '',
    totalCostUsd: 0,
    runId: 'bon-test',
  },
}

beforeEach(() => {
  mockedFetchApi.mockReset()
  mockedLoadDirective.mockReset()
  mockedFetchApi.mockResolvedValue(OK_RESULT as never)
})

describe('runBestOfN 自定义长期指令', () => {
  it('有指令时在任务前加 system 消息，覆盖 /polish 等零散工具通道', async () => {
    const directive = '【用户自定义长期指令】先给结论'
    mockedLoadDirective.mockResolvedValue(directive)

    await runBestOfN('/polish\n\n帮我润色这段', 1)

    expect(mockedFetchApi).toHaveBeenCalledTimes(1)
    const [url, init] = mockedFetchApi.mock.calls[0] ?? []
    expect(url).toBe('/api/best-of-n/run')
    const body = JSON.parse(String(init?.body))
    expect(body.messages).toEqual([
      { role: 'system', content: directive },
      { role: 'user', content: '/polish\n\n帮我润色这段' },
    ])
    expect(body.n).toBe(1)
    expect(body.model).toBeUndefined()
  })

  it('无指令时保持原请求体，不发送空 system 消息', async () => {
    mockedLoadDirective.mockResolvedValue('')

    await runBestOfN('帮我解释这段代码', 3, 'gpt-test')

    const [, init] = mockedFetchApi.mock.calls[0] ?? []
    const body = JSON.parse(String(init?.body))
    expect(body.messages).toEqual([{ role: 'user', content: '帮我解释这段代码' }])
    expect(body.n).toBe(3)
    expect(body.model).toBe('gpt-test')
  })
})