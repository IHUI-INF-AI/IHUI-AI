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
 * 不依赖当前路由，直接以 FileViewerDialog 打开，走统一办公预览能力。
 */
export function DesktopOpenedFileHost() {
  const [target, setTarget] = React.useState<FileViewerTarget | null>(null)

  React.useEffect(
    () =>
      subscribeDesktopOpenedFile((file: DesktopOpenedFileRequest) => {
        setTarget({
          name: file.name,
          load: () => loadDesktopOpenedFileBlob(file.path),
        })
      }),
    [],
  )

  if (!target) return null
  return <FileViewerDialog target={target} onClose={() => setTarget(null)} />
}
