import { describe, expect, it } from 'vitest'
import { UPLOADABLE_EXTS, UPLOAD_VIDEO_EXTS, isUploadVideoName, uploadKindOfName } from '../upload-policy'

describe('upload-policy(上传准入与分型唯一源)', () => {
  it('视频只认后端接得住的 mp4/webm/mov/m4v', () => {
    expect([...UPLOAD_VIDEO_EXTS].sort()).toEqual(['m4v', 'mov', 'mp4', 'webm'])
    expect(isUploadVideoName('clip.MP4?x=1')).toBe(true)
    expect(isUploadVideoName('clip.mov#t=1')).toBe(true)
    expect(isUploadVideoName('clip.avi')).toBe(false)
    expect(isUploadVideoName('clip.mkv')).toBe(false)
    expect(isUploadVideoName('clip.3gp')).toBe(false)
  })

  it('上传分型覆盖图片/视频/文档,未知扩展名归 other', () => {
    expect(uploadKindOfName('photo.JPG')).toBe('image')
    expect(uploadKindOfName('scan.bmp')).toBe('image')
    expect(uploadKindOfName('demo.webm')).toBe('video')
    expect(uploadKindOfName('report.docx')).toBe('document')
    expect(uploadKindOfName('table.csv?x=1')).toBe('document')
    expect(uploadKindOfName('archive.zip')).toBe('document')
    expect(uploadKindOfName('song.mp3')).toBe('other')
    expect(uploadKindOfName('README')).toBe('other')
  })

  it('上传白名单不收 avi/mkv/3gp,但保留 Office 与文本族', () => {
    for (const ext of ['avi', 'mkv', '3gp', 'wmv', 'flv']) {
      expect(UPLOADABLE_EXTS.has(ext), ext).toBe(false)
    }
    for (const ext of ['docx', 'xlsx', 'pptx', 'odt', 'rtf', 'epub', 'csv', 'md', 'json']) {
      expect(UPLOADABLE_EXTS.has(ext), ext).toBe(true)
    }
  })
})
