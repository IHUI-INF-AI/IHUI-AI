// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { GripVertical, X } from 'lucide-react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { SIDEBAR_ICON_ACTION_CLASS, SIDEBAR_MENU_LIST_CLASS } from '@/lib/nav-styles'
import { cn } from '@/lib/utils'
import { NavLink } from './NavLink'
import type { NavItem, RegisterRef } from './types'

export type CustomNavSortableRow = {
  item: NavItem
  label: string
  active: boolean
}

function SortableCustomItem({
  row,
  onCloseMobile,
  registerRef,
  onBeforeNav,
  onRemove,
  removeLabel,
  dragLabel,
}: {
  row: CustomNavSortableRow
  onCloseMobile: () => void
  registerRef: RegisterRef
  onBeforeNav?: (href: string) => void
  onRemove: (href: string) => void
  removeLabel: string
  dragLabel: string
}) {
  const { item, label, active } = row
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.href,
  })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 1 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('group/citem relative', isDragging && 'opacity-90')}
    >
      <NavLink
        item={item}
        collapsed={false}
        active={active}
        label={label}
        onCloseMobile={onCloseMobile}
        registerRef={registerRef}
        onBeforeNav={onBeforeNav}
      />
      <div
        className={cn(
          'absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5 opacity-0 transition-opacity',
          'pointer-events-none group-hover/citem:pointer-events-auto has-[:focus-visible]:pointer-events-auto',
          'group-hover/citem:opacity-100 has-[:focus-visible]:opacity-100 touch-reveal',
          '[@media(hover:none)]:pointer-events-auto',
        )}
      >
        <Tooltip content={dragLabel}>
          <Button
            variant="bare"
            size="icon-xs"
            {...attributes}
            {...listeners}
            aria-label={dragLabel}
            data-testid={`nav-custom-drag-${item.href}`}
            className={cn(
              'flex cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing',
              SIDEBAR_ICON_ACTION_CLASS,
            )}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </Button>
        </Tooltip>
        <Tooltip content={removeLabel}>
          <Button
            variant="bare"
            size="icon-xs"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onRemove(item.href)
            }}
            aria-label={removeLabel}
            data-testid={`nav-custom-remove-${item.href}`}
            className={cn('flex items-center justify-center rounded-md', SIDEBAR_ICON_ACTION_CLASS)}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </Tooltip>
      </div>
    </div>
  )
}

export function CustomNavSortableList({
  rows,
  onReorder,
  onCloseMobile,
  registerRef,
  onBeforeNav,
  onRemove,
  removeLabel,
  dragLabel,
}: {
  rows: CustomNavSortableRow[]
  onReorder: (activeId: string, overId: string) => void
  onCloseMobile: () => void
  registerRef: RegisterRef
  onBeforeNav?: (href: string) => void
  onRemove: (href: string) => void
  removeLabel: string
  dragLabel: string
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const handleDragEnd = React.useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (!over || active.id === over.id) return
      onReorder(String(active.id), String(over.id))
    },
    [onReorder],
  )

  return (
    <DndContext
      // 不写固定 id:桌面侧栏与移动抽屉可能同时挂载两份可拖拽列表,固定 id 会让
      // dnd-kit 生成的无障碍描述节点 id 重复(HTML id 唯一性),交给其内部 useId 自生成。
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={rows.map((r) => r.item.href)} strategy={verticalListSortingStrategy}>
        <div className={SIDEBAR_MENU_LIST_CLASS}>
          {rows.map((row) => (
            <SortableCustomItem
              key={row.item.href}
              row={row}
              onCloseMobile={onCloseMobile}
              registerRef={registerRef}
              onBeforeNav={onBeforeNav}
              onRemove={onRemove}
              removeLabel={removeLabel}
              dragLabel={dragLabel}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
