// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程媒体落盘(2026-12-03 立)。
 *
 * 为什么必须有这一步:mcode 生图/生视频返回的是**带签名的临时地址**
 * (视频实测形如 `...oss-cn-wulanchabu.aliyuncs.com/...?Expires=1796324371&Signature=...`,
 * 图片走 `cdn.hailuoai.com`)。直接把这串地址写进响应,调用方存下来过夜就是死链 ——
 * 图/片明明出过了却再也打不开,且上游不留历史,无从补救。
 * 所以生成成功那一刻就转存到站内,返回永久 URL。
 *
 * 与 `routes/ai-image-edit.ts` 的 `persistAgnesBase64` / `persistHordeImage` 同一范式
 * (sha256 前 20 位命名、同内容不重复写、类型按魔数认不按扩展名猜),区别只是输入是
 * **远程 URL** 而非已在手的字节,因此单独成文件;后者留在原处以免动既有链路。
 *
 * 纪律:转存是「尽力而为」。下载失败/内容不是媒体/字节为空一律返回 null,
 * 由调用方决定降级(保留上游临时地址)还是报错 —— **不能因为转存失败就把已经
 * 生成成功的请求判死**。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export type MediaKind = 'image' | 'video'

export interface PersistedMedia {
  /** 站内永久 URL(如 /uploads/ai-videos/abc123.mp4),上游临时地址过期也不受影响 */
  url: string
  bytes: number
  ext: string
  contentType: string
}

/** 按魔数认类型:宁可返回 null,也不写一个打不开的文件 */
function sniffMedia(buf: Buffer, kind: MediaKind): { ext: string; contentType: string } | null {
  if (buf.length < 16) return null
  const hex8 = buf.subarray(0, 8).toString('hex')
  if (hex8 === '89504e470d0a1a0a') return { ext: 'png', contentType: 'image/png' }
  if (buf.subarray(0, 3).toString('hex') === 'ffd8ff') return { ext: 'jpg', contentType: 'image/jpeg' }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', contentType: 'image/webp' }
  }
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii')
    if (brand.startsWith('qt')) return { ext: 'mov', contentType: 'video/quicktime' }
    return { ext: 'mp4', contentType: 'video/mp4' }
  }
  if (kind === 'video' && buf.subarray(0, 4).toString('hex') === '1a45dfa3') {
    return { ext: 'webm', contentType: 'video/webm' }
  }
  if (kind === 'video' && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'AVI ') {
    return { ext: 'avi', contentType: 'video/x-msvideo' }
  }
  return null
}

/** 站内目录:与 ai-image-edit 同源配置(UPLOAD_DIR 优先,否则 cwd/uploads) */
function mediaDir(kind: MediaKind): string {
  const sub = kind === 'image' ? 'ai-images' : 'ai-videos'
  const root = process.env['UPLOAD_DIR']
    ? join(resolve(process.env['UPLOAD_DIR']), 'public', sub)
    : join(process.cwd(), 'uploads', 'public', sub)
  mkdirSync(root, { recursive: true })
  return root
}

/**
 * 下载远程媒体并转存到站内。
 * @param remoteUrl 上游临时地址(签名 URL 亦可,下载走一次 GET)
 * @param kind image / video(决定落哪个目录,并作为魔数兜底的提示)
 */
export async function persistRemoteMedia(
  remoteUrl: string,
  kind: MediaKind,
  opts: { fetchImpl?: typeof fetch; timeoutMs?: number; maxBytes?: number } = {},
): Promise<PersistedMedia | null> {
  if (!remoteUrl) return null
  const doFetch = opts.fetchImpl ?? fetch
  const maxBytes = opts.maxBytes ?? (kind === 'video' ? 200 * 1024 * 1024 : 30 * 1024 * 1024)
  try {
    const res = await doFetch(remoteUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(opts.timeoutMs ?? (kind === 'video' ? 240_000 : 90_000)),
    })
    if (!res.ok) return null
    const declared = Number(res.headers.get('content-length') ?? '0')
    if (declared > maxBytes) return null
    const ab = await res.arrayBuffer()
    const buf = Buffer.from(ab)
    if (buf.length < 1024 || buf.length > maxBytes) return null
    const sniffed = sniffMedia(buf, kind)
    if (!sniffed) return null
    const hash = createHash('sha256').update(buf).digest('hex').slice(0, 20)
    const name = `${hash}.${sniffed.ext}`
    const dir = mediaDir(kind)
    const file = join(dir, name)
    if (!existsSync(file)) writeFileSync(file, buf)
    return {
      url: `/uploads/${kind === 'image' ? 'ai-images' : 'ai-videos'}/${name}`,
      bytes: buf.length,
      ext: sniffed.ext,
      contentType: sniffed.contentType,
    }
  } catch {
    return null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
