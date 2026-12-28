// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// @font-runtime — 代码编辑器缩放上下限,不是 UI 字号档位
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useIDEWorkspace, EXT_LANG } from '@/stores/ide-workspace'
import { fileExtOf } from '@ihui/shared/utils'
import { EditorEmptyState } from './editor-empty-state'
import { EditorTabBar } from './editor-tab-bar'
import {
  CodeEditor,
  type MonacoSelection,
  type CodeEditorHandle,
} from '@/components/editor/CodeEditor'
import { InlineEditDialog } from '@/components/ai/inline-edit-dialog'
import { useInlineEdit } from '@/hooks/use-inline-edit'
import { useInlineEditStore, type InlineEditSelection } from '@/stores/inline-edit'
import {
  getLineAttributionSources,
  getLineAttributionVersion,
  subscribeLineAttribution,
} from '@/lib/line-attribution-store'
import { ChevronRight, Plus, Minus, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

const LANG_LABELS: Record<string, string> = {
  ts: 'TypeScript',
  tsx: 'TypeScript React',
  js: 'JavaScript',
  jsx: 'JavaScript React',
  json: 'JSON',
  css: 'CSS',
  html: 'HTML',
  md: 'Markdown',
  py: 'Python',
  go: 'Go',
  rs: 'Rust',
  sh: 'Shell',
  yml: 'YAML',
  yaml: 'YAML',
  text: 'Plain Text',
}

const DEFAULT_FONT_SIZE = 14
const MIN_FONT_SIZE = 10
const MAX_FONT_SIZE = 24

/** 路径比较统一成正斜杠,并允许一侧为绝对路径(与 CodeEditor 的落点匹配同口径) */
function sameFilePath(a: string, b: string): boolean {
  const x = a.replace(/\\/g, '/')
  const y = b.replace(/\\/g, '/')
  return x === y || x.endsWith('/' + y) || y.endsWith('/' + x)
}

/** Monaco editor 实例的最小类型(仅用到的子集) */
interface MonacoEditorLike {
  executeEdits(
    source: string,
    edits: Array<{
      range: {
        startLineNumber: number
        startColumn: number
        endLineNumber: number
        endColumn: number
      }
      text: string | null
      forceMoveMarkers?: boolean
    }>,
  ): boolean
  focus(): void
  getSelection(): {
    startLineNumber: number
    startColumn: number
    endLineNumber: number
    endColumn: number
  }
}

export function CodeEditorPane() {
  const { openTabs, activeTabId, workspacePath, openFile } = useIDEWorkspace()
  const setRevealAt = useIDEWorkspace((s) => s.setRevealAt)
  const t = useTranslations('ide')
  const activeTab = openTabs.find((tab) => tab.id === activeTabId)
  // tab 内容为空字符串表示正在异步加载
  const isLoadingContent = Boolean(activeTab && activeTab.content === '')
  const [fontSize, setFontSize] = React.useState(DEFAULT_FONT_SIZE)
  // 行级归因:版本号订阅 localStorage 变更(每次落盘/AI 写入都会推高),开关可关闭标记
  const attributionVersion = React.useSyncExternalStore(
    subscribeLineAttribution,
    getLineAttributionVersion,
    getLineAttributionVersion,
  )
  const [attributionEnabled, setAttributionEnabled] = React.useState(true)
  const attributionSources = React.useMemo(() => {
    if (!attributionEnabled || !activeTab || !activeTab.content) return undefined
    const lineCount = activeTab.content.split('\n').length
    // 版本号是 store 快照的失效键(每次落盘/AI 写入推高),传给子函数后才真正参与计算
    return getLineAttributionSources(
      workspacePath ?? '',
      activeTab.path,
      lineCount,
      attributionVersion,
    )
  }, [attributionEnabled, activeTab, workspacePath, attributionVersion])

  // 最新选区 ref(供 'global-shortcut:inline-edit' 事件读取)
  const selectionRef = React.useRef<{
    selection: MonacoSelection
    selectedText: string
  } | null>(null)
  const editorRef = React.useRef<MonacoEditorLike | null>(null)
  const tabIdRef = React.useRef<string | null>(null)
  // D06③ 跨路由落点:审查发现卡在聊天页点「跳转」时编辑器可能尚未挂载/内容仍在加载,
  // 故落点先存 pending ref,等 active tab 就绪(挂载 + 内容非空 + 文件匹配)再转发给 CodeEditor。
  const codeEditorRef = React.useRef<CodeEditorHandle | null>(null)
  const pendingRevealRef = React.useRef<{ file: string; line: number; column: number } | null>(null)

  const { openInlineEdit } = useInlineEdit()
  const registerApplyPatchCallback = useInlineEditStore((s) => s.registerApplyPatchCallback)

  /** 更新 tab content 到 IDE workspace store(标记 isDirty) */
  const updateTabContent = React.useCallback((tabId: string, content: string) => {
    useIDEWorkspace.setState((s) => ({
      openTabs: s.openTabs.map((tab) =>
        tab.id === tabId ? { ...tab, content, isDirty: true } : tab,
      ),
    }))
  }, [])

  /** onMount:缓存 editor 实例 + 注册 applyPatch callback */
  const handleEditorMount = React.useCallback(
    (editor: MonacoEditorLike) => {
      editorRef.current = editor
      // 2026-08-02 修复: Bug 7 — applyPatch callback 用 editorRef.current 而非闭包 editor 参数,
      // 避免切换 tab 后旧 callback 指向已卸载 editor。同时校验 sel.tabId 与当前 active tab 一致,
      // 否则 patch 会写入错误 tab 的内容。
      registerApplyPatchCallback((patch, sel) => {
        const e = editorRef.current
        if (!e) return // editor 已卸载
        // 校验当前 active tab 与 patch 来源 tab 一致:tab 切换后旧 patch 不再 apply
        if (sel.tabId !== tabIdRef.current) return
        e.executeEdits('inline-edit', [
          {
            range: {
              startLineNumber: sel.startLineNumber,
              startColumn: sel.startColumn,
              endLineNumber: sel.endLineNumber,
              endColumn: sel.endColumn,
            },
            text: patch,
            forceMoveMarkers: true,
          },
        ])
        e.focus()
      })
    },
    [registerApplyPatchCallback],
  )

  /** onSelectionChange:缓存选区到 ref */
  const handleSelectionChange = React.useCallback(
    (selection: MonacoSelection, selectedText: string) => {
      selectionRef.current = { selection, selectedText }
    },
    [],
  )

  /**
   * LSP 跨文件 definition 跳转(0-4c):CodeEditor 检测到落点在其他文件时回调。
   * 已打开的 tab 直接激活;未打开的按 path 构造 FileNode 走 openFile(异步加载内容)。
   * 行/列揭示由 CodeEditor 的 pendingReveal 机制在内容加载完成后完成。
   */
  const handleOpenLocation = React.useCallback(
    (loc: { file: string; line: number; column: number }) => {
      const path = loc.file.replace(/\\/g, '/')
      const state = useIDEWorkspace.getState()
      const existing = state.openTabs.find((t) => t.path.replace(/\\/g, '/') === path)
      // 落点先存 pending:该 tab 可能仍在异步加载(内容为空),或编辑器尚未挂载。
      // 就绪后由下面的 effect 转发;已就绪则当场转发。
      pendingRevealRef.current = { ...loc, file: path }
      if (existing) {
        state.setActiveTab(existing.id)
        if (existing.content !== '' && codeEditorRef.current) {
          pendingRevealRef.current = null
          codeEditorRef.current.revealAt(path, loc.line, loc.column)
        }
        return
      }
      const name = path.split('/').pop() ?? path
      const ext = fileExtOf(name)
      openFile({
        id: path,
        name,
        path,
        type: 'file',
        language: EXT_LANG[ext] ?? 'text',
      })
    },
    [openFile],
  )

  // D06③ 把 handleOpenLocation 注册成 store 的唯一落点出口(审查发现卡等跨路由调用方只用它);
  // 卸载即注销,避免 store 里留下指向已卸载组件的回调。
  React.useEffect(() => {
    setRevealAt((file, line, column) => handleOpenLocation({ file, line, column }))
    return () => setRevealAt(null)
  }, [setRevealAt, handleOpenLocation])

  // D06③ pending 落点的转发:active tab 内容就绪(非空)且与落点同文件时交给 CodeEditor。
  React.useEffect(() => {
    const pending = pendingRevealRef.current
    if (!pending || !activeTab || activeTab.content === '') return
    if (!sameFilePath(activeTab.path, pending.file)) return
    const handle = codeEditorRef.current
    if (!handle) return
    pendingRevealRef.current = null
    handle.revealAt(activeTab.path, pending.line, pending.column)
  }, [activeTab, activeTabId])

  // 切换 tab 时重置选区缓存 + 同步 tabIdRef
  React.useEffect(() => {
    tabIdRef.current = activeTabId ?? null
    selectionRef.current = null
  }, [activeTabId])

  // 监听 'global-shortcut:inline-edit' 事件 → 弹 InlineEditDialog
  React.useEffect(() => {
    const handler = () => {
      const tabId = tabIdRef.current
      const cached = selectionRef.current
      if (!tabId || !activeTab) return
      // 选区为空时:不允许 inline edit(避免误触)
      if (!cached || !cached.selectedText) return
      const sel: InlineEditSelection = {
        tabId,
        filePath: activeTab.path,
        language: activeTab.language,
        startLineNumber: cached.selection.startLineNumber,
        startColumn: cached.selection.startColumn,
        endLineNumber: cached.selection.endLineNumber,
        endColumn: cached.selection.endColumn,
        selectedText: cached.selectedText,
      }
      openInlineEdit(sel)
    }
    window.addEventListener('global-shortcut:inline-edit', handler)
    return () => window.removeEventListener('global-shortcut:inline-edit', handler)
  }, [activeTab, openInlineEdit])

  // 卸载时注销 applyPatch callback(防止悬空调用)
  React.useEffect(() => {
    return () => {
      registerApplyPatchCallback(null)
    }
  }, [registerApplyPatchCallback])

  // P0-2(2026-09-12):AI 对话代码块「插入光标处」事件消费
  // 在当前活动 tab 的 Monaco 光标位置插入代码,插入后聚焦编辑器(内容经 onChange 正常同步 isDirty)
  React.useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ code?: string; language?: string }>).detail
      const codeText = detail?.code
      if (typeof codeText !== 'string' || codeText.length === 0) return
      const editorInstance = editorRef.current
      if (!editorInstance || !tabIdRef.current) {
        useIDEWorkspace.setState({ error: t('openFileFirst') })
        return
      }
      const sel = editorInstance.getSelection()
      editorInstance.executeEdits('ai-code-block', [
        {
          range: {
            startLineNumber: sel.startLineNumber,
            startColumn: sel.startColumn,
            endLineNumber: sel.endLineNumber,
            endColumn: sel.endColumn,
          },
          text: codeText,
          forceMoveMarkers: true,
        },
      ])
      editorInstance.focus()
    }
    window.addEventListener('ihui:insert-at-cursor', handler)
    return () => window.removeEventListener('ihui:insert-at-cursor', handler)
  }, [t])

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <EditorTabBar />
      {activeTab ? (
        <>
          {/* 面包屑 + 语言指示器 */}
          <div className="flex h-7 shrink-0 items-center gap-1 px-3 text-label text-muted-foreground">
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {activeTab.path
                .split('/')
                .filter(Boolean)
                .map((seg, i, arr) => (
                  <React.Fragment key={i}>
                    {i > 0 && <ChevronRight className="h-3 w-3 shrink-0" />}
                    <span
                      className={cn(
                        i === arr.length - 1 ? 'min-w-0 truncate text-foreground' : 'shrink-0',
                      )}
                    >
                      {seg}
                    </span>
                  </React.Fragment>
                ))}
            </div>
            <span className="shrink-0 text-muted-foreground/70">
              {LANG_LABELS[activeTab.language] ?? activeTab.language}
            </span>
          </div>

          {/* 编辑器主体:Monaco + InlineEditDialog 浮层 + 字号控制 */}
          <div className="relative flex flex-1 overflow-hidden">
            {isLoadingContent ? (
              <div className="flex h-full flex-1 items-center justify-center text-label text-muted-foreground">
                ...
              </div>
            ) : (
              <CodeEditor
                ref={codeEditorRef}
                value={activeTab.content}
                language={activeTab.language}
                filePath={activeTab.path}
                workspacePath={workspacePath}
                onOpenLocation={handleOpenLocation}
                fontSize={fontSize}
                onChange={(v) => updateTabContent(activeTab.id, v)}
                onSelectionChange={handleSelectionChange}
                onMount={handleEditorMount}
                attributionSources={attributionSources}
                attributionVisible={attributionEnabled}
                attributionAiLabel={t('attributionAiOnly')}
                attributionAiThenHumanLabel={t('attributionAiThenHuman')}
                showMinimap
                className="flex-1"
              />
            )}

            {/* InlineEditDialog 浮在编辑器顶部居中 */}
            <InlineEditDialog />

            {/* 字号控制:- / 当前 / + */}
            {!isLoadingContent && (
              <div className="absolute bottom-2 right-3 z-10 flex items-center gap-0.5 rounded-md border border-line-container bg-background px-1 py-0.5 shadow-elevation-sm">
                <Button
                  variant="bare"
                  size="icon-3xs"
                  onClick={() => setFontSize((s) => Math.max(MIN_FONT_SIZE, s - 1))}
                  className="text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={t('codeEditor.zoomOut')}
                >
                  <Minus className="h-3 w-3" />
                </Button>
                <span className="min-w-[2ch] text-center text-label tabular-nums text-muted-foreground">
                  {fontSize}
                </span>
                <Button
                  variant="bare"
                  size="icon-3xs"
                  onClick={() => setFontSize((s) => Math.min(MAX_FONT_SIZE, s + 1))}
                  className="text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={t('codeEditor.zoomIn')}
                >
                  <Plus className="h-3 w-3" />
                </Button>
                {/* 行级归因开关:开启时 AI 行/改后行整行着色,关闭时清空 decoration */}
                <Tooltip content={t('codeEditor.attributionToggle')}>
                  <Button
                    variant="bare"
                    onClick={() => setAttributionEnabled((v) => !v)}
                    className={cn(
                      'h-auto',
                      'flex items-center gap-0.5 rounded-md px-1 py-0.5 text-label',
                      attributionEnabled
                        ? 'text-foreground hover:bg-muted'
                        : 'text-muted-foreground hover:bg-muted',
                    )}
                    aria-pressed={attributionEnabled}
                    aria-label={t('codeEditor.attributionToggle')}
                  >
                    <Sparkles className="h-3 w-3" />
                    AI
                  </Button>
                </Tooltip>
              </div>
            )}
          </div>
        </>
      ) : (
        <EditorEmptyState />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
