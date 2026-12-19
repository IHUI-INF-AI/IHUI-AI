// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'

vi.mock('@ihui/api-client', () => ({
  probeEmbed: vi.fn().mockResolvedValue({ success: true, data: { canEmbed: true } }),
  takeScreenshot: vi.fn().mockResolvedValue({ success: true, data: { screenshot: '' } }),
  buildEmbedProxyUrl: (targetUrl: string) =>
    `/api/embed-proxy/raw?url=${encodeURIComponent(targetUrl)}`,
}))

import { normalizeUrl, searchEngineUrl, SEARCH_ENGINE_OPTIONS } from '../work-panel'
import { formatBytes, formatDuration } from '../../components/work-panel/dock-format'

describe('停靠浏览器：搜索引擎与地址规范化', () => {
  it('五个引擎都有唯一 id 与 %s 模板', () => {
    expect(SEARCH_ENGINE_OPTIONS.map((item) => item.id)).toEqual([
      'bing',
      'baidu',
      'google',
      'sogou',
      'duckduckgo',
    ])
    for (const item of SEARCH_ENGINE_OPTIONS) {
      expect(item.template).toContain('%s')
    }
  })

  it('搜索词按所选引擎编码', () => {
    expect(searchEngineUrl('人工智能 办公', 'baidu')).toBe(
      'https://www.baidu.com/s?wd=%E4%BA%BA%E5%B7%A5%E6%99%BA%E8%83%BD%20%E5%8A%9E%E5%85%AC',
    )
  })

  it('未知引擎回落 Bing，不抛错', () => {
    expect(searchEngineUrl('ihui', 'unknown')).toBe('https://www.bing.com/search?q=ihui')
  })

  it('完整协议、裸域名、search: 前缀与搜索词各自走对分支', () => {
    expect(normalizeUrl('https://aizhs.top/a?b=1', 'baidu')).toBe('https://aizhs.top/a?b=1')
    expect(normalizeUrl('aizhs.top/docs', 'baidu')).toBe('https://aizhs.top/docs')
    expect(normalizeUrl('search:停靠浏览器', 'google')).toBe(
      'https://www.google.com/search?q=%E5%81%9C%E9%9D%A0%E6%B5%8F%E8%A7%88%E5%99%A8',
    )
    expect(normalizeUrl('停靠浏览器 快捷键', 'sogou')).toBe(
      'https://www.sogou.com/web?query=%E5%81%9C%E9%9D%A0%E6%B5%8F%E8%A7%88%E5%99%A8%20%E5%BF%AB%E6%8D%B7%E9%94%AE',
    )
    expect(normalizeUrl('   ', 'bing')).toBe('')
  })
})

describe('停靠浏览器：下载体积与耗时格式化', () => {
  it('体积按 1024 进制并保留一位小数', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1023)).toBe('1023 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
  })

  it('耗时按秒/分/时递进', () => {
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(45)).toBe('45s')
    expect(formatDuration(125)).toBe('2m 5s')
    expect(formatDuration(3661)).toBe('1h 1m')
  })
})
