// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 可编辑副本端点契约锁:接口路径、方法、multipart 字段出口固定在 api-client。
 * 组件不得另写直连封装;这里钉住 `convertOfficeToEditableCopy` 打到
 * `POST /api/office/convert-editable`,并携带凭证与请求头。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchWithAuthRefreshMock } = vi.hoisted(() => ({
  fetchWithAuthRefreshMock: vi.fn(),
}))

vi.mock('../client.js', () => ({
  fetchWithAuthRefresh: fetchWithAuthRefreshMock,
}))

import { convertOfficeToEditableCopy } from '../endpoints/office.js'

describe('convertOfficeToEditableCopy 端点契约', () => {
  beforeEach(() => {
    fetchWithAuthRefreshMock.mockReset()
    fetchWithAuthRefreshMock.mockResolvedValue(new Response('ok'))
  })

  it('打到 POST /api/office/convert-editable,携带 multipart 表单与凭证', async () => {
    const form = new FormData()
    form.append('file', new Blob(['bytes']), 'legacy.doc')

    await convertOfficeToEditableCopy(form)

    expect(fetchWithAuthRefreshMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchWithAuthRefreshMock.mock.calls[0] as [
      string,
      { method: string; body: FormData; credentials: string; headers: Record<string, string> },
    ]
    expect(url).toBe('/api/office/convert-editable')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(form)
    expect(init.credentials).toBe('include')
    expect(init.headers['X-Requested-With']).toBe('XMLHttpRequest')
  })
})
