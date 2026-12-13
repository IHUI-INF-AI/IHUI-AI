// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 上传准入与上传分型唯一源(2026-12-14 立)。
 *
 * web 聊天附件、RN 文件选择、小程序文件选择都从这里判,不得再写本端正则/数组。
 * 视频面只收后端 EXT_MIME_MAP 真正接得住的 mp4/webm/mov/m4v;avi/mkv/3gp/wmv/flv
 * 没有解码路径,不能在前端假装成视频。
 */
import { fileExtOf } from './file-ext'

/** 上传准入面(前端预筛;与 apps/api/src/utils/file-type-validator.ts 的 EXT_MIME_MAP 对齐)。 */
export const UPLOADABLE_EXTS: ReadonlySet<string> = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'txt',
  'csv',
  'md',
  'json',
  'zip',
  'odt',
  'rtf',
  'epub',
  'mp4',
  'webm',
  'mov',
  'm4v',
])

/** 上传后可走图片预览的扩展名(含后端支持但 web 附件暂不收的 bmp)。 */
export const UPLOAD_IMAGE_EXTS: ReadonlySet<string> = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'bmp',
])

/** 上传后可走视频预览的扩展名;必须与后端媒体白名单同集。 */
export const UPLOAD_VIDEO_EXTS: ReadonlySet<string> = new Set(['mp4', 'webm', 'mov', 'm4v'])

export type UploadKind = 'image' | 'video' | 'document' | 'other'

/** 文件名/URI → 上传分型;未知扩展名归 other,由调用侧决定拒收或按文档兜底。 */
export function uploadKindOfName(name: string | null | undefined): UploadKind {
  const ext = fileExtOf(name ?? '')
  if (UPLOAD_IMAGE_EXTS.has(ext)) return 'image'
  if (UPLOAD_VIDEO_EXTS.has(ext)) return 'video'
  if (UPLOADABLE_EXTS.has(ext)) return 'document'
  return 'other'
}

/** 只判断是否属于后端接得住的视频档,避免 RN/小程序继续收 avi/mkv/3gp。 */
export function isUploadVideoName(name: string | null | undefined): boolean {
  return uploadKindOfName(name) === 'video'
}
