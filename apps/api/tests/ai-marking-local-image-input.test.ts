import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  inlineLocalUploadImages,
  MarkingImageInputError,
} from '../src/utils/ai-marking-image-input.js'
import { publicUploadPathForUrl } from '../src/utils/upload-paths.js'

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02])

describe('AI 批改本地上传图片直读', () => {
  let root = ''
  let publicDir = ''

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'ihui-marking-upload-'))
    publicDir = join(root, 'public')
    mkdirSync(publicDir, { recursive: true })
    writeFileSync(join(publicDir, 'homework.png'), PNG_BYTES)
    vi.stubEnv('UPLOAD_DIR', root)
  })

  afterAll(() => {
    vi.unstubAllEnvs()
    rmSync(root, { recursive: true, force: true })
  })

  it('把站内 CDN 绝对 URL 与相对 /uploads 路径都还原到 uploads/public', () => {
    expect(publicUploadPathForUrl('https://file.aizhs.top/uploads/homework.png')).toBe(
      join(publicDir, 'homework.png'),
    )
    expect(publicUploadPathForUrl('/uploads/homework.png')).toBe(join(publicDir, 'homework.png'))
    expect(publicUploadPathForUrl('https://file.aizhs.top/uploads/../private/x.png')).toBeNull()
    expect(publicUploadPathForUrl('https://example.com/other/homework.png')).toBeNull()
  })

  it('站内上传 URL 由服务端直读成本地 data URI,外部 URL/data URI 原样透传', async () => {
    const out = await inlineLocalUploadImages([
      'https://file.aizhs.top/uploads/homework.png',
      '/uploads/homework.png',
      'https://example.com/a.png',
      'data:image/png;base64,AAAA',
    ])
    const expected = `data:image/png;base64,${PNG_BYTES.toString('base64')}`
    expect(out).toEqual([
      expected,
      expected,
      'https://example.com/a.png',
      'data:image/png;base64,AAAA',
    ])
  })

  it('本地文件不存在时保留原 URL,交给原有链路处理', async () => {
    const src = 'https://file.aizhs.top/uploads/missing.png'
    await expect(inlineLocalUploadImages([src])).resolves.toEqual([src])
  })

  it('超过单图 10MB 上限时给出明确错误', async () => {
    writeFileSync(join(publicDir, 'too-big.png'), Buffer.alloc(10 * 1024 * 1024 + 1))
    await expect(
      inlineLocalUploadImages(['https://file.aizhs.top/uploads/too-big.png']),
    ).rejects.toBeInstanceOf(MarkingImageInputError)
  })
})
