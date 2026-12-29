// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { MiniMap, Panel } from '@xyflow/react'
import { Map as MapIcon, Minimize2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

const MINIMAP_COLLAPSED_STORAGE_KEY = 'ihui:canvas-minimap-collapsed'

/**
 * 无限画布右下角概览图:沿用 React Flow MiniMap 负责缩略映射与点击/拖拽导航,
 * 外层只补可最小化/展开的卡片壳(2026-12-30 李总定规:概览图要清爽、可收起)。
 */
export function CanvasMinimap() {
  const t = useTranslations('canvasUi')
  const [collapsed, setCollapsed] = React.useState(false)

  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(MINIMAP_COLLAPSED_STORAGE_KEY) === '1')
    } catch {
      // 隐私模式下 localStorage 不可用时保持默认展开态
    }
  }, [])

  const updateCollapsed = React.useCallback((next: boolean) => {
    setCollapsed(next)
    try {
      window.localStorage.setItem(MINIMAP_COLLAPSED_STORAGE_KEY, next ? '1' : '0')
    } catch {
      // 无法写入本地存储时只影响跨刷新记忆,不影响本次收起/展开
    }
  }, [])

  if (collapsed) {
    return (
      <Panel
        position="bottom-right"
        data-testid="canvas-minimap"
        data-minimap-state="collapsed"
        className="!m-3"
      >
        <Tooltip content={t('expandMinimap')}>
          <Button
            type="button"
            variant="outline"
            size="xs"
            data-testid="canvas-minimap-expand"
            aria-label={t('expandMinimap')}
            aria-expanded={false}
            onClick={() => updateCollapsed(false)}
            className="gap-1.5 bg-card text-muted-foreground shadow-elevation-sm hover:text-foreground"
          >
            <MapIcon />
            <span>{t('minimap')}</span>
          </Button>
        </Tooltip>
      </Panel>
    )
  }

  return (
    <Panel
      position="bottom-right"
      data-testid="canvas-minimap"
      data-minimap-state="expanded"
      className="!m-3"
    >
      <div className="w-[172px] overflow-hidden rounded-lg border border-line-container bg-card shadow-elevation-sm">
        <div className="flex h-8 items-center justify-between border-b border-line-divider pl-2.5 pr-1">
          <span className="text-caption font-medium text-muted-foreground">{t('minimap')}</span>
          <Tooltip content={t('minimizeMinimap')}>
            <Button
              type="button"
              variant="icon-muted"
              size="icon-2xs"
              data-testid="canvas-minimap-collapse"
              aria-label={t('minimizeMinimap')}
              aria-expanded={true}
              onClick={() => updateCollapsed(true)}
            >
              <Minimize2 />
            </Button>
          </Tooltip>
        </div>
        <div className="bg-muted-soft/35 p-1.5 [&_svg]:block">
          <MiniMap
            pannable
            zoomable
            nodeColor={(node) =>
              node.selected
                ? 'var(--color-muted-foreground)'
                : 'var(--color-line-container-strong)'
            }
            nodeStrokeWidth={0}
            nodeBorderRadius={3}
            ariaLabel={t('minimap')}
            style={{
              width: 160,
              height: 96,
              position: 'static',
              margin: 0,
              background: 'transparent',
            }}
            className="!bg-transparent"
            maskColor="rgba(127,127,127,0.14)"
          />
        </div>
      </div>
    </Panel>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
