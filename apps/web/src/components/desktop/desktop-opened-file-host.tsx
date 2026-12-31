'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { confirmDialog } from '@/components/feedback'
import type { FileViewerTarget } from '@/components/media/file-viewer-dialog'
import { useWorkPanelStore } from '@/stores/work-panel'
import {
  loadDesktopOpenedFileBlob,
  saveDesktopOpenedLocalFileBlob,
  subscribeDesktopOpenedFile,
  type DesktopOpenedFileRequest,
} from '@/lib/desktop-open-file'

// 统一办公系统查看器按需加载：不打开本地文件时不影响首屏包。
const FileViewerDialog = dynamic(
  () => import('@/components/media/file-viewer-dialog').then((m) => m.FileViewerDialog),
  { ssr: false },
)

/**
 * 全局承接系统文件关联唤起（资源管理器双击 .docx/.pdf 等）：
 * 不依赖当前路由，直接在主窗工作区铺开统一办公预览，真实显示文档内容而不是只弹小窗。
 */
export function DesktopOpenedFileHost() {
  const [target, setTarget] = React.useState<FileViewerTarget | null>(null)
  const commonT = useTranslations('common')
  const dirtyCheckerRef = React.useRef<(() => boolean) | null>(null)
  const registerDirtyChecker = React.useCallback((checker: (() => boolean) | null) => {
    dirtyCheckerRef.current = checker
  }, [])

  React.useEffect(
    () =>
      subscribeDesktopOpenedFile((file: DesktopOpenedFileRequest) => {
        void (async () => {
          if (dirtyCheckerRef.current?.()) {
            const confirmed = await confirmDialog({
              title: commonT('unsavedTitle'),
              description: commonT('unsavedDescription'),
              confirmText: commonT('unsavedDiscard'),
              cancelText: commonT('unsavedKeepEditing'),
              variant: 'danger',
            })
            if (!confirmed) return
          }
          // 文档进入主工作区时收起右侧浏览器停靠面板，让文档完整占满工作区：
          // 直接关闭 store 里的停靠页签并收起面板，再销毁原生停靠层（否则页签对账会把浏览器重新展开）。
          const st = useWorkPanelStore.getState()
          for (const tab of [...st.tabs]) {
            if (tab.state.mode === 'docked') st.closeTab(tab.id)
          }
          st.closePanel()
          void import('@/lib/tauri-bridge').then(({ destroyDockedBrowser }) => destroyDockedBrowser())
          // 本地文件只显示文件名：完整 Windows 路径又长又技术化，会把标题栏撑乱
          // （2026-12-31 李总指出）；路径仍留在 target 的取件闭包里，不出现在界面上。
          setTarget({
            name: file.name,
            load: () => loadDesktopOpenedFileBlob(file.path),
            saveLocal: (blob) => saveDesktopOpenedLocalFileBlob(file.path, blob),
          })
        })()
      }),
    [commonT],
  )

  // 外部链接（登录授权回跳等）抵达时收起文档工作区，露出刚打开的内置浏览器标签页。
  React.useEffect(() => {
    let disposed = false
    let unlisten: (() => void) | undefined
    void import('@tauri-apps/api/event')
      .then(({ listen }) => listen('desktop-external-url-opened', () => setTarget(null)))
      .then((fn) => {
        if (disposed) fn()
        else unlisten = fn
      })
      .catch(() => {})
    return () => {
      disposed = true
      unlisten?.()
    }
  }, [])

  if (!target) return null
  return (
    <FileViewerDialog
      variant="workspace"
      target={target}
      onClose={() => setTarget(null)}
      autoEdit
      registerDirtyChecker={registerDirtyChecker}
    />
  )
}
