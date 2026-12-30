// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
// @ts-expect-error 无类型 JS 扫描器;判据与生产构建前置守门、提交钩子共用同一份实现
import * as textGlyphClipScan from '../../../../scripts/lib/text-glyph-clip-scan.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')

/**
 * 中文截断文字顶部裁切禁入守卫(2026-12-31 立,李总定规:彻底根治、杜绝复发)。
 *
 * 根因:leading-none 把 line-height 压成 1(小于中文字形自然行盒),元素自身或祖先再叠加
 * truncate / overflow-hidden / line-clamp 时,overflow 隐藏会直接裁掉中文字形顶部。
 * 扫描面与 scripts/check-text-glyph-clip.mjs 完全一致,规则只在 scripts/lib/text-glyph-clip-scan.mjs 一份:
 *   - R1 同元素 leading-none + 截断类
 *   - R2 祖先 leading-none 被截断后代继承
 *   - R3 类名字符串/常量同时含两类
 *
 * 不算违规、有意放行的:
 *   - 固定高度且不含截断文字的徽章/图标/数字(如 h-5 px-1.5 pt-px leading-none)
 *   - 注释与测试文件本身
 *   - 子元素显式写了独立行高、未被祖先 leading-none 继承的截断文字
 */
describe('中文截断文字 leading-none 禁入', () => {
  it('产品面不得出现 leading-none 参与截断文字链路', () => {
    const violations: Array<{ file: string; line: number; rule: string; detail: string }> =
      textGlyphClipScan.scanTextGlyphClipWorktree(repoRoot)
    expect(
      violations,
      `leading-none 叠加截断会裁掉中文文字顶部(李总 2026-12-31 定规):\n${violations
        .map((v) => `${v.file}:${v.line} [${v.rule}] ${v.detail}`)
        .join('\n')}`,
    ).toEqual([])
  })

  it('判据自证:同元素、祖先继承、类名常量均命中,非截断徽章放行', () => {
    const rulesOf = (
      rel: string,
      source: string,
      externalConstants?: Map<string, string>,
    ): string[] =>
      textGlyphClipScan
        .scanTextGlyphClipSource(rel, source, { externalConstants })
        .map((v: { rule: string }) => v.rule)

    expect(
      rulesOf('A.tsx', '<span className="truncate text-sm leading-none">全部功能</span>'),
    ).toEqual(['R1'])
    expect(
      rulesOf(
        'A.tsx',
        '<div className="leading-none"><span className="min-w-0 truncate">社区</span></div>',
      ),
    ).toEqual(['R2'])
    expect(
      rulesOf('A.ts', "export const BASE = 'flex items-center leading-none truncate'"),
    ).toEqual(['R3'])
    expect(
      rulesOf(
        'A.tsx',
        'const View = () => <div className={MENU_BASE}><span className="truncate">AI应用</span></div>',
        new Map([['MENU_BASE', 'flex h-9 items-center leading-none']]),
      ),
    ).toEqual(['R2'])
    expect(
      rulesOf(
        'A.tsx',
        '<span className="inline-flex h-5 items-center rounded px-1.5 pt-px text-size-badge leading-none">VIP</span>',
      ),
    ).toEqual([])
  })
})
