// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseMsg } from '@/lib/msg-parser'

const fixture = readFileSync(new URL('./fixtures/attachmentFiles.msg', import.meta.url))

describe('msg-parser', () => {
  it('解析真实 Outlook MSG:主题/发件人/收件人/时间/正文/附件', () => {
    const mail = parseMsg(fixture)
    expect(mail.subject).toBe('attachmentFiles')
    expect(mail.from).toBe('hmailuser <hmailuser@hmailserver.test>')
    expect(mail.to).toBe('hmailuser@hmailserver.test')
    expect(mail.date).toContain('Nov 2023')
    expect(mail.text).toContain('attachmentFiles')
    expect(mail.html).toBeNull()
    expect(mail.attachments.map((file) => file.filename)).toEqual(['jpg.jpg', 'png.png', 'tif.tif'])
    expect(mail.attachments.map((file) => file.size)).toEqual([726, 134, 664])
    expect(mail.attachments[0]?.data[0]).toBe(0xff)
    expect(mail.attachments[0]?.data[1]).toBe(0xd8)
    expect(mail.attachments[1]?.data[0]).toBe(0x89)
    expect(mail.attachments[1]?.data[1]).toBe(0x50)
  })

  it('接受 ArrayBuffer 输入并返回独立附件字节', () => {
    const copy = new Uint8Array(fixture.byteLength)
    copy.set(fixture)
    const mail = parseMsg(copy.buffer)
    expect(mail.subject).toBe('attachmentFiles')
    expect(mail.attachments).toHaveLength(3)
  })

  it('非 OLE2 复合文档与损坏内容抛出中文可读错误', () => {
    expect(() => parseMsg(new TextEncoder().encode('not a msg'))).toThrow(
      '文件无法解析，可能已损坏',
    )
    expect(() => parseMsg(new Uint8Array())).toThrow('文件无法解析，可能已损坏')
    expect(() =>
      parseMsg(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])),
    ).toThrow('文件无法解析，可能已损坏')
  })
})
