// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach, vi } from 'vitest'

const H = vi.hoisted(() => ({
  response: null as unknown,
  queue: null as unknown[] | null,
  calls: [] as unknown[],
  paths: [] as string[],
}))

const O = vi.hoisted(() => ({
  text: null as string | null,
}))

vi.mock('../src/services/receipt-ocr.js', () => ({
  ocrReceiptText: vi.fn(async () => (O.text ? { text: O.text, lines: [] } : null)),
}))

vi.mock('../src/utils/ai-service-fetch.js', () => ({
  aiServiceFetch: vi.fn(async (_req: unknown, path: string, init: unknown) => {
    H.calls.push(init)
    H.paths.push(path)
    if (H.queue && H.queue.length > 0) return H.queue.shift()
    return H.response
  }),
}))

import { extractWithdrawalReturnReceipt } from '../src/services/withdrawal-receipt-ai.js'

const IMAGE = `data:image/png;base64,${'A'.repeat(120)}`

function jsonResponse(content: string, model = 'vision-test') {
  return {
    ok: true,
    status: 200,
    json: async () => ({ content, model }),
    text: async () => '',
  }
}

describe('退回回单 AI 抽取服务', () => {
  beforeEach(() => {
    H.response = null
    H.queue = null
    H.calls = []
    H.paths = []
    O.text = null
  })

  it('拒绝非 PNG/JPG/WebP 的 data URI', async () => {
    await expect(
      extractWithdrawalReturnReceipt('data:image/svg+xml;base64,PHN2Zz4=', 100),
    ).rejects.toMatchObject({ statusCode: 400, errorCode: 'INVALID_RECEIPT_IMAGE' })
  })

  it('解析带 Markdown 围栏的 JSON，并清洗金额/置信度', async () => {
    H.response = jsonResponse(
      '```json\n{"isReturnReceipt":true,"returnReference":" RET-AI-001 ","amount":"¥100.00","refundedAt":"2026-11-29 10:20:00","channel":"银行","failureReason":"账户信息错误，原路退回","confidence":"96%"}\n```',
    )
    const result = await extractWithdrawalReturnReceipt(IMAGE, 100)
    expect(result).toMatchObject({
      returnReference: 'RET-AI-001',
      amount: 100,
      confidence: 96,
      channel: '银行',
      model: 'vision-test',
    })
  })

  it('非法凭证号不返回可提交值，但保留原文供人工核对', async () => {
    H.response = jsonResponse(
      '{"isReturnReceipt":true,"returnReference":"退款单号 ABC 123","amount":100,"confidence":88}',
    )
    const result = await extractWithdrawalReturnReceipt(IMAGE, 100)
    expect(result.returnReference).toBeNull()
    expect(result.rawReturnReference).toBe('退款单号 ABC 123')
  })

  it('非退回回单返回 422', async () => {
    H.response = jsonResponse('{"isReturnReceipt":false,"returnReference":null,"confidence":90}')
    await expect(extractWithdrawalReturnReceipt(IMAGE, 100)).rejects.toMatchObject({
      statusCode: 422,
      errorCode: 'NOT_RETURN_RECEIPT',
    })
  })

  it('模型输出非 JSON 返回 502', async () => {
    H.response = jsonResponse('抱歉，我看不清这张图。')
    await expect(extractWithdrawalReturnReceipt(IMAGE, 100)).rejects.toMatchObject({
      statusCode: 502,
      errorCode: 'RECEIPT_AI_BAD_JSON',
    })
  })

  it('ai-service HTTP 失败返回 502，不泄露图片内容', async () => {
    H.response = {
      ok: false,
      status: 500,
      text: async () => 'internal error',
      json: async () => null,
    }
    await expect(extractWithdrawalReturnReceipt(IMAGE, 100)).rejects.toMatchObject({
      statusCode: 502,
      errorCode: 'RECEIPT_AI_HTTP_ERROR',
    })
  })

  it('本地 OCR 有原文时只把文字送文本模型，不再送图片', async () => {
    O.text =
      '中国工商银行电子回单(退款)\n退款金额：￥100.00\n退款流水号：RET20261129000123\n失败原因：账户信息错误，原路退回'
    H.response = jsonResponse(
      '{"isReturnReceipt":true,"returnReference":"RET20261129000123","amount":100,"confidence":92}',
      'agnes-3-0-flash',
    )
    const result = await extractWithdrawalReturnReceipt(IMAGE, 10000)
    expect(result).toMatchObject({
      returnReference: 'RET20261129000123',
      amount: 100,
      confidence: 92,
      model: 'local-ocr+agnes-3-0-flash',
    })
    expect(H.paths).toEqual(['/api/llm/complete'])
    const first = H.calls[0] as { body?: string }
    expect(first.body).not.toContain('image_url')
  })

  it('本地 OCR 成功但文本模型失败时，仍按 OCR 原文规则回填凭证号', async () => {
    O.text = '退款金额：￥100.00\n退款流水号：RET20261129000123\n失败原因：账户信息错误，原路退回'
    H.response = {
      ok: false,
      status: 502,
      text: async () => 'upstream timeout',
      json: async () => null,
    }
    const result = await extractWithdrawalReturnReceipt(IMAGE, 10000)
    expect(result).toMatchObject({
      returnReference: 'RET20261129000123',
      amount: 100,
      failureReason: '账户信息错误，原路退回',
      model: 'local-ocr-rule',
    })
  })

  it('模型误取交易单号时，专用退款流水号优先', async () => {
    O.text =
      '退款金额：￥100.00\n退款流水号：RET20261129000123\n交易单号：4200002298202611290001\n失败原因：账户信息错误，原路退回'
    H.response = jsonResponse(
      '{"isReturnReceipt":true,"returnReference":"4200002298202611290001","amount":100,"confidence":90}',
      'agnes-3-0-flash',
    )
    const result = await extractWithdrawalReturnReceipt(IMAGE, 10000)
    expect(result.returnReference).toBe('RET20261129000123')
    expect(result.rawReturnReference).toBe('RET20261129000123')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
