// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LiveStreamPlayer 的 URL 分流判据。
 *
 * 守住两条真实链路:
 * - 自建 MediaMTX / SRS 的 HLS 直链(.m3u8)必须进 LivePlayer,不能塞 iframe;
 * - B 站活动播放器(普通 https 页面、无媒体扩展名)必须进 iframe,不能当 HLS 拉。
 */
import { describe, expect, it } from 'vitest'

import {
  isEmbeddablePageUrl,
  isPlayableMediaUrl,
} from '../live-stream-url'

describe('LiveStreamPlayer URL 分流', () => {
  it('HLS / 渐进媒体直链进 LivePlayer', () => {
    expect(isPlayableMediaUrl('https://live.aizhs.top/live/test/index.m3u8')).toBe(true)
    expect(isPlayableMediaUrl('https://live.aizhs.top/live/test/index.m3u8?token=x')).toBe(true)
    expect(isPlayableMediaUrl('http://127.0.0.1:8888/live/test/index.m3u8')).toBe(true)
    expect(isPlayableMediaUrl('https://cdn.example.com/a.mp4')).toBe(true)
    expect(isPlayableMediaUrl('https://cdn.example.com/a.webm')).toBe(true)
  })

  it('B 站活动播放器走 iframe', () => {
    const bili =
      'https://www.bilibili.com/blackboard/live/live-activity-player.html?cid=23058&danmaku=0'
    expect(isPlayableMediaUrl(bili)).toBe(false)
    expect(isEmbeddablePageUrl(bili)).toBe(true)
  })

  it('抖音首页/普通外链走 iframe', () => {
    expect(isEmbeddablePageUrl('https://www.douyin.com/')).toBe(true)
    expect(isEmbeddablePageUrl('https://live.bilibili.com/')).toBe(true)
  })

  it('rtmp 不伪装成可播放媒体,交给占位分支', () => {
    expect(isPlayableMediaUrl('rtmp://127.0.0.1:1935/live/test')).toBe(false)
    expect(isEmbeddablePageUrl('rtmp://127.0.0.1:1935/live/test')).toBe(false)
  })

  it('空值与相对路径不误判', () => {
    expect(isPlayableMediaUrl('')).toBe(false)
    expect(isEmbeddablePageUrl('')).toBe(false)
    expect(isEmbeddablePageUrl('/live/test')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
