// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 社区广场 /community/plaza 圈子卡片封面回归（2026-12-22）。
 *
 * 题面:社区广场页「圈子」里看不到圈子图片。
 * 实测根因两层:
 *  ① CirclesPanel 只画了一个 Circle 图标占位,其 CircleItem 类型根本没有 coverImage 字段;
 *  ② 库内 5 个存量圈子的 cover_image 全为 NULL(建圈入口无封面上传)。
 * 本文件钉:
 *  - 跨端唯一兜底 resolveCircleCover(空封面回落站内默认图,自定义原样保留);
 *  - 6 张封面图真实落盘 apps/web/public/images/circle-covers/;
 *  - 源码锁:社区广场/社区首页/RN 圈子广场同读该兜底,广场卡片用 CommunityCover 渲染。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_CIRCLE_COVER_PATH, resolveCircleCover } from '@ihui/shared/constants'

describe('社区广场圈子卡片封面', () => {
  it('空封面回落站内默认封面,自定义封面原样保留', () => {
    expect(DEFAULT_CIRCLE_COVER_PATH).toBe('/images/circle-covers/default.webp')
    expect(resolveCircleCover(null)).toBe(DEFAULT_CIRCLE_COVER_PATH)
    expect(resolveCircleCover('')).toBe(DEFAULT_CIRCLE_COVER_PATH)
    expect(resolveCircleCover('   ')).toBe(DEFAULT_CIRCLE_COVER_PATH)
    expect(resolveCircleCover('/images/circle-covers/ai-learning.webp')).toBe(
      '/images/circle-covers/ai-learning.webp',
    )
  })

  it('6 张封面图真实落盘在 apps/web/public/images/circle-covers/', () => {
    const dir = resolve(__dirname, '..', 'public', 'images', 'circle-covers')
    const names = [
      'ai-learning.webp',
      'prompt-engineering.webp',
      'indie-developer.webp',
      'parenting-education.webp',
      'productivity-tools.webp',
      'default.webp',
    ]
    for (const name of names) {
      expect(existsSync(join(dir, name)), `缺少封面图 ${name}`).toBe(true)
    }
  })

  it('源码锁:社区广场圈子卡片渲染 coverImage,社区首页/RN 圈子广场同口径', () => {
    const root = resolve(__dirname, '..')
    const read = (rel: string) => readFileSync(join(root, rel), 'utf8')
    const panel = read('app/(main)/community/plaza/CirclesPanel.tsx')
    expect(panel).toMatch(/import \{ CommunityCover \} from '\.\.\/_shared\/ui'/)
    expect(panel).toMatch(/resolveCircleCover\(c\.coverImage\)/)
    expect(panel).not.toMatch(/bg-primary\/10 text-primary/)
    const types = read('app/(main)/community/plaza/types.ts')
    expect(types).toMatch(/coverImage\?: string \| null/)
    const home = read('app/(main)/community/HomeDynamics.tsx')
    expect(home).toMatch(/CommunityCover/)
    expect(home).toMatch(/resolveCircleCover\(c\.coverImage\)/)
    const rn = readFileSync(
      resolve(root, '..', 'mobile-rn', 'src', 'screens', 'CircleIndexScreen.tsx'),
      'utf8',
    )
    expect(rn).toMatch(/resolveCircleCover\(item\.coverImage\)/)
    expect(rn).toMatch(/resolveWebAssetUrl\(cover\)/)
  })
})
