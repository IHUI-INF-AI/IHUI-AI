// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
// 2026-09-09 0-6 组件拆分:file-tree-node.tsx 移入 file-explorer/ 文件夹,
// 重复实现的 getRenamedPath/validateFileName/isPathInWorkspace 收敛到 ./model(与主组件同源)
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'
import type { FileNode } from '@ihui/types'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { runCommand } from '@ihui/api-client'
import { getFileIcon, getFileColor } from '../file-icons'
import { ChevronRight, Folder, FolderOpen, FileText, Pencil, Trash2, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { copyTextToClipboard } from '@/lib/clipboard'
import { Button, Input } from '@ihui/ui-react'
import { getRenamedPath, validateFileName, isPathInWorkspace } from './model'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { TapTarget } from '@ihui/ui-react'
import { clampWorkspaceFixedPos } from '@/lib/workspace-fixed-layer'

/** 层栈 id(见 @/lib/overlay-stack):重命名输入框(行内编辑态即为一层) */
const FILE_TREE_RENAME_OVERLAY_ID = 'file-tree-node-rename'

interface FileTreeNodeProps {
  node: FileNode
  depth: number
  searchTerm?: string
}

/** 刷新文件树(清除 loadedFolders 强制重新加载已展开文件夹子项) */
function refreshFileTree() {
  useIDEWorkspace.setState({ loadedFolders: new Set<string>() })
  void useIDEWorkspace.getState().fetchFileTree()
}

export function FileTreeNode({ node, depth, searchTerm = '' }: FileTreeNodeProps) {
  const t = useTranslations('ide')
  const { expandedFolders, selectedFileId, toggleFolder, openFile, selectFile, workspacePath } =
    useIDEWorkspace()
  const [menuPos, setMenuPos] = React.useState<{ x: number; y: number } | null>(null)
  const [renaming, setRenaming] = React.useState(false)
  const [renameValue, setRenameValue] = React.useState('')
  const [deleting, setDeleting] = React.useState(false)
  const renameInputRef = React.useRef<HTMLInputElement>(null)
  const isExpanded = node.type === 'folder' && expandedFolders.has(node.id)
  const isSelected = selectedFileId === node.id
  const Icon = node.type === 'folder' ? (isExpanded ? FolderOpen : Folder) : getFileIcon(node.name)

  const handleClick = () => {
    if (renaming || deleting) return
    if (node.type === 'folder') toggleFolder(node.id)
    else {
      selectFile(node.id)
      openFile(node)
    }
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    if (renaming || deleting) return
    e.preventDefault()
    e.stopPropagation()
    setMenuPos({ x: e.clientX, y: e.clientY })
  }

  React.useEffect(() => {
    if (!menuPos) return
    const close = () => setMenuPos(null)
    document.addEventListener('click', close)
    document.addEventListener('contextmenu', close, true)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('contextmenu', close, true)
    }
  }, [menuPos])

  // 重命名输入框自动聚焦 + 选中文本
  React.useEffect(() => {
    if (renaming) {
      pushOverlay(FILE_TREE_RENAME_OVERLAY_ID)
      requestAnimationFrame(() => {
        renameInputRef.current?.focus()
        renameInputRef.current?.select()
      })
    }
    return () => popOverlay(FILE_TREE_RENAME_OVERLAY_ID)
  }, [renaming])

  const handleCopyPath = async () => {
    await copyTextToClipboard(node.path)
    setMenuPos(null)
  }

  const startRename = () => {
    setRenaming(true)
    setRenameValue(node.name)
    setMenuPos(null)
  }

  const startDelete = () => {
    setDeleting(true)
    setMenuPos(null)
  }

  const handleRename = async () => {
    const newName = renameValue.trim()
    if (!newName || newName === node.name || !workspacePath) {
      setRenaming(false)
      return
    }
    // 2026-08-02 修复: Bug 2 — 校验新文件名,拒绝 shell 元字符
    const err = validateFileName(newName)
    if (err) {
      toast.error(t(err))
      return
    }
    const newPath = getRenamedPath(node.path, newName)
    if (!isPathInWorkspace(newPath, workspacePath)) {
      toast.error(t('pathOutOfBounds'))
      return
    }
    try {
      const result = await runCommand({
        command: `mv "${node.path}" "${newPath}"`,
        workspacePath,
        mode: 'workspace-write',
      })
      if (result.success) {
        toast.success(t('fileTreeNode.renamed'))
        setRenaming(false)
        refreshFileTree()
      } else {
        toast.error(result.error)
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  const handleDelete = async () => {
    if (!workspacePath) return
    // 2026-08-02 修复: Bug 2 — rm -rf 校验路径必须在 workspacePath 子树内(防穿越越界删除)
    if (!isPathInWorkspace(node.path, workspacePath)) {
      toast.error(t('pathOutOfBounds'))
      return
    }
    const command = node.type === 'folder' ? `rm -rf "${node.path}"` : `rm "${node.path}"`
    try {
      const result = await runCommand({ command, workspacePath, mode: 'workspace-write' })
      if (result.success) {
        toast.success(t('fileTreeNode.deleted'))
        setDeleting(false)
        refreshFileTree()
      } else {
        toast.error(result.error)
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  const renderName = () => {
    if (!searchTerm) return <span className="truncate">{node.name}</span>
    const idx = node.name.toLowerCase().indexOf(searchTerm.toLowerCase())
    if (idx === -1) return <span className="truncate">{node.name}</span>
    return (
      <span className="truncate">
        {node.name.slice(0, idx)}
        <span className="rounded-md bg-warning-tint text-foreground">
          {node.name.slice(idx, idx + searchTerm.length)}
        </span>
        {node.name.slice(idx + searchTerm.length)}
      </span>
    )
  }

  const menuItems = [
    {
      labelKey: 'fileTreeNode.open',
      icon: FileText,
      action: () => {
        if (node.type === 'file') {
          selectFile(node.id)
          openFile(node)
        }
      },
    },
    { labelKey: 'fileTreeNode.rename', icon: Pencil, action: startRename },
    { labelKey: 'fileTreeNode.delete', icon: Trash2, action: startDelete },
    { labelKey: 'fileTreeNode.copyPath', icon: Copy, action: handleCopyPath },
  ]

  return (
    <TapTarget asChild><div
      draggable={node.type === 'folder'}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', node.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onDragOver={(e) => {
        if (node.type === 'folder') {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
        }
      }}
    >
      <TapTarget asChild><div
        role="button"
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={(e) => {
          // G-815940(票原占 G-815930,已让号):行级 Enter/Space 只消费「直接落在这个可聚焦
          // 行本身」的按键。行内改名 input 的 onKeyDown 只处理 Enter/Escape、没截断冒泡
          // (兄弟站 terminal-tab-bar/TerminalTab.tsx 的 input 首句就是 e.stopPropagation(),
          // 所以那一站不漏;这一站只截断了 onClick),于是旧写法无条件 preventDefault()
          // 会把改名框里的空格吞掉。损伤范围如实登记(由变异对照量到,不照抄票面措辞):
          // 行确实被叫到了 handleClick,但 handleClick 首行的 if (renaming || deleting) return
          // 挡住了动作 ⇒ 节点并未被顺手切换,所以"选中节点"这一半在修复前后同形、不构成
          // 症状。判等要护的是「行替子元素决定默认动作」这一型:它覆盖行内任意后代元素,
          // 而在 input 里补 stopPropagation 只救当下这一个子节点。
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleClick()
          }
        }}
        onContextMenu={handleContextMenu}
        className={cn(
          'flex cursor-pointer items-center gap-1 rounded-md py-0.5 pr-2 text-label transition-colors',
          isSelected ? 'bg-muted text-foreground' : 'hover:bg-muted/50',
        )}
        style={{ paddingLeft: depth * 12 + 4 }}
      >
        {node.type === 'folder' ? (
          <ChevronRight
            className={cn(
              'h-3 w-3 shrink-0 text-muted-foreground transition-transform duration-150',
              isExpanded && 'rotate-90',
            )}
          />
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <Icon
          className={cn('h-3.5 w-3.5 shrink-0', node.type === 'file' && getFileColor(node.name))}
        />
        {renaming ? (
          <Input
            ref={renameInputRef}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleRename()
              }
              if (e.key === 'Escape') {
                if (!isTopOverlay(FILE_TREE_RENAME_OVERLAY_ID)) return
                setRenaming(false)
              }
            }}
            className="w-full rounded-md border border-line-container bg-background px-1 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          />
        ) : deleting ? (
          <div className="flex flex-1 items-center gap-1">
            <span className="truncate text-red-500">{t('fileTreeNode.confirmDelete')}</span>
            <Button
              variant="destructive"
              onClick={(e) => {
                e.stopPropagation()
                void handleDelete()
              }}
              className="text-label"
            >
              {t('fileTreeNode.confirm')}
            </Button>
            <Button type="button" variant="ghost" size="auto" padX="1.5" padY="0.5"
              onClick={(e) => {
                e.stopPropagation()
                setDeleting(false)
              }}
              className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal rounded-md .5 text-label text-muted-foreground hover:bg-muted"
            >
              {t('fileTreeNode.cancel')}
            </Button>
          </div>
        ) : (
          renderName()
        )}
      </div></TapTarget>

      {node.type === 'folder' && (
        <div
          style={{
            display: 'grid',
            gridTemplateRows: isExpanded ? '1fr' : '0fr',
            transition: 'grid-template-rows 150ms ease-in-out',
          }}
        >
          <div className="overflow-hidden">
            {node.children?.map((child) => (
              <FileTreeNode key={child.id} node={child} depth={depth + 1} searchTerm={searchTerm} />
            ))}
          </div>
        </div>
      )}

      {menuPos && (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 右键菜单遮罩点击外部关闭;键盘用户通过 Escape/菜单项提供等价交互
        <TapTarget asChild><div
          className="fixed z-popover min-w-36 rounded-md border border-line-container-strong bg-popover py-1 text-label shadow-elevation-md"
          style={{
            // 封闭画框:卡内 fixed 以卡片为包含块,把鼠标视口坐标换成卡内坐标并 clamp(最多 4 项约 130px 高)
            ...clampWorkspaceFixedPos(menuPos.x, menuPos.y, 160, 140),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {menuItems.map((item) => (
            <TapTarget
              key={item.labelKey}
              onClick={() => {
                item.action()
                setMenuPos(null)
              }}
              className="flex w-full items-center gap-2 px-3 py-1 text-left hover:bg-muted"
            >
              <item.icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>{t(item.labelKey)}</span>
            </TapTarget>
          ))}
        </div></TapTarget>
      )}
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
