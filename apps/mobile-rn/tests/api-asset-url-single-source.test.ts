// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * API 静态素材地址单一出口(第 25 笔收编)。
 *
 * 守的是什么:两个屏曾各写一份 `toAbsolute`,逐字相同。这段判断在共享层**已经有
 * 唯一实现** `joinUrl(baseUrl, path)` —— 分支就是「绝对 URL 原样 → base 去尾斜杠 →
 * 相对路径补一个斜杠」。
 *
 * 手写副本的漏网很典型:只认 `http(s)`,而共享实现还认 `file:` / `data:` / `blob:` /
 * `wxfile:` / `ph:`。漏一种就会在某个机型上把本地图片拼成
 * `https://api...file:///...`,而界面上只表现为一张白块 —— 不会报错。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  resolveAgentAvatarUrl,
  resolveApiAssetUrl,
  resolveContentCoverUrl,
  resolveStoredFileUrl,
} from '../src/lib/api-asset-url'
import { resolveWebAssetUrl } from '../src/lib/web-asset-url'
import { API_BASE_URL } from '../src/lib/config'

const SCREENS = ['src/screens/CirclePostScreen.tsx', 'src/screens/NewsCategoryScreen.tsx']

describe('API 静态素材地址单一出口', () => {
  it('两屏都不再自造 toAbsolute', () => {
    for (const rel of SCREENS) {
      const src = readFileSync(resolve(__dirname, '..', rel), 'utf8')
      expect(src, `${rel} 应 import 出口`).toContain("from '../lib/api-asset-url'")
      expect(src, `${rel} 不应再定义 toAbsolute`).not.toMatch(/function toAbsolute\(/)
      expect(src, `${rel} 不应再直接引用 API_BASE_URL 拼串`).not.toContain('API_BASE_URL')
    }
  })

  it('站内相对路径拼到 API 底座,带不带前导斜杠都只多一个斜杠', () => {
    const base = API_BASE_URL.replace(/\/$/, '')
    expect(resolveApiAssetUrl('/uploads/a.webp')).toBe(`${base}/uploads/a.webp`)
    expect(resolveApiAssetUrl('uploads/a.webp')).toBe(`${base}/uploads/a.webp`)
  })

  it('已是绝对 URL / 本地 URI 的一律原样透传(共享 joinUrl 的增益)', () => {
    for (const raw of [
      'https://cdn.example.com/a.webp',
      'http://cdn.example.com/a.webp',
      'data:image/png;base64,AAA',
      'file:///tmp/a.webp',
      'blob:https://x/abc',
    ]) {
      expect(resolveApiAssetUrl(raw)).toBe(raw)
    }
  })

  it('内容封面按来源分流：站内静态图走 Web 底座,上传图走 API 底座', () => {
    expect(resolveContentCoverUrl('/images/content-covers/ai-01.jpg')).toBe(
      resolveWebAssetUrl('/images/content-covers/ai-01.jpg'),
    )
    expect(resolveContentCoverUrl('/images/content-covers/ai-01.jpg')).not.toContain('/api/')
    // 智能体头像 / 品牌 Logo 等静态资源同样位于 Web 站点根目录
    expect(resolveContentCoverUrl('/agents/agent/example.webp')).toBe(
      resolveWebAssetUrl('/agents/agent/example.webp'),
    )
    expect(resolveContentCoverUrl('/brands/openai.svg')).toBe(
      resolveWebAssetUrl('/brands/openai.svg'),
    )
    expect(resolveContentCoverUrl('/uploads/a.webp')).toBe(resolveApiAssetUrl('/uploads/a.webp'))
    expect(resolveContentCoverUrl('/api/files/a.webp')).toBe(
      resolveApiAssetUrl('/api/files/a.webp'),
    )
    expect(resolveContentCoverUrl('https://cdn.example.com/a.jpg')).toBe(
      'https://cdn.example.com/a.jpg',
    )
    // 历史误拼到 Web 底座的 /uploads 地址统一纠偏回 API 底座
    expect(resolveContentCoverUrl(resolveWebAssetUrl('/uploads/agents/stale.webp'))).toBe(
      resolveApiAssetUrl('/uploads/agents/stale.webp'),
    )
    expect(resolveContentCoverUrl(null)).toBeUndefined()
    expect(resolveStoredFileUrl(resolveWebAssetUrl('/uploads/stored.webp')!)).toBe(
      resolveApiAssetUrl('/uploads/stored.webp'),
    )
    expect(resolveContentCoverUrl('  ')).toBeUndefined()
    // 本地选择器返回的 content:// / ph:// 等本地 URI 原样透传，不能被拼成站点地址
    for (const local of [
      'content://media/external/images/1',
      'file:///tmp/a.jpg',
      'ph://asset-id',
      'data:image/png;base64,AAA',
    ]) {
      expect(resolveContentCoverUrl(local)).toBe(local)
    }
  })

  it('智能体上传头像同样按来源分流，不走错底座', () => {
    expect(resolveAgentAvatarUrl('/uploads/agents/a.webp')).toBe(
      resolveApiAssetUrl('/uploads/agents/a.webp'),
    )
    expect(resolveAgentAvatarUrl('/agents/coze/a.webp')).toBe(
      resolveWebAssetUrl('/agents/coze/a.webp'),
    )
  })

  it('底座尾斜杠不会拼出双斜杠', () => {
    expect(resolveApiAssetUrl('/x')).not.toMatch(/[^:]\/\/x$/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
