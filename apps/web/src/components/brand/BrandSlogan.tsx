// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'

/**
 * 平台口号科技字标(2026-12-01 科技版定稿)
 *
 * 口径:全站只此一处排版实现,首页 WELCOME 下方与 AI 面板欢迎空态共用。
 * 结构 =「中文品牌前缀」+「AI 光刻芯片」+「信号点」+「主张尾句」:
 * 中文用得意黑 Smiley Sans 的窄斜几何骨;AI 用 Orbitron 700 收进深色芯片,
 * 青色渐变只给机器智能这一块;尾句用深墨蓝,不再用粗下划线。
 * 文案来自 common.brandSlogan(五语言同键),组件只负责排版,不持词条。
 */
export interface BrandSloganProps {
  /** 已翻译的整句口号,形如「智汇AI · 不止于办公」 */
  text: string
  /** hero=首页大标题尺度;panel=AI 面板窄栏尺度 */
  size?: 'hero' | 'panel'
  className?: string
}

export function BrandSlogan({ text, size = 'hero', className }: BrandSloganProps): ReactNode {
  const slogan = text.trim()
  if (!slogan) return null

  const [headPart, ...tailParts] = slogan.split('·')
  const head = (headPart ?? slogan).trim()
  const tail = tailParts.join('·').trim()

  // 只把品牌名里的「AI」抽出来做光刻芯片;其它语言同键也走同一结构。
  const aiMatch = head.match(/AI/i)
  const prefix = aiMatch?.index !== undefined ? head.slice(0, aiMatch.index).trimEnd() : head
  const suffix = aiMatch?.index !== undefined ? head.slice(aiMatch.index + 2).trimStart() : ''
  const hasAI = Boolean(aiMatch)

  return (
    <span
      role="img"
      aria-label={slogan}
      className={[
        'ihui-brand-slogan',
        size === 'hero' ? 'ihui-brand-slogan--hero' : 'ihui-brand-slogan--panel',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span aria-hidden="true" className="ihui-brand-slogan__visual">
        {prefix ? <span className="ihui-brand-slogan__prefix">{prefix}</span> : null}
        {hasAI ? (
          <span className="ihui-brand-slogan__chip">
            <span className="ihui-brand-slogan__ai">AI</span>
          </span>
        ) : null}
        {suffix ? <span className="ihui-brand-slogan__prefix">{suffix}</span> : null}
        {tail ? (
          <>
            <span className="ihui-brand-slogan__dot" />
            <span className="ihui-brand-slogan__tail">{tail}</span>
          </>
        ) : null}
      </span>
    </span>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
