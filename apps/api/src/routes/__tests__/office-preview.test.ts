// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import multipart from '@fastify/multipart'

const { convertToPdfMock, convertToEditableMock } = vi.hoisted(() => ({
  convertToPdfMock: vi.fn(),
  convertToEditableMock: vi.fn(),
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAuth: async (request: { userId?: string }) => {
    request.userId = 'test-user'
  },
}))

vi.mock('../../services/office-converter.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    convertOfficeToPdf: convertToPdfMock,
    convertOfficeToEditableCopy: convertToEditableMock,
  }
})

import { officePreviewRoutes } from '../office-preview.js'
import { OfficeConversionError } from '../../services/office-converter.js'

function buildMultipart(filename: string, content = 'sample-bytes'): {
  body: string
  boundary: string
} {
  const boundary = '----VitestOfficePreviewBoundary'
  const lines: string[] = [
    `--${boundary}`,
    `Content-Disposition: form-data; name="file"; filename="${filename}"`,
    'Content-Type: application/octet-stream',
    '',
    content,
    `--${boundary}--`,
  ]
  return { body: lines.join('\r\n'), boundary }
}

describe('POST /api/office/preview 与 /convert-editable 错误映射', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } })
    await app.register(officePreviewRoutes, { prefix: '/api/office' })
    await app.ready()
  })

  beforeEach(() => {
    convertToPdfMock.mockReset()
    convertToEditableMock.mockReset()
  })

  afterAll(async () => {
    await app.close()
  })

  async function post(url: string, filename: string) {
    const { body, boundary } = buildMultipart(filename)
    return app.inject({
      method: 'POST',
      url,
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: body,
    })
  }

  it('preview:不在 LibreOffice 输入集 → 415 + UNSUPPORTED,不调用转换器', async () => {
    const res = await post('/api/office/preview', '预览.pdf')
    expect(res.statusCode).toBe(415)
    expect(res.json().errorCode).toBe('OFFICE_CONVERT_UNSUPPORTED')
    expect(convertToPdfMock).not.toHaveBeenCalled()
  })

  it('convert-editable:不在可编辑副本输入集 → 415 + UNSUPPORTED,不调用转换器', async () => {
    const res = await post('/api/office/convert-editable', '已是文档.docx')
    expect(res.statusCode).toBe(415)
    expect(res.json().errorCode).toBe('OFFICE_CONVERT_UNSUPPORTED')
    expect(convertToEditableMock).not.toHaveBeenCalled()
  })

  const ERROR_CASES: Array<
    [code: OfficeConversionError['code'], status: number, errorCode: string]
  > = [
    ['unsupported', 415, 'OFFICE_CONVERT_UNSUPPORTED'],
    ['too-large', 413, 'OFFICE_CONVERT_TOO-LARGE'],
    ['unavailable', 503, 'OFFICE_CONVERT_UNAVAILABLE'],
    ['timeout', 504, 'OFFICE_CONVERT_TIMEOUT'],
    ['failed', 500, 'OFFICE_CONVERT_FAILED'],
  ]

  for (const [code, status, errorCode] of ERROR_CASES) {
    it(`convert-editable:${code} → ${status} + ${errorCode}`, async () => {
      convertToEditableMock.mockRejectedValue(new OfficeConversionError(code, '详情消息'))
      const res = await post('/api/office/convert-editable', 'legacy.doc')
      expect(res.statusCode).toBe(status)
      const body = res.json()
      expect(body.errorCode).toBe(errorCode)
    })
  }

  it('preview:转换器 unavailable → 503 + UNAVAILABLE', async () => {
    convertToPdfMock.mockRejectedValue(
      new OfficeConversionError('unavailable', '宿主机未安装 LibreOffice(soffice)'),
    )
    const res = await post('/api/office/preview', 'legacy.doc')
    expect(res.statusCode).toBe(503)
    expect(res.json().errorCode).toBe('OFFICE_CONVERT_UNAVAILABLE')
  })

  it('convert-editable:未知异常 → 500 友好文案,不裸抛栈', async () => {
    convertToEditableMock.mockRejectedValue(new Error('boom-stack'))
    const res = await post('/api/office/convert-editable', 'legacy.doc')
    expect(res.statusCode).toBe(500)
    expect(res.json().message).toBe('文档转换失败,请稍后重试')
  })

  it('convert-editable:成功返回可编辑副本并带目标扩展名响应头', async () => {
    convertToEditableMock.mockResolvedValue({ buffer: Buffer.from('copy'), targetExt: 'docx' })
    const res = await post('/api/office/convert-editable', 'legacy.doc')
    expect(res.statusCode).toBe(200)
    expect(res.headers['x-editable-target-ext']).toBe('docx')
  })
})
