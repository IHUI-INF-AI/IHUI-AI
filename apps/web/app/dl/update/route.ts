// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面端 v2 更新包的本站分发腿：GET /dl/update?file=ihui-<ver>-windows-x86_64.zip
 *
 * 为什么必须有这一条（2026-11-30 实测）：v2 feed 的 payload.url 原先指向 GitHub Releases，
 * 生产机与国内客户端直连 release-assets.githubusercontent.com 会卡在 0 字节；客户端 reqwest
 * 既没有进度也没有超时窗口内的数据，更新链在“下载”这一步静默死掉。把包放到本站同域，
 * 客户端只依赖已经能打开官网的这条链路，不再赌 GitHub 资产 CDN 的可达性。
 *
 * 只认严格文件名的 zip，路径由服务端拼；请求里没有任意路径输入。文件放在
 * `apps/web/updates/`（可用 IHUI_UPDATE_ASSET_DIR 改），部署时单独上传，不跟 .next 构建产物走。
 */
import { createReadStream, statSync } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const FILE_RE = /^ihui-\d+\.\d+\.\d+-windows-x86_64\.zip$/

export async function GET(request: Request): Promise<Response> {
  const file = new URL(request.url).searchParams.get('file') ?? ''
  if (!FILE_RE.test(file)) {
    return new Response('bad file', { status: 400 })
  }
  const root = process.env.IHUI_UPDATE_ASSET_DIR || path.join(process.cwd(), 'updates')
  const full = path.join(/*turbopackIgnore: true*/ root, file)
  let size = 0
  try {
    const stat = statSync(/*turbopackIgnore: true*/ full)
    if (!stat.isFile()) throw new Error('not a file')
    size = stat.size
  } catch {
    return new Response('not found', { status: 404 })
  }
  // 2026-12-31: 之前只写了 Accept-Ranges 却没真正解析 Range——弱网下载中断后
  // updater 无法断点续传，只能整包重下（87MB 慢链路下反复失败）。这里按 RFC 9110
  // 实现单区间 bytes=start-end / bytes=start-，校验非法区间返回 416。
  const rangeHeader = request.headers.get('range')
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim())
    if (!match || (match[1] === '' && match[2] === '')) {
      return new Response('invalid range', {
        status: 416,
        headers: { 'Content-Range': `bytes */${size}` },
      })
    }
    let start: number
    let end: number
    if (match[1] === '') {
      const suffix = Number(match[2])
      if (!Number.isFinite(suffix) || suffix <= 0) {
        return new Response('invalid range', {
          status: 416,
          headers: { 'Content-Range': `bytes */${size}` },
        })
      }
      start = Math.max(0, size - suffix)
      end = size - 1
    } else {
      start = Number(match[1])
      end = match[2] === '' ? size - 1 : Number(match[2])
    }
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      start >= size ||
      end < start
    ) {
      return new Response('range not satisfiable', {
        status: 416,
        headers: { 'Content-Range': `bytes */${size}` },
      })
    }
    end = Math.min(end, size - 1)
    const stream = Readable.toWeb(
      createReadStream(/*turbopackIgnore: true*/ full, { start, end }),
    ) as unknown as ReadableStream
    return new Response(stream, {
      status: 206,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Length': String(end - start + 1),
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Accept-Ranges': 'bytes',
      },
    })
  }
  const stream = Readable.toWeb(createReadStream(/*turbopackIgnore: true*/ full)) as unknown as ReadableStream
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Length': String(size),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Accept-Ranges': 'bytes',
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
