// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { openArchive } from '@/lib/archive-reader'
import { buildExtractPlan, extractArchive } from '@/lib/archive-extract'
import { parseZipDirectory } from '@/lib/zip-crypto'

// 由 pyzipper 0.4.0（WinZip AES）+ 标准库 zipfile 校验过的真实夹具，密码均为 ihui123。
const AES128_FIXTURE =
  'UEsDBBQAAQBjAM1pnF0AAAAATQAAADQAAAAKAAsAc2VjcmV0LnR4dAGZBwACAEFFAQgA9X4xWaXWwV7/+kbU3IWi84IgDcQxG+0iS0hz1BODo11q64ZS4JhfZB8FmpHHTQBx46RQGVhLoUJ1u7fyT6QQsiaR7H6q+1YcTNTaUORQSwMEFAABAGMAzWmcXQAAAAA5AAAAKAAAAA0ACwBkb2NzL25vdGVzLm1kAZkHAAIAQUUBCADMaSrys45FVRN763d0jDyb/N8C+5G8Okb+4Hw/C8IdRXQtu/n/qPQnRRrtBmdAMJBXz2bbz/5wD39QSwECFAAUAAEAYwDNaZxdAAAAAE0AAAA0AAAACgALAAAAAAAAAAAAgAEAAAAAc2VjcmV0LnR4dAGZBwACAEFFAQgAUEsBAhQAFAABAGMAzWmcXQAAAAA5AAAAKAAAAA0ACwAAAAAAAAAAAIABgAAAAGRvY3Mvbm90ZXMubWQBmQcAAgBBRQEIAFBLBQYAAAAAAgACAIkAAADvAAAAAAA='

const AES192_FIXTURE =
  'UEsDBBQAAQBjAM1pnF0AAAAAUQAAADQAAAAKAAsAc2VjcmV0LnR4dAGZBwACAEFFAggAXEifYn4JbZxmeomdl5mZQCucSw1HfOk2MKyVnBc5EKUbbPg6OzoyxcXARpcVzNsZyc/J6v12D0z3OTA4oMYYEKjCv2ubuQA5zgNyYbnWuZJyUEsDBBQAAQBjAM1pnF0AAAAAPQAAACgAAAANAAsAZG9jcy9ub3Rlcy5tZAGZBwACAEFFAggAS5KXb1yesObAw7p0R0rNZBFeRkeuroAcYd33qiORQvGdRdOv9EvgKink6l83WEESlWst1yRvMLNk5+kUulBLAQIUABQAAQBjAM1pnF0AAAAAUQAAADQAAAAKAAsAAAAAAAAAAACAAQAAAABzZWNyZXQudHh0AZkHAAIAQUUCCABQSwECFAAUAAEAYwDNaZxdAAAAAD0AAAAoAAAADQALAAAAAAAAAAAAgAGEAAAAZG9jcy9ub3Rlcy5tZAGZBwACAEFFAggAUEsFBgAAAAACAAIAiQAAAPcAAAAAAA=='

const AES256_FIXTURE =
  'UEsDBBQAAQBjAM1pnF0AAAAAVQAAADQAAAAKAAsAc2VjcmV0LnR4dAGZBwACAEFFAwgAjbx9QgcHmdVk3RQucDlhAy5L0W4pbtcaK4QJA6ZSzsJUggmEdWaKO50TkhBrj0tFF97VtC9c0djxIGws3XUD+g9yo1lAX4rev3YCX19kNJlgt+OjH1BLAwQUAAEAYwDNaZxdAAAAAEEAAAAoAAAADQALAGRvY3Mvbm90ZXMubWQBmQcAAgBBRQMIABo5SY8GJIkJXhyAMoFL6zEsFHt8cTl1s5eWX1N04eCik7lOltoDywBRFDRPGH3jWUY8Ktlk26sepbV3FRFAYt2MUEsDBBQAAQBjAM1pnF0AAAAAHgAAAAAAAAAJAAsAZW1wdHkudHh0AZkHAAIAQUUDCADS/9sHIRpJk99Ij+br229h1Dn1u7snlQ7XhucZGZZQSwECFAAUAAEAYwDNaZxdAAAAAFUAAAA0AAAACgALAAAAAAAAAAAAgAEAAAAAc2VjcmV0LnR4dAGZBwACAEFFAwgAUEsBAhQAFAABAGMAzWmcXQAAAABBAAAAKAAAAA0ACwAAAAAAAAAAAIABiAAAAGRvY3Mvbm90ZXMubWQBmQcAAgBBRQMIAFBLAQIUABQAAQBjAM1pnF0AAAAAHgAAAAAAAAAJAAsAAAAAAAAAAACAAf8AAABlbXB0eS50eHQBmQcAAgBBRQMIAFBLBQYAAAAAAwADAMsAAABPAQAAAAA='

const ZIPC_FIXTURE =
  'UEsDBBQAAQgIAAAAgle63U7URQAAADQAAAAKAAAAc2VjcmV0LnR4dAzUyIcZavY0nvAWH1MMcy0t3z27GcWVVKfaWw0ENBK2V7YjQsqK0CATL5byNHsgqAaU0syYhYsxQXy7ZPicpwgUhJoWcVBLAwQUAAEICAAAAIJXsEKShzEAAAAoAAAADQAAAGRvY3Mvbm90ZXMubWQM1MiHGWr2NJ7wFkzeptHYbfUkhldH+QqqoGUA9dV/zgX+y8Y7s9gTUlQfmHTplSTUUEsBAhQAFAABCAgAAACCV7rdTtRFAAAANAAAAAoAAAAAAAAAAAAAAAAAAAAAAHNlY3JldC50eHRQSwECFAAUAAEICAAAAIJXsEKShzEAAAAoAAAADQAAAAAAAAAAAAAAAABtAAAAZG9jcy9ub3Rlcy5tZFBLBQYAAAAAAgACAHMAAADJAAAAAAA='

const SECRET = '智汇AI 加密压缩包预览测试\n密码 ihui123\n'
const NOTES = '# 加密笔记\n\n- 第一条\n- 第二条\n'

function fromBase64(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, 'base64'))
}

const decoder = new TextDecoder()

describe('加密 ZIP 密码解锁（ZipCrypto + WinZip AES）', () => {
  for (const strength of [128, 192, 256] as const) {
    const fixture =
      strength === 128 ? AES128_FIXTURE : strength === 192 ? AES192_FIXTURE : AES256_FIXTURE
    it(`AES-${strength} 正确密码可预览单条目且错误密码被拒绝`, async () => {
      const bytes = fromBase64(fixture)
      const directory = parseZipDirectory(bytes)
      const strengthCode = ({ 128: 1, 192: 2, 256: 3 } as const)[strength]
      expect(
        directory.some((entry) => entry.encryption === 'aes' && entry.aesStrength === strengthCode),
      ).toBe(true)
      const listing = await openArchive('zip', bytes, `aes-${strength}.zip`)
      expect(listing.hasEncryptedEntries).toBe(true)
      expect(listing.entries.find((e) => e.path === 'secret.txt')?.encrypted).toBe(true)
      const plain = await listing.read('secret.txt', 'ihui123')
      expect(decoder.decode(plain)).toBe(SECRET)
      const notes = await listing.read('docs/notes.md', 'ihui123')
      expect(decoder.decode(notes)).toBe(NOTES)
      await expect(listing.read('secret.txt', 'wrong-password')).rejects.toThrow(/密码错误/)
      await expect(listing.read('secret.txt')).rejects.toThrow(/请输入密码/)
      if (strength === 256)
        expect(decoder.decode(await listing.read('empty.txt', 'ihui123'))).toBe('')
    })
  }

  it('ZipCrypto 正确密码可解密单条目且错误密码被拒绝', async () => {
    const bytes = fromBase64(ZIPC_FIXTURE)
    const directory = parseZipDirectory(bytes)
    expect(directory.every((entry) => entry.encryption === 'zipcrypto')).toBe(true)
    const listing = await openArchive('zip', bytes, 'zipcrypto.zip')
    expect(listing.hasEncryptedEntries).toBe(true)
    expect(decoder.decode(await listing.read('secret.txt', 'ihui123'))).toBe(SECRET)
    expect(decoder.decode(await listing.read('docs/notes.md', 'ihui123'))).toBe(NOTES)
    await expect(listing.read('secret.txt', 'wrong-password')).rejects.toThrow(/密码错误/)
  })

  it('加密 ZIP 解压全部透传密码：无密码拒绝、正确密码全部落出', async () => {
    const bytes = fromBase64(AES256_FIXTURE)
    const listing = await openArchive('zip', bytes, 'secret-bundle.zip')
    const source = { bytes, name: 'secret-bundle.zip', kind: 'zip' as const, listing }
    const plan = buildExtractPlan(listing, 'secret-bundle.zip')
    const written = new Map<string, string>()
    const writeFile = async (target: string, data: Uint8Array) => {
      written.set(target, decoder.decode(data))
    }
    await expect(extractArchive(source, { plan, writeFile })).rejects.toThrow(/密码/)
    written.clear()
    const result = await extractArchive(source, { plan, writeFile, password: 'ihui123' })
    expect(result.written).toBe(3)
    const files = Array.from(written.entries())
    expect(files.find(([path]) => path.endsWith('secret.txt'))?.[1]).toBe(SECRET)
    expect(files.find(([path]) => path.endsWith('notes.md'))?.[1]).toBe(NOTES)
    expect(files.find(([path]) => path.endsWith('empty.txt'))?.[1]).toBe('')
  })
})
