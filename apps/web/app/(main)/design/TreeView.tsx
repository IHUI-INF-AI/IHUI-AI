// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { rnRadius } from '@ihui/design-tokens'

import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { TreeNode } from './design-types'

/** 递归渲染树节点(可折叠/展开,点击节点 postMessage 高亮 iframe 元素)。 */
export function TreeView({
  node,
  depth,
  selectedElementId,
  onSelect,
}: {
  node: TreeNode
  depth: number
  selectedElementId: string
  onSelect: (n: TreeNode) => void
}) {
  const [collapsed, setCollapsed] = useState(depth >= 2)
  const hasChildren = node.children.length > 0
  const isSelected = selectedElementId === node.id || (!selectedElementId && depth === 0)
  const label =
    node.tagName +
    (node.id ? `#${node.id}` : '') +
    (node.className ? `.${node.className.split(/\s+/)[0]}` : '')
  return (
    <div>
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={() => {
          onSelect(node)
          if (hasChildren) setCollapsed((v) => !v)
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          width: '100%',
          padding: '3px 6px',
          border: 'none',
          background: isSelected ? 'var(--accent-soft, rgba(0,0,0,0.06))' : 'transparent',
          borderRadius: rnRadius.md,
          textAlign: 'left',
          fontSize: 'var(--text-caption)',
          cursor: 'pointer',
          color: 'var(--text, inherit)',
        }}
      >
        <span style={{ width: 10, fontSize: 'var(--text-badge)', color: 'var(--muted)' }}>
          {hasChildren ? (
            collapsed ? (
              <ChevronRight size={10} />
            ) : (
              <ChevronDown size={10} />
            )
          ) : (
            <span>·</span>
          )}
        </span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>{label}</span>
      </Button>
      {!collapsed && hasChildren && (
        <div style={{ paddingLeft: 12 }}>
          {node.children.map((child, i) => (
            <TreeView
              key={`${child.tagName}-${child.index}-${i}`}
              node={child}
              depth={depth + 1}
              selectedElementId={selectedElementId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
