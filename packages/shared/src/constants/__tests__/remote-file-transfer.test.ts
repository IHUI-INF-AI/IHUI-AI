import { describe, expect, it } from 'vitest'
import {
  REMOTE_FILE_CHUNK_BYTES,
  REMOTE_FILE_MAX_BYTES,
  isRemoteFileSizeAllowed,
  sanitizeRemoteFileName,
} from '../remote-file-transfer'

describe('remote-file-transfer 共享边界', () => {
  it('文件大小限制为 1 字节至 200MB，分块固定 64KB', () => {
    expect(REMOTE_FILE_CHUNK_BYTES).toBe(64 * 1024)
    expect(REMOTE_FILE_MAX_BYTES).toBe(200 * 1024 * 1024)
    expect(isRemoteFileSizeAllowed(0)).toBe(false)
    expect(isRemoteFileSizeAllowed(-1)).toBe(false)
    expect(isRemoteFileSizeAllowed(1)).toBe(true)
    expect(isRemoteFileSizeAllowed(REMOTE_FILE_MAX_BYTES)).toBe(true)
    expect(isRemoteFileSizeAllowed(REMOTE_FILE_MAX_BYTES + 1)).toBe(false)
    expect(isRemoteFileSizeAllowed(Number.NaN)).toBe(false)
  })

  it('文件名去路径分隔符与非法字符，空值回落兜底并截断', () => {
    expect(sanitizeRemoteFileName('report.pdf')).toBe('report.pdf')
    expect(sanitizeRemoteFileName('..\\..\\evil?.txt')).toBe('evil.txt')
    expect(sanitizeRemoteFileName('/tmp/a:b*c.txt')).toBe('abc.txt')
    expect(sanitizeRemoteFileName('')).toBe('upload.bin')
    expect(sanitizeRemoteFileName('...')).toBe('upload.bin')
    expect(sanitizeRemoteFileName(null, 'file.bin')).toBe('file.bin')
    expect(sanitizeRemoteFileName(`${'x'.repeat(300)}.txt`)).toHaveLength(180)
  })
})
