// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 并发会话新建界面尚未定稿，中文单语先行；待功能收口统一抽取 next-intl 五语词条

'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'

/**
 * 知识二级导航：记忆搜索 / 知识库管理 / RAG 知识库。
 *
 * 三个页面以前都叫“知识库”：/knowledge 其实只搜 Agent 记忆，/knowledge-base 是
 * 文章库，/knowledge-rag 是文档分块与向量检索。先按真实职责把名字分开，
 * 再给同一套胶囊导航，避免用户点进去才发现不是自己要找的那个“知识库”。
 */
const ITEMS = [
  { key: 'memory', href: '/knowledge', label: '记忆搜索' },
  { key: 'base', href: '/knowledge-base', label: '知识库管理' },
  { key: 'rag', href: '/knowledge-rag', label: 'RAG 知识库' },
] as const

const PILL_BASE: CSSProperties = {
  borderRadius: 'var(--radius-lg)',
  padding: '6px 16px',
  fontSize: 13,
  lineHeight: 1.5,
  textDecoration: 'none',
}

export function KnowledgeSubnav({ active }: { active: 'memory' | 'base' | 'rag' }) {
  return (
    <nav aria-label="知识导航" className="flex gap-2 overflow-x-auto pb-1">
      {ITEMS.map((item) => {
        const isActive = item.key === active
        const style: CSSProperties = isActive
          ? {
              ...PILL_BASE,
              fontWeight: 600,
              color: '#fff',
              background: 'var(--color-brand-accent-deep, #4A7A96)',
            }
          : {
              ...PILL_BASE,
              fontWeight: 500,
              color: 'var(--color-text-secondary, #66727d)',
              background: 'var(--color-surface-card, #fff)',
              border: '1px solid var(--color-stroke-default-light, #e8edf2)',
              whiteSpace: 'nowrap',
            }
        return isActive ? (
          <span key={item.key} aria-current="page" style={style}>
            {item.label}
          </span>
        ) : (
          <Link key={item.key} href={item.href} style={style}>
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
