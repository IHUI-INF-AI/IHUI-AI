// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'

/**
 * 平台口号字标（2026-12-02 统一字体版）
 *
 * 不加载字体包、不手绘字形：主句与副句都使用项目统一字体 `var(--font-sans)`。
 * 首页在 `.font-scope-marketing` 内取 `HarmonyOS Sans SC Home`；AI 面板沿用
 * 全局 `HarmonyOS Sans SC`，两侧同源。版式只做层级：主句重、紧、大，
 * 副句轻、宽、静；只给 `AI` 一处品牌青。全站只此一处实现。
 */
export interface BrandSloganProps {
  /** 已翻译的整句口号，形如「智汇AI · 不止于办公」 */
  text: string
  /** hero=首页大标题尺度；panel=AI 面板窄栏尺度 */
  size?: 'hero' | 'panel'
  className?: string
}

function splitSlogan(text: string): { main: string; tail: string } {
  const separator = text.indexOf('·')
  if (separator === -1) return { main: text.trim(), tail: '' }
  return {
    main: text.slice(0, separator).trim(),
    tail: text.slice(separator + 1).trim(),
  }
}

export function BrandSlogan({ text, size = 'hero', className }: BrandSloganProps): ReactNode {
  const slogan = text.trim()
  if (!slogan) return null

  const { main, tail } = splitSlogan(slogan)
  const isChinese = /[\u3400-\u9fff]/.test(main)
  const aiIndex = /AI$/i.test(main) ? main.length - 2 : -1

  return (
    <span
      role="img"
      aria-label={slogan}
      className={[
        'ihui-brand-slogan',
        size === 'hero' ? 'ihui-brand-slogan--hero' : 'ihui-brand-slogan--panel',
        isChinese ? 'ihui-brand-slogan--mark' : 'ihui-brand-slogan--fallback',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {isChinese ? (
        <>
          <span aria-hidden="true" className="ihui-brand-slogan__main">
            {aiIndex >= 0 ? (
              <>
                {main.slice(0, aiIndex)}
                <span className="ihui-brand-slogan__accent">
                  <span className="ihui-brand-slogan__accent-a">
                    {main.slice(aiIndex, aiIndex + 1)}
                  </span>
                  <span className="ihui-brand-slogan__accent-i">{main.slice(aiIndex + 1)}</span>
                </span>
              </>
            ) : (
              main
            )}
          </span>
          {tail && (
            <span aria-hidden="true" className="ihui-brand-slogan__tail">
              {tail}
            </span>
          )}
        </>
      ) : (
        <span aria-hidden="true" className="ihui-brand-slogan__fallback-text">
          {slogan}
        </span>
      )}
    </span>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
