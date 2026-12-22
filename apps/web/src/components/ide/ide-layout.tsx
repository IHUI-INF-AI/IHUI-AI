// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { useIDEShortcuts } from '@/hooks/use-ide-shortcuts'
import { IDETopBar } from './ide-top-bar'
import { ActivityBar } from './activity-bar'
import { StatusBar } from './status-bar'

/** 面板懒加载占位:仅切换瞬间可能出现,避免把全部 IDE 面板与文档预览栈塞进入口包。 */
function PanelLoading() {
  return (
    <div className="flex min-h-[120px] flex-1 items-center justify-center" aria-hidden="true">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
    </div>
  )
}

const FileExplorer = dynamic(() => import('./file-explorer').then((m) => m.FileExplorer), {
  loading: PanelLoading,
})
const SearchPanel = dynamic(() => import('./search-panel').then((m) => m.SearchPanel), {
  loading: PanelLoading,
})
const SourceControlPanel = dynamic(
  () => import('./source-control-panel').then((m) => m.SourceControlPanel),
  { loading: PanelLoading },
)
const DebugPanel = dynamic(() => import('./debug-panel').then((m) => m.DebugPanel), {
  loading: PanelLoading,
})
const ApplicationsPanel = dynamic(
  () => import('./applications-panel').then((m) => m.ApplicationsPanel),
  { loading: PanelLoading },
)
const CodeEditorPane = dynamic(() => import('./code-editor-pane').then((m) => m.CodeEditorPane), {
  loading: PanelLoading,
})
const DiffViewerPane = dynamic(() => import('./diff-viewer-pane').then((m) => m.DiffViewerPane), {
  loading: PanelLoading,
})
const TerminalPanel = dynamic(() => import('./terminal-panel').then((m) => m.TerminalPanel), {
  loading: PanelLoading,
})
const AgentPane = dynamic(() => import('./agent-pane').then((m) => m.AgentPane), {
  loading: PanelLoading,
})
const McpPane = dynamic(() => import('./mcp-pane').then((m) => m.McpPane), {
  loading: PanelLoading,
})
const IDEFilePreviewDialog = dynamic(
  () => import('./file-preview-dialog').then((m) => m.IDEFilePreviewDialog),
  { loading: PanelLoading },
)

/** 根据活动视图渲染左侧面板 */
function SidePanel() {
  const { activeView } = useIDEWorkspace()
  switch (activeView) {
    case 'files':
      return <FileExplorer />
    case 'search':
      return <SearchPanel />
    case 'source-control':
      return <SourceControlPanel />
    case 'debug':
      return <DebugPanel />
    case 'applications':
      return <ApplicationsPanel />
    default:
      return null
  }
}

/** 根据顶部 tab 类型渲染主内容区 */
function MainContent() {
  const { activeTopTab } = useIDEWorkspace()
  const t = useTranslations('ide')
  switch (activeTopTab) {
    case 'editor':
      return <CodeEditorPane />
    case 'code-changes':
      return <DiffViewerPane />
    case 'document':
      return (
        <div className="flex flex-1 items-center justify-center text-body text-muted-foreground">
          {t('layout.documentView')}
        </div>
      )
    case 'terminal':
      return <TerminalPanel />
    case 'browser':
      return (
        <div className="flex flex-1 items-center justify-center text-body text-muted-foreground">
          {t('layout.browserView')}
        </div>
      )
    case 'figma':
      return (
        <div className="flex flex-1 items-center justify-center text-body text-muted-foreground">
          {t('layout.figmaView')}
        </div>
      )
    case 'agent':
      return <AgentPane />
    case 'mcp':
      return <McpPane />
    case 'settings':
      return (
        <div className="flex flex-1 items-center justify-center text-body text-muted-foreground">
          {t('layout.settingsView')}
        </div>
      )
    default:
      return <CodeEditorPane />
  }
}

export function IDELayout() {
  useIDEShortcuts()
  const {
    workspacePath,
    previewFile,
    setWorkspacePath,
    restoreExpandedFolders,
    fetchFileTree,
    fetchDiffFiles,
    fetchGitLog,
    fetchGitBranches,
  } = useIDEWorkspace()

  // 工作区初始化:从 localStorage 恢复路径 + 展开状态,有路径则 fetch 数据
  React.useEffect(() => {
    if (!workspacePath) {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('ide:workspacePath') : null
      if (saved) setWorkspacePath(saved)
      return
    }
    // 先恢复展开状态,再 fetch 文件树(树加载后自动恢复展开文件夹的子项)
    restoreExpandedFolders()
    void fetchFileTree()
    void fetchDiffFiles()
    void fetchGitLog()
    void fetchGitBranches()
  }, [
    workspacePath,
    setWorkspacePath,
    restoreExpandedFolders,
    fetchFileTree,
    fetchDiffFiles,
    fetchGitLog,
    fetchGitBranches,
  ])

  return (
    <div className="flex h-full flex-col overflow-hidden bg-shell-panel">
      <IDETopBar />
      <div className="flex min-h-0 flex-1">
        <ActivityBar />
        <SidePanel />
        <div className="flex min-w-0 flex-1 flex-col">
          <MainContent />
        </div>
      </div>
      <StatusBar />
      {previewFile ? <IDEFilePreviewDialog /> : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
