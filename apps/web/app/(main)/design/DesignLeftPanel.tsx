// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { rnRadius } from '@ihui/design-tokens'

import { useTranslations } from 'next-intl'
import type { DesignPreview } from '@ihui/shared/design/element'
import { Tooltip } from '@/components/feedback'
import type { TreeNode } from './design-types'
import { TreeView } from './TreeView'

interface DesignLeftPanelProps {
  previewsLoading: boolean
  previewsError: string
  previews: DesignPreview[]
  onLoadPreview: (p: DesignPreview) => void
  currentPreviewId: string
  dateFormatter: Intl.DateTimeFormat
  tree: TreeNode
  selectedElementId: string
  onSelectTreeNode: (node: TreeNode) => void
}

export function DesignLeftPanel({
  previewsLoading,
  previewsError,
  previews,
  onLoadPreview,
  currentPreviewId,
  dateFormatter,
  tree,
  selectedElementId,
  onSelectTreeNode,
}: DesignLeftPanelProps) {
  const t = useTranslations()
  return (
    <section
      style={{
        // 工作区 806px 宽时四栏总和会超宽:220/280/280 固定不缩 → 画布被挤到 16px、右栏被裁 42px。
        // 改可收缩 + 下限(卡在 150px),窄宽度让四栏整体适配卡片;宽屏(基准值)不变。
        flex: '0 1 220px',
        minWidth: 150,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          maxHeight: '40%',
          overflow: 'auto',
          flexShrink: 0,
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: 'var(--text-body-sm)',
            fontWeight: 'var(--font-weight-semibold)',
          }}
        >
          {t('design.previewList')}
        </h3>
        {previewsLoading && (
          <span style={{ fontSize: 'var(--text-label)', color: 'var(--muted)' }}>
            {t('common.loading')}
          </span>
        )}
        {previewsError && (
          <span style={{ fontSize: 'var(--text-label)', color: 'var(--danger, #dc2626)' }}>
            {t('design.loadFailed')}: {previewsError}
          </span>
        )}
        {!previewsLoading && !previewsError && previews.length === 0 && (
          <span style={{ fontSize: 'var(--text-label)', color: 'var(--muted)' }}>
            {t('design.noPreviews')}
          </span>
        )}
        {previews.map((p) => (
          <Tooltip key={p.id} content={t('design.loadPreview')}>
            <Button
              variant="bare"
              size="auto"
              type="button"
              onClick={() => onLoadPreview(p)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                textAlign: 'left',
                padding: '6px 8px',
                border: '1px solid var(--border)',
                borderRadius: rnRadius.md,
                background:
                  currentPreviewId === p.id
                    ? 'var(--accent-soft, rgba(0,0,0,0.04))'
                    : 'var(--card)',
                cursor: 'pointer',
              }}
            >
              <span
                style={{ fontSize: 'var(--text-label)', fontWeight: 'var(--font-weight-medium)' }}
              >
                {p.name}
              </span>
              <span style={{ fontSize: 'var(--text-caption)', color: 'var(--muted)' }}>
                {dateFormatter.format(new Date(p.createdAt))}
              </span>
            </Button>
          </Tooltip>
        ))}
      </div>

      {/* 组件树面板 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          flex: 1,
          overflow: 'auto',
          minHeight: 0,
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: 'var(--text-body-sm)',
            fontWeight: 'var(--font-weight-semibold)',
          }}
        >
          {t('design.componentTree.title')}
        </h3>
        {tree.children.length === 0 ? (
          <span style={{ fontSize: 'var(--text-label)', color: 'var(--muted)' }}>
            {t('design.componentTree.empty')}
          </span>
        ) : (
          tree.children.map((child, i) => (
            <TreeView
              key={`${child.tagName}-${child.index}-${i}`}
              node={child}
              depth={0}
              selectedElementId={selectedElementId}
              onSelect={onSelectTreeNode}
            />
          ))
        )}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
