import { readFile, stat } from 'node:fs/promises'
import { imageMimeOfFile } from '@ihui/shared/utils/file-mime'
import { publicUploadPathForUrl } from './upload-paths.js'

export class MarkingImageInputError extends Error {}

// 与 ai-service /api/ai-marking 的图片上限对齐,避免把超大图整段塞进上游请求体。
const MAX_MARKING_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_MARKING_TOTAL_IMAGE_BYTES = 20 * 1024 * 1024

/**
 * 站内上传图片改为服务端直读本地文件并内联为 data URI 再交给 ai-service。
 *
 * 根因:上传接口返回的公开 URL 可能带 `FILE_CDN_BASE`(如 file.aizhs.top),
 * 而开发机/异机部署下该域名拿不到本机 uploads/public 文件 → ai-service 下载 404。
 * 平台上传 URL 经 `publicUploadPathForUrl` 映射到本机静态白名单目录直读;
 * 外部图片 URL 与 data URI 原样透传,不存在本地文件时仍走原 URL 逻辑。
 */
export async function inlineLocalUploadImages(
  images: string[] | undefined,
): Promise<string[] | undefined> {
  if (!images?.length) return images
  let totalBytes = 0
  const out: string[] = []
  for (const src of images) {
    const filePath = publicUploadPathForUrl(src)
    if (!filePath) {
      out.push(src)
      continue
    }
    let size: number
    try {
      const info = await stat(filePath)
      if (!info.isFile()) {
        out.push(src)
        continue
      }
      size = info.size
    } catch {
      out.push(src)
      continue
    }
    if (size > MAX_MARKING_IMAGE_BYTES) {
      throw new MarkingImageInputError('单张图片不能超过 10MB')
    }
    if (totalBytes + size > MAX_MARKING_TOTAL_IMAGE_BYTES) {
      throw new MarkingImageInputError('图片总量不能超过 20MB')
    }
    const data = await readFile(filePath)
    totalBytes += data.length
    out.push(`data:${imageMimeOfFile(filePath)};base64,${data.toString('base64')}`)
  }
  return out
}
