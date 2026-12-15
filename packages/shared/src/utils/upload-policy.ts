// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上传准入与上传分型唯一入口(2026-12-14 立)。
 *
 * 键集不再本文件手写:唯一源是 `file-mime.ts` 的 `UPLOAD_MIME_ALIASES_BY_EXT`,
 * 这里只按档族派生集合。web 聊天附件、RN 文件选择、小程序文件选择都从这里判,
 * 不得再写本端正则/数组。视频面只收后端真正接得住的 mp4/webm/mov/m4v;
 * avi/mkv/3gp/wmv/flv 没有解码路径,不能在前端假装成视频。
 */
import { fileExtOf } from './file-ext'
import {
  UPLOAD_AUDIO_MIME_BY_EXT,
  UPLOAD_IMAGE_MIME_BY_EXT,
  UPLOAD_MIME_EXTS,
  UPLOAD_VIDEO_MIME_BY_EXT,
} from './file-mime'

/** 上传准入面(前端预筛;键集与 `UPLOAD_MIME_ALIASES_BY_EXT` 同源)。 */
export const UPLOADABLE_EXTS: ReadonlySet<string> = new Set(UPLOAD_MIME_EXTS)

/** 上传后可走图片预览的扩展名(与后端 bmp 白名单同集)。 */
export const UPLOAD_IMAGE_EXTS: ReadonlySet<string> = new Set(Object.keys(UPLOAD_IMAGE_MIME_BY_EXT))

/** 上传后可走视频预览的扩展名;必须与后端媒体白名单同集。 */
export const UPLOAD_VIDEO_EXTS: ReadonlySet<string> = new Set(Object.keys(UPLOAD_VIDEO_MIME_BY_EXT))

/** 上传后可走音频预览的扩展名;必须与后端媒体白名单同集。 */
export const UPLOAD_AUDIO_EXTS: ReadonlySet<string> = new Set(Object.keys(UPLOAD_AUDIO_MIME_BY_EXT))

export type UploadKind = 'image' | 'video' | 'audio' | 'document' | 'other'

/** 文件名/URI → 上传分型;未知扩展名归 other,由调用侧决定拒收或按文档兜底。 */
export function uploadKindOfName(name: string | null | undefined): UploadKind {
  const ext = fileExtOf(name ?? '')
  if (UPLOAD_IMAGE_EXTS.has(ext)) return 'image'
  if (UPLOAD_VIDEO_EXTS.has(ext)) return 'video'
  if (UPLOAD_AUDIO_EXTS.has(ext)) return 'audio'
  if (UPLOADABLE_EXTS.has(ext)) return 'document'
  return 'other'
}

/** 只判断是否属于后端接得住的视频档,避免 RN/小程序继续收 avi/mkv/3gp。 */
export function isUploadVideoName(name: string | null | undefined): boolean {
  return uploadKindOfName(name) === 'video'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
