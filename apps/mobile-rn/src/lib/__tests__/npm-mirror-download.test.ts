// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it, vi } from 'vitest'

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
      const existing = registry.get(uri)
      if (existing) this.buf = existing.buf
      registry.set(this.uri, this)
    }

    get size(): number {
      return this.buf.length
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
  __test__,
  buildNpmLatestMetaUrls,
  buildNpmMirrorUrls,
  downloadApkFromNpmMirror,
  fetchNpmLatestApkVersion,
  mapApkRangeToTgzRange,
  parseNpmLatestVersion,
  planNpmMirrorChunks,
  versionCodeFromVersion,
  type NpmRangeResponse,
  type NpmRangeTransport,
} from '../npm-mirror-download'
import { DownloadCancelledError } from '../ranged-download'

const BLOCK = 65535
const GZIP_AT = 10
const TAR_AT = 512
const NPM = 'https://cdn.npmmirror.com/packages/%40ihui-ai/mobile-apk/1.35.2/mobile-apk-1.35.2.tgz'
const NPM2 = 'https://registry.npmmirror.com/@ihui-ai/mobile-apk/-/mobile-apk-1.35.2.tgz'
const FAST = 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.35.2-103502000.apk'

function payload(total: number, seed = 7): Uint8Array {
  const out = new Uint8Array(total)
  for (let i = 0; i < total; i += 1) out[i] = (i * 31 + seed) & 0xff
  return out
}

function storedBlock(payloadBytes: Uint8Array): Uint8Array {
  const len = payloadBytes.byteLength
  const out = new Uint8Array(5 + len)
  out[0] = 0
  out[1] = len & 0xff
  out[2] = (len >> 8) & 0xff
  out[3] = ~len & 0xff
  out[4] = (~len >> 8) & 0xff
  out.set(payloadBytes, 5)
  return out
}

function storeGzip(bytes: Uint8Array): Uint8Array {
  const blocks: Uint8Array[] = []
  for (let off = 0; off < bytes.byteLength; off += BLOCK) {
    blocks.push(storedBlock(bytes.subarray(off, Math.min(bytes.byteLength, off + BLOCK))))
  }
  const bodyLen = blocks.reduce((n, b) => n + b.byteLength, 0)
  const out = new Uint8Array(GZIP_AT + bodyLen)
  // gzip 头只占位,解析从偏移 10 开始
  let at = GZIP_AT
  for (const b of blocks) {
    out.set(b, at)
    at += b.byteLength
  }
  return out
}

function tarBytes(apk: Uint8Array, apkName = 'package/ihui-ai-1.35.2.apk'): Uint8Array {
  const pad = (n: number): number => (n % 512 === 0 ? 0 : 512 - (n % 512))
  const tar = new Uint8Array(TAR_AT + apk.byteLength + pad(apk.byteLength) + 1024)
  const nameBytes = new TextEncoder().encode(apkName)
  tar.set(nameBytes.subarray(0, 100), 0)
  const sizeOctal = apk.byteLength.toString(8).padStart(11, '0') + '\0'
  tar.set(new TextEncoder().encode(sizeOctal), 124)
  tar.set(apk, TAR_AT)
  return tar
}

function tarballFor(apk: Uint8Array): { tarball: Uint8Array; tar: Uint8Array } {
  const tar = tarBytes(apk)
  const gz = storeGzip(tar)
  // 末尾补一个 package.json 的 tar 条目,让"整包 Range 不能越过实际 EOF"可被测试
  const tail = new Uint8Array(1024)
  const combined = new Uint8Array(gz.byteLength + tail.byteLength)
  combined.set(gz, 0)
  combined.set(tail, gz.byteLength)
  return { tarball: combined, tar }
}

function contentRange(start: number, end: number, total: number): string {
  return `bytes ${start}-${end}/${total}`
}

interface FakeOptions {
  npmBehavior?: (url: string, start: number, end: number, call: number) => NpmRangeResponse | Promise<NpmRangeResponse>
  fastBehavior?: (start: number, end: number) => NpmRangeResponse | Promise<NpmRangeResponse>
}

function makeTransport(
  tarball: Uint8Array,
  apk: Uint8Array,
  opts: FakeOptions = {},
): NpmRangeTransport {
  const calls = new Map<string, number>()
  const serve = (buf: Uint8Array, start: number, end: number): NpmRangeResponse => {
    const realEnd = Math.min(end, buf.byteLength - 1)
    if (start < 0 || start > realEnd) {
      throw new Error(`bad range ${start}-${end}`)
    }
    const body = buf.slice(start, realEnd + 1).buffer
    return { status: 206, body, contentRange: contentRange(start, realEnd, buf.byteLength) }
  }
  return {
    async getRange(url, start, end) {
      const key = `${url}|${start}|${end}`
      const n = (calls.get(key) ?? 0) + 1
      calls.set(key, n)
      if (url.startsWith('https://fast.aizhs.top')) {
        if (opts.fastBehavior) return opts.fastBehavior(start, end)
        return serve(apk, start, end)
      }
      if (opts.npmBehavior) return opts.npmBehavior(url, start, end, n)
      return serve(tarball, start, end)
    },
  }
}

describe('npm-mirror-download 纯解析', () => {
  it('从 tarball 头部读出 APK 字节数并验证存储块', () => {
    const apk = payload(123_456)
    const { tarball } = tarballFor(apk)
    const head = tarball.subarray(0, 1024)
    expect(__test__.parseApkBytesFromNpmTarballHead(head)).toBe(apk.byteLength)
    const bad = head.slice()
    bad[10] = 0xff
    expect(() => __test__.parseApkBytesFromNpmTarballHead(bad)).toThrow()
  })

  it('APK 区间映射到 tarball 存储块,跨块也能原样剥回', () => {
    const apk = payload(140_000)
    const { tarball } = tarballFor(apk)
    const ranges = [
      { start: 0, length: 2000 },
      { start: 64_000, length: 4000 },
      { start: 130_000, length: 10_000 },
      { start: 64_000, length: BLOCK },
    ]
    for (const c of ranges) {
      const r = mapApkRangeToTgzRange(c.start, c.length)
      const raw = tarball.subarray(r.tgzStart, r.tgzEnd + 1)
      const out = __test__.extractApkBytesFromStoredGzipRange(raw, r)
      expect(Array.from(out)).toEqual(Array.from(apk.subarray(c.start, c.start + c.length)))
    }
  })

  it('存储块头损坏/被截断时抛错', () => {
    const apk = payload(70_000)
    const { tarball } = tarballFor(apk)
    const r = mapApkRangeToTgzRange(0, 70_000)
    const raw = tarball.subarray(r.tgzStart, r.tgzEnd + 1).slice()
    raw[1] = (raw[1] ?? 0) ^ 0xff
    expect(() => __test__.extractApkBytesFromStoredGzipRange(raw, r)).toThrow()
    const truncated = raw.slice(0, 100)
    expect(() => __test__.extractApkBytesFromStoredGzipRange(truncated, r)).toThrow()
  })

  it('切片计划:末片截断,快源片区只占前几片', () => {
    const chunks = planNpmMirrorChunks(100_000, 30_000, 2)
    expect(chunks.map((c) => c.start)).toEqual([0, 30_000, 60_000, 90_000])
    expect(chunks.map((c) => c.length)).toEqual([30_000, 30_000, 30_000, 10_000])
    expect(chunks.map((c) => c.preferFast)).toEqual([true, true, false, false])
    expect(planNpmMirrorChunks(100_000, 30_000, 0).every((c) => !c.preferFast)).toBe(true)
  })

  it('镜像 URL 只允许 https 白名单域且包含双源', () => {
    const urls = buildNpmMirrorUrls('1.35.2')
    expect(urls.every((u) => new URL(u).protocol === 'https:')).toBe(true)
    expect(urls[0]).toContain('cdn.npmmirror.com')
    expect(urls.some((u) => u.includes('registry.npmjs.org'))).toBe(true)
  })
})

describe('downloadApkFromNpmMirror 调度', () => {
  it('探针读头 → 8 路以内分片落盘 → 字节逐个对上(含 npm 回退 + 快源片区)', async () => {
    const uri = 'file:///cache/npm-apk-1.apk'
    FILE_MOCK.registry.delete(uri)
    const apk = payload(300_000, 11)
    const { tarball } = tarballFor(apk)
    const transport = makeTransport(tarball, apk, {
      // 主镜像第 4 片起故障,验证第二镜像兜底
      npmBehavior: (url, start, end, call) => {
        if (url === NPM && start > 150000) throw new Error(`HTTP 500 call=${call}`)
        return makeServe(tarball, start, end)
      },
      fastBehavior: () => {
        throw new Error('快源不可达')
      },
    })
    const progress: number[] = []
    const result = await downloadApkFromNpmMirror({
      version: '1.35.2',
      uri,
      fastUrl: FAST,
      npmUrls: [NPM, NPM2],
      chunkBytes: 70_000,
      concurrency: 4,
      fastChunkCount: 2,
      minTotalBytes: 1000,
      transport,
      onProgress: (p) => progress.push(p.downloadedBytes),
    })
    const saved = FILE_MOCK.registry.get(uri)
    expect(saved).toBeTruthy()
    expect(Array.from(saved!.buf)).toEqual(Array.from(apk))
    expect(result.bytes).toBe(apk.byteLength)
    expect(result.connections).toBe(4)
    expect(result.sources).toContain('cdn.npmmirror.com')
    expect(result.sources).toContain('registry.npmmirror.com')
    expect(progress.at(-1)).toBe(apk.byteLength)
  })

  it('快源片区先到就白赚独立出口,不被镜像慢腿拖住', async () => {
    const uri = 'file:///cache/npm-apk-2.apk'
    FILE_MOCK.registry.delete(uri)
    const apk = payload(120_000, 19)
    const { tarball } = tarballFor(apk)
    const transport = makeTransport(tarball, apk, {
      fastBehavior: (start, end) => makeServe(apk, start, end),
    })
    const result = await downloadApkFromNpmMirror({
      version: '1.35.2',
      uri,
      fastUrl: FAST,
      npmUrls: [NPM, NPM2],
      chunkBytes: 30_000,
      concurrency: 4,
      fastChunkCount: 2,
      minTotalBytes: 1000,
      transport,
    })
    expect(Array.from(FILE_MOCK.registry.get(uri)!.buf)).toEqual(Array.from(apk))
    expect(result.sources).toContain('fast.aizhs.top')
  })

  it('镜像返回 200 整包立刻判失败,不把整包读进堆', async () => {
    const uri = 'file:///cache/npm-apk-3.apk'
    FILE_MOCK.registry.delete(uri)
    const apk = payload(80_000, 23)
    const { tarball } = tarballFor(apk)
    const transport = makeTransport(tarball, apk, {
      npmBehavior: () => ({
        status: 200,
        body: tarball.slice(0, 1024).buffer as ArrayBuffer,
        contentRange: null,
      }),
      fastBehavior: () => {
        throw new Error('disabled')
      },
    })
    await expect(
      downloadApkFromNpmMirror({
        version: '1.35.2',
        uri,
        fastUrl: FAST,
        npmUrls: [NPM, NPM2],
        chunkBytes: 30_000,
        concurrency: 2,
        fastChunkCount: 0,
        transport,
      }),
    ).rejects.toThrow()
  })

  it('Content-Range 起点不符时拒绝该片(防止错位拼接)', async () => {
    const uri = 'file:///cache/npm-apk-4.apk'
    FILE_MOCK.registry.delete(uri)
    const apk = payload(90_000, 29)
    const { tarball } = tarballFor(apk)
    const transport = makeTransport(tarball, apk, {
      npmBehavior: (_url, start, end) => {
        const res = makeServe(tarball, start, end)
        return { ...res, contentRange: contentRange(start + 1, end, tarball.byteLength) }
      },
      fastBehavior: () => {
        throw new Error('disabled')
      },
    })
    await expect(
      downloadApkFromNpmMirror({
        version: '1.35.2',
        uri,
        fastUrl: FAST,
        npmUrls: [NPM, NPM2],
        chunkBytes: 30_000,
        concurrency: 2,
        fastChunkCount: 0,
        transport,
      }),
    ).rejects.toThrow()
  })

  it('探测阶段就能读出体积并拒绝小包', async () => {
    const uri = 'file:///cache/npm-apk-5.apk'
    FILE_MOCK.registry.delete(uri)
    const apk = payload(80_000, 31)
    const { tarball } = tarballFor(apk)
    const transport = makeTransport(tarball, apk)
    await expect(
      downloadApkFromNpmMirror({
        version: '1.35.2',
        uri,
        npmUrls: [NPM],
        chunkBytes: 30_000,
        concurrency: 2,
        fastChunkCount: 0,
        transport,
      }),
    ).rejects.toThrow(/体积异常/)
  })

  it('外部取消后抛 DownloadCancelledError', async () => {
    const uri = 'file:///cache/npm-apk-6.apk'
    FILE_MOCK.registry.delete(uri)
    const apk = payload(100_000, 37)
    const { DownloadCancellation } = await import('../ranged-download')
    const cancel = new DownloadCancellation()
    const transport: NpmRangeTransport = {
      getRange(_url, _start, _end, _timeout, childCancel) {
        return new Promise<NpmRangeResponse>((_resolve, reject) => {
          childCancel.onCancel(() => reject(new DownloadCancelledError()))
          if (childCancel.isCancelled) reject(new DownloadCancelledError())
        })
      },
    }
    const promise = downloadApkFromNpmMirror({
      version: '1.35.2',
      uri,
      fastUrl: FAST,
      npmUrls: [NPM, NPM2],
      chunkBytes: 30_000,
      concurrency: 1,
      fastChunkCount: 0,
      totalBytes: apk.byteLength,
      cancellation: cancel,
      transport,
    })
    cancel.cancel()
    await expect(promise).rejects.toThrow(DownloadCancelledError)
  })
})

describe('npm 最新版本探测(更新检查兜底)', () => {
  it('parseNpmLatestVersion 只认两点三段、末位个位数形态', () => {
    expect(parseNpmLatestVersion({ version: '1.35.4' })).toBe('1.35.4')
    expect(parseNpmLatestVersion({ version: '1.35.4-beta.1' })).toBeNull()
    expect(parseNpmLatestVersion({ version: 'v1.35.4' })).toBeNull()
    expect(parseNpmLatestVersion({ version: '1.35.40' })).toBeNull()
    expect(parseNpmLatestVersion(null)).toBeNull()
  })

  it('versionCodeFromVersion 与 scripts/app-version-code.mjs 同式', () => {
    expect(versionCodeFromVersion('1.35.3')).toBe(103503000)
    expect(versionCodeFromVersion('1.33.4')).toBe(103304000)
    expect(versionCodeFromVersion('2.0.0')).toBe(200000000)
    expect(versionCodeFromVersion('bad')).toBeNull()
  })

  it('buildNpmLatestMetaUrls 带时间戳穿透缓存,国产镜像在前', () => {
    const urls = buildNpmLatestMetaUrls(123456)
    expect(urls).toHaveLength(2)
    expect(urls[0]).toBe('https://registry.npmmirror.com/@ihui-ai/mobile-apk/latest?t=123456')
    expect(urls[1]).toBe('https://registry.npmjs.org/@ihui-ai/mobile-apk/latest?t=123456')
  })

  it('fetchNpmLatestApkVersion 第一源失败后回退第二源', async () => {
    const seen: string[] = []
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input)
      seen.push(url)
      if (url.includes('registry.npmmirror.com')) throw new Error('mirror down')
      return { ok: true, json: async () => ({ version: '1.35.4' }) } as Response
    }) as typeof fetch
    await expect(fetchNpmLatestApkVersion({ fetchImpl, now: 123 })).resolves.toBe('1.35.4')
    expect(seen).toHaveLength(2)
    expect(seen[0]).toContain('registry.npmmirror.com')
  })

  it('fetchNpmLatestApkVersion 全部失败/非法版本返回 null,不抛异常', async () => {
    const failing = (async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    await expect(fetchNpmLatestApkVersion({ fetchImpl: failing })).resolves.toBeNull()
    const bad = (async () => ({ ok: true, json: async () => ({ version: 'nope' }) }) as Response) as typeof fetch
    await expect(fetchNpmLatestApkVersion({ fetchImpl: bad })).resolves.toBeNull()
  })
})

describe('XHR 传输取消语义(2026-12-29 镜像包缺失 0% 卡死回归)', () => {
  it('镜像返回 HTTP 404 时必须抛 HTTP 错误而不是 DownloadCancelledError,上层才能回退快腿', async () => {
    class FakeXhr {
      readyState = 0
      status = 0
      responseType = ''
      timeout = 0
      response: ArrayBuffer | null = null
      onreadystatechange: (() => void) | null = null
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      ontimeout: (() => void) | null = null
      onabort: (() => void) | null = null
      open(): void {}
      setRequestHeader(): void {}
      getResponseHeader(): string | null {
        return null
      }
      abort(): void {
        this.onabort?.()
      }
      send(): void {
        queueMicrotask(() => {
          this.readyState = 2
          this.status = 404
          this.onreadystatechange?.()
        })
      }
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    try {
      const transport = __test__.createXhrRangeTransport()
      const { DownloadCancellation } = await import('../ranged-download')
      const cancellation = new DownloadCancellation()
      let caught: unknown
      try {
        await transport.getRange('https://cdn.npmmirror.com/x.tgz', 0, 1023, 8000, cancellation)
      } catch (e) {
        caught = e
      }
      expect(caught).toBeInstanceOf(Error)
      expect(caught).not.toBeInstanceOf(DownloadCancelledError)
      expect((caught as Error).message).toMatch(/HTTP 404/)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

function makeServe(buf: Uint8Array, start: number, end: number): NpmRangeResponse {
  const realEnd = Math.min(end, buf.byteLength - 1)
  if (start < 0 || start > realEnd) throw new Error(`bad range ${start}-${end}`)
  return {
    status: 206,
    body: buf.slice(start, realEnd + 1).buffer,
    contentRange: contentRange(start, realEnd, buf.byteLength),
  }
}
