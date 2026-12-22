'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import type { FileViewerTarget } from '@/components/media/file-viewer-dialog'
import {
  loadDesktopOpenedFileBlob,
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

  React.useEffect(
    () =>
      subscribeDesktopOpenedFile((file: DesktopOpenedFileRequest) => {
        // 文档进入主工作区时收起右侧浏览器停靠面板，让文档占满工作区；
        // 之后外部链接抵达仍会由 Rust 自动重新展开停靠浏览器。
        void import('@/lib/tauri-bridge').then(({ closeDockedBrowser }) =>
          closeDockedBrowser().catch(() => {}),
        )
        setTarget({
          name: file.name,
          subtitle: file.path,
          load: () => loadDesktopOpenedFileBlob(file.path),
        })
      }),
    [],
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
  return <FileViewerDialog variant="workspace" target={target} onClose={() => setTarget(null)} />
}
