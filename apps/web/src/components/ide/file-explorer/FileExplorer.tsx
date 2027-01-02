// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
// 2026-09-09 0-6 组件拆分:file-explorer.tsx(596 行)拆为文件夹结构。
// 主组件保留组合角色:SubTab 切换 + files 子面板(搜索/创建/重命名/删除流),
// Outline/Timeline 子面板与右键菜单已抽为独立子组件。
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { FileTreeNode } from './FileTreeNode'
import { OutlineTab } from './OutlineTab'
import { TimelineTab } from './TimelineTab'
import { FileContextMenu } from './FileContextMenu'
import { getFileIcon, getFileColor } from '../file-icons'
import { cn } from '@/lib/utils'
import { Button, Input } from '@ihui/ui-react'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

/** 层栈 id(见 @/lib/overlay-stack):文件右键菜单的 Esc 只在栈顶时被消费 */
const FILE_EXPLORER_MENU_OVERLAY_ID = 'file-explorer-context-menu'
import { Tooltip } from '@/components/feedback'
import { toast } from '@/components/common/Toaster'
import { runCommand } from '@ihui/api-client'
import { FilePlus, FolderPlus, RefreshCw } from 'lucide-react'
import { TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { FileNode } from '@ihui/types'
import { flattenFiles, getRenamedPath, isPathInWorkspace, validateFileName } from './model'

type SubTab = 'files' | 'outline' | 'timeline'

/** 搜索结果文件名高亮匹配片段 */
function highlightMatch(name: string, term: string) {
  if (!term) return name
  const idx = name.toLowerCase().indexOf(term.toLowerCase())
  if (idx === -1) return name
  return (
    <>
      {name.slice(0, idx)}
      <span className="rounded-md bg-warning-tint text-foreground">
        {name.slice(idx, idx + term.length)}
      </span>
      {name.slice(idx + term.length)}
    </>
  )
}

export function FileExplorer() {
  const t = useTranslations('ide')
  const {
    fileTree,
    activeView,
    openFile,
    selectFile,
    loading,
    error,
    workspacePath,
    fetchFileTree,
    openTabs,
    activeTabId,
  } = useIDEWorkspace()
  const [subTab, setSubTab] = React.useState<SubTab>('files')
  const [search, setSearch] = React.useState('')

  // 创建/删除/重命名状态
  const [creating, setCreating] = React.useState<'file' | 'folder' | null>(null)
  const [createName, setCreateName] = React.useState('')
  const [menuPos, setMenuPos] = React.useState<{ x: number; y: number; node: FileNode } | null>(
    null,
  )
  const [renamingNode, setRenamingNode] = React.useState<FileNode | null>(null)
  const [renameValue, setRenameValue] = React.useState('')
  const [deletingNode, setDeletingNode] = React.useState<FileNode | null>(null)

  const createInputRef = React.useRef<HTMLInputElement>(null)
  const renameInputRef = React.useRef<HTMLInputElement>(null)

  // 大纲:当前活动编辑器文件内容(OutlineTab 内本地正则解析顶层符号)
  const activeContent = openTabs.find((tab) => tab.id === activeTabId)?.content ?? ''

  // 右键菜单点击外部/Escape 关闭
  React.useEffect(() => {
    if (!menuPos) return
    // 层栈注册:menuPos → 入栈(成为栈顶);close/unmount → 出栈。
    pushOverlay(FILE_EXPLORER_MENU_OVERLAY_ID)
    const close = () => setMenuPos(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // 只让栈顶那一层消费 Esc:多层同时打开时,一次 Esc 关最上层
        if (!isTopOverlay(FILE_EXPLORER_MENU_OVERLAY_ID)) return
        setMenuPos(null)
      }
    }
    document.addEventListener('click', close)
    document.addEventListener('contextmenu', close, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('contextmenu', close, true)
      document.removeEventListener('keydown', onKey)
      popOverlay(FILE_EXPLORER_MENU_OVERLAY_ID)
    }
  }, [menuPos])

  // 创建输入框自动聚焦
  React.useEffect(() => {
    if (creating) createInputRef.current?.focus()
  }, [creating])

  // 重命名输入框自动聚焦 + 选中文本
  React.useEffect(() => {
    if (renamingNode) {
      requestAnimationFrame(() => {
        renameInputRef.current?.focus()
        renameInputRef.current?.select()
      })
    }
  }, [renamingNode])

  if (activeView !== 'files') return null

  /** 刷新文件树(清除 loadedFolders 以强制重新加载已展开文件夹子项) */
  const refreshTree = async () => {
    useIDEWorkspace.setState({ loadedFolders: new Set<string>() })
    await fetchFileTree()
  }

  const handleCreate = async () => {
    const name = createName.trim()
    if (!name || !workspacePath || !creating) return
    // 2026-08-02 修复: Bug 2 — 校验文件名,拒绝 shell 元字符
    const err = validateFileName(name)
    if (err) {
      toast.error(t(err))
      return
    }
    const fullPath = `${workspacePath}/${name}`
    if (!isPathInWorkspace(fullPath, workspacePath)) {
      toast.error(t('pathOutOfBounds'))
      return
    }
    const command = creating === 'file' ? `touch "${fullPath}"` : `mkdir "${fullPath}"`
    try {
      const result = await runCommand({ command, workspacePath, mode: 'workspace-write' })
      if (result.success) {
        toast.success(
          creating === 'file' ? t('fileExplorer.fileCreated') : t('fileExplorer.folderCreated'),
        )
        setCreating(null)
        setCreateName('')
        await refreshTree()
      } else {
        toast.error(result.error)
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  const handleRename = async () => {
    if (!renamingNode || !workspacePath) return
    const newName = renameValue.trim()
    if (!newName || newName === renamingNode.name) {
      setRenamingNode(null)
      return
    }
    // 2026-08-02 修复: Bug 2 — 校验新文件名,拒绝 shell 元字符
    const err = validateFileName(newName)
    if (err) {
      toast.error(t(err))
      return
    }
    const newPath = getRenamedPath(renamingNode.path, newName)
    if (!isPathInWorkspace(newPath, workspacePath)) {
      toast.error(t('pathOutOfBounds'))
      return
    }
    try {
      const result = await runCommand({
        command: `mv "${renamingNode.path}" "${newPath}"`,
        workspacePath,
        mode: 'workspace-write',
      })
      if (result.success) {
        toast.success(t('fileExplorer.renamed'))
        setRenamingNode(null)
        await refreshTree()
      } else {
        toast.error(result.error)
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  const handleDelete = async () => {
    if (!deletingNode || !workspacePath) return
    // 2026-08-02 修复: Bug 2 — rm -rf 校验路径必须在 workspacePath 子树内(防穿越越界删除)
    if (!isPathInWorkspace(deletingNode.path, workspacePath)) {
      toast.error(t('pathOutOfBounds'))
      return
    }
    const command =
      deletingNode.type === 'folder' ? `rm -rf "${deletingNode.path}"` : `rm "${deletingNode.path}"`
    try {
      const result = await runCommand({ command, workspacePath, mode: 'workspace-write' })
      if (result.success) {
        toast.success(t('fileExplorer.deleted'))
        setDeletingNode(null)
        await refreshTree()
      } else {
        toast.error(result.error)
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  const matched = search ? flattenFiles(fileTree, search) : []
  const tabLabel = (tab: SubTab) =>
    tab === 'files'
      ? t('fileExplorer.tabFiles')
      : tab === 'outline'
        ? t('fileExplorer.tabOutline')
        : t('fileExplorer.tabTimeline')

  const renderCreateInput = () => {
    if (!creating) return null
    return (
      <div className="flex items-center gap-1 px-2 py-0.5">
        {creating === 'file' ? (
          <FilePlus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        ) : (
          <FolderPlus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        )}
        <Input
          ref={createInputRef}
          value={createName}
          onChange={(e) => setCreateName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void handleCreate()
            }
            if (e.key === 'Escape') {
              setCreating(null)
              setCreateName('')
            }
          }}
          placeholder={
            creating === 'file'
              ? t('fileExplorer.fileNamePlaceholder')
              : t('fileExplorer.folderNamePlaceholder')
          }
          className="w-full rounded-md border border-line-container bg-background px-2 py-0.5 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
        />
      </div>
    )
  }

  return (
    <div className="flex w-[min(14rem,38%)] min-w-0 shrink-0 flex-col bg-muted-soft">
      <div className="flex items-center gap-1 px-2 py-1.5">
        {(['files', 'outline', 'timeline'] as SubTab[]).map((tab) => (
          <Button type="button" variant="ghost" size="auto" padX="2" padY="0.5"
            key={tab}
            onClick={() => setSubTab(tab)}
            className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (cn( 'rounded-md .5 text-label transition-colors duration-150', subTab === tab ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground', ))}
          >
            {tabLabel(tab)}
          </Button>
        ))}
      </div>

      {subTab === 'files' && (
        <div className="flex items-center gap-1 px-2 pb-1.5">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('fileExplorer.searchPlaceholder')}
            size="sm"
            wrapperClassName="flex-1 min-w-0"
          />
          <Tooltip content={t('fileExplorer.newFile')}>
            <span className="inline-flex">
              <Button
                variant="icon-muted"
                size="icon-xs"
                onClick={() => {
                  setCreating('file')
                  setCreateName('')
                }}
                disabled={!workspacePath}
                aria-label={t('fileExplorer.newFile')}
              >
                <FilePlus className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('fileExplorer.newFolder')}>
            <span className="inline-flex">
              <Button
                variant="icon-muted"
                size="icon-xs"
                onClick={() => {
                  setCreating('folder')
                  setCreateName('')
                }}
                disabled={!workspacePath}
                aria-label={t('fileExplorer.newFolder')}
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('fileExplorer.refresh')}>
            <Button
              variant="icon-muted"
              size="icon-xs"
              onClick={() => void fetchFileTree()}
              aria-label={t('fileExplorer.refresh')}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
        </div>
      )}

      <div className="flex-1 overflow-auto py-1">
        {subTab === 'files' && workspacePath && renderCreateInput()}

        {subTab === 'files' &&
          (search ? (
            matched.length === 0 ? (
              <div className="px-3 py-2 text-label text-muted-foreground">
                {t('fileExplorer.noMatch')}
              </div>
            ) : (
              matched.map((node) => {
                const Icon = getFileIcon(node.name)
                const isRenaming = renamingNode?.id === node.id
                const isDeleting = deletingNode?.id === node.id
                return (
                  <TapTarget asChild key={node.id}><div
                    key={node.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!isRenaming && !isDeleting) {
                        selectFile(node.id)
                        openFile(node)
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        selectFile(node.id)
                        openFile(node)
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setMenuPos({ x: e.clientX, y: e.clientY, node })
                    }}
                    className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-label hover:bg-muted/50"
                  >
                    <Icon className={cn('h-3.5 w-3.5 shrink-0', getFileColor(node.name))} />
                    {isRenaming ? (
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
                            setRenamingNode(null)
                          }
                        }}
                        className="w-full rounded-md border border-line-container bg-background px-1 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    ) : isDeleting ? (
                      <div className="flex flex-1 items-center gap-1">
                        <span className="truncate text-red-500">
                          {t('fileExplorer.confirmDelete')}
                        </span>
                        <Button
                          variant="destructive"
                          onClick={(e) => {
                            e.stopPropagation()
                            void handleDelete()
                          }}
                          className="text-label"
                        >
                          {t('fileExplorer.confirm')}
                        </Button>
                        <Button type="button" variant="ghost" size="auto" padX="1.5" padY="0.5"
                          onClick={(e) => {
                            e.stopPropagation()
                            setDeletingNode(null)
                          }}
                          className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal rounded-md .5 text-label text-muted-foreground hover:bg-muted"
                        >
                          {t('fileExplorer.cancel')}
                        </Button>
                      </div>
                    ) : (
                      <span className="truncate">{highlightMatch(node.name, search)}</span>
                    )}
                  </div></TapTarget>
                )
              })
            )
          ) : !workspacePath ? (
            <div className="px-3 py-2 text-label text-muted-foreground">
              {t('editorEmpty.subtitle')}
            </div>
          ) : loading ? (
            <div className="px-3 py-2 text-label text-muted-foreground">...</div>
          ) : error ? (
            <div className="px-3 py-2 text-label text-red-500">{error}</div>
          ) : fileTree.length === 0 ? (
            <div className="px-3 py-2 text-label text-muted-foreground">
              {t('fileExplorer.noMatch')}
            </div>
          ) : (
            fileTree.map((node) => <FileTreeNode key={node.id} node={node} depth={0} />)
          ))}

        {subTab === 'outline' && <OutlineTab source={activeContent} />}

        {subTab === 'timeline' && <TimelineTab workspacePath={workspacePath} />}
      </div>

      {/* 右键菜单(重命名/删除) */}
      {menuPos && (
        <FileContextMenu
          x={menuPos.x}
          y={menuPos.y}
          onRename={() => {
            setRenamingNode(menuPos.node)
            setRenameValue(menuPos.node.name)
            setMenuPos(null)
          }}
          onDelete={() => {
            setDeletingNode(menuPos.node)
            setMenuPos(null)
          }}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
