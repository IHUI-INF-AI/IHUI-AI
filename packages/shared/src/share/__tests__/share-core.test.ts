// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  buildCopyValue,
  buildShareText,
  buildSiteShareUrl,
  canShareToWechat,
  copyActionKind,
  isHttpShareUrl,
  normalizeSharePayload,
  resolveShareChannels,
  shareHasContent,
  SITE_ORIGIN,
} from '../share-core'

describe('share-core:全端分享唯一纯逻辑', () => {
  it('SITE_ORIGIN / buildSiteShareUrl 统一站内分享链接基址与斜杠', () => {
    expect(SITE_ORIGIN).toBe('https://www.aizhs.top')
    expect(buildSiteShareUrl('/news/1')).toBe('https://www.aizhs.top/news/1')
    expect(buildSiteShareUrl('news/1')).toBe('https://www.aizhs.top/news/1')
    expect(buildSiteShareUrl(' /chat/share/abc ')).toBe('https://www.aizhs.top/chat/share/abc')
    expect(buildSiteShareUrl('')).toBe('https://www.aizhs.top')
    expect(buildSiteShareUrl('https://example.com/x')).toBe('https://example.com/x')
  })

  it('normalizeSharePayload 裁空白并丢掉空字段', () => {
    expect(
      normalizeSharePayload({
        title: '  标题  ',
        text: '   ',
        url: '  https://aizhs.top/a  ',
        fileUri: '',
        imageUrl: ' https://aizhs.top/cover.png ',
      }),
    ).toEqual({
      title: '标题',
      url: 'https://aizhs.top/a',
      imageUrl: 'https://aizhs.top/cover.png',
    })
  })

  it('shareHasContent 只认 url/text/fileUri/imageUrl,只有 title 不算有内容', () => {
    expect(shareHasContent({})).toBe(false)
    expect(shareHasContent({ title: '只有标题' })).toBe(false)
    expect(shareHasContent({ text: '正文' })).toBe(true)
    expect(shareHasContent({ url: 'https://aizhs.top' })).toBe(true)
    expect(shareHasContent({ fileUri: 'file:///tmp/a.pdf' })).toBe(true)
    expect(shareHasContent({ imageUrl: 'https://aizhs.top/a.png' })).toBe(true)
  })

  it('isHttpShareUrl / canShareToWechat 只认 http(s),file:// 与纯文本不算', () => {
    expect(isHttpShareUrl('https://aizhs.top')).toBe(true)
    expect(isHttpShareUrl('http://aizhs.top')).toBe(true)
    expect(isHttpShareUrl('  HTTPS://aizhs.top  ')).toBe(true)
    expect(isHttpShareUrl('file:///tmp/a.png')).toBe(false)
    expect(isHttpShareUrl('weixin://dl/business')).toBe(false)
    expect(isHttpShareUrl(undefined)).toBe(false)
    expect(canShareToWechat({ url: 'https://aizhs.top' })).toBe(true)
    expect(canShareToWechat({ url: 'file:///tmp/a.png' })).toBe(false)
    expect(canShareToWechat({ text: '纯文本' })).toBe(false)
  })

  it('buildShareText:正文 + 链接拼成两行;链接已在正文里不重复拼', () => {
    expect(buildShareText({ text: '看这个', url: 'https://aizhs.top/a' })).toBe(
      '看这个\nhttps://aizhs.top/a',
    )
    expect(buildShareText({ text: '看这个 https://aizhs.top/a', url: 'https://aizhs.top/a' })).toBe(
      '看这个 https://aizhs.top/a',
    )
    expect(buildShareText({ text: '只有正文' })).toBe('只有正文')
    expect(buildShareText({ url: 'https://aizhs.top' })).toBe('https://aizhs.top')
  })

  it('buildShareText 兜底:没有 text/url 时依次回落 fileUri 再 imageUrl，安卓也有正文可发', () => {
    expect(buildShareText({ fileUri: 'file:///tmp/a.pdf' })).toBe('file:///tmp/a.pdf')
    expect(buildShareText({ imageUrl: 'https://aizhs.top/a.png' })).toBe('https://aizhs.top/a.png')
    expect(
      buildShareText({ fileUri: 'file:///tmp/a.pdf', imageUrl: 'https://aizhs.top/a.png' }),
    ).toBe('file:///tmp/a.pdf')
    expect(buildShareText({ title: '只有标题' })).toBe('')
  })

  it('buildCopyValue 有链接优先复制链接,否则复制文本', () => {
    expect(buildCopyValue({ url: ' https://aizhs.top ', text: '正文' })).toBe('https://aizhs.top')
    expect(buildCopyValue({ text: ' 正文 ' })).toBe('正文')
    expect(buildCopyValue({ fileUri: 'file:///tmp/a.pdf' })).toBe('')
  })

  it('copyActionKind 给复制动作定名:link / text / none', () => {
    expect(copyActionKind({ url: 'https://aizhs.top', text: '正文' })).toBe('link')
    expect(copyActionKind({ text: '正文' })).toBe('text')
    expect(copyActionKind({ fileUri: 'file:///tmp/a.pdf' })).toBe('none')
    expect(copyActionKind({})).toBe('none')
  })

  it('resolveShareChannels 有微信且是 http 链接:微信好友/朋友圈 → 复制 → 系统分享', () => {
    expect(
      resolveShareChannels(
        { title: '标题', text: '正文', url: 'https://aizhs.top/a' },
        { wechatAvailable: true },
      ),
    ).toEqual(['wechat-session', 'wechat-timeline', 'copy', 'system'])
  })

  it('resolveShareChannels 微信不可用:从复制开始,不出现微信项', () => {
    expect(
      resolveShareChannels({ url: 'https://aizhs.top/a' }, { wechatAvailable: false }),
    ).toEqual(['copy', 'system'])
  })

  it('resolveShareChannels 非 http 链接(如 file://)不出现微信项', () => {
    expect(
      resolveShareChannels(
        { title: '文件', fileUri: 'file:///tmp/a.pdf' },
        { wechatAvailable: true },
      ),
    ).toEqual(['system'])
  })

  it('resolveShareChannels 纯文本:复制文本 + 系统分享;空载荷什么都不给', () => {
    expect(resolveShareChannels({ text: '正文' }, { wechatAvailable: true })).toEqual([
      'copy',
      'system',
    ])
    expect(resolveShareChannels({ title: '只有标题' }, { wechatAvailable: true })).toEqual([])
    expect(resolveShareChannels({}, { wechatAvailable: true })).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
