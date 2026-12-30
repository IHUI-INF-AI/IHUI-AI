// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Code2,
  FileSearch,
  GitBranch,
  Settings,
  Keyboard,
  ChevronRight,
  FolderOpen,
} from 'lucide-react'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { getFileColor, getFileIcon } from './file-icons'
import { AgentsMdGenerator } from './agents-md-generator'
import { cn } from '@/lib/utils'
import { usePrompt } from '@/hooks/use-confirm'
import type { FileNode } from '@ihui/types'
import { Button, TapTarget } from '@ihui/ui-react'

const SHORTCUTS = [
  { keys: ['Ctrl', 'P'], labelKey: 'editorEmpty.scOpenFile' },
  { keys: ['Ctrl', 'Shift', 'F'], labelKey: 'editorEmpty.scGlobalSearch' },
  { keys: ['Ctrl', 'B'], labelKey: 'editorEmpty.scToggleSidebar' },
  { keys: ['Ctrl', '`'], labelKey: 'editorEmpty.scToggleTerminal' },
  { keys: ['Ctrl', 'G'], labelKey: 'editorEmpty.scGotoLine' },
] as const

interface RecentFile {
  id: string
  name: string
  path: string
}

const QUICK_ACTIONS = [
  { icon: FileSearch, labelKey: 'editorEmpty.browseFiles', view: 'files' as const },
  { icon: GitBranch, labelKey: 'editorEmpty.viewChanges', view: 'source-control' as const },
  { icon: Settings, labelKey: 'editorEmpty.settings', view: 'applications' as const },
]

export function EditorEmptyState() {
  const {
    setActiveView,
    openFile,
    fileTree,
    openTabs,
    workspacePath,
    setWorkspacePath,
    fetchFileTree,
    fetchFileContent,
    fetchDiffFiles,
    fetchGitLog,
    fetchGitBranches,
    loading,
  } = useIDEWorkspace()
  const t = useTranslations('ide')
  const { prompt, PromptDialogRenderer } = usePrompt()

  // 空态判定以**真实读取结果**为准(D118 落点②):文件树里出现 AGENTS.md 只是线索,
  // 必须真读一次。读取失败(拿不到文件)或内容为空 ⇒ 仍算空态,照常展示一键生成入口;
  // 只有真读到非空内容才隐藏,避免把空文件误当既有约定文档。
  const agentsMdNode = React.useMemo(
    () => fileTree.find((n) => n.type === 'file' && n.name.toLowerCase() === 'agents.md'),
    [fileTree],
  )
  const [agentsMdContentState, setAgentsMdContentState] = React.useState<
    'absent' | 'pending' | 'empty' | 'filled'
  >('absent')

  React.useEffect(() => {
    if (!workspacePath || !agentsMdNode) {
      setAgentsMdContentState('absent')
      return
    }
    let cancelled = false
    setAgentsMdContentState('pending')
    fetchFileContent(agentsMdNode.path).then((content) => {
      if (cancelled) return
      setAgentsMdContentState(content.trim() ? 'filled' : 'empty')
    })
    return () => {
      cancelled = true
    }
  }, [workspacePath, agentsMdNode, fetchFileContent])

  const showAgentsMdEntry =
    !!workspacePath &&
    !loading &&
    agentsMdContentState !== 'filled' &&
    agentsMdContentState !== 'pending'

  // 最近打开的文件:openTabs 优先,不足时从文件树补齐(最多 5 项)
  const recentFiles = React.useMemo<RecentFile[]>(() => {
    const collected: RecentFile[] = []
    const seen = new Set<string>()
    openTabs.forEach((tab) => {
      if (!seen.has(tab.fileId)) {
        seen.add(tab.fileId)
        collected.push({ id: tab.fileId, name: tab.filename, path: tab.path })
      }
    })
    const walk = (nodes: FileNode[]) => {
      for (const n of nodes) {
        if (collected.length >= 5) return
        if (n.type === 'file' && !seen.has(n.id)) {
          seen.add(n.id)
          collected.push({ id: n.id, name: n.name, path: n.path })
        }
        if (n.children) walk(n.children)
      }
    }
    walk(fileTree)
    return collected.slice(0, 5)
  }, [openTabs, fileTree])

  const handleOpen = (fileId: string) => {
    const find = (nodes: FileNode[]): FileNode | undefined => {
      for (const n of nodes) {
        if (n.id === fileId) return n
        if (n.children) {
          const r = find(n.children)
          if (r) return r
        }
      }
      return undefined
    }
    const found = find(fileTree)
    if (found) openFile(found)
  }

  // 打开文件夹:通过 prompt 获取路径,设置工作区并 fetch 数据
  const handleOpenFolder = async () => {
    const path = await prompt({ title: t('editorEmpty.subtitle') })
    if (!path) return
    setWorkspacePath(path)
    if (typeof window !== 'undefined') localStorage.setItem('ide:workspacePath', path)
    void fetchFileTree()
    void fetchDiffFiles()
    void fetchGitLog()
    void fetchGitBranches()
  }

  return (
    <>
      <div className="flex flex-1 items-center justify-center overflow-auto bg-muted/10 p-3">
        <div className="flex w-full max-w-2xl gap-8">
          {/* 左侧:品牌标识 + 引导 + 快捷操作 */}
          <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <div className="rounded-2xl bg-gradient-to-br from-muted/60 to-muted/20 p-3">
              <Code2 className="h-14 w-14 text-muted-foreground/70" />
            </div>
            <div className="text-center">
              <p className="text-base font-semibold text-foreground">{t('editorEmpty.title')}</p>
              <p className="mt-1 text-label text-muted-foreground/80">
                {t('editorEmpty.subtitle')}
              </p>
            </div>
            <div className="flex gap-2">
              {!workspacePath && (
                <Button
                  variant="outline"
                  onClick={handleOpenFolder}
                  className="flex items-center gap-1.5 rounded-md border border-line-container bg-background px-3 py-1.5 text-label text-foreground transition-colors hover:bg-muted/40"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>{t('editorEmpty.browseFiles')}</span>
                </Button>
              )}
              {QUICK_ACTIONS.map((item) => (
                <Button size="auto"
                  variant="bare"
                  key={item.labelKey}
                  onClick={() => setActiveView(item.view)}
                  className="flex items-center gap-1.5 rounded-md border border-line-container bg-background px-3 py-1.5 text-label text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
                >
                  <item.icon className="h-3.5 w-3.5" />
                  <span>{t(item.labelKey)}</span>
                </Button>
              ))}
            </div>
            {showAgentsMdEntry && (
              <div className="w-full max-w-sm">
                <AgentsMdGenerator workspacePath={workspacePath} />
              </div>
            )}
          </div>

          {/* 右侧:最近打开文件 + 快捷键提示 */}
          <div className="flex w-72 flex-col gap-4">
            {recentFiles.length > 0 && (
              <div>
                <p className="mb-2 text-label font-medium text-muted-foreground">
                  {t('editorEmpty.recentFiles')}
                </p>
                <div className="flex flex-col gap-0.5">
                  {recentFiles.map((file) => {
                    const Icon = getFileIcon(file.name)
                    return (
                      <TapTarget
                        key={file.id}
                        onClick={() => handleOpen(file.id)}
                        className="group flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-label text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
                      >
                        <Icon className={cn('h-3.5 w-3.5 shrink-0', getFileColor(file.name))} />
                        <span className="min-w-0 flex-1 truncate">{file.name}</span>
                        <ChevronRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                      </TapTarget>
                    )
                  })}
                </div>
              </div>
            )}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-label font-medium text-muted-foreground">
                <Keyboard className="h-3.5 w-3.5" />
                <span>{t('editorEmpty.shortcuts')}</span>
              </p>
              <div className="flex flex-col gap-1.5">
                {SHORTCUTS.map((s) => (
                  <div key={s.labelKey} className="flex items-center justify-between text-label">
                    <span className="text-muted-foreground/80">{t(s.labelKey)}</span>
                    <div className="flex items-center gap-0.5">
                      {s.keys.map((k, i) => (
                        <React.Fragment key={i}>
                          {i > 0 && <span className="text-muted-foreground/50">+</span>}
                          <kbd className="rounded-md border border-line-container bg-muted/40 px-1.5 py-0.5 font-mono text-size-badge text-muted-foreground">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <PromptDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
