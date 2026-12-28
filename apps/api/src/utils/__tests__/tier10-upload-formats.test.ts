import { describe, expect, it } from 'vitest'
import { ALLOWED_EXTENSIONS, getCanonicalMime, validateUploadHead } from '../file-type-validator'

const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00])

const cases: Array<[string, Buffer]> = [
  ['pages', zip],
  ['numbers', zip],
  ['key', zip],
  ['xps', zip],
  ['oxps', zip],
  ['ofd', zip],
  ['7z', Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c, 0x00, 0x04])],
  ['rar', Buffer.from([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00])],
  ['cab', Buffer.from('MSCF\0\0\0\0', 'latin1')],
  ['xz', Buffer.from([0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00, 0x00])],
  ['bz2', Buffer.from('BZh91AY&SY', 'latin1')],
  ['zst', Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0x00])],
  ['cpio', Buffer.from('07070100000000', 'latin1')],
  ['deb', Buffer.from('!<arch>\ndebian-binary', 'latin1')],
  ['rpm', Buffer.from([0xed, 0xab, 0xee, 0xdb, 0x03, 0x00])],
  ['wpd', Buffer.from([0xff, 0x57, 0x50, 0x43, 0x0e])],
  ['chm', Buffer.from('ITSF\0\0\0\0', 'latin1')],
  ['djvu', Buffer.from('AT&TFORM\0\0\0\0', 'latin1')],
  ['hwp', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00])],
  ['mid', Buffer.from('MThd\0\0\0\x06', 'latin1')],
  ['rmi', Buffer.from('RIFF\0\0\0\0RMID', 'latin1')],
  ['ics', Buffer.from('BEGIN:VCALENDAR\r\nEND:VCALENDAR', 'utf8')],
  ['torrent', Buffer.from('d8:announce4:infod4:name4:testee', 'latin1')],
  ['tif', Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00])],
  ['psd', Buffer.from('8BPS\0\x01\0\0', 'latin1')],
  ['heic', Buffer.from('\0\0\0\x18ftypheic\0\0\0\0', 'latin1')],
  ['jp2', Buffer.from([0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a])],
  ['jxl', Buffer.from([0xff, 0x0a, 0x00, 0x00])],
  ['exr', Buffer.from([0x76, 0x2f, 0x31, 0x01, 0x02, 0x00, 0x00, 0x00])],
  ['sqlite', Buffer.from('SQLite format 3\0', 'latin1')],
  ['parquet', Buffer.from('PAR1\0\0\0\0', 'latin1')],
  ['avro', Buffer.from([0x4f, 0x62, 0x6a, 0x01, 0x02])],
  ['orc', Buffer.from('ORC\x00', 'latin1')],
  ['ttc', Buffer.from('ttcf\0\x01\0\0', 'latin1')],
  ['eot', Buffer.alloc(36, 0)],
  ['amr', Buffer.from('#!AMR\n\0\0', 'latin1')],
  ['wv', Buffer.from('wvpk\0\0\0\0', 'latin1')],
  ['mpc', Buffer.from('MPCK\0\0\0\0', 'latin1')],
  ['tta', Buffer.from('TTA1\0\0\0\0', 'latin1')],
  ['qoa', Buffer.from('qoaf\0\0\0\0', 'latin1')],
  ['dsf', Buffer.from('DSD \0\0\0\0', 'latin1')],
  ['dff', Buffer.from('FRM8\0\0\0\0', 'latin1')],
  ['gsm', Buffer.alloc(33, 0x01)],
  ['mka', Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00])],
  [
    'wma',
    Buffer.from([
      0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11, 0xa6, 0xd9, 0x00, 0xaa, 0x00, 0x62, 0xce,
      0x6c,
    ]),
  ],
  ['ape', Buffer.from('MAC \0\0\0\0', 'latin1')],
]

cases.find(([ext]) => ext === 'eot')![1][34] = 0x4c
cases.find(([ext]) => ext === 'eot')![1][35] = 0x50

describe('第十档新格式上传准入', () => {
  it.each(cases)('.%s 合法文件头可通过且命中 canonical MIME', (ext, buf) => {
    expect(ALLOWED_EXTENSIONS).toContain(ext)
    expect(getCanonicalMime(ext)).toBeTruthy()
    const result = validateUploadHead(buf, `sample.${ext}`, getCanonicalMime(ext) ?? '')
    expect(result).toMatchObject({ ok: true, extension: ext })
  })

  it.each(cases.filter(([ext]) => ext !== 'ics' && ext !== 'gsm'))(
    '.%s 伪装内容会被魔数校验拒绝',
    (ext) => {
      const result = validateUploadHead(
        Buffer.from('plain text pretending to be binary', 'utf8'),
        `fake.${ext}`,
        '',
      )
      expect(result.ok).toBe(false)
    },
  )

  it('GSM 裸流无文件头，过短内容会拒绝', () => {
    const result = validateUploadHead(Buffer.from('too short', 'utf8'), 'fake.gsm', '')
    expect(result.ok).toBe(false)
  })

  it('错误声明的 MIME 会拒绝', () => {
    const result = validateUploadHead(zip, 'sample.wpd', 'text/plain')
    expect(result).toMatchObject({ ok: false })
  })
})
