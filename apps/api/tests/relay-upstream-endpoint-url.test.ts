// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { upstreamEndpointUrl } from '../src/services/relay-upstream-forwarder.js'

/**
 * 上游端点拼接判据(2026-12-11 立)。
 *
 * 钉住的是一次真实事故:旧实现「只要不以 /v{n} 结尾就补 /v1」,
 * 把已经配到完整 API 分段的上游拼坏 ——
 *   pollinations  https://text.pollinations.ai/openai → .../openai/v1/chat/completions(404)
 *   gemini        .../v1beta/openai → .../v1beta/openai/v1/chat/completions
 * 新口径:**只有裸域名才补 /v1**,带路径的一律信任配置。
 * 这些用例就是那两类形态的对照组,任何一侧被改回去都必须先红。
 */
describe('upstreamEndpointUrl', () => {
  it('裸域名补 /v1(deepseek 根域名、本机 ollama)', () => {
    expect(upstreamEndpointUrl('https://api.deepseek.com', 'chat')).toBe(
      'https://api.deepseek.com/v1/chat/completions',
    )
    expect(upstreamEndpointUrl('http://127.0.0.1:11434', 'chat')).toBe(
      'http://127.0.0.1:11434/v1/chat/completions',
    )
  })

  it('/v{n} 结尾不重复补(openai / 智谱 v4)', () => {
    expect(upstreamEndpointUrl('https://api.openai.com/v1', 'chat')).toBe(
      'https://api.openai.com/v1/chat/completions',
    )
    expect(upstreamEndpointUrl('https://open.bigmodel.cn/api/paas/v4', 'chat')).toBe(
      'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    )
  })

  it('带路径但无版本段时原样拼接,绝不再补 /v1(今次事故的两条)', () => {
    expect(upstreamEndpointUrl('https://text.pollinations.ai/openai', 'chat')).toBe(
      'https://text.pollinations.ai/openai/chat/completions',
    )
    expect(
      upstreamEndpointUrl('https://generativelanguage.googleapis.com/v1beta/openai', 'chat'),
    ).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions')
  })

  it('尾部斜杠归一化后仍按同一口径判断', () => {
    expect(upstreamEndpointUrl('https://text.pollinations.ai/openai/', 'chat')).toBe(
      'https://text.pollinations.ai/openai/chat/completions',
    )
    expect(upstreamEndpointUrl('https://api.openai.com/v1///', 'chat')).toBe(
      'https://api.openai.com/v1/chat/completions',
    )
  })

  it('images 端点走同一条 base 判定', () => {
    expect(upstreamEndpointUrl('https://api.openai.com/v1', 'images')).toBe(
      'https://api.openai.com/v1/images/generations',
    )
    expect(upstreamEndpointUrl('https://aihorde.net/api/v2', 'images')).toBe(
      'https://aihorde.net/api/v2/images/generations',
    )
  })

  it('非法 URL 不抛错,退回旧口径补 /v1', () => {
    expect(upstreamEndpointUrl('not-a-url', 'chat')).toBe('not-a-url/v1/chat/completions')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
