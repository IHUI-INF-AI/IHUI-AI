// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * multipart-download 的判据。
 *
 * 取材纪律与 ranged-download.test.ts 同源:传输层与文件层都是注入替身,本模块要证明的是
 * "清单校验 / 偏移拼接 / 逐份对账 / 取消"这套调度,而不是 XHR 或 FileChannel 本身。
 * 替身刻意保留两条真实约束:
 *   1. `writeBytes` 按 `offset` 定位写(真实实现是 FileChannel.position()+write);
 *   2. 每份长度必须与清单声明一致,否则实现必须报错,而不是照写。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

const FILE_MOCK = vi.hoisted(() => {
  const registry = new Map<string, FakeFile>()

  class FakeHandle {
    offset: number | null = 0
    constructor(private readonly file: FakeFile) {}

    get size(): number | null {
      return this.file.buf.length
    }

    writeBytes(bytes: Uint8Array): void {
      const at = this.offset ?? 0
      this.file.ensure(at + bytes.byteLength)
      this.file.buf.set(bytes, at)
      this.offset = at + bytes.byteLength
    }

    close(): void {
      this.file.closed = true
    }
  }

  class FakeFile {
    buf = new Uint8Array(0)
    closed = false

    constructor(readonly uri: string) {
      // 与真实 File 一致:同一路径再次 new/File.open 拿到的是同一份磁盘文件,不是新空文件
      const existing = registry.get(uri)
      if (existing) {
        this.buf = existing.buf
        registry.set(uri, this)
      } else {
        registry.set(uri, this)
      }
    }

    ensure(size: number): void {
      if (size <= this.buf.length) return
      const next = new Uint8Array(size)
      next.set(this.buf)
      this.buf = next
    }

    open(mode?: string): FakeHandle {
      if (mode === 'wt') this.buf = new Uint8Array(0)
      return new FakeHandle(this)
    }
  }

  return { registry, FakeFile }
})

vi.mock('expo-file-system', () => ({
  File: FILE_MOCK.FakeFile,
  FileMode: {
    ReadWrite: 'rw',
    ReadOnly: 'r',
    WriteOnly: 'w',
    Append: 'wa',
    Truncate: 'wt',
  },
}))

import {
  downloadApkParts,
  MAX_PART_BYTES,
  MAX_TOTAL_BYTES,
  PARTS_MANIFEST_SCHEMA,
  parsePartsManifest,
  PartsUnavailableError,
  planPartLayout,
  type ManifestTransport,
  type PartTransport,
} from '../multipart-download'
import { DownloadCancellation, DownloadCancelledError } from '../ranged-download'

const VERSION = '9.9.9'
const BASE = 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-parts-test'
const MANIFEST_URL = `${BASE}/ihui-ai-parts.json`
const URI = 'file:///cache/ihui-ai-9.9.9.apk'

/** 两份故意不等长,证明"末份截断"与偏移累加都不是等长假设。 */
const SIZE_A = 64 * 1024
const SIZE_B = 13
const TOTAL = SIZE_A + SIZE_B
const NAME_A = `ihui-ai-${VERSION}-part-00.bin`
const NAME_B = `ihui-ai-${VERSION}-part-01.bin`

function manifestText(
  overrides: { version?: string; totalBytes?: number; parts?: unknown[] } = {},
): string {
  return JSON.stringify({
    schema: PARTS_MANIFEST_SCHEMA,
    version: overrides.version ?? VERSION,
    totalBytes: overrides.totalBytes ?? TOTAL,
    parts: overrides.parts ?? [
      { name: NAME_A, size: SIZE_A },
      { name: NAME_B, size: SIZE_B },
    ],
  })
}

/** 确定性字节图案:第 i 字节 = (i*31+7)&0xff,便于逐字节校验落盘位置。 */
function payload(total: number): Uint8Array {
  const out = new Uint8Array(total)
  for (let i = 0; i < total; i += 1) out[i] = (i * 31 + 7) & 0xff
  return out
}

const FULL = payload(TOTAL)

const manifestTransport: ManifestTransport = {
  async get(url, _timeout, cancellation) {
    if (cancellation.isCancelled) throw new DownloadCancelledError()
    expect(url).toBe(MANIFEST_URL)
    return manifestText()
  },
}

function makePartTransport(overrides: { short?: boolean } = {}): PartTransport {
  return {
    async get(url, _timeout, cancellation) {
      if (cancellation.isCancelled) throw new DownloadCancelledError()
      const index = [NAME_A, NAME_B].findIndex((name) => url === `${BASE}/${name}`)
      if (index < 0) throw new Error(`未知分片地址:${url}`)
      const start = index === 0 ? 0 : SIZE_A
      const size = index === 0 ? SIZE_A : SIZE_B
      const slice = FULL.slice(start, start + size)
      const body = slice.buffer.slice(
        slice.byteOffset,
        slice.byteOffset + slice.byteLength,
      ) as ArrayBuffer
      return {
        status: 200,
        // short:模拟"服务端给的文件比清单短" ⇒ 必须判死,不许把残包拼出来
        body: overrides.short ? body.slice(0, Math.max(1, body.byteLength - 1)) : body,
      }
    },
  }
}

beforeEach(() => {
  FILE_MOCK.registry.clear()
})

describe('parsePartsManifest:残缺/冒名清单一律判不可用', () => {
  it('合法清单 ⇒ 逐份尺寸与总量对上', () => {
    const m = parsePartsManifest(manifestText(), VERSION, 1)
    expect(m.totalBytes).toBe(TOTAL)
    expect(m.parts.map((p) => p.name)).toEqual([NAME_A, NAME_B])
    expect(m.parts.map((p) => p.size)).toEqual([SIZE_A, SIZE_B])
  })

  it('版本不符(旧包冒名)⇒ 抛 PartsUnavailableError', () => {
    expect(() => parsePartsManifest(manifestText({ version: '9.9.8' }), VERSION, 1)).toThrow(
      PartsUnavailableError,
    )
  })

  it('分片合计 ≠ totalBytes ⇒ 抛错(不拼半个包)', () => {
    expect(() => parsePartsManifest(manifestText({ totalBytes: TOTAL + 1 }), VERSION, 1)).toThrow(
      PartsUnavailableError,
    )
  })

  it('分片名越界(路径/陌生形态)⇒ 抛错', () => {
    const parts = [{ name: '../evil.bin', size: TOTAL }]
    expect(() => parsePartsManifest(manifestText({ parts }), VERSION, 1)).toThrow(
      PartsUnavailableError,
    )
  })

  it('schema 不是本协议 ⇒ 抛错,不猜旧格式', () => {
    const raw = JSON.stringify({
      version: VERSION,
      totalBytes: TOTAL,
      parts: [],
    })
    expect(() => parsePartsManifest(raw, VERSION, 1)).toThrow(PartsUnavailableError)
  })

  // XUI-071:分片腿是"整片 ArrayBuffer 驻留内存",清单体积必须有界;超界判不可用,退回单文件腿。
  it('单片体积越过内存上限 ⇒ 判不可用并给 ERR_PARTS_OVER_LIMIT', () => {
    const size = MAX_PART_BYTES + 1
    const parts = [{ name: NAME_A, size }]
    let caught: unknown
    try {
      parsePartsManifest(manifestText({ totalBytes: size, parts }), VERSION, 1)
    } catch (e) {
      caught = e
    }
    expect(caught).toBeInstanceOf(PartsUnavailableError)
    expect((caught as PartsUnavailableError).code).toBe('ERR_PARTS_OVER_LIMIT')
  })

  it('整包体积越过内存上限 ⇒ 判不可用(每片都在单片界内也不行)', () => {
    const parts = Array.from({ length: 5 }, (_, i) => ({
      name: `ihui-ai-${VERSION}-part-0${i}.bin`,
      size: MAX_PART_BYTES,
    }))
    expect(() =>
      parsePartsManifest(
        manifestText({ totalBytes: MAX_TOTAL_BYTES + MAX_PART_BYTES, parts }),
        VERSION,
        1,
      ),
    ).toThrow(/超过内存上限/)
  })

  it('边界:恰好等于单片上限仍可解析(上限不能写成下限)', () => {
    const parts = [{ name: NAME_A, size: MAX_PART_BYTES }]
    const m = parsePartsManifest(manifestText({ totalBytes: MAX_PART_BYTES, parts }), VERSION, 1)
    expect(m.parts[0]!.size).toBe(MAX_PART_BYTES)
  })
})

describe('planPartLayout', () => {
  it('按声明顺序累加偏移,末份不补齐', () => {
    const out = planPartLayout([
      { name: NAME_A, size: SIZE_A },
      { name: NAME_B, size: SIZE_B },
    ])
    expect(out.map((p) => p.start)).toEqual([0, SIZE_A])
    expect(out[1]!.start + out[1]!.size).toBe(TOTAL)
  })
})

describe('downloadApkParts', () => {
  it('全部到货 ⇒ 按偏移拼成整包,字节与清单总长一致', async () => {
    const result = await downloadApkParts({
      manifestUrl: MANIFEST_URL,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 2,
      manifestTransport,
      transport: makePartTransport(),
    })
    const file = FILE_MOCK.registry.get(URI)
    expect(file).toBeTruthy()
    expect(file?.buf.length).toBe(TOTAL)
    expect(Array.from(file!.buf)).toEqual(Array.from(FULL))
    expect(result.bytes).toBe(TOTAL)
    expect(result.connections).toBe(2)
  })

  it('并发上限受份数约束(2 份要 8 路 ⇒ 只开 2 条)', async () => {
    const result = await downloadApkParts({
      manifestUrl: MANIFEST_URL,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 8,
      manifestTransport,
      transport: makePartTransport(),
    })
    expect(result.connections).toBe(2)
  })

  it('某份长度与清单不符 ⇒ 抛错,不产出"看起来完整"的残包', async () => {
    await expect(
      downloadApkParts({
        manifestUrl: MANIFEST_URL,
        expectedVersion: VERSION,
        uri: URI,
        minTotalBytes: 1,
        concurrency: 1,
        manifestTransport,
        transport: makePartTransport({ short: true }),
      }),
    ).rejects.toThrow(/长度不符/)
  })

  it('取消 ⇒ DownloadCancelledError,不伪装成普通失败', async () => {
    const cancellation = new DownloadCancellation()
    const transport: PartTransport = {
      get: (_u, _t, c) =>
        new Promise((_resolve, reject) => {
          c.onCancel(() => reject(new DownloadCancelledError()))
        }),
    }
    const pending = downloadApkParts({
      manifestUrl: MANIFEST_URL,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      cancellation,
      manifestTransport,
      transport,
      stallTimeoutMs: 1000,
    })
    cancellation.cancel()
    await expect(pending).rejects.toBeInstanceOf(DownloadCancelledError)
  })

  it('清单不在允许域(含已弃用的 \u0067itee.com) ⇒ 直接判不可用(降级),不发任何请求', async () => {
    const legacyManifest = 'https://\u0067itee.com/example/repo/releases/download/tag/ihui-ai-parts.json'
    for (const manifestUrl of ['https://evil.test/ihui-ai-parts.json', legacyManifest]) {
      await expect(
        downloadApkParts({
          manifestUrl,
          expectedVersion: VERSION,
          uri: URI,
          manifestTransport,
          transport: makePartTransport(),
        }),
      ).rejects.toBeInstanceOf(PartsUnavailableError)
    }
  })
})

describe('混合加速:快腿原生前缀 + 远端分片源 后缀分片并发', () => {
  const H_SIZES = [1024, 1024, 1024, 13]
  const H_NAMES = H_SIZES.map((_, i) => `ihui-ai-${VERSION}-part-0${i}.bin`)
  const H_TOTAL = H_SIZES.reduce((a, b) => a + b, 0)
  const H_FULL = payload(H_TOTAL)
  const hManifestUrl = `${BASE}/ihui-ai-parts.json`
  const hManifestTransport: ManifestTransport = {
    async get(url) {
      expect(url).toBe(hManifestUrl)
      return JSON.stringify({
        schema: PARTS_MANIFEST_SCHEMA,
        version: VERSION,
        totalBytes: H_TOTAL,
        parts: H_NAMES.map((name, i) => ({ name, size: H_SIZES[i] })),
      })
    },
  }

  function hybridTransport(calls: string[]): PartTransport {
    return {
      async get(url, _timeout, _cancellation, onBytes) {
        calls.push(url)
        const index = H_NAMES.findIndex((name) => url === `${BASE}/${name}`)
        if (index < 0) throw new Error(`未知分片地址:${url}`)
        const start = H_SIZES.slice(0, index).reduce((a, b) => a + b, 0)
        const slice = H_FULL.slice(start, start + H_SIZES[index]!)
        const body = slice.buffer.slice(
          slice.byteOffset,
          slice.byteOffset + slice.byteLength,
        ) as ArrayBuffer
        onBytes(body.byteLength)
        return { status: 200, body }
      },
    }
  }

  it('快腿前缀与 远端分片源 后缀同时拉、按偏移拼成整包,字节逐字节一致', async () => {
    const urls: string[] = []
    const fastCalls: number[] = []
    const progress: Array<{
      downloadedBytes: number
      totalBytes: number
      connections: number
    }> = []
    const result = await downloadApkParts({
      manifestUrl: hManifestUrl,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 2,
      manifestTransport: hManifestTransport,
      transport: hybridTransport(urls),
      progressIntervalMs: 50,
      onProgress: (p) =>
        progress.push({
          downloadedBytes: p.downloadedBytes,
          totalBytes: p.totalBytes,
          connections: p.connections,
        }),
      hybrid: {
        suffixParts: 2,
        downloadFastPrefix: async (uri, bytes, onProgress) => {
          fastCalls.push(bytes)
          const file = FILE_MOCK.registry.get(uri) ?? new FILE_MOCK.FakeFile(uri)
          file.buf = H_FULL.slice(0, bytes)
          onProgress(bytes)
        },
      },
    })

    expect(fastCalls).toEqual([2048])
    // 只有后缀两片走 远端分片源,前缀两片绝不再重复拉
    expect(urls.slice().sort()).toEqual([`${BASE}/${H_NAMES[2]}`, `${BASE}/${H_NAMES[3]}`].sort())
    const file = FILE_MOCK.registry.get(URI)
    expect(Array.from(file!.buf)).toEqual(Array.from(H_FULL))
    expect(result.bytes).toBe(H_TOTAL)
    expect(result.connections).toBe(3)
    expect(progress[progress.length - 1]).toEqual({
      downloadedBytes: H_TOTAL,
      totalBytes: H_TOTAL,
      connections: 3,
    })
  })

  it('远端分片源 返回 405 反爬挑战页 ⇒ 不重试立即判失败,并撤掉仍在跑的快腿', async () => {
    let requests = 0
    let fastCancelled = false
    let fastStarted: (() => void) | null = null
    const started = new Promise<void>((resolve) => {
      fastStarted = resolve
    })
    const transport: PartTransport = {
      async get() {
        requests += 1
        return { status: 405, body: new ArrayBuffer(0) }
      },
    }
    const pending = downloadApkParts({
      manifestUrl: hManifestUrl,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 1,
      manifestTransport: hManifestTransport,
      transport,
      stallTimeoutMs: 1000,
      progressIntervalMs: 50,
      hybrid: {
        suffixParts: 2,
        downloadFastPrefix: async (_uri, _bytes, _onProgress, cancellation) => {
          fastStarted?.()
          await new Promise<void>((_resolve, reject) => {
            cancellation.onCancel(() => {
              fastCancelled = true
              reject(new DownloadCancelledError())
            })
          })
        },
      },
    })

    await started
    await expect(pending).rejects.toThrow(/返回 405/)
    expect(requests).toBe(1)
    expect(fastCancelled).toBe(true)
  })

  it('远端分片源 405 ⇒ 同时中止其它分片的挂起请求,不被慢连接拖到停滞超时才回退', async () => {
    let requests = 0
    let otherAborted = false
    const transport: PartTransport = {
      get(_url, _timeout, cancellation) {
        requests += 1
        if (requests === 1) return Promise.resolve({ status: 405, body: new ArrayBuffer(0) })
        return new Promise((_resolve, reject) => {
          cancellation.onCancel(() => {
            otherAborted = true
            reject(new DownloadCancelledError())
          })
        })
      },
    }
    const pending = downloadApkParts({
      manifestUrl: hManifestUrl,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 2,
      manifestTransport: hManifestTransport,
      transport,
      stallTimeoutMs: 1000,
      progressIntervalMs: 50,
      hybrid: {
        suffixParts: 2,
        downloadFastPrefix: async (_uri, _bytes, _onProgress, cancellation) => {
          await new Promise<void>((_resolve, reject) => {
            cancellation.onCancel(() => reject(new DownloadCancelledError()))
          })
        },
      },
    })

    await expect(pending).rejects.toThrow(/返回 405/)
    expect(requests).toBe(2)
    expect(otherAborted).toBe(true)
  })

  it('快腿前缀长度不符 ⇒ 判失败,绝不把残包留给安装器', async () => {
    const transport = hybridTransport([])
    await expect(
      downloadApkParts({
        manifestUrl: hManifestUrl,
        expectedVersion: VERSION,
        uri: URI,
        minTotalBytes: 1,
        concurrency: 2,
        manifestTransport: hManifestTransport,
        transport,
        progressIntervalMs: 50,
        hybrid: {
          suffixParts: 2,
          downloadFastPrefix: async (uri, bytes, onProgress) => {
            const file = FILE_MOCK.registry.get(uri) ?? new FILE_MOCK.FakeFile(uri)
            // 模拟快腿被截断:只写了 2048-10 字节
            file.buf = H_FULL.slice(0, bytes - 10)
            onProgress(bytes)
          },
        },
      }),
    ).rejects.toThrow(/快腿前缀长度不符/)
  })

  it('快腿服务端不认 Range 返回 200 整包 ⇒ 跳过 远端分片源 写盘,整包仍逐字节正确', async () => {
    const result = await downloadApkParts({
      manifestUrl: hManifestUrl,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 2,
      manifestTransport: hManifestTransport,
      transport: hybridTransport([]),
      progressIntervalMs: 50,
      hybrid: {
        suffixParts: 2,
        downloadFastPrefix: async (uri, bytes, onProgress) => {
          const file = FILE_MOCK.registry.get(uri) ?? new FILE_MOCK.FakeFile(uri)
          // 200 整包:文件实际已有全量字节,远超约定前缀
          file.buf = H_FULL.slice()
          onProgress(bytes)
        },
      },
    })
    const file = FILE_MOCK.registry.get(URI)
    expect(Array.from(file!.buf)).toEqual(Array.from(H_FULL))
    expect(result.bytes).toBe(H_TOTAL)
  })

  it('分片地址走 www.aizhs.top 白名单域直链 ⇒ 允许域放行并正常拼包', async () => {
    const rawBase = 'https://www.aizhs.top/downloads/mobile/apk-parts/current'
    const rawManifestUrl = `${rawBase}/ihui-ai-parts.json`
    const urls: string[] = []
    const rawManifest: ManifestTransport = {
      async get(url) {
        expect(url).toBe(rawManifestUrl)
        return JSON.stringify({
          schema: PARTS_MANIFEST_SCHEMA,
          version: VERSION,
          totalBytes: H_TOTAL,
          parts: H_NAMES.map((name, i) => ({ name, size: H_SIZES[i] })),
        })
      },
    }
    const result = await downloadApkParts({
      manifestUrl: rawManifestUrl,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 2,
      manifestTransport: rawManifest,
      transport: {
        async get(url, _timeout, _cancellation, onBytes) {
          urls.push(url)
          const index = H_NAMES.findIndex((name) => url === `${rawBase}/${name}`)
          if (index < 0) throw new Error(`未知分片地址:${url}`)
          const start = H_SIZES.slice(0, index).reduce((a, b) => a + b, 0)
          const slice = H_FULL.slice(start, start + H_SIZES[index]!)
          onBytes(slice.byteLength)
          return {
            status: 200,
            body: slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength),
          }
        },
      },
    })
    expect(urls).toEqual(H_NAMES.map((name) => `${rawBase}/${name}`))
    expect(Array.from(FILE_MOCK.registry.get(URI)!.buf)).toEqual(Array.from(H_FULL))
    expect(result.bytes).toBe(H_TOTAL)
  })

  it('分片腿宽限期未收齐 ⇒ 放弃分片并立刻用快腿 Range 补拉后缀,不被慢腿拖死', async () => {
    let aborted = 0
    const slowTransport: PartTransport = {
      get(_url, _timeout, cancellation) {
        return new Promise((_resolve, reject) => {
          cancellation.onCancel(() => {
            aborted += 1
            reject(new DownloadCancelledError())
          })
        })
      },
    }
    const remainderCalls: Array<[number, number]> = []
    const result = await downloadApkParts({
      manifestUrl: hManifestUrl,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 2,
      manifestTransport: hManifestTransport,
      transport: slowTransport,
      progressIntervalMs: 50,
      hybrid: {
        suffixParts: 2,
        fastRemainderGraceMs: 20,
        downloadFastPrefix: async (uri, bytes, onProgress) => {
          const file = FILE_MOCK.registry.get(uri) ?? new FILE_MOCK.FakeFile(uri)
          file.buf = H_FULL.slice(0, bytes)
          onProgress(bytes)
        },
        downloadFastRemainder: async (_start, bytes, onProgress) => {
          remainderCalls.push([_start, bytes])
          const file = FILE_MOCK.registry.get(URI)!
          file.buf = H_FULL.slice()
          onProgress(bytes)
        },
      },
    })
    expect(remainderCalls).toEqual([[2048, H_TOTAL - 2048]])
    expect(aborted).toBe(2)
    expect(Array.from(FILE_MOCK.registry.get(URI)!.buf)).toEqual(Array.from(H_FULL))
    expect(result.bytes).toBe(H_TOTAL)
  })

  it('分片在宽限期内收齐 ⇒ 不触发快腿补拉', async () => {
    const remainderCalls: Array<[number, number]> = []
    const result = await downloadApkParts({
      manifestUrl: hManifestUrl,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 2,
      manifestTransport: hManifestTransport,
      transport: hybridTransport([]),
      progressIntervalMs: 50,
      hybrid: {
        suffixParts: 2,
        fastRemainderGraceMs: 200,
        downloadFastPrefix: async (uri, bytes, onProgress) => {
          const file = FILE_MOCK.registry.get(uri) ?? new FILE_MOCK.FakeFile(uri)
          file.buf = H_FULL.slice(0, bytes)
          onProgress(bytes)
        },
        downloadFastRemainder: async (start, bytes, onProgress) => {
          remainderCalls.push([start, bytes])
          onProgress(bytes)
        },
      },
    })
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect(remainderCalls).toEqual([])
    expect(Array.from(FILE_MOCK.registry.get(URI)!.buf)).toEqual(Array.from(H_FULL))
    expect(result.bytes).toBe(H_TOTAL)
  })

  it('混合模式取消 ⇒ DownloadCancelledError,不伪装成普通失败', async () => {
    const cancellation = new DownloadCancellation()
    const transport: PartTransport = {
      get: (_u, _t, c) =>
        new Promise((_resolve, reject) => {
          c.onCancel(() => reject(new DownloadCancelledError()))
        }),
    }
    const pending = downloadApkParts({
      manifestUrl: hManifestUrl,
      expectedVersion: VERSION,
      uri: URI,
      minTotalBytes: 1,
      concurrency: 2,
      cancellation,
      manifestTransport: hManifestTransport,
      transport,
      progressIntervalMs: 50,
      hybrid: {
        suffixParts: 2,
        downloadFastPrefix: async (_uri, _bytes, _onProgress, c) =>
          new Promise<void>((_resolve, reject) => {
            c.onCancel(() => reject(new DownloadCancelledError()))
          }),
      },
    })
    cancellation.cancel()
    await expect(pending).rejects.toBeInstanceOf(DownloadCancelledError)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
