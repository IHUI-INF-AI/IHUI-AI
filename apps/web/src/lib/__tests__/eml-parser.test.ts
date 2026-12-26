// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { parseEml } from '@/lib/eml-parser'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

describe('eml-parser', () => {
  it('解析编码字头部 + quoted-printable 中文正文', () => {
    const raw = [
      'From: =?UTF-8?B?5p2O5oC7?= <lizong@example.com>',
      'To: =?UTF-8?Q?=E6=94=B6=E4=BB=B6=E4=BA=BA?= <to@example.com>',
      'Subject: =?UTF-8?B?5rWL6K+V6YKu5Lu2?=',
      'Date: Sun, 27 Dec 2026 08:00:00 +0800',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      'Hello =E4=B8=96=E7=95=8C=EF=BC=8C=E8=BF=99=E6=98=AF=\r\n=E6=8A=98=E8=A1=8C=E6=B5=8B=E8=AF=95',
    ].join('\r\n')
    const mail = parseEml(encoder.encode(raw))
    expect(mail.subject).toBe('测试邮件')
    expect(mail.from).toBe('李总 <lizong@example.com>')
    expect(mail.to).toBe('收件人 <to@example.com>')
    expect(mail.date).toBe('Sun, 27 Dec 2026 08:00:00 +0800')
    expect(mail.text).toBe('Hello 世界，这是折行测试')
    expect(mail.html).toBeNull()
    expect(mail.attachments).toEqual([])
  })

  it('解析 multipart/alternative + base64 附件', () => {
    const raw = [
      'From: sender@example.com',
      'To: receiver@example.com',
      'Subject: report',
      'MIME-Version: 1.0',
      'Content-Type: multipart/mixed; boundary="mix"',
      '',
      '--mix',
      'Content-Type: multipart/alternative; boundary="alt"',
      '',
      '--alt',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      '纯文本正文',
      '--alt',
      'Content-Type: text/html; charset=UTF-8',
      '',
      '<p>HTML <b>正文</b></p>',
      '--alt--',
      '--mix',
      'Content-Type: application/octet-stream; name="report.pdf"',
      'Content-Disposition: attachment; filename="=?UTF-8?B?5oql5ZGKLnBkZg==?="',
      'Content-Transfer-Encoding: base64',
      '',
      'JVBERi0xLjQK',
      '--mix--',
      '',
    ].join('\r\n')
    const mail = parseEml(encoder.encode(raw))
    expect(mail.text).toBe('纯文本正文')
    expect(mail.html).toBe('<p>HTML <b>正文</b></p>')
    expect(mail.attachments).toHaveLength(1)
    expect(mail.attachments[0]?.filename).toBe('报告.pdf')
    expect(decoder.decode(mail.attachments[0]?.data)).toBe('%PDF-1.4\n')
  })

  it('缺字段/空体不抛异常', () => {
    const mail = parseEml(encoder.encode('Subject: only headers\r\n\r\n'))
    expect(mail.subject).toBe('only headers')
    expect(mail.text).toBe('')
    expect(mail.html).toBeNull()
  })
})
