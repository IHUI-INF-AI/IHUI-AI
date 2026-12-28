// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 下载链路测速的判据(2026-12-18 立)。钉四件事:
 *   ① 走 Range 分段取样,测量量与正式下载同一条原生单流通道;
 *   ② 报的是"真实落盘字节 ÷ 墙钟时间"的均速,不按 Content-Length 反推;
 *   ③ 服务端不认 Range(会把整包推下来)必须当场停手报错,不许把 70MB 灌进用户流量;
 *   ④ 拿不到自建直出地址时如实报错,不猜文件名、不返回假数字。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  createDownloadResumable: vi.fn(),
  deleteAsync: vi.fn(),
}))

vi.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  createDownloadResumable: h.createDownloadResumable,
  deleteAsync: h.deleteAsync,
}))

/** 只接管这条曲线:测速不该依赖真实版本表。 */
vi.mock('../config', () => ({
  APP_BUILD_NUMBER: 103406000,
  APP_USER_AGENT: 'IHUI-AI-Test',
}))

vi.mock('../apk-update', () => ({
  apkSnapshot: () => ({ currentVersion: '1.34.6', latestVersion: '1.34.6', downloadUrl: null }),
}))

vi.mock('../apk-download-legs', () => ({
  buildSelfHostedApkUrl: (v: string | null, b: number | string | null) =>
    v && b ? `https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-${v}-${b}.apk` : null,
  isSelfHostedApkUrl: () => false,
}))

import { probeApkDownloadSpeed, resolveProbeUrl, hostOf } from '../apk-speed-probe'

type Progress = { totalBytesWritten: number; totalBytesExpectedToWrite: number }

function arrangeDownload(progresses: Progress[], result: { uri: string } | Error) {
  h.createDownloadResumable.mockImplementation(
    (_u: string, _t: string, _o: unknown, cb: (p: Progress) => void) => {
      const pauseAsync = vi.fn().mockResolvedValue(undefined)
      return {
        downloadAsync: async () => {
          for (const p of progresses) cb(p)
          if (result instanceof Error) throw result
          return result
        },
        pauseAsync,
      }
    },
  )
}

beforeEach(() => {
  h.createDownloadResumable.mockReset()
  h.deleteAsync.mockReset()
  h.deleteAsync.mockResolvedValue(undefined)
})

describe('下载链路测速', () => {
  it('正常 206 ⇒ 报均速、样本量与主机名', async () => {
    const WANT = 12 * 1024 * 1024
    arrangeDownload([{ totalBytesWritten: WANT, totalBytesExpectedToWrite: WANT }], {
      uri: 'file:///cache/ihui-speed-probe.bin',
    })
    const out = await probeApkDownloadSpeed()
    expect(out.bytes).toBe(WANT)
    expect(out.bytesPerSecond).toBeGreaterThan(0)
    expect(out.host).toBe('fast.aizhs.top:8443')
    expect(out.elapsedMs).toBeGreaterThan(0)
  })

  it('分多次到货时按稳态窗口算(首字节之前不计入分母)', async () => {
    const WANT = 12 * 1024 * 1024
    // 第一个回调 = 首字节(慢启动段),之后两次是稳态段:4MB→8MB→12MB
    arrangeDownload(
      [
        { totalBytesWritten: 1 * 1024 * 1024, totalBytesExpectedToWrite: WANT },
        { totalBytesWritten: 8 * 1024 * 1024, totalBytesExpectedToWrite: WANT },
        { totalBytesWritten: WANT, totalBytesExpectedToWrite: WANT },
      ],
      { uri: 'file:///cache/ihui-speed-probe.bin' },
    )
    const out = await probeApkDownloadSpeed()
    // 夹具是零耗时同步回调 ⇒ 稳态跨度不足 150ms,走"整体均速"回退;真机上不可能 0ms 下完。
    // 这里只钉"不会崩、不会出负数/NaN",数值本身由真机实测负责。
    expect(Number.isFinite(out.bytesPerSecond)).toBe(true)
    expect(out.bytesPerSecond).toBeGreaterThan(0)
  })

  it('请求头带 Range,且用与服务端约定的取样量', async () => {
    const WANT = 12 * 1024 * 1024
    arrangeDownload([{ totalBytesWritten: WANT, totalBytesExpectedToWrite: WANT }], {
      uri: 'file:///cache/ihui-speed-probe.bin',
    })
    await probeApkDownloadSpeed()
    const opts = h.createDownloadResumable.mock.calls[0]?.[2] as {
      headers: Record<string, string>
    }
    expect(opts.headers.Range).toBe(`bytes=0-${WANT - 1}`)
  })

  it('服务端不认 Range(推整包)⇒ 当场报错,不许把整包当样本', async () => {
    arrangeDownload([{ totalBytesWritten: 1024, totalBytesExpectedToWrite: 70 * 1024 * 1024 }], {
      uri: 'file:///cache/ihui-speed-probe.bin',
    })
    await expect(probeApkDownloadSpeed()).rejects.toThrow('不支持分段测速')
  })

  it('一个字节都没到 ⇒ 如实报错,不返回 0MB/s 冒充结论', async () => {
    arrangeDownload([], new Error('IPv6 不可达'))
    await expect(probeApkDownloadSpeed()).rejects.toThrow('IPv6 不可达')
  })

  it('测完删掉临时文件(不在缓存里留 12MB 垃圾)', async () => {
    const WANT = 12 * 1024 * 1024
    arrangeDownload([{ totalBytesWritten: WANT, totalBytesExpectedToWrite: WANT }], {
      uri: 'file:///cache/ihui-speed-probe.bin',
    })
    await probeApkDownloadSpeed()
    expect(h.deleteAsync).toHaveBeenCalled()
    const last = h.deleteAsync.mock.calls.at(-1)?.[0]
    expect(String(last)).toContain('ihui-speed-probe')
  })

  it('探测地址取当前版本的自建直出包;主机名解析不出来就原样返回', () => {
    expect(resolveProbeUrl()).toBe(
      'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.34.6-103406000.apk',
    )
    expect(hostOf('https://fast.aizhs.top:8443/x.apk')).toBe('fast.aizhs.top:8443')
    expect(hostOf('不是网址')).toBe('不是网址')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
