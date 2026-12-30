// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  UPLOADABLE_EXTS,
  UPLOAD_AUDIO_EXTS,
  UPLOAD_VIDEO_EXTS,
  isUploadVideoName,
  uploadKindOfName,
} from '../upload-policy'

describe('upload-policy(上传准入与分型唯一源)', () => {
  it('视频只认后端接得住的 mp4/webm/mov/m4v', () => {
    expect([...UPLOAD_VIDEO_EXTS].sort()).toEqual(['m4v', 'mov', 'mp4', 'webm'])
    expect(isUploadVideoName('clip.MP4?x=1')).toBe(true)
    expect(isUploadVideoName('clip.mov#t=1')).toBe(true)
    expect(isUploadVideoName('clip.avi')).toBe(false)
    expect(isUploadVideoName('clip.mkv')).toBe(false)
    expect(isUploadVideoName('clip.3gp')).toBe(false)
  })

  it('上传分型覆盖图片/视频/音频/文档,未知扩展名归 other', () => {
    expect(uploadKindOfName('photo.JPG')).toBe('image')
    expect(uploadKindOfName('scan.bmp')).toBe('image')
    expect(uploadKindOfName('demo.webm')).toBe('video')
    expect(uploadKindOfName('report.docx')).toBe('document')
    expect(uploadKindOfName('table.csv?x=1')).toBe('document')
    expect(uploadKindOfName('archive.zip')).toBe('document')
    expect(uploadKindOfName('song.mp3')).toBe('audio')
    expect(uploadKindOfName('voice.M4A')).toBe('audio')
    expect(uploadKindOfName('README')).toBe('other')
    expect([...UPLOAD_AUDIO_EXTS].sort()).toEqual([
      'aac',
      'amr',
      'ape',
      'dff',
      'dsf',
      'flac',
      'gsm',
      'm4a',
      'mka',
      'mp3',
      'mpc',
      'oga',
      'ogg',
      'opus',
      'qoa',
      'tta',
      'wav',
      'weba',
      'wma',
      'wv',
    ])
  })

  it('上传白名单不收 avi/mkv/3gp,但保留 Office、文本族与后端已接的媒体档', () => {
    for (const ext of ['avi', 'mkv', '3gp', 'wmv', 'flv', 'svg', 'html']) {
      expect(UPLOADABLE_EXTS.has(ext), ext).toBe(false)
    }
    for (const ext of [
      'docx',
      'xlsx',
      'pptx',
      'odt',
      'odp',
      'ods',
      'rtf',
      'epub',
      'csv',
      'tsv',
      'md',
      'json',
      'bmp',
      'm4a',
      'mp3',
      'wav',
      'aac',
      'ogg',
      'flac',
      'opus',
      'oga',
      'weba',
      // 2026-12-27 画布文件互通：统一文件查看器已支持的安全数据/3D/字体/归档/邮件/图片档
      'jsonl',
      'log',
      'yaml',
      'yml',
      'xml',
      'toml',
      'ini',
      'cfg',
      'conf',
      'jsonc',
      'json5',
      'srt',
      'vtt',
      'lrc',
      'tex',
      'bib',
      'rst',
      'adoc',
      'diff',
      'patch',
      'mdx',
      'ipynb',
      'nfo',
      'eml',
      'msg',
      'tar',
      'tgz',
      'gz',
      'glb',
      'gltf',
      'obj',
      'stl',
      'ply',
      'dae',
      'fbx',
      'amf',
      'wrl',
      'vrml',
      'ttf',
      'otf',
      'woff',
      'woff2',
      'avif',
      'ico',
    ]) {
      expect(UPLOADABLE_EXTS.has(ext), ext).toBe(true)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
