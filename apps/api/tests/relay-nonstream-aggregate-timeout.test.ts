// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 非流式 SSE 聚合正文超时回归锁(2026-12-16 立)。
 *
 * 病灶:WorkBuddy 这类上游强制返回 SSE、网关侧聚合成 chat.completion 的非流式请求,
 * 响应头一到 withUpstreamTimeout 就清了定时器;正文阶段若上游发完头不再吐字节,
 * aggregateSseToCompletion 会永久 await,请求与账号在途额度(inflightByAccount)
 * 永不归还,累计打满后整个号池表现成「挂死」。
 *
 * 本文件锁两件事:
 *   ① 正文停滞到时限 ⇒ 按超时判失败(抛 UpstreamBodyTimeoutError),且底层流被 cancel(不泄漏连接);
 *   ② 正常收尾的流在时限内照常聚合出 completion,不误伤。
 */
import { describe, expect, it } from 'vitest'
import { __test__ as F } from '../src/services/relay-account-forwarder.js'

const encoder = new TextEncoder()

/** 最小假适配器:一行 SSE data payload 原样当 openaiChunk 回传 */
const fakeAdapter = {
  translateStreamChunk: (_ctx: unknown, line: string) => ({
    openaiChunk: JSON.parse(line.slice(line.indexOf(':') + 1).trim()),
  }),
} as never

describe('非流式 SSE 聚合正文超时(不归还额度挂死防线)', () => {
  it('发完响应头后正文停滞:到时限按超时失败并取消底层流,绝不返回半截 completion', async () => {
    let cancelled = 0
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode('data: {"id":"c1","choices":[{"delta":{"content":"半句"}}]}\n\n'),
        )
        // 不 close、不再吐字节:模拟上游发完头就停滞
      },
      cancel() {
        cancelled += 1
      },
    })
    const t0 = Date.now()
    const pending = F.aggregateSseToCompletionWithDeadline(
      body,
      fakeAdapter,
      {} as never,
      'workbuddy/deepseek-v3-2-volc',
      undefined,
      80,
    )
    await expect(pending).rejects.toBeInstanceOf(F.UpstreamBodyTimeoutError)
    await expect(pending).rejects.toThrow('上游非流式正文超时(80ms)')
    expect(Date.now() - t0).toBeLessThan(2000)
    expect(cancelled).toBe(1)
  })

  it('正常收尾的流:时限内聚合出完整 completion,不误判超时', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode('data: {"id":"c2","choices":[{"delta":{"content":"你好"}}]}\n\n'),
        )
        controller.enqueue(
          encoder.encode(
            'data: {"id":"c2","choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":3,"completion_tokens":2}}\n\n',
          ),
        )
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
        controller.close()
      },
    })
    const completion = (await F.aggregateSseToCompletionWithDeadline(
      body,
      fakeAdapter,
      {} as never,
      'workbuddy/deepseek-v3-2-volc',
      undefined,
      2000,
    )) as {
      id: string
      choices: Array<{ message: { content: string }; finish_reason: string }>
      usage?: Record<string, number>
    }
    expect(completion.id).toBe('c2')
    expect(completion.choices[0]?.message.content).toBe('你好')
    expect(completion.choices[0]?.finish_reason).toBe('stop')
    expect(completion.usage?.completion_tokens).toBe(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
