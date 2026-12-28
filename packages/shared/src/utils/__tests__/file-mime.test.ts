// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  MIME_BY_EXT,
  UPLOAD_DOCUMENT_MIME_BY_EXT,
  UPLOAD_MIME_ALIASES_BY_EXT,
  UPLOAD_MIME_EXTS,
  extOfMime,
  imageMimeOfFile,
  mimeOfExt,
  mimeOfFile,
  textMimeOfExt,
} from '../file-mime'

describe('file-mime(全仓 MIME 唯一源)', () => {
  it('上传别名表首项就是 canonical,且键集与派生上传键集一致', () => {
    expect([...UPLOAD_MIME_EXTS].sort()).toEqual(Object.keys(UPLOAD_MIME_ALIASES_BY_EXT).sort())
    for (const [ext, aliases] of Object.entries(UPLOAD_MIME_ALIASES_BY_EXT)) {
      expect(aliases.length, ext).toBeGreaterThan(0)
      expect(MIME_BY_EXT[ext], ext).toBe(aliases[0])
    }
    for (const ext of Object.keys(UPLOAD_DOCUMENT_MIME_BY_EXT)) {
      expect(UPLOAD_MIME_ALIASES_BY_EXT[ext], ext).toBeDefined()
    }
  })

  it('文件名/扩展名取 MIME 忽略 query/hash、大小写与 Windows 路径', () => {
    expect(mimeOfFile('C:\\dir.v1\\报告.DOCX?x=1')).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    )
    expect(mimeOfExt('.PDF')).toBe('application/pdf')
    expect(mimeOfFile('noext')).toBe('application/octet-stream')
    expect(mimeOfFile('noext', 'text/plain')).toBe('text/plain')
  })

  it('MIME 反查去参数并返回无点扩展名', () => {
    expect(mimeOfExt('psd')).toBe('image/vnd.adobe.photoshop')
    expect([...UPLOAD_MIME_EXTS]).not.toContain('psd')
    expect(mimeOfExt('heic')).toBe('image/heic')
    expect(mimeOfExt('heif')).toBe('image/heif')
    expect([...UPLOAD_MIME_EXTS]).not.toContain('heic')
    expect([...UPLOAD_MIME_EXTS]).not.toContain('heif')
    expect(mimeOfExt('dib')).toBe('image/bmp')
    expect(mimeOfExt('sgi')).toBe('image/x-sgi')
    expect(mimeOfExt('ras')).toBe('image/x-cmu-raster')
    expect(mimeOfExt('fits')).toBe('image/fits')
    expect(mimeOfExt('xps')).toBe('application/vnd.ms-xpsdocument')
    expect(mimeOfExt('pages')).toBe('application/vnd.apple.pages')
    expect(mimeOfExt('mht')).toBe('multipart/related')
    expect(mimeOfExt('au')).toBe('audio/basic')
    expect(mimeOfExt('snd')).toBe('audio/basic')
    expect(mimeOfExt('caf')).toBe('audio/x-caf')
    expect(mimeOfExt('iso')).toBe('application/x-iso9660-image')
    expect(mimeOfExt('cab')).toBe('application/vnd.ms-cab-compressed')
    expect(mimeOfExt('cpio')).toBe('application/x-cpio')
    expect(mimeOfExt('ar')).toBe('application/x-archive')
    expect(mimeOfExt('deb')).toBe('application/vnd.debian.binary-package')
    expect(mimeOfExt('vsdx')).toBe('application/vnd.ms-visio.drawing')
    expect(mimeOfExt('vstm')).toBe('application/vnd.ms-visio.template.macroEnabled.12')
    for (const ext of ['au', 'snd', 'caf', 'iso', 'cab', 'cpio', 'ar', 'deb', 'vsdx']) {
      expect([...UPLOAD_MIME_EXTS]).not.toContain(ext)
    }
    for (const ext of ['dib', 'sgi', 'ras', 'fits', 'xps', 'pages', 'mht']) {
      expect([...UPLOAD_MIME_EXTS]).not.toContain(ext)
    }
    expect(extOfMime('image/jpeg')).toBe('jpg')
    expect(extOfMime('text/plain; charset=utf-8')).toBe('txt')
    expect(
      extOfMime('application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
    ).toBe('docx')
    expect(extOfMime('image/jpg')).toBe('jpg')
    expect(extOfMime('text/x-markdown')).toBe('md')
    expect(extOfMime('application/x-unknown')).toBe('')
  })

  it('图片 MIME 只回图片档,文本导出统一带 charset', () => {
    expect(imageMimeOfFile('a.SVG')).toBe('image/svg+xml')
    expect(imageMimeOfFile('a.mp4')).toBe('image/jpeg')
    expect(imageMimeOfFile('a.mp4', 'image/png')).toBe('image/png')
    expect(textMimeOfExt('md')).toBe('text/markdown;charset=utf-8')
    expect(textMimeOfExt('json')).toBe('application/json;charset=utf-8')
    expect(textMimeOfExt('docx')).toBe('text/plain;charset=utf-8')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
