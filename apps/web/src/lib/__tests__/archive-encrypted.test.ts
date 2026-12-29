// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { parseSevenZipSltOutput } from '../archive-7z-wasm'
import { openArchive } from '../archive-reader'
import { readArchiveEntry } from '../archive-extract'
import { sevenZipHeaderEncrypted } from '../sevenzip-reader'

// 夹具由 py7zr 1.1.5 生成：均使用压缩头(0x17)；加密资料.7z 同时加密目录头，加密数据.7z 仅加密条目数据。
const ENCRYPTED_HEADER_7Z =
  'N3q8ryccAATOcM+2MAEAAAAAAAArAAAAAAAAADHa+iq3lDCLznzQQVHhHWCq4g+xCFNMhKxrz1yDFdzupk8aVlwjCOdfl0ozTGNVecX6FvLeCOmSUouinjo6gSHuPL2/XAavuAMaZchQpSIfNsfFQM7bADLVPGS+Pf4M8SeuO96o26I88hWboxCgarqhQkyMfQI2vbfBvTWaALNj+zwaCiZ7QmfSAWczcouCd7sWVvku8r3EfzuP3y0kyaL2pc7Zyl7gRdw9lTim44hQcWnLhvdQYVDR0IaHwWTedbcx2ZdMAmOUXlCRZOSKlWDp8jGChfKl7c8dF1E8tkwCvHweO/5hz+O9A/7bZR65XekiYvG7+lsYYdj5xv7a+Lrzxq7uwCaONBzpp7+Bbm/4BbToxTsF2AnwnDnOXYL/jAr8GtEQNk8M2IJ9BUx4vC2jSZ08FwaAkAEJgKAABwsBAAEkBvEHARJTDzeJrB1E6It9KYw+NbzuW3UMgJ8AAA=='
const NORMAL_7Z =
  'N3q8ryccAASNB6hDBAEAAAAAAAAXAAAAAAAAANOX83jgAH8AeV0AdC/PLmTN6jpxduiRdLFgSW8qBsadDWICEPIyLAEdwT99hPaJGAiINyQ8GxfbQdSHSKS++3nYfdCSRNYbE6G2n6TjkzKu5dsmdHTviSMWboE+3xHshL9tIyYNIZnr4aj4KAU15+6BoiZs2ieXlMk7IA7dPKmWO/vmAADgAIYAe10AAIEzB64P1S+tHVZsJwHg7tNLQfSvWRZltssC0kA1Ajf/0dr7X7JkYrjHYsXz7iN+Dxl1ZImmjM0rM6Wgosl7WxLRxNAb7wbNOwONX+t072OcQ2JFsxInVCE58zIVDPus+dbWG2B7qV/8xzmqyxjp2FQZiUTSiWqAAAAAABcGgIEBCYCDAAcLAQABISEBGAyAhwAA'

function base64Bytes(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64'))
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes)
}

describe('加密 7z / RAR 的 WASM 目录解析与密码透传', () => {
  it('解析 7zz l -slt 输出：目录、加密标记、大小与总字节数', () => {
    const output = `7-Zip (z) 24.09 (LE) : Copyright (c) 1999-2024 Igor Pavlov
Scanning the drive for archives:
1 file, 379 bytes (1 KiB)

Listing archive: /in.7z

--
Path = /in.7z
Type = 7z
Physical Size = 379
Method = LZMA2:24 7zAES
Blocks = 1

----------
Path = 说明.txt
Size = 73
Packed Size = 144
Folder = -
Attributes = A -rw-------
Encrypted = +
Method = LZMA2:24 7zAES:19

Path = docs
Size = 0
Folder = +
Attributes = D drwx------

Path = docs/notes.md
Size = 55
Packed Size = 55
Folder = -
Attributes = A -rw-------
Encrypted = -
`
    const parsed = parseSevenZipSltOutput(output, '加密资料.7z')
    expect(parsed.entries).toEqual([
      { path: '说明.txt', size: 73, dir: false, encrypted: true },
      { path: 'docs', size: 0, dir: true },
      { path: 'docs/notes.md', size: 55, dir: false },
    ])
    expect(parsed.totalBytes).toBe(128)
    expect(parsed.hasEncryptedEntries).toBe(true)
    expect(parsed.note).toContain('含 1 个加密条目')
  })

  it('HFS/APFS 文件带 Alternate Stream = - 时不过滤，仅跳过真正的附加流 +', () => {
    const output = `7-Zip (z) 24.09 (LE)
--
Path = /in/test.dmg
Type = Dmg

----------
Path = Stats/Stats.app/Contents/Info.plist
Size = 1024
Folder = -
Alternate Stream = -

Path = Stats/Stats.app/Contents/Info.plist:com.apple.provenance
Size = 11
Folder = -
Alternate Stream = +
`
    const parsed = parseSevenZipSltOutput(output, 'Stats.dmg')
    expect(parsed.entries).toEqual([
      { path: 'Stats/Stats.app/Contents/Info.plist', size: 1024, dir: false },
    ])
    expect(parsed.note).toContain('DMG 磁盘映像')
  })

  it('识别加密目录头(0x17 + 7zAES)，未加密压缩头不误报', () => {
    const encrypted = base64Bytes(ENCRYPTED_HEADER_7Z)
    const normal = base64Bytes(NORMAL_7Z)
    expect(sevenZipHeaderEncrypted(encrypted)).toBe(true)
    expect(sevenZipHeaderEncrypted(normal)).toBe(false)
  })

  it('加密目录头的 7z 未输密码时返回待解锁目录，不当作损坏文件', async () => {
    const listing = await openArchive('7z', base64Bytes(ENCRYPTED_HEADER_7Z), '加密资料.7z')
    expect(listing.needsPassword).toBe(true)
    expect(listing.hasEncryptedEntries).toBe(true)
    expect(listing.entries).toEqual([])
    expect(listing.note ?? '').toContain('已加密')
    await expect(listing.read('说明.txt')).rejects.toThrow(/密码/)
  })

  it('WASM 兜底解码器收到密码并返回解密条目', async () => {
    const bytes = base64Bytes(ENCRYPTED_HEADER_7Z)
    const listing = await openArchive('7z', bytes, '加密资料.7z')
    const received: Array<string | undefined> = []
    const source = {
      bytes,
      name: '加密资料.7z',
      kind: '7z' as const,
      listing,
    }
    const data = await readArchiveEntry(
      source,
      '说明.txt',
      async (_bytes, _name, password) => {
        received.push(password)
        return new Map([['说明.txt', new TextEncoder().encode('解密成功')]])
      },
      'ihui123',
    )
    expect(received).toEqual(['ihui123'])
    expect(decodeUtf8(data)).toBe('解密成功')
  })
})
