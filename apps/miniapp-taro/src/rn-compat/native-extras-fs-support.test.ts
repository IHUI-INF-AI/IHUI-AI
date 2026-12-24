// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * XUI-054:小程序端没有原生文件系统。旧垫片缺 `FileMode` / `UploadType` / `cacheDirectory` /
 * `createDownloadResumable` / `getContentUriAsync` / `File.open` / `File.createUploadTask`,
 * 调用方拿到 `undefined` 后把失败点推到很远的地方;二进制 write 还会"写空串假装成功"。
 *
 * 新口径:不支持的 API **显式** not-supported —— 抛 `NotSupportedError`(`code=ERR_NOT_SUPPORTED`)
 * 或显式 `null` 常量,调用方能当场判;绝不允许静默返回空值/默认值。
 * 2026-12-24 补:`UploadType` 与 `File.createUploadTask` 改由 Taro.uploadFile 真实承载 multipart 上传,
 * 不再是 not-supported;二进制 `File.write(Uint8Array)` 走宿主 `FileSystemManager.writeFileSync` 落真实文件,
 * 无宿主文件系统时保留在内存(可读 base64/size)并告警一次;`File.open(FileMode)` 以内存缓冲句柄承接
 * 偏移写入/续写并在 close/flush 落到同一宿主文件或内存;下载续传/内容 URI 仍显式抛错。
 */
import { describe, expect, it, vi } from 'vitest'

vi.mock('@tarojs/taro', () => ({
  default: {
    env: { USER_DATA_PATH: 'https://usr' },
    getStorageSync: vi.fn(() => ''),
    setStorageSync: vi.fn(),
    removeStorageSync: vi.fn(),
  },
}))

import * as fs from './native-extras'

function thrown(fn: () => unknown): unknown {
  try {
    fn()
  } catch (e) {
    return e
  }
  return undefined
}

describe('XUI-054 小程序 FS 能力显式 not-supported', () => {
  it('能力探测出口为 false,目录常量是显式 null(不是空串)', () => {
    expect(fs.fileSystemSupport?.supported).toBe(false)
    expect(fs.cacheDirectory).toBeNull()
    expect(fs.documentDirectory).toBeNull()
    expect(fs.NOT_SUPPORTED_CODE).toBe('ERR_NOT_SUPPORTED')
  })

  it('createDownloadResumable 与 legacy 目录/复制/删除成员均显式 not-supported', async () => {
    const err = thrown(() => fs.createDownloadResumable())
    expect(err).toBeInstanceOf(fs.NotSupportedError)
    expect((err as fs.NotSupportedError).code).toBe('ERR_NOT_SUPPORTED')
    for (const call of [() => fs.makeDirectoryAsync(), () => fs.copyAsync(), () => fs.deleteAsync()]) {
      await expect(call()).rejects.toMatchObject({ code: fs.NOT_SUPPORTED_CODE })
    }
  })

  it('设备内存/浏览器结果枚举补齐成员,内存读不到不伪造数值', async () => {
    expect(fs.totalMemory).toBeUndefined()
    await expect(fs.getMaxMemoryAsync()).resolves.toBe(0)
    expect(fs.WebBrowserResultType.OPENED).toBe('opened')
    expect(fs.WebBrowserResultType.CANCEL).toBe('cancel')
  })

  it('getContentUriAsync 以同一错误码 reject', async () => {
    const err = await fs.getContentUriAsync().then(
      () => undefined,
      (e: unknown) => e,
    )
    expect(err).toBeInstanceOf(fs.NotSupportedError)
    expect((err as fs.NotSupportedError).code).toBe('ERR_NOT_SUPPORTED')
  })

  it('目录常量跟随宿主 USER_DATA_PATH', () => {
    expect(fs.Paths.document).toBe('https://usr')
    expect(fs.Paths.cache).toBe('https://usr/cache')
  })

  it('无宿主文件系统时二进制写入保留在内存,可读回 base64/size,不写空值', async () => {
    const file = new fs.File('https://usr/cache', 'tts-memory.mp3')
    const bytes = new Uint8Array([1, 2, 3, 4])
    expect(thrown(() => file.write(bytes))).toBeUndefined()
    expect(file.exists).toBe(true)
    expect(file.size).toBe(4)
    expect(await file.base64()).toBe('AQIDBA==')
    file.delete()
    expect(file.exists).toBe(false)
  })

  it('宿主有 FileSystemManager 时二进制写入真实文件并透传 base64', async () => {
    const writeFileSync = vi.fn()
    const mkdirSync = vi.fn()
    const unlinkSync = vi.fn()
    const accessSync = vi.fn()
    const taro = (await import('@tarojs/taro')).default as unknown as {
      getFileSystemManager?: unknown
    }
    const original = taro.getFileSystemManager
    taro.getFileSystemManager = () => ({
      writeFileSync,
      readFileSync: vi.fn(() => ''),
      mkdirSync,
      unlinkSync,
      accessSync,
    })
    try {
      const file = new fs.File('https://usr/cache', 'voice.mp3')
      file.write(new Uint8Array([1, 2, 3, 4]))
      expect(mkdirSync).toHaveBeenCalledWith('https://usr/cache', true)
      expect(writeFileSync).toHaveBeenCalledWith('https://usr/cache/voice.mp3', 'AQIDBA==', 'base64')
      expect(file.exists).toBe(true)
      expect(file.size).toBe(4)
      expect(await file.base64()).toBe('AQIDBA==')
      accessSync.mockImplementation(() => undefined)
      file.delete()
      expect(unlinkSync).toHaveBeenCalledWith('https://usr/cache/voice.mp3')
    } finally {
      if (original === undefined) delete taro.getFileSystemManager
      else taro.getFileSystemManager = original
    }
  })

  it('FileMode 提供位标记常量;UploadType 提供真实 multipart 常量', () => {
    expect(fs.FileMode.Read).toBe(0x1)
    expect(fs.FileMode.Write).toBe(0x2)
    expect(fs.FileMode.ReadWrite).toBe(0x3)
    expect(fs.FileMode.Truncate).toBe(0x4)
    expect(fs.FileMode.Append).toBe(0x8)
    expect(fs.UploadType.MULTIPART).toBe('multipart')
    expect(fs.UploadType.BINARY_CONTENT).toBe('binary_content')
  })

  it('File.open 按偏移写入,close 落盘后 base64/size 一致', async () => {
    const file = new fs.File('https://usr/cache', 'ranged.bin')
    const handle = file.open(fs.FileMode.Truncate)
    handle.writeBytes(new Uint8Array([1, 2, 3, 4]))
    expect(handle.size).toBe(4)
    handle.offset = 4
    handle.writeBytes(new Uint8Array([5, 6]))
    expect(handle.size).toBe(6)
    handle.close()
    expect(file.size).toBe(6)
    expect(await file.base64()).toBe('AQIDBAUG')
    expect(() => handle.writeBytes(new Uint8Array([7]))).toThrow('文件句柄已关闭')
  })

  it('File.open(ReadWrite) 读回已写内容续写,Append 从尾部追加,只读不写回', async () => {
    const file = new fs.File('https://usr/cache', 'resume.bin')
    file.write(new Uint8Array([1, 2, 3]))
    const resume = file.open(fs.FileMode.ReadWrite)
    expect(resume.size).toBe(3)
    resume.offset = 1
    resume.writeBytes(new Uint8Array([9]))
    resume.close()
    expect(await file.base64()).toBe('AQkD')

    const append = file.open(fs.FileMode.Append)
    expect(append.offset).toBe(3)
    append.writeBytes(new Uint8Array([4]))
    append.close()
    expect(await file.base64()).toBe('AQkDBA==')

    const readOnly = file.open(fs.FileMode.Read)
    expect(readOnly.readBytes(2)).toEqual(new Uint8Array([1, 9]))
    readOnly.offset = 0
    readOnly.writeBytes(new Uint8Array([8]))
    readOnly.close()
    expect(await file.base64()).toBe('AQkDBA==')
  })

  it('createUploadTask 用 Taro.uploadFile 承载 multipart 并透传进度/鉴权头', async () => {
    const progress = vi.fn()
    const uploadFile = vi.fn((opts: Record<string, unknown>) => {
      const success = opts.success as (res: unknown) => void
      const task = {
        onProgressUpdate: (cb: (p: { totalBytesSent: number; totalBytesExpectedToSend: number }) => void) => {
          cb({ totalBytesSent: 50, totalBytesExpectedToSend: 100 })
        },
        abort: vi.fn(),
      }
      Promise.resolve().then(() =>
        success({ statusCode: 201, data: JSON.stringify({ code: 0, data: { file: { path: 'a/b.png' } } }) }),
      )
      return task
    })
    const taro = (await import('@tarojs/taro')).default as unknown as { uploadFile?: unknown }
    const original = taro.uploadFile
    taro.uploadFile = uploadFile
    try {
      const file = new fs.File('wxfile://tmp/avatar.jpg')
      const task = file.createUploadTask('https://api.example/upload', {
        uploadType: fs.UploadType.MULTIPART,
        fieldName: 'file',
        headers: { Authorization: 'Bearer t' },
        onProgress: progress,
      })
      const res = await task.uploadAsync()
      expect(res.status).toBe(201)
      expect(res.body).toContain('a/b.png')
      expect(progress).toHaveBeenCalledWith({ bytesSent: 50, totalBytes: 100 })
      expect(uploadFile).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://api.example/upload',
          filePath: 'wxfile://tmp/avatar.jpg',
          name: 'file',
          header: { Authorization: 'Bearer t' },
        }),
      )
    } finally {
      if (original === undefined) delete taro.uploadFile
      else taro.uploadFile = original
    }
  })

  it('createUploadTask 对非 POST/非 multipart 显式 not-supported', async () => {
    const file = new fs.File('wxfile://tmp/a.jpg')
    const bad = file.createUploadTask('https://api.example/upload', {
      httpMethod: 'PUT',
    })
    await expect(bad.uploadAsync()).rejects.toMatchObject({ code: 'ERR_NOT_SUPPORTED' })
    const binary = file.createUploadTask('https://api.example/upload', {
      uploadType: fs.UploadType.BINARY_CONTENT,
    })
    await expect(binary.uploadAsync()).rejects.toMatchObject({ code: 'ERR_NOT_SUPPORTED' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
