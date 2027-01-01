// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { renderArtifactOgSvg } from '../src/services/relay-magpie-artifacts-og.js'

describe('artifact OG preview font outline', () => {
  it('把标题、描述与首字母转成项目字体轮廓，不依赖查看端字体', () => {
    const svg = renderArtifactOgSvg({
      id: 'demo-artifact',
      title: '智汇AI 分享标题',
      description: '这是一段用于预览卡的描述文字',
    })
    expect(svg).not.toContain('<text ')
    expect(svg).toContain('aria-label="智汇AI 分享标题"')
    expect(svg).toContain('aria-label="这是一段用于预览卡的描述文字"')
    expect(svg).toContain('fill-opacity="0.82"')
    expect((svg.match(/<path /g) ?? []).length).toBeGreaterThan(20)
  })
})
