// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Building2, ChevronRight, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Loading, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { fetchDeptList } from './helpers'
import { ErrorState } from '@/components/common/ErrorState'
import type { DeptItem } from './types'

type TFn = (key: string, values?: Record<string, string | number>) => string

interface DeptNode extends DeptItem {
  children: DeptNode[]
}

interface Props {
  selectedId: string | null
  onSelect: (id: string | null) => void
}

function buildTree(list: DeptItem[]): DeptNode[] {
  const map = new Map<number, DeptNode>()
  list.forEach((d) => map.set(d.deptId, { ...d, children: [] }))
  const roots: DeptNode[] = []
  map.forEach((node) => {
    const parent = map.get(node.parentId)
    if (parent && parent !== node) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  })
  return roots
}

function filterTree(nodes: DeptNode[], keyword: string): DeptNode[] {
  if (!keyword) return nodes
  const kw = keyword.toLowerCase()
  const walk = (list: DeptNode[]): DeptNode[] => {
    const out: DeptNode[] = []
    list.forEach((n) => {
      const matched = n.deptName.toLowerCase().includes(kw)
      const kids = walk(n.children)
      if (matched || kids.length > 0) {
        out.push({ ...n, children: kids })
      }
    })
    return out
  }
  return walk(nodes)
}

function TreeNode({
  node,
  depth,
  selectedId,
  onSelect,
  forceExpand,
}: {
  node: DeptNode
  depth: number
  selectedId: string | null
  onSelect: (id: string | null) => void
  forceExpand: boolean
}) {
  const t = useTranslations('admin.deptTree') as unknown as TFn
  const [expanded, setExpanded] = React.useState(true)
  const isOpen = forceExpand || expanded
  const hasChildren = node.children.length > 0
  const idStr = String(node.deptId)
  const selected = selectedId === idStr
  return (
    <div>
      <div
        className={cn(
          'flex h-8 items-center gap-1 rounded-md pr-2 text-body transition-colors hover:bg-accent',
          selected && 'bg-primary/10 font-medium',
        )}
        style={{ paddingLeft: `${depth * 12 + 4}px` }}
      >
        {hasChildren ? (
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setExpanded((v) => !v)
            }}
            className="flex shrink-0 text-muted-foreground hover:bg-accent-foreground/10"
            aria-label={isOpen ? t('collapse') : t('expand')}
          >
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </Button>
        ) : (
          <span className="w-5 shrink-0" />
        )}
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={() => onSelect(idStr)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{node.deptName}</span>
        </Button>
      </div>
      {hasChildren && isOpen && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.deptId}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              forceExpand={forceExpand}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export function DeptTree({ selectedId, onSelect }: Props) {
  const t = useTranslations('admin.deptTree') as unknown as TFn
  const [keyword, setKeyword] = React.useState('')
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'dept', 'list'],
    queryFn: fetchDeptList,
    staleTime: 5 * 60 * 1000,
  })

  const tree = React.useMemo(() => {
    const built = buildTree(data?.list ?? [])
    return filterTree(built, keyword.trim())
  }, [data, keyword])

  const forceExpand = keyword.trim().length > 0

  return (
    <div className="flex h-full flex-col rounded-lg bg-card">
      <div className="flex h-9 shrink-0 items-center px-3 text-label font-medium text-muted-foreground">
        {t('title')}
      </div>
      <div className="shrink-0 p-2">
        <SearchInput
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchAria')}
          size="sm"
          className="pl-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] text-label"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1">
        <TapTarget
          type="button"
          onClick={() => onSelect(null)}
          className={cn(
            'mb-1 flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-body transition-colors hover:bg-accent',
            selectedId === null && 'bg-primary/10 font-medium',
          )}
        >
          <Users className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{t('allUsers')}</span>
        </TapTarget>
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
          </div>
        ) : error ? (
          <ErrorState
            dense
            message={t('loadFailed')}
            onRetry={() => void refetch()}
            retryLabel={t('retry')}
          />
        ) : tree.length === 0 ? (
          <div className="px-2 py-6 text-center text-label text-muted-foreground">
            {keyword.trim() ? t('noMatch') : t('empty')}
          </div>
        ) : (
          tree.map((node) => (
            <TreeNode
              key={node.deptId}
              node={node}
              depth={0}
              selectedId={selectedId}
              onSelect={onSelect}
              forceExpand={forceExpand}
            />
          ))
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
